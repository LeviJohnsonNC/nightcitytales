BEGIN;
CREATE FUNCTION pg_temp.reject_backup_call_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.type = 'backup_called' AND current_setting('test.reject_backup_call', true) = 'on'
    THEN RAISE EXCEPTION 'injected radio Journal failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_backup_call_receipt BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_backup_call_receipt();

DO $$
DECLARE
  scenario text;
  owner_id uuid := gen_random_uuid();
  character_id uuid;
  campaign uuid;
  encounter uuid;
  player_id uuid;
  enemy_id uuid;
  command_id uuid;
  answered boolean;
  projection jsonb;
  call jsonb;
  saved jsonb;
  stale jsonb;
BEGIN
  IF has_function_privilege('anon', 'public.record_backup_call(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  INSERT INTO auth.users (id) VALUES (owner_id);

  FOREACH scenario IN ARRAY ARRAY['legacy answered', 'scene unanswered', 'outside'] LOOP
    answered := scenario <> 'scene unanswered';
    character_id := gen_random_uuid();
    campaign := gen_random_uuid();
    encounter := gen_random_uuid();
    player_id := gen_random_uuid();
    enemy_id := gen_random_uuid();
    command_id := gen_random_uuid();
    projection := 'null';

    INSERT INTO public.characters (id, user_id, name, role, creation_method)
      VALUES (character_id, owner_id, 'Lawman', 'lawman', 'streetrat');
    INSERT INTO public.campaigns (id, user_id, character_id, name, role_state)
      VALUES (campaign, owner_id, character_id, 'Radio test', '{"backup":{"other":"keep"},"anotherRole":"keep"}');
    INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max,
      seriously_wounded_threshold, humanity_current, humanity_max)
      VALUES (campaign, 40, 40, 20, 40, 40);

    IF scenario <> 'outside' THEN
      INSERT INTO public.encounters (id, campaign_id, beat_id, order_ids, origin, layout)
        VALUES (encounter, campaign, 'fight', jsonb_build_array(player_id, enemy_id),
          CASE WHEN scenario = 'scene unanswered' THEN '{"version":1,"phase":"life"}'::jsonb END,
          CASE WHEN scenario = 'scene unanswered' THEN
            '{"version":1,"arena":{"key":"scene:test","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":5,"y":5},"hostileSlots":[],"cover":[]}}'
            ::jsonb END);
      INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side,
        ref, body, hp_max, hp_current, seriously_wounded_threshold, initiative, data)
        VALUES (player_id, encounter, true, 'Player', 'friendly', 6, 6, 40, 40, 20, 15,
          '{"turn":{"round":1,"actionUsed":false,"metresMoved":2}}'),
          (enemy_id, encounter, false, 'Enemy', 'hostile', 5, 5, 30, 30, 15, 10, '{}');
      projection := jsonb_build_object('encounter_id', encounter, 'version', 0, 'round', 1,
        'status', 'active', 'active_index', 0, 'order_ids', jsonb_build_array(player_id, enemy_id),
        'player', '{"hp_current":40,"wound_state":"none","mortal_save_failures":0}'::jsonb,
        'combatants', jsonb_build_array(
          '{"hp_current":40,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":15,"data":{"turn":{"round":1,"actionUsed":true,"shotsThisRound":0,"metresMoved":2}}}'::jsonb
            || jsonb_build_object('id', player_id),
          '{"hp_current":30,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":10}'::jsonb
            || jsonb_build_object('id', enemy_id)));
      IF scenario = 'scene unanswered' THEN
        projection := projection || '{"layout_version":1,"lifecycle_version":1,"events":[]}'::jsonb;
      END IF;
    END IF;

    call := jsonb_build_object('campaignId', campaign, 'commandId', command_id, 'lastCallId', NULL,
      'context', '{"phase":"life","missionId":null,"location":null}'::jsonb, 'beatId', 'radio',
      'encounter', projection, 'summary', CASE WHEN answered THEN 'Squad inbound' ELSE 'Nobody answers' END,
      'pending', CASE WHEN answered THEN jsonb_build_object('tierName', 'Local Beat Cops',
        'arrivesOnRound', CASE WHEN scenario = 'outside' THEN 3 ELSE 4 END, 'groups', 1) ELSE 'null'::jsonb END,
      'roll', jsonb_build_object('responded', answered, 'responseRoll', CASE WHEN answered THEN 1 ELSE 9 END,
        'arrivalRoll', CASE WHEN answered THEN 3 END));
    PERFORM set_config('role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);

    BEGIN
      PERFORM public.record_backup_call(jsonb_set(call, '{context,location}', '"wrong place"'));
      RAISE EXCEPTION 'stale location accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    IF scenario <> 'outside' THEN
      BEGIN
        PERFORM public.record_backup_call(call || '{"encounter":null}');
        RAISE EXCEPTION 'unversioned radio call accepted during a fight';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
      BEGIN
        PERFORM public.record_backup_call(jsonb_set(call, '{encounter,version}', '42'));
        RAISE EXCEPTION 'stale encounter accepted';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    END IF;

    PERFORM set_config('test.reject_backup_call', 'on', true);
    BEGIN
      PERFORM public.record_backup_call(call);
      RAISE EXCEPTION 'Journal failure was ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected radio Journal failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_backup_call', 'off', true);

    IF EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id = campaign)
      OR (SELECT role_state FROM public.campaigns WHERE id = campaign)
        IS DISTINCT FROM '{"backup":{"other":"keep"},"anotherRole":"keep"}'::jsonb
      OR (scenario <> 'outside' AND (
        (SELECT version FROM public.encounters WHERE id = encounter) <> 0
        OR (SELECT data#>'{turn,actionUsed}' FROM public.encounter_combatants WHERE id = player_id) <> 'false'))
    THEN RAISE EXCEPTION 'radio failure left partial changes'; END IF;

    saved := public.record_backup_call(call);
    IF saved->'created' <> 'true' OR saved->'current' <> 'true' OR saved->'roll' IS DISTINCT FROM call->'roll'
      OR public.record_backup_call(call) IS DISTINCT FROM (saved || '{"created":false}')
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign) <> 1
      OR NOT EXISTS (SELECT 1 FROM public.campaign_events WHERE id = command_id AND type = 'backup_called'
        AND roll = call->'roll' AND data->'responded' = to_jsonb(answered))
      OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = campaign
        AND role_state->>'anotherRole' = 'keep' AND role_state#>>'{backup,other}' = 'keep'
        AND role_state#>>'{backup,lastCallId}' = command_id::text
        AND role_state#>'{backup,pending}' IS NOT DISTINCT FROM CASE WHEN answered
          THEN (call->'pending') || jsonb_build_object('callId', command_id) END)
      OR (scenario <> 'outside' AND (
        (SELECT version FROM public.encounters WHERE id = encounter) <> 1
        OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id
          AND data->'turn' @> '{"round":1,"actionUsed":true,"shotsThisRound":0,"metresMoved":2}')))
    THEN RAISE EXCEPTION 'radio save or retry was inconsistent'; END IF;

    BEGIN
      PERFORM public.record_backup_call(jsonb_set(call, '{roll,responseRoll}', '10'));
      RAISE EXCEPTION 'altered dice replayed as the original';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_backup_call(jsonb_set(call, '{commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'competing call was accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    IF scenario = 'scene unanswered' THEN
      stale := call || jsonb_build_object('commandId', gen_random_uuid(), 'lastCallId', command_id,
        'encounter', projection || '{"version":1}');
      BEGIN
        PERFORM public.record_backup_call(stale);
        RAISE EXCEPTION 'another call was accepted with a spent Action';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

      -- A different player turn can call again after silence.
      PERFORM public.save_encounter_state(projection || '{"version":1,"round":2}');
      IF public.record_backup_call(call) IS DISTINCT FROM (saved || '{"created":false,"current":false}')
        THEN RAISE EXCEPTION 'late replay lost the original dice'; END IF;
      stale := stale || jsonb_build_object('encounter',
        jsonb_set(projection || '{"version":2,"round":2}', '{combatants,0,data,turn,round}', '2'));
      PERFORM public.record_backup_call(stale);
      IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign) <> 2
        THEN RAISE EXCEPTION 'later legal radio call did not save'; END IF;
    END IF;
    PERFORM set_config('role', 'none', true);
  END LOOP;
END;
$$;
ROLLBACK;
