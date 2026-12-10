-- A combat check is one versioned Action, one roll, and one Luck spend.
CREATE OR REPLACE FUNCTION public.record_combat_check(payload jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_encounter uuid := (payload->>'encounter_id')::uuid;
  v_event jsonb := payload->'check'->'event';
  v_data jsonb := v_event->'data';
  v_prompt uuid := (v_data->>'prompt_event_id')::uuid;
  v_expected integer := (payload->'check'->>'expectedLuck')::integer;
  v_spend integer := coalesce((v_data->>'luck_spent')::integer, 0);
  v_campaign uuid;
  v_character uuid;
  v_version integer;
  v_beat text;
  v_pool integer;
  v_max integer;
  v_before integer;
BEGIN
  SELECT e.campaign_id, c.character_id, e.version INTO v_campaign, v_character, v_version
  FROM public.encounters e JOIN public.campaigns c ON c.id = e.campaign_id
  WHERE e.id = v_encounter AND c.user_id = auth.uid() AND c.phase = 'job'
    AND c.status = 'active' AND e.status = 'active'
  FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'active Job encounter not found'; END IF;

  IF payload->>'status' IS DISTINCT FROM 'active'
    OR jsonb_typeof(payload->'version') IS DISTINCT FROM 'number'
    OR v_event->>'type' IS DISTINCT FROM 'skill_check'
    OR v_event->>'campaign_id' IS DISTINCT FROM v_campaign::text
    OR v_data->>'encounter_id' IS DISTINCT FROM v_encounter::text
  THEN RAISE EXCEPTION 'invalid combat check'; END IF;

  SELECT beat_id INTO v_beat FROM public.campaign_events
  WHERE campaign_id = v_campaign AND id = v_prompt AND type = 'check_prompt';
  IF NOT FOUND THEN RAISE EXCEPTION 'check prompt not found'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.campaign_events
    WHERE campaign_id = v_campaign AND type = 'skill_check'
      AND data->>'prompt_event_id' = v_prompt::text
  ) THEN RETURN false; END IF;

  -- Distinct prompts can have identical Action writes. The nested save's
  -- exact-retry rule applies to its payload, while this command needs a new version.
  IF (payload->>'version')::integer IS DISTINCT FROM v_version THEN
    RAISE EXCEPTION 'encounter changed';
  END IF;
  IF v_spend < 0 THEN RAISE EXCEPTION 'invalid Luck spend'; END IF;

  -- Reuse the encounter transaction for scene-backed and older encounters.
  PERFORM public.save_encounter_state(payload - 'check');

  IF v_spend > 0 THEN
    SELECT greatest(0, luck) INTO v_max FROM public.character_stats WHERE character_id = v_character;
    v_max := coalesce(v_max, 0);
    SELECT luck_current INTO v_pool FROM public.campaign_vitals WHERE campaign_id = v_campaign;
    v_before := least(v_max, greatest(0, coalesce(v_pool, v_max)));
    IF v_pool IS DISTINCT FROM v_expected OR v_spend > v_before THEN
      RAISE EXCEPTION 'the Luck pool changed before the roll was saved';
    END IF;
    UPDATE public.campaign_vitals SET luck_current = v_before - v_spend WHERE campaign_id = v_campaign;
  END IF;

  INSERT INTO public.campaign_events (campaign_id, beat_id, type, summary, roll, data)
  VALUES (v_campaign, v_beat, 'skill_check', v_event->>'summary', v_event->'roll', v_data);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.record_combat_check(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_combat_check(jsonb) TO authenticated;

-- Two tabs can ask for the prose, but the Journal keeps one answer per check.
CREATE UNIQUE INDEX IF NOT EXISTS campaign_events_job_check_narration_idx
  ON public.campaign_events (campaign_id, (data->>'resolvedCheckId'))
  WHERE type = 'gm_narration' AND data ? 'resolvedCheckId';
