-- Consume the pending call in the same transaction as the handover and allies.
CREATE OR REPLACE FUNCTION public.record_backup_arrival(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  campaign public.campaigns%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  arrival jsonb := payload->'arrival';
  command_id uuid := (arrival->>'commandId')::uuid;
  expected_version integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  pending jsonb;
  recruits jsonb := arrival->'recruits';
  recruit public.encounter_combatants%ROWTYPE;
  receipt_beat text;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e
    JOIN public.campaigns c ON c.id = e.campaign_id
    WHERE e.id = (payload->>'encounter_id')::uuid AND c.user_id = auth.uid()
    FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;

  SELECT * INTO receipt FROM public.campaign_events
    WHERE campaign_id = fight.campaign_id AND id = command_id;
  IF FOUND THEN
    IF receipt.type <> 'backup_arrived' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    RETURN jsonb_build_object('current', fight.version = expected_version + 1, 'summary', receipt.summary);
  END IF;

  IF expected_version IS DISTINCT FROM fight.version OR fight.status <> 'active'
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  SELECT * INTO campaign FROM public.campaigns WHERE id = fight.campaign_id FOR NO KEY UPDATE;
  pending := campaign.role_state#>'{backup,pending}';
  -- Calls saved before command IDs existed still carry the original tier and due round.
  IF campaign.status <> 'active' OR jsonb_typeof(pending) IS DISTINCT FROM 'object'
    OR pending || jsonb_build_object('groups', coalesce(pending->'groups', '1'::jsonb))
      IS DISTINCT FROM arrival->'pending'
    OR (payload->>'round')::integer < (pending->>'arrivesOnRound')::integer
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  IF command_id IS NULL OR payload->>'status' IS DISTINCT FROM 'active'
    OR jsonb_typeof(payload->'round') IS DISTINCT FROM 'number'
    OR (payload->>'round')::integer < fight.round
    OR jsonb_typeof(recruits) IS DISTINCT FROM 'array'
    OR jsonb_typeof(arrival->'summary') IS DISTINCT FROM 'string'
    OR (arrival ? 'handoverRound' AND arrival->'handoverRound' IS DISTINCT FROM to_jsonb(fight.round))
    THEN RAISE EXCEPTION 'invalid Backup arrival'; END IF;

  FOR recruit IN SELECT * FROM jsonb_populate_recordset(NULL::public.encounter_combatants, recruits)
  LOOP
    IF recruit.side IS DISTINCT FROM 'friendly' OR recruit.is_player IS DISTINCT FROM false
      OR NOT coalesce((payload->'order_ids') ? recruit.id::text, false)
      OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'combatants') entry
        WHERE entry->>'id' = recruit.id::text)
    THEN RAISE EXCEPTION 'invalid Backup combatant'; END IF;
    INSERT INTO public.encounter_combatants (id, encounter_id, name, side, is_player,
      ref, body, hp_max, hp_current, seriously_wounded_threshold, wound_state,
      sp_head, sp_body, initiative, data)
      VALUES (recruit.id, fight.id, recruit.name, recruit.side, false,
        recruit.ref, recruit.body, recruit.hp_max, recruit.hp_current,
        recruit.seriously_wounded_threshold, recruit.wound_state,
        recruit.sp_head, recruit.sp_body, recruit.initiative, recruit.data);
  END LOOP;

  -- The existing resolver handles both encounter protocols and queued NPC receipts.
  PERFORM public.record_combat_resolution(payload - 'arrival');
  UPDATE public.campaigns SET role_state = role_state #- '{backup,pending}' WHERE id = fight.campaign_id;
  receipt_beat := CASE WHEN fight.origin IS NULL THEN coalesce(arrival->>'beatId', fight.beat_id)
    ELSE fight.beat_id END;
  IF arrival ? 'handoverRound' THEN
    INSERT INTO public.campaign_events (campaign_id, beat_id, type, data)
      VALUES (fight.campaign_id, receipt_beat, 'turn_ended',
        jsonb_build_object('encounterId', fight.id, 'round', fight.round));
  END IF;
  INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, data, summary)
    VALUES (command_id, fight.campaign_id, receipt_beat, 'backup_arrived',
      jsonb_build_object('encounterId', fight.id, 'commandHash', fingerprint,
        'callId', pending->'callId', 'tier', pending->'tierName', 'members', jsonb_array_length(recruits),
        'round', payload->'round'), arrival->>'summary')
    RETURNING * INTO receipt;

  RETURN jsonb_build_object('current', true, 'summary', receipt.summary);
END;
$$;

REVOKE ALL ON FUNCTION public.record_backup_arrival(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_backup_arrival(jsonb) TO authenticated;
