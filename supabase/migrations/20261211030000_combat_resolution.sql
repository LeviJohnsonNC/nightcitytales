-- Commit a rolled Death Save or encounter ending alongside its Journal boundary.
CREATE OR REPLACE FUNCTION public.record_combat_resolution(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  campaign public.campaigns%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  command jsonb := payload->'deathSave';
  command_id uuid := (command->>'commandId')::uuid;
  expected_version integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  completion jsonb := payload->'completion';
  event jsonb;
  receipt_beat text;
  died boolean;
  failure jsonb := command->'missionFailure';
  progress jsonb := failure->'progress';
BEGIN
  SELECT e.* INTO fight FROM public.encounters e
    JOIN public.campaigns c ON c.id = e.campaign_id
    WHERE e.id = (payload->>'encounter_id')::uuid AND c.user_id = auth.uid()
    FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;

  IF command IS NOT NULL THEN
    SELECT * INTO receipt FROM public.campaign_events
      WHERE campaign_id = fight.campaign_id AND id = command_id;
    IF FOUND THEN
      IF receipt.type <> 'death_save' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
        THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
      RETURN jsonb_build_object('current', fight.version = expected_version + 1,
        'receipt', to_jsonb(receipt));
    END IF;
  ELSIF fight.version = expected_version + 1 AND fight.last_command @> jsonb_build_object(
    'expectedVersion', expected_version, 'resolutionHash', fingerprint)
  THEN RETURN jsonb_build_object('current', true);
  END IF;

  IF expected_version IS DISTINCT FROM fight.version OR fight.status <> 'active'
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = fight.campaign_id AND status = 'active')
  THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  receipt_beat := fight.beat_id;
  IF command IS NOT NULL THEN
    SELECT * INTO actor FROM public.encounter_combatants WHERE encounter_id = fight.id
      AND is_player AND NOT defeated AND wound_state = 'mortal'
      AND id::text = fight.order_ids->>fight.active_index
      AND data->'deathSaveRound' IS DISTINCT FROM to_jsonb(fight.round);
    IF NOT FOUND OR payload->'round' IS DISTINCT FROM to_jsonb(fight.round)
      OR payload->'active_index' IS DISTINCT FROM to_jsonb(fight.active_index)
      OR payload->'order_ids' IS DISTINCT FROM fight.order_ids
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

    event := command->'event';
    died := (event->'data'->>'died')::boolean;
    IF command_id IS NULL OR event->>'type' IS DISTINCT FROM 'death_save'
      OR event->>'campaign_id' IS DISTINCT FROM fight.campaign_id::text
      OR jsonb_typeof(event->'roll') IS DISTINCT FROM 'object'
      OR died IS NULL OR jsonb_typeof(command->'exchange') IS DISTINCT FROM 'string'
      OR (died AND jsonb_typeof(command->'campaignEnding') IS DISTINCT FROM 'string')
      OR payload->>'status' IS DISTINCT FROM (CASE WHEN died THEN 'friendlies_lost' ELSE 'active' END)
      OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'combatants') entry
        WHERE entry->>'id' = actor.id::text AND entry->'defeated' = to_jsonb(died)
          AND entry->'data'->'deathSaveRound' = to_jsonb(fight.round)
          AND (NOT died OR entry->'data'->>'exitReason' = 'dead'))
    THEN RAISE EXCEPTION 'invalid Death Save'; END IF;

    IF died THEN
      SELECT * INTO campaign FROM public.campaigns WHERE id = fight.campaign_id FOR NO KEY UPDATE;
      IF campaign.status <> 'active' THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    END IF;

    IF fight.origin IS NULL THEN receipt_beat := coalesce(event->>'beat_id', fight.beat_id); END IF;
    INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, summary, data, roll)
      VALUES (command_id, fight.campaign_id, receipt_beat, 'death_save', event->>'summary',
        (event->'data') || jsonb_build_object('encounterId', fight.id, 'commandHash', fingerprint),
        event->'roll')
      RETURNING * INTO receipt;
  END IF;

  PERFORM public.save_encounter_state(payload - 'deathSave');

  IF fight.origin IS NULL THEN
    FOR event IN SELECT value FROM jsonb_array_elements(coalesce(payload->'events', '[]'::jsonb)) LOOP
      IF event->>'type' IS NULL OR event->>'type' NOT IN ('attack', 'death_save', 'morale', 'cover_damaged')
        OR event->>'campaign_id' IS DISTINCT FROM fight.campaign_id::text
      THEN RAISE EXCEPTION 'unsupported combat event'; END IF;
      INSERT INTO public.campaign_events (campaign_id, beat_id, type, summary, data, roll)
        VALUES (fight.campaign_id, coalesce(event->>'beat_id', fight.beat_id),
          event->>'type', event->>'summary', coalesce(event->'data', '{}'::jsonb), event->'roll');
    END LOOP;
    IF payload->>'status' <> 'active' THEN
      IF jsonb_typeof(completion->'summary') IS DISTINCT FROM 'string'
        OR completion->'data'->>'encounterId' IS DISTINCT FROM fight.id::text
        OR completion->'data'->>'status' IS DISTINCT FROM payload->>'status'
      THEN RAISE EXCEPTION 'encounter completion receipt required'; END IF;
      INSERT INTO public.campaign_events (campaign_id, beat_id, type, summary, data)
        VALUES (fight.campaign_id, receipt_beat, 'encounter_ended',
          completion->>'summary', completion->'data');
    END IF;
  END IF;

  IF command IS NULL THEN
    UPDATE public.encounters SET last_command = coalesce(last_command, '{}'::jsonb) ||
      jsonb_build_object('expectedVersion', expected_version, 'resolutionHash', fingerprint)
      WHERE id = fight.id;
    RETURN jsonb_build_object('current', true);
  END IF;

  IF died THEN
    IF failure IS NOT NULL THEN
      IF campaign.phase <> 'job' OR campaign.current_mission_id IS DISTINCT FROM progress->>'mission_id'
        OR progress->>'status' IS DISTINCT FROM 'failed'
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
      IF failure->>'updatedAt' IS NULL THEN
        INSERT INTO public.mission_progress (campaign_id, mission_id, status, current_beat_id,
          completed_beats, branch_choices, objectives)
          VALUES (fight.campaign_id, campaign.current_mission_id, 'failed', progress->>'current_beat_id',
            progress->'completed_beats', progress->'branch_choices', progress->'objectives')
          ON CONFLICT (campaign_id, mission_id) DO NOTHING;
      ELSE
        UPDATE public.mission_progress SET status = 'failed', objectives = progress->'objectives'
          WHERE campaign_id = fight.campaign_id AND mission_id = campaign.current_mission_id
            AND status = 'active' AND updated_at = (failure->>'updatedAt')::timestamptz;
      END IF;
      IF NOT FOUND THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    ELSIF campaign.phase = 'job' AND EXISTS (
      SELECT 1 FROM public.mission_progress WHERE campaign_id = fight.campaign_id
        AND mission_id = campaign.current_mission_id AND status = 'active')
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

    UPDATE public.campaigns SET status = 'lost' WHERE id = fight.campaign_id AND status = 'active';
    INSERT INTO public.campaign_events (campaign_id, type, summary, data)
      VALUES (fight.campaign_id, 'campaign_ended', command->>'campaignEnding', '{"reason":"death"}');
  END IF;

  INSERT INTO public.campaign_events (campaign_id, beat_id, type, summary, data)
    VALUES (fight.campaign_id, receipt_beat, 'combat_exchange', command->>'exchange',
      jsonb_build_object('encounterId', fight.id, 'round', fight.round));
  RETURN jsonb_build_object('current', true, 'receipt', to_jsonb(receipt));
END;
$$;

REVOKE ALL ON FUNCTION public.record_combat_resolution(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_combat_resolution(jsonb) TO authenticated;
