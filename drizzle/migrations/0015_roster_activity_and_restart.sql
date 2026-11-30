-- A bounded roster read. RLS still applies to every source row.
CREATE FUNCTION public.roster_adventures(recap_types text[], history_character_id uuid DEFAULT NULL)
RETURNS TABLE (
  character_id uuid, name text, handle text, role text, portrait_id text, portrait_path text,
  home_key text, campaign_id uuid, campaign_status text, phase text, day integer, location_key text,
  wound_state text, in_combat boolean, opening_pending boolean, hook_title text,
  played_at timestamptz, started_at timestamptz, has_history boolean, recent_events jsonb
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
  SELECT c.id, c.name, c.handle, c.role, c.portrait_id, c.portrait_path,
    coalesce(f.home_place_key, f.home_district_key),
    a.id, a.status, a.phase, a.day, a.location_key, v.wound_state,
    a.status = 'active' AND EXISTS (
      SELECT 1 FROM public.encounters en WHERE en.campaign_id = a.id AND en.status = 'active'
    ),
    a.status = 'active' AND a.phase = 'life' AND a.current_mission_id IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.campaign_flags cf WHERE cf.campaign_id = a.id AND cf.flag = 'opening_choice'
      ),
    hook.title, activity.created_at, a.created_at,
    EXISTS (
      SELECT 1 FROM public.campaigns old WHERE old.character_id = c.id AND old.status <> 'active'
    ),
    coalesce(recent.events, '[]'::jsonb)
  FROM public.characters c
  LEFT JOIN public.character_finance f ON f.character_id = c.id
  LEFT JOIN LATERAL (
    SELECT ca.* FROM public.campaigns ca
    WHERE ca.character_id = c.id
      AND (CASE WHEN history_character_id IS NULL THEN ca.status IN ('active', 'lost')
        ELSE ca.status <> 'active' END)
    ORDER BY (ca.status = 'active') DESC, ca.created_at DESC, ca.id DESC
    LIMIT CASE WHEN history_character_id IS NULL THEN 1 END
  ) a ON true
  LEFT JOIN public.campaign_vitals v ON v.campaign_id = a.id
  LEFT JOIN LATERAL (
    SELECT title FROM public.campaign_situations s
    WHERE a.phase = 'hook' AND s.campaign_id = a.id AND s.category = 'hook' AND s.status = 'live'
    ORDER BY s.severity DESC, s.situation_key LIMIT 1
  ) hook ON true
  LEFT JOIN LATERAL (
    SELECT e.created_at FROM public.campaign_events e
    WHERE e.campaign_id = a.id AND (
      e.type = ANY(recap_types) OR e.type IN ('player_input', 'attack', 'skill_check', 'life_action')
    )
    ORDER BY e.seq DESC LIMIT 1
  ) activity ON true
  LEFT JOIN LATERAL (
    SELECT jsonb_agg(to_jsonb(e) ORDER BY e.seq DESC) AS events FROM (
      SELECT entry.seq, entry.type, entry.summary, entry.data FROM public.campaign_events entry
      WHERE entry.campaign_id = a.id AND entry.type = ANY(recap_types) AND entry.summary IS NOT NULL
      ORDER BY entry.seq DESC LIMIT 8
    ) e
  ) recent ON true
  WHERE c.user_id = auth.uid() AND (history_character_id IS NULL OR c.id = history_character_id)
  ORDER BY activity.created_at DESC NULLS LAST, c.created_at DESC, a.created_at DESC NULLS LAST, c.id, a.id;
$$;

REVOKE ALL ON FUNCTION public.roster_adventures(text[], uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.roster_adventures(text[], uuid) TO authenticated;

-- The opening choice itself is play activity, even when it simply starts a quiet night.
CREATE FUNCTION public.record_opening_choice() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  INSERT INTO public.campaign_events (campaign_id, type, summary, data)
  VALUES (NEW.campaign_id, 'opening_selected', 'Chose how to spend the first night.',
    jsonb_build_object('choice', NEW.value));
  RETURN NEW;
END;
$$;

CREATE TRIGGER record_opening_choice AFTER INSERT ON public.campaign_flags
FOR EACH ROW WHEN (NEW.flag = 'opening_choice') EXECUTE FUNCTION public.record_opening_choice();
REVOKE ALL ON FUNCTION public.record_opening_choice() FROM PUBLIC, anon;

-- Prevent a stale play tab from reactivating a run at settlement or closeout.
CREATE FUNCTION public.keep_archived_campaign() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'This adventure has been archived. Open your roster to continue.';
END;
$$;

CREATE TRIGGER keep_archived_campaign BEFORE UPDATE ON public.campaigns
FOR EACH ROW WHEN (OLD.status = 'abandoned') EXECUTE FUNCTION public.keep_archived_campaign();
REVOKE ALL ON FUNCTION public.keep_archived_campaign() FROM PUBLIC, anon;

-- Do not append to an archive. The row lock orders an already-running action
-- against the restart, including actions that only append ledger entries.
CREATE FUNCTION public.can_append_campaign_event(target_campaign_id uuid) RETURNS boolean
LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.campaigns
    WHERE id = target_campaign_id AND user_id = auth.uid() AND status <> 'abandoned'
    FOR KEY SHARE
  );
$$;
REVOKE ALL ON FUNCTION public.can_append_campaign_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_append_campaign_event(uuid) TO authenticated;

CREATE POLICY "append only to unarchived campaigns" ON public.campaign_events
AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (
  public.can_append_campaign_event(campaign_id)
);

CREATE FUNCTION public.restart_adventure_at_opening(
  target_character_id uuid, expected_campaign_id uuid, home_plan jsonb DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  current_run public.campaigns%ROWTYPE;
  replacement_id uuid;
  saved_home text;
BEGIN
  -- Serializes restarts and scopes them to the signed-in character owner.
  PERFORM 1 FROM public.characters
    WHERE id = target_character_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Character not found.'; END IF;

  SELECT * INTO current_run FROM public.campaigns
    WHERE character_id = target_character_id AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This adventure has changed. Refresh your roster and try again.';
  END IF;
  IF current_run.id IS DISTINCT FROM expected_campaign_id THEN
    -- A retry after the commit returns its replacement, even if a door was picked.
    IF EXISTS (
      SELECT 1 FROM public.campaign_flags WHERE campaign_id = current_run.id
        AND flag = 'opening_restarted_from' AND value = to_jsonb(expected_campaign_id)
    ) THEN RETURN current_run.id; END IF;
    RAISE EXCEPTION 'This adventure has changed. Refresh your roster and try again.';
  END IF;

  IF current_run.phase = 'life' AND current_run.current_mission_id IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.campaign_flags WHERE campaign_id = current_run.id AND flag = 'opening_choice'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.encounters WHERE campaign_id = current_run.id AND status = 'active'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.campaign_events WHERE campaign_id = current_run.id
        AND type IN ('mission_started', 'player_input', 'life_action', 'travelled', 'job_settled')
    )
  THEN
    INSERT INTO public.campaign_flags (campaign_id, flag) VALUES (current_run.id, 'opening_quick')
      ON CONFLICT (campaign_id, flag) DO NOTHING;
    RETURN current_run.id;
  END IF;

  UPDATE public.campaigns SET status = 'abandoned' WHERE id = current_run.id;
  replacement_id := public.start_campaign(jsonb_build_object('character_id', target_character_id));
  INSERT INTO public.campaign_flags (campaign_id, flag, value) VALUES
    (replacement_id, 'opening_quick', 'true'::jsonb),
    (replacement_id, 'opening_restarted_from', to_jsonb(current_run.id));

  IF home_plan IS NOT NULL THEN
    SELECT home_place_key INTO saved_home FROM public.character_finance
      WHERE character_id = target_character_id FOR SHARE;
    IF saved_home IS DISTINCT FROM home_plan->>'placeKey' THEN
      RAISE EXCEPTION 'The saved home has changed. Refresh your roster and try again.';
    END IF;
    UPDATE public.campaigns SET location_key = saved_home, known_places = jsonb_build_array(saved_home)
      WHERE id = replacement_id;
    INSERT INTO public.campaign_places
      (campaign_id, place_key, dials, flags, visits, first_visit_day, last_visit_day)
    VALUES (
      replacement_id, saved_home, home_plan->'dials',
      ARRAY(SELECT jsonb_array_elements_text(home_plan->'flags')),
      (home_plan->>'visits')::integer, (home_plan->>'firstVisitDay')::integer,
      (home_plan->>'lastVisitDay')::integer
    );
  END IF;
  RETURN replacement_id;
END;
$$;

REVOKE ALL ON FUNCTION public.restart_adventure_at_opening(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restart_adventure_at_opening(uuid, uuid, jsonb) TO authenticated;
