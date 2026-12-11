-- Replay against a disposable database. The app tests the generated layout.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id, user_id, name, role, creation_method)
VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Switch', 'solo', 'streetrat');
INSERT INTO public.campaigns (id, user_id, character_id, name, phase, current_mission_id, location_key)
VALUES ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002', 'Depot test', 'job', 'warehouse_manifest', 'north_heywood');
INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold, humanity_current, humanity_max, eurobucks)
VALUES ('00000000-0000-0000-0000-000000000003', 30, 40, 20, 40, 40, 100);
INSERT INTO public.mission_progress (campaign_id, mission_id, current_beat_id, status)
VALUES ('00000000-0000-0000-0000-000000000003', 'warehouse_manifest', 'receiving', 'active');

CREATE FUNCTION pg_temp.reject_manifest_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.type='manifest_taken' AND current_setting('test.reject_manifest_receipt', true)='on'
  THEN RAISE EXCEPTION 'injected manifest receipt failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_manifest_receipt BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_manifest_receipt();

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  campaign uuid := '00000000-0000-0000-0000-000000000003';
  pc uuid := '00000000-0000-0000-0000-000000000005';
  guard uuid := '00000000-0000-0000-0000-000000000006';
  order_ids jsonb := jsonb_build_array(pc,guard);
  expected jsonb := '{"phase":"job","missionId":"warehouse_manifest","location":"north_heywood"}';
  layout jsonb := '{
    "version":2,"arena":{"key":"scene:warehouse-test","label":"Warehouse","extent":{"width":24,"height":24},
      "playerStart":{"x":1,"y":1},"hostileSlots":[{"x":11,"y":11}],"cover":[],
      "environment":{"version":1,"recipe":"warehouse","zones":[],"structures":[],"props":[],"clusters":[],"dressing":[],
        "manifest":{"rackId":"rack","pickup":[{"x":3,"y":1}],"exit":[{"x":5,"y":1}]}}}
  }';
  stats jsonb := '{"ref":6,"body":6,"hp_max":40,"hp_current":30,"seriously_wounded_threshold":20,
    "wound_state":"light","death_save_penalty":0,"sp_head":7,"sp_body":7,"defeated":false,"initiative":15}';
  roster jsonb := jsonb_build_array(
    stats || jsonb_build_object('id',pc,'is_player',true,'name','Switch','side','friendly',
      'data','{"position":{"x":1,"y":1}}'::jsonb),
    stats || jsonb_build_object('id',guard,'is_player',false,'name','Depot guard','side','hostile',
      'data','{"key":"depot_guard","position":{"x":11,"y":11}}'::jsonb));
  staged jsonb;
  enc uuid;
  job_start uuid;
  pickup jsonb;
  terminal jsonb;
  shutter jsonb;
  receipt jsonb;
  settlement jsonb;
BEGIN
  INSERT INTO public.campaign_events (campaign_id,type,summary,data)
  VALUES (campaign,'mission_started','Took the warehouse job.','{"missionId":"warehouse_manifest"}')
  RETURNING id INTO job_start;
  staged := public.stage_adventure_scene(jsonb_build_object('campaign_id',campaign,
    'expected', (expected - 'phase') || '{"beatId":"receiving"}'::jsonb,
    'manifest',jsonb_build_object('version',1,'scene',jsonb_build_object('template','adventure-composition',
      'templateVersion',1,'locationKey','north_heywood','anchor','warehouse-audit','narration','The receiving floor.',
      'layout',layout,'actors','[{"id":"depot_guard","name":"Depot guard","side":"hostile","position":{"x":11,"y":11}}]'::jsonb))));
  enc := public.start_adventure_scene_encounter(jsonb_build_object(
    'campaign_id',campaign,'name','Warehouse','arena','scene:warehouse-test','beat_id','receiving','adventure_beat','receiving',
    'layout',layout,'lifecycle_version',1,'command_id','00000000-0000-0000-0000-000000000007',
    'expected_origin',expected,'scene_ref',jsonb_build_object('id',staged->>'id','revision',0),
    'order_ids',order_ids,'active_index',0,'combatants',roster));
  pickup := jsonb_build_object('encounter_id',enc,'version',0,'layout_version',2,'lifecycle_version',1,
    'round',1,'active_index',0,'status','active','order_ids',order_ids,
    'combatants',jsonb_set(roster,'{0,data}',
      '{"position":{"x":3,"y":1},"manifestTakenRound":1,"turn":{"round":1,"actionUsed":true}}'),
    'player','{"hp_current":30,"wound_state":"light","mortal_save_failures":0}'::jsonb);
  PERFORM set_config('test.reject_manifest_receipt','on',true);
  BEGIN
    PERFORM public.save_encounter_state(pickup);
    RAISE EXCEPTION 'pickup succeeded while its receipt was rejected';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'injected manifest receipt failure' THEN RAISE; END IF;
  END;
  IF (SELECT version FROM public.encounters WHERE id=enc) IS DISTINCT FROM 0
    OR EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id=pc AND
      (data ? 'manifestTakenRound' OR data #> '{turn,actionUsed}'='true'::jsonb))
    OR EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id=campaign AND type='manifest_taken')
  THEN RAISE EXCEPTION 'pickup or its Action persisted after the receipt was rejected'; END IF;
  PERFORM set_config('test.reject_manifest_receipt','off',true);

  PERFORM public.save_encounter_state(pickup);
  PERFORM public.save_encounter_state(pickup);
  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='manifest_taken') <> 1
    OR NOT EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id=campaign AND type='manifest_taken'
      AND beat_id='receiving' AND data->>'encounterId'=enc::text AND data->'round'='1'::jsonb)
    OR (SELECT version FROM public.encounters WHERE id=enc) IS DISTINCT FROM 1
    OR (SELECT data->'manifestTakenRound' FROM public.encounter_combatants WHERE id=pc) IS DISTINCT FROM '1'::jsonb
    OR (SELECT data #> '{turn,actionUsed}' FROM public.encounter_combatants WHERE id=pc) IS DISTINCT FROM 'true'::jsonb
  THEN RAISE EXCEPTION 'pickup and its Action did not commit exactly once'; END IF;

  shutter := pickup || jsonb_build_object('version',1,'round',2,
    'combatants',jsonb_set(pickup->'combatants','{0,data}',
      '{"position":{"x":3,"y":1},"manifestTakenRound":1,"warehouseShutterOpen":true,"turn":{"round":2,"actionUsed":true}}'),
    'events','[{"type":"skill_check","summary":"Basic Tech 14 beats DV 13",
      "data":{"intent":"Open the loading shutter"},"roll":{"total":14,"dv":13,"success":true}}]'::jsonb);
  PERFORM public.save_encounter_state(shutter);
  PERFORM public.save_encounter_state(shutter);
  BEGIN
    PERFORM public.save_encounter_state(shutter || '{"events":[]}'::jsonb);
    RAISE EXCEPTION 'a different command against the same version was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'encounter changed' THEN RAISE; END IF;
  END;
  IF (SELECT count(*) FROM public.campaign_events WHERE type='skill_check' AND roll->>'total'='14') <> 1
    OR (SELECT data #> '{turn,actionUsed}' FROM public.encounter_combatants WHERE id=pc) IS DISTINCT FROM 'true'::jsonb
    OR (SELECT data->'warehouseShutterOpen' FROM public.encounter_combatants WHERE id=pc) IS DISTINCT FROM 'true'::jsonb
  THEN RAISE EXCEPTION 'shutter state, roll or Action did not commit exactly once'; END IF;

  terminal := (shutter - 'events') || jsonb_build_object('version',2,'status','resolved',
    'combatants',jsonb_set(shutter->'combatants','{0,data,position}','{"x":5,"y":1}'),
    'completion',jsonb_build_object('summary','You brought out the manifest.','data',jsonb_build_object(
      'encounterId',enc,'status','resolved','sceneResult','{"version":1,"battlefield":"Warehouse","manifest":{"outcome":"delivered","pickedUp":1}}'::jsonb)));
  PERFORM public.save_encounter_state(terminal);
  SET CONSTRAINTS ALL IMMEDIATE;
  PERFORM public.save_encounter_state(terminal);
  receipt := public.read_campaign_scene(jsonb_build_object('campaign_id',campaign));
  IF receipt #>> '{result,manifest,outcome}' IS DISTINCT FROM 'delivered'
    OR (SELECT count(*) FROM public.campaign_events WHERE type='encounter_ended') <> 1
    OR (SELECT defeated FROM public.encounter_combatants WHERE id=guard)
  THEN RAISE EXCEPTION 'extraction receipt lost or guard marked defeated'; END IF;

  settlement := jsonb_build_object('campaign_id',campaign,'job_event_id',job_start,'mission_id','warehouse_manifest',
    'summary','500eb paid in full.','receipt','{}'::jsonb,'payment','{"agreed":500,"paid":500}'::jsonb,
    'completion','{"summary":"The client received the original.","beat_id":"delivered","data":{"manifest":"delivered"}}'::jsonb);
  PERFORM public.settle_job(settlement);
  PERFORM public.settle_job(settlement);
  IF (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=campaign) <> 600
    OR (SELECT count(*) FROM public.campaign_events WHERE type='job_settled') <> 1
  THEN RAISE EXCEPTION 'delivery fee did not commit exactly once'; END IF;
  PERFORM public.close_aftermath(jsonb_build_object('campaign_id',campaign,'luck_current',4));
  IF NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id=campaign AND phase='life' AND current_mission_id IS NULL)
    OR NOT EXISTS (SELECT 1 FROM public.campaign_vitals WHERE campaign_id=campaign AND eurobucks=600 AND hp_current=30)
  THEN RAISE EXCEPTION 'the return to Life lost the campaign result'; END IF;

  UPDATE public.campaigns SET location_key='the_glen' WHERE id=campaign;
  IF public.read_campaign_scene(jsonb_build_object('campaign_id',campaign)) IS NOT NULL
  THEN RAISE EXCEPTION 'the warehouse scene is visible away from its location'; END IF;

  UPDATE public.campaigns SET location_key='north_heywood' WHERE id=campaign;
  receipt := public.read_campaign_scene(jsonb_build_object('campaign_id',campaign));
  IF receipt->>'status' IS DISTINCT FROM 'resolved'
    OR receipt->>'encounter_id' IS DISTINCT FROM enc::text
    OR receipt->>'summary' IS DISTINCT FROM 'You brought out the manifest.'
    OR receipt #>> '{result,manifest,outcome}' IS DISTINCT FROM 'delivered'
    OR (SELECT count(*) FROM public.encounters WHERE campaign_id=campaign) <> 1
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=campaign) <> 600
  THEN RAISE EXCEPTION 'the same warehouse result and balance did not persist on return'; END IF;
END;
$$;
ROLLBACK;
