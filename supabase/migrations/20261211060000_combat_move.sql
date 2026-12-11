-- The movement Journal row is the durable receipt for the versioned Move.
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
  IF coalesce((prior_turn->>'metresMoved')::numeric, 0) > 0
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  SELECT entry->'data' INTO moved_actor FROM jsonb_array_elements(payload->'combatants') entry
    WHERE entry->>'id' = actor.id::text;
  moved_turn := moved_actor->'turn';
  IF command_id IS NULL OR event->>'type' IS DISTINCT FROM 'move'
    OR event->>'campaign_id' IS DISTINCT FROM fight.campaign_id::text
    OR jsonb_typeof(event->'summary') IS DISTINCT FROM 'string'
    OR jsonb_typeof(event#>'{data,metres}') IS DISTINCT FROM 'number'
    OR (event#>>'{data,metres}')::numeric <= 0
    OR moved_turn->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR moved_turn->'metresMoved' IS DISTINCT FROM event#>'{data,metres}'
    OR jsonb_typeof(moved_actor->'position') IS DISTINCT FROM 'object'
    OR (jsonb_typeof(event#>'{data,to}') = 'object'
      AND moved_actor->'position' IS DISTINCT FROM event#>'{data,to}')
    OR moved_turn->'actionUsed' IS DISTINCT FROM coalesce(prior_turn->'actionUsed', 'false'::jsonb)
    OR moved_turn->'shotsThisRound' IS DISTINCT FROM coalesce(prior_turn->'shotsThisRound', '0'::jsonb)
    OR moved_turn->>'shotWeaponId' IS DISTINCT FROM prior_turn->>'shotWeaponId'
    THEN RAISE EXCEPTION 'invalid combat movement'; END IF;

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
