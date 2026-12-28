-- Template: bun tools/scenes/life-fight-sql.ts | psql "$PGURL" -v ON_ERROR_STOP=1
-- A fight in Life at __AT__, and another there the next night. Every write is rolled back.
-- Half of them are on a job the Game Master of Life runs, which is the same fight.
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters(id,user_id,name,role,creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','V','solo','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,current_mission_id,location_key) VALUES
  ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000002','V','__PHASE__',CASE '__PHASE__' WHEN 'job' THEN 'job-0000002a' END,'__AT__');
INSERT INTO public.mission_progress(campaign_id,mission_id,status,current_beat_id)
  SELECT id,current_mission_id,'active','open' FROM public.campaigns WHERE phase='job';
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max) VALUES
  ('00000000-0000-0000-0000-000000000003',40,40,20,40,40);
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  manifest jsonb := __MANIFEST__;
  fight jsonb := __FIGHT__;
  again_manifest jsonb := __AGAIN_MANIFEST__;
  again jsonb := __AGAIN__;
  moved jsonb := __MOVED__;
  damage jsonb := __DAMAGE__;
  origin jsonb;
  staged jsonb;
  enc uuid;
  save jsonb;
BEGIN
  SELECT jsonb_build_object('phase',phase,'location',location_key,'missionId',current_mission_id)
    INTO origin FROM public.campaigns WHERE id=cid;
  staged := public.stage_authored_scene(jsonb_build_object('campaign_id',cid,'manifest',manifest));
  -- Pressing Fight twice stages one scene and starts one fight.
  IF public.stage_authored_scene(jsonb_build_object('campaign_id',cid,'manifest',manifest))->>'id'
    IS DISTINCT FROM staged->>'id' THEN RAISE EXCEPTION 'staged twice'; END IF;
  fight := fight || jsonb_build_object('lifecycle_version',1,'command_id',gen_random_uuid(),
    'expected_origin',origin,'scene_ref',jsonb_build_object('id',staged->>'id','revision',0));
  enc := public.start_persisted_scene_encounter(fight);
  IF public.start_persisted_scene_encounter(fight) <> enc THEN RAISE EXCEPTION 'started twice'; END IF;
  IF (SELECT layout FROM public.encounters WHERE id=enc) IS DISTINCT FROM manifest#>'{scene,layout}'
    OR (SELECT count(*) FROM public.encounter_combatants WHERE encounter_id=enc)
      <> jsonb_array_length(fight->'combatants')
    THEN RAISE EXCEPTION 'the room or the people changed on the way in'; END IF;

  save := jsonb_build_object('encounter_id',enc,'version',0,
    'layout_version',manifest#>'{scene,layout,version}','lifecycle_version',1,
    'round',1,'active_index',0,'status','active','order_ids',fight->'order_ids',
    'combatants',jsonb_set(fight->'combatants','{0,data,position}',moved),'cover',damage,
    'player','{"hp_current":40,"wound_state":"none","mortal_save_failures":0}'::jsonb);
  PERFORM public.save_encounter_state(save);
  IF NOT EXISTS(SELECT 1 FROM public.encounters WHERE id=enc AND version=1 AND cover=damage)
    THEN RAISE EXCEPTION 'a round did not save'; END IF;
  -- Out by the door.
  PERFORM public.save_encounter_state(save || jsonb_build_object('version',1,'status','resolved',
    'completion',jsonb_build_object('summary','Out through the door.','data',jsonb_build_object(
      'encounterId',enc,'status','resolved','sceneResult',jsonb_build_object('version',1)))));
  SET CONSTRAINTS ALL IMMEDIATE;
  IF (SELECT phase FROM public.campaigns WHERE id=cid) <> '__PHASE__'
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='encounter_ended') <> 1
    THEN RAISE EXCEPTION 'it did not end once, where it began'; END IF;
  SET CONSTRAINTS ALL DEFERRED;

  staged := public.stage_authored_scene(jsonb_build_object('campaign_id',cid,'manifest',again_manifest));
  IF staged->>'status' <> 'ready' THEN RAISE EXCEPTION 'one fight a place for ever'; END IF;
  enc := public.start_persisted_scene_encounter(again || jsonb_build_object('lifecycle_version',1,
    'command_id',gen_random_uuid(),'expected_origin',origin,
    'scene_ref',jsonb_build_object('id',staged->>'id','revision',0)));
  IF (SELECT status FROM public.encounters WHERE id=enc) <> 'active'
    THEN RAISE EXCEPTION 'the second fight never started'; END IF;
  -- Nobody can go on with it: called off, the way play does (`callOffPayload`).
  PERFORM public.record_combat_resolution(replace(__CALL_OFF__::text,'__ENCOUNTER__',enc::text)::jsonb);
  SET CONSTRAINTS ALL IMMEDIATE;
  IF (SELECT status FROM public.encounters WHERE id=enc) <> 'resolved'
    OR EXISTS(SELECT 1 FROM public.campaign_scenes WHERE campaign_id=cid AND status='combat')
    OR (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=cid) <> 1
    THEN RAISE EXCEPTION 'it was never let go of'; END IF;
  SET CONSTRAINTS ALL DEFERRED;
END $$;
ROLLBACK;
\echo 'ok __PHASE__ fights at __AT__'
