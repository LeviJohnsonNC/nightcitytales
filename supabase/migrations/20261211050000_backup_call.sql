-- Keep the radio roll, Action, pending squad and Journal receipt together.
CREATE OR REPLACE FUNCTION public.record_backup_call(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  campaign_id_arg uuid := (payload->>'campaignId')::uuid;
  command_id uuid := (payload->>'commandId')::uuid;
  campaign public.campaigns%ROWTYPE;
  fight public.encounters%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  save jsonb := payload->'encounter';
  expected_version integer := (save->>'version')::integer;
  expected_context jsonb := payload->'context';
  pending jsonb := payload->'pending';
  dice jsonb := payload->'roll';
  backup jsonb;
  fingerprint text := md5(payload::text);
  receipt_beat text;
BEGIN
  -- Match the lock order used by Backup arrival and fatal combat saves.
  IF jsonb_typeof(save) = 'object' THEN
    SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id = e.campaign_id
      WHERE e.id = (save->>'encounter_id')::uuid AND e.campaign_id = campaign_id_arg
        AND c.user_id = auth.uid()
      FOR UPDATE OF e;
    IF NOT FOUND THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
  END IF;
  SELECT * INTO campaign FROM public.campaigns
    WHERE id = campaign_id_arg AND user_id = auth.uid() FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  backup := coalesce(campaign.role_state->'backup', '{}'::jsonb);

  SELECT * INTO receipt FROM public.campaign_events
    WHERE campaign_id = campaign.id AND id = command_id;
  IF FOUND THEN
    IF receipt.type <> 'backup_called' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'Backup call changed' USING ERRCODE = 'PT409'; END IF;
    RETURN jsonb_build_object('created', false, 'current',
      CASE WHEN fight.id IS NULL THEN backup->>'lastCallId' IS NOT DISTINCT FROM command_id::text
        ELSE fight.status = 'active' AND fight.version = expected_version + 1 END,
      'summary', receipt.summary, 'roll', receipt.roll);
  END IF;

  IF campaign.status <> 'active' OR backup->>'lastCallId' IS DISTINCT FROM payload->>'lastCallId'
    OR jsonb_typeof(backup->'pending') = 'object'
    OR expected_context IS DISTINCT FROM jsonb_build_object(
      'phase', campaign.phase, 'missionId', campaign.current_mission_id, 'location', campaign.location_key)
    THEN RAISE EXCEPTION 'Backup call changed' USING ERRCODE = 'PT409'; END IF;

  IF (fight.id IS NULL AND EXISTS (
      SELECT 1 FROM public.encounters WHERE campaign_id = campaign.id AND status = 'active'))
    OR (fight.id IS NOT NULL AND (fight.status <> 'active' OR expected_version IS DISTINCT FROM fight.version
      OR save->'round' IS DISTINCT FROM to_jsonb(fight.round)
      OR save->'active_index' IS DISTINCT FROM to_jsonb(fight.active_index)
      OR save->'order_ids' IS DISTINCT FROM fight.order_ids OR save->>'status' IS DISTINCT FROM 'active'))
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  IF command_id IS NULL OR jsonb_typeof(payload->'summary') IS DISTINCT FROM 'string'
    OR jsonb_typeof(dice) IS DISTINCT FROM 'object'
    OR coalesce(jsonb_typeof(pending), '') NOT IN ('object', 'null')
    OR dice->'responded' IS DISTINCT FROM to_jsonb(jsonb_typeof(pending) = 'object')
    OR NOT EXISTS (SELECT 1 FROM public.characters WHERE id = campaign.character_id AND role = 'lawman')
    THEN RAISE EXCEPTION 'invalid Backup call'; END IF;

  IF fight.id IS NOT NULL THEN
    SELECT * INTO actor FROM public.encounter_combatants
      WHERE encounter_id = fight.id AND is_player AND NOT defeated
        AND id::text = fight.order_ids->>fight.active_index
        AND NOT (wound_state = 'mortal' AND data->'deathSaveRound' IS DISTINCT FROM to_jsonb(fight.round));
    IF NOT FOUND OR actor.data->'turn' @> jsonb_build_object('round', fight.round, 'actionUsed', true)
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(save->'combatants') entry
      WHERE entry->>'id' = actor.id::text
        AND entry->'data'->'turn' @> jsonb_build_object('round', fight.round, 'actionUsed', true))
      THEN RAISE EXCEPTION 'invalid Backup Action'; END IF;
    PERFORM public.save_encounter_state(save);
  END IF;

  backup := backup || jsonb_build_object('lastCallId', command_id);
  IF jsonb_typeof(pending) = 'object' THEN
    backup := backup || jsonb_build_object('pending', pending || jsonb_build_object('callId', command_id));
  END IF;
  UPDATE public.campaigns SET role_state = jsonb_set(role_state, '{backup}', backup)
    WHERE id = campaign.id;

  receipt_beat := CASE WHEN fight.origin IS NULL THEN coalesce(payload->>'beatId', fight.beat_id)
    ELSE fight.beat_id END;
  INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, data, summary, roll)
    VALUES (command_id, campaign.id, receipt_beat, 'backup_called',
      jsonb_build_object('responded', dice->'responded', 'commandHash', fingerprint,
        'encounterId', fight.id, 'round', fight.round), payload->>'summary', dice)
    RETURNING * INTO receipt;

  RETURN jsonb_build_object('created', true, 'current', true, 'summary', receipt.summary, 'roll', receipt.roll);
END;
$$;

REVOKE ALL ON FUNCTION public.record_backup_call(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_backup_call(jsonb) TO authenticated;
