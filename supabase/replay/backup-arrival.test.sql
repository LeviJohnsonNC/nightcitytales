BEGIN;
CREATE FUNCTION pg_temp.reject_backup_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.type = 'backup_arrived' AND current_setting('test.reject_backup_receipt', true) = 'on'
    THEN RAISE EXCEPTION 'injected Backup receipt failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_backup_receipt BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_backup_receipt();

DO $$
DECLARE
  scene boolean;
  owner_id uuid := gen_random_uuid();
  character_id uuid;
  campaign uuid;
  encounter uuid;
  player_id uuid;
  hostile_id uuid;
  recruit_id uuid;
  command_id uuid;
  call_id uuid;
  stored_pending jsonb;
  payload jsonb;
  saved jsonb;
BEGIN
  IF has_function_privilege('anon', 'public.record_backup_arrival(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  INSERT INTO auth.users (id) VALUES (owner_id);
  FOREACH scene IN ARRAY ARRAY[false, true] LOOP
    character_id := gen_random_uuid();
    campaign := gen_random_uuid();
    encounter := gen_random_uuid();
    player_id := gen_random_uuid();
    hostile_id := gen_random_uuid();
    recruit_id := gen_random_uuid();
    command_id := gen_random_uuid();
    call_id := gen_random_uuid();
    stored_pending := '{"tierName":"Backup test tier","arrivesOnRound":2}';
    IF scene THEN stored_pending := stored_pending || jsonb_build_object('groups', 1, 'callId', call_id); END IF;

    INSERT INTO public.characters (id, user_id, name, role, creation_method)
      VALUES (character_id, owner_id, 'Lawman', 'lawman', 'streetrat');
    INSERT INTO public.campaigns (id, user_id, character_id, name, role_state)
      VALUES (campaign, owner_id, character_id, 'Backup test', jsonb_build_object(
        'backup', jsonb_build_object('pending', stored_pending, 'other', 'keep'), 'anotherRole', 'keep'));
    INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold,
      humanity_current, humanity_max) VALUES (campaign, 40, 40, 20, 40, 40);
    INSERT INTO public.encounters (id, campaign_id, beat_id, order_ids, origin, layout)
      VALUES (encounter, campaign, 'test-beat', jsonb_build_array(player_id, hostile_id),
        CASE WHEN scene THEN '{"version":1,"phase":"job"}'::jsonb END,
        CASE WHEN scene THEN
          '{"version":1,"arena":{"key":"scene:fixture","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":5,"y":5},"hostileSlots":[],"cover":[]}}'
          ::jsonb END);
    INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side,
      ref, body, hp_max, hp_current, seriously_wounded_threshold, initiative)
      VALUES (player_id, encounter, true, 'Player', 'friendly', 6, 6, 40, 40, 20, 15),
        (hostile_id, encounter, false, 'Hostile', 'hostile', 5, 5, 30, 30, 15, 10);

    payload := jsonb_build_object(
      'encounter_id', encounter, 'version', 0, 'round', 2, 'active_index', 1, 'status', 'active',
      'order_ids', jsonb_build_array(recruit_id, player_id, hostile_id),
      'player', '{"hp_current":38,"wound_state":"light","mortal_save_failures":0}'::jsonb,
      'events', jsonb_build_array(jsonb_build_object('campaign_id', campaign, 'type', 'attack',
        'summary', 'Hostile hits before the arrivals', 'roll', '{"test":true}'::jsonb)),
      'combatants', jsonb_build_array(
        '{"hp_current":38,"wound_state":"light","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":15,"data":{"position":{"x":5,"y":5}}}'::jsonb || jsonb_build_object('id', player_id),
        '{"hp_current":30,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":10,"data":{"position":{"x":9,"y":5}}}'::jsonb || jsonb_build_object('id', hostile_id),
        '{"hp_current":30,"wound_state":"none","death_save_penalty":0,"sp_head":7,"sp_body":7,"defeated":false,"initiative":20,"data":{"position":{"x":7,"y":5}}}'::jsonb || jsonb_build_object('id', recruit_id)),
      'arrival', jsonb_build_object('commandId', command_id, 'pending', '{"groups":1}'::jsonb || stored_pending,
        'summary', 'Backup arrives', 'handoverRound', 1, 'recruits', jsonb_build_array(
          '{"side":"friendly","is_player":false,"name":"Backup","ref":12,"body":6,"hp_max":30,"hp_current":30,"seriously_wounded_threshold":15,"wound_state":"none","sp_head":7,"sp_body":7,"initiative":20,"data":{"position":{"x":7,"y":5}}}'
          ::jsonb || jsonb_build_object('id', recruit_id))));
    IF scene THEN payload := payload || '{"lifecycle_version":1,"layout_version":1}'::jsonb; END IF;

    PERFORM set_config('role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);

    BEGIN
      PERFORM public.record_backup_arrival(jsonb_set(payload, '{round}', '1'));
      RAISE EXCEPTION 'Backup arrived early';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_backup_arrival(jsonb_set(payload, '{arrival,pending,callId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'a changed pending call was consumed';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    PERFORM set_config('test.reject_backup_receipt', 'on', true);
    BEGIN
      PERFORM public.record_backup_arrival(payload);
      RAISE EXCEPTION 'receipt failure was ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected Backup receipt failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_backup_receipt', 'off', true);

    IF EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = recruit_id)
      OR (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id = campaign) <> 40
      OR (SELECT role_state#>'{backup,pending}' FROM public.campaigns WHERE id = campaign) IS DISTINCT FROM stored_pending
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter AND round = 1
        AND version = 0 AND order_ids = jsonb_build_array(player_id, hostile_id))
      OR EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id = campaign)
    THEN RAISE EXCEPTION 'Backup failure left partial changes'; END IF;

    saved := public.record_backup_arrival(payload);
    IF saved IS DISTINCT FROM '{"current":true,"summary":"Backup arrives"}'::jsonb
      OR public.record_backup_arrival(payload) IS DISTINCT FROM saved
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = recruit_id
        AND side = 'friendly' AND NOT is_player AND data->'position' = '{"x":7,"y":5}')
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter AND round = 2
        AND version = 1 AND order_ids = jsonb_build_array(recruit_id, player_id, hostile_id)
        AND active_index = 1)
      OR (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id = campaign) <> 38
      OR (SELECT role_state FROM public.campaigns WHERE id = campaign)
        IS DISTINCT FROM '{"backup":{"other":"keep"},"anotherRole":"keep"}'::jsonb
      OR (SELECT array_agg(type ORDER BY seq) FROM public.campaign_events WHERE campaign_id = campaign)
        IS DISTINCT FROM ARRAY['attack','turn_ended','backup_arrived']
    THEN RAISE EXCEPTION 'Backup commit or retry was inconsistent'; END IF;

    BEGIN
      PERFORM public.record_backup_arrival(jsonb_set(payload, '{arrival,commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'a competing Backup arrival was accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_backup_arrival(jsonb_set(payload, '{arrival,summary}', '"changed"'));
      RAISE EXCEPTION 'modified request replayed as the original';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

    PERFORM public.save_encounter_state((payload - 'arrival' - 'events') || '{"version":1,"round":3}');
    IF public.record_backup_arrival(payload) IS DISTINCT FROM (saved || '{"current":false}')
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign AND type = 'backup_arrived') <> 1
    THEN RAISE EXCEPTION 'late replay lost the saved outcome'; END IF;
    PERFORM set_config('role', 'none', true);
  END LOOP;
END;
$$;
ROLLBACK;
