-- One current snapshot per place, including on a later visit. The campaign
-- ledger holds the public receipts and protects retries of older turns.
CREATE TABLE public.campaign_evenings (
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  location_key text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  request_id uuid NOT NULL,
  state jsonb NOT NULL CHECK (jsonb_typeof(state) = 'object'),
  PRIMARY KEY (campaign_id, location_key)
);

ALTER TABLE public.campaign_evenings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.campaign_evenings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.campaign_evenings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.campaign_evenings TO service_role;
CREATE POLICY "read own evenings" ON public.campaign_evenings FOR SELECT TO authenticated
  USING (public.owns_campaign(campaign_id));

CREATE UNIQUE INDEX campaign_evening_turn_once
  ON public.campaign_events(campaign_id, (data->>'eveningRequestId'))
  WHERE type = 'life_action' AND data ? 'eveningRequestId';

-- An ordinary client can append Life actions, but cannot reserve a request ID.
CREATE POLICY "server writes evening receipts" ON public.campaign_events
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (type <> 'life_action' OR NOT (data ?| ARRAY['eveningRequestId','eveningRevision']));

-- Both RPCs run as the service role. The authenticated user's ID comes from
-- the server's auth middleware. Read all inputs at one statement snapshot.
CREATE FUNCTION public.read_evening(p_user_id uuid, p_campaign_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE
  snapshot jsonb;
BEGIN
  SELECT jsonb_build_object(
    'location', c.location_key, 'day', c.day, 'minute', c.minute, 'cash', v.eurobucks,
    'seq', coalesce((SELECT max(seq) FROM public.campaign_events WHERE campaign_id = c.id), 0),
    'revision', coalesce(e.revision, 0), 'state', e.state, 'requestId', e.request_id
  ) INTO snapshot
  FROM public.campaigns c
  JOIN public.campaign_vitals v ON v.campaign_id = c.id
  LEFT JOIN public.campaign_evenings e ON e.campaign_id = c.id AND e.location_key = c.location_key
  WHERE c.id = p_campaign_id AND c.user_id = p_user_id AND c.status = 'active'
    AND c.phase = 'life' AND c.location_key IS NOT NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This evening requires an active Life campaign at this place.' USING ERRCODE = 'PT409';
  END IF;
  IF EXISTS (SELECT FROM public.encounters WHERE campaign_id = p_campaign_id AND status = 'active') THEN
    RAISE EXCEPTION 'Finish the fight before continuing this evening.' USING ERRCODE = 'PT409';
  END IF;

  -- Each current roll names its prompt. Before that link existed, prompts
  -- were posted one at a time, so only a roll before the next prompt counts.
  IF EXISTS (
    WITH prompts AS (
      SELECT id, seq, data->>'skillId' AS skill, lead(seq) OVER (ORDER BY seq) AS next_prompt,
        -- Match askTagFrom. A malformed tag still belongs to an ordinary check.
        CASE WHEN data#>>'{negotiation,ask}' IN ('pay','patron','risk')
          AND jsonb_typeof(data#>'{negotiation,situationKey}') = 'string'
          THEN data#>>'{negotiation,situationKey}' END AS offer
      FROM public.campaign_events WHERE campaign_id = p_campaign_id AND type = 'check_prompt'
    )
    SELECT FROM prompts p
    -- useLife drops asks when their offer has expired or been replaced.
    WHERE (p.offer IS NULL OR p.offer = (
      SELECT situation_key FROM public.campaign_situations
      WHERE campaign_id = p_campaign_id AND category = 'hook' AND status = 'live'
        AND (due_day IS NULL OR due_day > (snapshot->>'day')::integer)
        AND (jsonb_typeof(data->'availableFromDay') IS DISTINCT FROM 'number'
          OR data->'availableFromDay' <= snapshot->'day')
      ORDER BY created_at LIMIT 1
    )) AND NOT EXISTS (
      SELECT FROM public.campaign_events r
      WHERE r.campaign_id = p_campaign_id AND r.type = 'skill_check' AND r.seq > p.seq
        AND coalesce(r.data->>'command', '') NOT IN ('decoy', 'dispatch')
        AND (r.data->>'prompt_event_id' = p.id::text OR (
          r.data->>'prompt_event_id' IS NULL AND (p.next_prompt IS NULL OR r.seq < p.next_prompt)
          AND (r.data->>'skill_id' IS NULL OR r.data->>'skill_id' = p.skill)
        ))
    )
  ) THEN
    RAISE EXCEPTION 'Resolve the pending check before continuing this evening.' USING ERRCODE = 'PT409';
  END IF;
  RETURN snapshot;
END;
$$;

CREATE FUNCTION public.commit_evening(
  p_user_id uuid, p_campaign_id uuid, p_expected jsonb, p_turn jsonb
) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  snapshot jsonb;
  request_id uuid := (p_turn->>'requestId')::uuid;
  elapsed integer := (p_turn->>'minutes')::integer;
  cost integer := (p_turn->>'cost')::integer;
  next_revision integer;
BEGIN
  -- FOR UPDATE also orders ordinary ledger appends (which take KEY SHARE)
  -- against the sequence check. Lock cash before reading the snapshot again.
  PERFORM 1 FROM public.campaigns WHERE id = p_campaign_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This evening is unavailable.' USING ERRCODE = 'PT409';
  END IF;
  PERFORM 1 FROM public.campaign_vitals WHERE campaign_id = p_campaign_id FOR UPDATE;
  snapshot := public.read_evening(p_user_id, p_campaign_id);

  IF EXISTS (
    SELECT FROM public.campaign_events
    WHERE campaign_id = p_campaign_id AND type = 'life_action' AND data ? 'eveningRequestId'
      AND data->>'eveningRequestId' = request_id::text
  ) THEN
    RAISE EXCEPTION 'This turn was already saved. Refresh to continue.' USING ERRCODE = 'PT409';
  END IF;
  IF snapshot - 'state' - 'requestId' IS DISTINCT FROM p_expected THEN
    RAISE EXCEPTION 'The campaign changed. Refresh before continuing this evening.' USING ERRCODE = 'PT409';
  END IF;

  IF request_id IS NULL OR jsonb_typeof(p_turn->'state') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_turn->'summary') IS DISTINCT FROM 'string' OR btrim(p_turn->>'summary') = ''
    OR jsonb_typeof(p_turn->'minutes') IS DISTINCT FROM 'number'
    OR jsonb_typeof(p_turn->'cost') IS DISTINCT FROM 'number'
    OR elapsed < 0 OR cost < 0 THEN
    RAISE EXCEPTION 'Invalid evening turn.' USING ERRCODE = 'PT422';
  END IF;
  IF elapsed >= 1440 - (snapshot->>'minute')::integer THEN
    RAISE EXCEPTION 'This turn would cross midnight.' USING ERRCODE = 'PT409';
  END IF;
  IF cost > (snapshot->>'cash')::integer THEN
    RAISE EXCEPTION 'You cannot afford this turn.' USING ERRCODE = 'PT409';
  END IF;

  next_revision := (snapshot->>'revision')::integer + 1;
  INSERT INTO public.campaign_evenings (campaign_id, location_key, revision, request_id, state)
    VALUES (p_campaign_id, snapshot->>'location', next_revision, request_id, p_turn->'state')
    ON CONFLICT (campaign_id, location_key) DO UPDATE
      SET revision = excluded.revision, request_id = excluded.request_id, state = excluded.state;
  IF elapsed > 0 THEN
    UPDATE public.campaigns SET minute = minute + elapsed WHERE id = p_campaign_id;
  END IF;
  IF cost > 0 THEN
    UPDATE public.campaign_vitals SET eurobucks = eurobucks - cost WHERE campaign_id = p_campaign_id;
  END IF;

  INSERT INTO public.campaign_events (campaign_id, type, summary, data)
    VALUES (p_campaign_id, 'life_action', p_turn->>'summary',
      CASE WHEN jsonb_typeof(p_turn#>'{provenance,provenance}') = 'object'
        THEN jsonb_build_object('provenance', p_turn#>'{provenance,provenance}')
        ELSE '{}'::jsonb END || jsonb_build_object(
        'eveningRequestId', request_id, 'eveningRevision', next_revision,
        'at', snapshot->>'location', 'day', snapshot->'day', 'minutes', elapsed, 'cost', cost
      ));
END;
$$;

REVOKE ALL ON FUNCTION public.read_evening(uuid, uuid),
  public.commit_evening(uuid, uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_evening(uuid, uuid),
  public.commit_evening(uuid, uuid, jsonb, jsonb) TO service_role;
