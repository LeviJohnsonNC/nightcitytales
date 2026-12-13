-- Same RPC, command identity and receipt as before. Each stop advances the
-- version and debits the round's running total. Apply before the split client.
CREATE OR REPLACE FUNCTION public.record_combat_move(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  command jsonb := payload->'move';
  command_id uuid := (command->>'commandId')::uuid;
  expected_version integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  event jsonb := command->'event';
  prior_turn jsonb;
  moved_actor jsonb;
  moved_turn jsonb;
  receipt_beat text;
  spent numeric;
  leg numeric;
  base_move integer;
  allowance integer;
  route jsonb := event#>'{data,path}';
  point jsonb;
  previous jsonb;
  dx numeric;
  dy numeric;
  grid_cost integer := 0;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id = e.campaign_id
    WHERE e.id = (payload->>'encounter_id')::uuid AND c.user_id = auth.uid()
    FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;

  SELECT * INTO receipt FROM public.campaign_events WHERE campaign_id = fight.campaign_id AND id = command_id;
  IF FOUND THEN
    IF receipt.type <> 'move' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    RETURN jsonb_build_object('current', fight.status = 'active' AND fight.version = expected_version + 1,
      'receipt', to_jsonb(receipt));
  END IF;

  IF expected_version IS DISTINCT FROM fight.version OR fight.status <> 'active'
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = fight.campaign_id AND status = 'active')
    OR payload->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR payload->'active_index' IS DISTINCT FROM to_jsonb(fight.active_index)
    OR payload->'order_ids' IS DISTINCT FROM fight.order_ids OR payload->>'status' IS DISTINCT FROM 'active'
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  SELECT * INTO actor FROM public.encounter_combatants WHERE encounter_id = fight.id AND is_player
    AND NOT defeated AND id::text = fight.order_ids->>fight.active_index
    AND NOT (wound_state = 'mortal' AND data->'deathSaveRound' IS DISTINCT FROM to_jsonb(fight.round));
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
  prior_turn := CASE WHEN actor.data#>'{turn,round}' = to_jsonb(fight.round)
    THEN actor.data->'turn' ELSE '{}'::jsonb END;
  spent := coalesce((prior_turn->>'metresMoved')::numeric, 0);
  -- Snapshot MOVE is the effective stat before wound penalties. Old snapshots
  -- without it use the sheet. Match combatMoveSquares' mortal penalty and floor.
  base_move := coalesce((actor.data->>'move')::integer,
    (SELECT s.move FROM public.character_stats s JOIN public.campaigns c ON c.character_id = s.character_id
      WHERE c.id = fight.campaign_id), 0);
  allowance := 2 * CASE WHEN base_move <= 0 THEN 0
    WHEN actor.wound_state = 'mortal' THEN greatest(1, base_move - 6) ELSE base_move END;
  -- A pre-upgrade client can still finish its one Move. It cannot append
  -- another stop using the old, non-cumulative protocol.
  IF (event->'data') ? 'costMetres' THEN
    IF jsonb_typeof(event#>'{data,costMetres}') IS DISTINCT FROM 'number'
      THEN RAISE EXCEPTION 'invalid combat movement'; END IF;
    leg := (event#>>'{data,costMetres}')::numeric;
  ELSE
    IF spent <> 0 THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    leg := (event#>>'{data,metres}')::numeric;
  END IF;

  SELECT entry->'data' INTO moved_actor FROM jsonb_array_elements(payload->'combatants') entry
    WHERE entry->>'id' = actor.id::text;
  moved_turn := moved_actor->'turn';
  IF spent < 0 OR leg IS NULL OR leg < 2 OR leg <> trunc(leg) OR spent + leg > allowance
    OR moved_turn->'metresMoved' IS DISTINCT FROM to_jsonb(spent + leg)
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  IF command_id IS NULL OR event->>'type' IS DISTINCT FROM 'move'
    OR event->>'campaign_id' IS DISTINCT FROM fight.campaign_id::text
    OR jsonb_typeof(event->'summary') IS DISTINCT FROM 'string'
    OR jsonb_typeof(event#>'{data,metres}') IS DISTINCT FROM 'number'
    OR (event#>>'{data,metres}')::numeric <= 0
    OR moved_turn->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR (actor.data ? 'move' AND moved_actor->'move' IS DISTINCT FROM actor.data->'move')
    OR moved_actor->'position' IS NOT DISTINCT FROM actor.data->'position'
    OR jsonb_typeof(moved_actor->'position') IS DISTINCT FROM 'object'
    OR (jsonb_typeof(event#>'{data,to}') = 'object'
      AND moved_actor->'position' IS DISTINCT FROM event#>'{data,to}')
    OR moved_turn->'actionUsed' IS DISTINCT FROM coalesce(prior_turn->'actionUsed', 'false'::jsonb)
    OR moved_turn->'shotsThisRound' IS DISTINCT FROM coalesce(prior_turn->'shotsThisRound', '0'::jsonb)
    OR moved_turn->>'shotWeaponId' IS DISTINCT FROM prior_turn->>'shotWeaponId'
    THEN RAISE EXCEPTION 'invalid combat movement'; END IF;

  -- Check the cost carried by both typed and board receipts. The engine
  -- still owns routing, occupancy and terrain. Pre-grid encounters can snap
  -- a loose opening position on load. Subsequent legs start at a saved stop.
  IF (event->'data') ? 'costMetres' THEN
    IF jsonb_typeof(route) IS DISTINCT FROM 'array' OR route->-1 IS DISTINCT FROM moved_actor->'position'
      OR ((fight.layout IS NOT NULL OR spent > 0) AND route->0 IS DISTINCT FROM actor.data->'position')
      THEN RAISE EXCEPTION 'invalid combat movement'; END IF;
    FOR point IN SELECT value FROM jsonb_array_elements(route) LOOP
      IF jsonb_typeof(point->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(point->'y') IS DISTINCT FROM 'number'
        OR mod((point->>'x')::numeric, 2) <> 1 OR mod((point->>'y')::numeric, 2) <> 1
        THEN RAISE EXCEPTION 'invalid combat movement'; END IF;
      IF previous IS NOT NULL THEN
        dx := abs((point->>'x')::numeric - (previous->>'x')::numeric);
        dy := abs((point->>'y')::numeric - (previous->>'y')::numeric);
        IF dx NOT IN (0, 2) OR dy NOT IN (0, 2) OR dx + dy = 0
          THEN RAISE EXCEPTION 'invalid combat movement'; END IF;
        grid_cost := grid_cost + CASE WHEN dx + dy = 4 THEN 3 ELSE 2 END;
      END IF;
      previous := point;
    END LOOP;
    IF grid_cost <> leg THEN RAISE EXCEPTION 'invalid combat movement'; END IF;
  END IF;

  PERFORM public.save_encounter_state(payload - 'move');

  receipt_beat := CASE WHEN fight.origin IS NULL THEN event->>'beat_id' ELSE fight.beat_id END;
  INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, summary, data)
    VALUES (command_id, fight.campaign_id, receipt_beat, 'move', event->>'summary',
      (event->'data') || jsonb_build_object('encounterId', fight.id, 'commandHash', fingerprint,
        'round', fight.round, 'finalVersion', fight.version + 1))
    RETURNING * INTO receipt;
  RETURN jsonb_build_object('current', true, 'receipt', to_jsonb(receipt));
END;
$$;

REVOKE ALL ON FUNCTION public.record_combat_move(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_combat_move(jsonb) TO authenticated;
