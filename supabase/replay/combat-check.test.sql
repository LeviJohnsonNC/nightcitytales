-- Run after replay.sh against the disposable replay database.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id, user_id, name, role, creation_method)
VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Check test', 'tech', 'streetrat');
INSERT INTO public.character_stats (character_id, luck) VALUES ('00000000-0000-0000-0000-000000000002', 5);
INSERT INTO public.campaigns (id, user_id, character_id, name, phase)
VALUES ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Check test', 'job');
INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold, humanity_current, humanity_max)
VALUES ('00000000-0000-0000-0000-000000000003', 40, 40, 20, 40, 40);
INSERT INTO public.encounters (id, campaign_id, origin, layout)
VALUES ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003',
  '{"version":1,"phase":"job"}',
  '{"version":1,"arena":{"key":"scene:fixture","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":9,"y":19},"hostileSlots":[],"cover":[]}}');
INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side, ref, body, hp_max, hp_current, seriously_wounded_threshold)
VALUES ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000004', true, 'Player', 'friendly', 6, 6, 40, 40, 20);
INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, summary) VALUES
  ('00000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000003','climax','check_prompt','Pull the lever'),
  ('00000000-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000003','climax','check_prompt','Check another lever');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  payload jsonb := '{
    "encounter_id":"00000000-0000-0000-0000-000000000004",
    "version":0,"layout_version":1,"lifecycle_version":1,"round":1,"active_index":0,"status":"active",
    "order_ids":["00000000-0000-0000-0000-000000000005"],
    "player":{"hp_current":40,"wound_state":"none","mortal_save_failures":0},
    "combatants":[
      {"id":"00000000-0000-0000-0000-000000000005","hp_current":40,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":7,"defeated":false,"initiative":15,"data":{"turn":{"round":1,"actionUsed":true}}}
    ],
    "check":{"expectedLuck":null,"event":{"campaign_id":"00000000-0000-0000-0000-000000000003","type":"skill_check","summary":"15 vs 13","roll":{"total":15,"dv":13},"data":{"encounter_id":"00000000-0000-0000-0000-000000000004","prompt_event_id":"00000000-0000-0000-0000-000000000006","luck_spent":2}}}
  }';
  second_prompt jsonb := jsonb_set(payload, '{check,event,data,prompt_event_id}', '"00000000-0000-0000-0000-000000000007"');
BEGIN
  IF has_function_privilege('anon', 'public.record_combat_check(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000099', true);
  BEGIN
    PERFORM public.record_combat_check(payload);
    RAISE EXCEPTION 'foreign campaign wrote';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'active Job encounter not found' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);

  IF NOT public.record_combat_check(payload) THEN RAISE EXCEPTION 'first roll was not saved'; END IF;
  IF public.record_combat_check(payload) THEN RAISE EXCEPTION 'retry recorded a second roll'; END IF;
  BEGIN
    PERFORM public.record_combat_check(second_prompt);
    RAISE EXCEPTION 'accepted stale encounter version';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'encounter changed' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.record_combat_check(jsonb_set(second_prompt, '{version}', '1'));
    RAISE EXCEPTION 'accepted stale Luck';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'the Luck pool changed before the roll was saved' THEN RAISE; END IF; END;

  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id = cid AND type = 'skill_check') <> 1
    OR NOT EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id = cid AND type = 'skill_check' AND beat_id = 'climax' AND roll->>'total' = '15')
    OR NOT EXISTS (SELECT 1 FROM public.campaign_vitals WHERE campaign_id = cid AND luck_current = 3)
    OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE campaign_id = cid AND version = 1)
    OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE data->'turn'->>'actionUsed' = 'true')
  THEN RAISE EXCEPTION 'Action, roll, or Luck diverged'; END IF;

  INSERT INTO public.campaign_events (campaign_id, type, data)
  VALUES (cid, 'gm_narration', '{"resolvedCheckId":"00000000-0000-0000-0000-000000000006"}');
  BEGIN
    INSERT INTO public.campaign_events (campaign_id, type, data)
    VALUES (cid, 'gm_narration', '{"resolvedCheckId":"00000000-0000-0000-0000-000000000006"}');
    RAISE EXCEPTION 'duplicate narration was saved';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END;
$$;
ROLLBACK;
