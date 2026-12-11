-- Test through the authenticated RPC with both encounter protocols.
BEGIN;
CREATE FUNCTION pg_temp.reject_death_exchange() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.type = 'combat_exchange' AND current_setting('test.reject_death_exchange', true) = 'on'
    THEN RAISE EXCEPTION 'injected exchange failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_death_exchange BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_death_exchange();

DO $$
DECLARE
  owner_id uuid := gen_random_uuid();
  character_id uuid;
  test_campaign uuid;
  encounter_id uuid;
  player_id uuid;
  scene_id uuid;
  mission_key text := 'test-job';
  mission_revision timestamptz;
  scenario text;
  scene boolean;
  job boolean;
  survivor jsonb;
  fatal jsonb;
  turn_state jsonb;
  terminal jsonb;
  saved jsonb;
  ending text;
BEGIN
  IF has_function_privilege('anon', 'public.record_combat_resolution(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  INSERT INTO auth.users (id) VALUES (owner_id);
  FOREACH scenario IN ARRAY ARRAY['life_death', 'job_death', 'legacy_win', 'scene_escape'] LOOP
    scene := scenario IN ('job_death', 'scene_escape');
    job := scenario = 'job_death';
    character_id := gen_random_uuid();
    test_campaign := gen_random_uuid();
    encounter_id := gen_random_uuid();
    player_id := gen_random_uuid();
    scene_id := gen_random_uuid();
    INSERT INTO public.characters (id, user_id, name, role, creation_method)
      VALUES (character_id, owner_id, 'Resolution test', 'solo', 'streetrat');
    INSERT INTO public.campaigns (id, user_id, character_id, name, phase, current_mission_id)
      VALUES (test_campaign, owner_id, character_id, 'Resolution test',
        CASE WHEN job THEN 'job' ELSE 'life' END, CASE WHEN job THEN mission_key END);
    IF job THEN
      INSERT INTO public.mission_progress (campaign_id, mission_id, current_beat_id, completed_beats,
        branch_choices, objectives)
        VALUES (test_campaign, mission_key, 'firefight', '["entry"]', '{"entry":"fight"}',
          '[{"id":"a","status":"active"},{"id":"b","status":"completed"}]')
        RETURNING updated_at INTO mission_revision;
    END IF;
    INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max,
      seriously_wounded_threshold, humanity_current, humanity_max, wound_state)
      VALUES (test_campaign, 0, 40, 20, 40, 40, 'mortal');
    INSERT INTO public.encounters (id, campaign_id, order_ids, origin, layout)
      VALUES (encounter_id, test_campaign, jsonb_build_array(player_id),
        CASE WHEN scene THEN '{"version":1,"phase":"life"}'::jsonb END,
        CASE WHEN scene THEN
          '{"version":1,"arena":{"key":"scene:fixture","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":9,"y":19},"hostileSlots":[],"cover":[]}}'::jsonb END);
    IF scene THEN
      INSERT INTO public.campaign_scenes (id, campaign_id, location_key, anchor, manifest, origin, status, encounter_id)
        VALUES (scene_id, test_campaign, 'street', 'fight', '{"version":1,"scene":{}}',
          '{"version":1,"phase":"life"}', 'combat', encounter_id);
    END IF;
    INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side, ref, body,
      hp_max, hp_current, seriously_wounded_threshold, wound_state)
      VALUES (player_id, encounter_id, true, 'Player', 'friendly', 6, 6, 40, 0, 20, 'mortal');
    turn_state := jsonb_build_object('encounter_id', encounter_id, 'round', 1, 'version', 0,
      'active_index', 0, 'status', 'active', 'order_ids', jsonb_build_array(player_id),
      'player', '{"hp_current":0,"wound_state":"mortal","mortal_save_failures":1}'::jsonb,
      'combatants', jsonb_build_array(jsonb_build_object('id', player_id) ||
        '{"hp_current":0,"wound_state":"mortal","death_save_penalty":1,"sp_head":0,"sp_body":0,"defeated":false,"initiative":10,"data":{"deathSaveRound":1}}'));
    IF scene THEN turn_state := turn_state || '{"layout_version":1,"lifecycle_version":1,"events":[]}'; END IF;
    ending := CASE WHEN scenario = 'legacy_win' THEN 'friendlies_won' WHEN scenario = 'scene_escape'
      THEN 'resolved' ELSE 'friendlies_lost' END;
    terminal := turn_state || jsonb_build_object('status', ending, 'completion',
      jsonb_build_object('summary', 'End of fight', 'data', jsonb_build_object('encounterId', encounter_id,
        'status', ending, 'sceneResult', '{"version":1}'::jsonb)));

    PERFORM set_config('role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);

    IF scenario IN ('legacy_win', 'scene_escape') THEN
      -- The generic terminal save also owns the queued NPC rolls.
      terminal := terminal || jsonb_build_object('events', jsonb_build_array(jsonb_build_object(
        'campaign_id', test_campaign, 'type', 'morale', 'summary', 'Guard retreated')));
      PERFORM public.record_combat_resolution(terminal);
      PERFORM public.record_combat_resolution(terminal);
      IF (SELECT array_agg(type ORDER BY seq) FROM public.campaign_events WHERE campaign_events.campaign_id = test_campaign)
        IS DISTINCT FROM ARRAY['morale','encounter_ended']
        OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter_id AND status = ending AND version = 1)
        OR (scene AND NOT EXISTS (SELECT 1 FROM public.campaign_scenes WHERE id = scene_id AND status = 'resolved'))
      THEN RAISE EXCEPTION 'terminal save or replay failed'; END IF;
      BEGIN
        PERFORM public.record_combat_resolution(jsonb_set(terminal, '{round}', '2'));
        RAISE EXCEPTION 'changed terminal write accepted';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
      SET CONSTRAINTS ALL IMMEDIATE;
      SET CONSTRAINTS ALL DEFERRED;
      PERFORM set_config('role', 'none', true);
      CONTINUE;
    END IF;

    survivor := turn_state || jsonb_build_object('deathSave', jsonb_build_object(
      'commandId', gen_random_uuid(), 'exchange', 'Player survives', 'event', jsonb_build_object(
        'type', 'death_save', 'campaign_id', test_campaign, 'summary', 'Death Save d10(1)',
        'roll', '{"roll":1}'::jsonb, 'data', '{"died":false}'::jsonb)));
    saved := public.record_combat_resolution(survivor);
    IF saved#>'{receipt,roll,roll}' <> '1' OR public.record_combat_resolution(survivor) IS DISTINCT FROM saved
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter_id AND round = 1 AND active_index = 0
        AND status = 'active' AND version = 1)
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id AND NOT defeated
        AND death_save_penalty = 1 AND data->'deathSaveRound' = '1')
    THEN RAISE EXCEPTION 'survivor state or replay failed'; END IF;
    BEGIN
      PERFORM public.record_combat_resolution(jsonb_set(survivor, '{deathSave,commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'stale competing Death Save accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_combat_resolution(jsonb_set(
        jsonb_set(survivor, '{deathSave,commandId}', to_jsonb(gen_random_uuid())), '{version}', '1'));
      RAISE EXCEPTION 'another Death Save accepted for the same round';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_combat_resolution(jsonb_set(survivor, '{deathSave,event,roll,roll}', '10'));
      RAISE EXCEPTION 'changed roll accepted on replay';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

    -- Move to the next round. A late replay still returns the original die.
    PERFORM public.save_encounter_state(turn_state || '{"round":2,"version":1}');
    IF public.record_combat_resolution(survivor) IS DISTINCT FROM (saved || '{"current":false}')
      THEN RAISE EXCEPTION 'late replay failed'; END IF;

    fatal := jsonb_set(jsonb_set(jsonb_set(terminal || '{"round":2,"version":2}',
      '{combatants,0,defeated}', 'true'), '{combatants,0,data}', '{"deathSaveRound":2,"exitReason":"dead"}'),
      '{combatants,0,death_save_penalty}', '2') ||
      '{"player":{"hp_current":0,"wound_state":"mortal","mortal_save_failures":2}}' ||
      jsonb_build_object('deathSave', jsonb_build_object('commandId', gen_random_uuid(),
        'exchange', 'Player died', 'campaignEnding', 'Player died in Night City.',
        'event', jsonb_build_object('campaign_id', test_campaign, 'type', 'death_save', 'summary', 'Death Save d10(10)',
          'roll', '{"roll":10}'::jsonb, 'data', '{"died":true}'::jsonb)));
    IF job THEN
      fatal := jsonb_set(fatal, '{deathSave,missionFailure}', jsonb_build_object('updatedAt', mission_revision,
        'progress', jsonb_build_object('mission_id', mission_key, 'status', 'failed',
          'objectives', '[{"id":"a","status":"failed"},{"id":"b","status":"completed"}]'::jsonb)));
      BEGIN
        PERFORM public.record_combat_resolution(jsonb_set(fatal, '{deathSave,missionFailure,updatedAt}', '"2000-01-01"'));
        RAISE EXCEPTION 'stale Job progress accepted';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    END IF;
    PERFORM set_config('test.reject_death_exchange', 'on', true);
    BEGIN
      PERFORM public.record_combat_resolution(fatal);
      RAISE EXCEPTION 'injected failure ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected exchange failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_death_exchange', 'off', true);

    IF NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = test_campaign AND status = 'active')
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter_id AND status = 'active' AND version = 2)
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id AND NOT defeated AND death_save_penalty = 1)
      OR (SELECT mortal_save_failures FROM public.campaign_vitals WHERE campaign_vitals.campaign_id = test_campaign) <> 1
      OR (job AND NOT EXISTS (SELECT 1 FROM public.mission_progress WHERE mission_progress.campaign_id = test_campaign
        AND status = 'active' AND objectives->0->>'status' = 'active'))
      OR (scene AND NOT EXISTS (SELECT 1 FROM public.campaign_scenes WHERE id = scene_id AND status = 'combat'))
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_events.campaign_id = test_campaign) <> 2
    THEN RAISE EXCEPTION 'fatal save left partial writes'; END IF;

    saved := public.record_combat_resolution(fatal);
    IF saved#>'{receipt,roll,roll}' <> '10' OR public.record_combat_resolution(fatal) IS DISTINCT FROM saved
      OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = test_campaign AND status = 'lost')
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter_id AND status = 'friendlies_lost' AND version = 3)
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id AND defeated AND death_save_penalty = 2)
      OR (SELECT mortal_save_failures FROM public.campaign_vitals WHERE campaign_vitals.campaign_id = test_campaign) <> 2
      OR (job AND NOT EXISTS (SELECT 1 FROM public.mission_progress WHERE mission_progress.campaign_id = test_campaign
        AND status = 'failed' AND current_beat_id = 'firefight' AND completed_beats = '["entry"]'
        AND branch_choices = '{"entry":"fight"}' AND objectives->0->>'status' = 'failed'
        AND objectives->1->>'status' = 'completed'))
      OR (scene AND NOT EXISTS (SELECT 1 FROM public.campaign_scenes WHERE id = scene_id AND status = 'resolved'))
      OR (SELECT array_agg(type ORDER BY seq) FROM public.campaign_events WHERE campaign_events.campaign_id = test_campaign)
        IS DISTINCT FROM ARRAY['death_save','combat_exchange','death_save','encounter_ended','campaign_ended','combat_exchange']
    THEN RAISE EXCEPTION 'fatal save or replay failed'; END IF;
    SET CONSTRAINTS ALL IMMEDIATE;
    SET CONSTRAINTS ALL DEFERRED;
    PERFORM set_config('role', 'none', true);
  END LOOP;
END;
$$;
ROLLBACK;
