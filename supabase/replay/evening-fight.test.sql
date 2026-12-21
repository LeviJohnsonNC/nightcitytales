-- Run through tools/scenes/evening-fight-sql.ts, which fills in the scene.
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters(id,user_id,name,role,creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Recovery','tech','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
  ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000002','Recovery','life','t10',1,1080);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks) VALUES
  ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,75);

SET LOCAL ROLE service_role;
DO $$
DECLARE
  actor uuid := '00000000-0000-0000-0000-000000000001';
  cid uuid := '00000000-0000-0000-0000-000000000003';
  req uuid := gen_random_uuid();
  manifest jsonb := '{{manifest}}'::jsonb;
  encounter jsonb := '{{encounter}}'::jsonb;
  fight jsonb;
  expected jsonb := public.read_evening(actor,cid) - 'state' - 'requestId';
  turn jsonb;
  bad jsonb;
  enc uuid;
  api text;
  events integer;
BEGIN
  FOREACH api IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_function_privilege(api,'public.commit_evening_fight(uuid,uuid,jsonb,jsonb,jsonb)','EXECUTE')
      THEN RAISE EXCEPTION 'unexpected permissions for %',api; END IF;
  END LOOP;
  fight := jsonb_build_object('manifest',manifest,'encounter',encounter);
  turn := jsonb_build_object('requestId',req,'attempt',0,'minutes',5,'cost',10,'summary','Local test',
    'state',jsonb_build_object('tension',jsonb_build_object('stage','fight','fight',req)));

  -- Nobody else's campaign, no stale scene, no other place, no unmarked turn.
  BEGIN
    PERFORM public.commit_evening_fight(gen_random_uuid(),cid,expected,turn,fight);
    RAISE EXCEPTION 'foreign fight';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected || '{"seq":99}',turn,fight);
    RAISE EXCEPTION 'stale fight';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  FOREACH bad IN ARRAY ARRAY[
    jsonb_set(fight,'{manifest,scene,locationKey}','"g6"'),
    jsonb_set(fight,'{manifest,scene,anchor}','"adventure-v1:x"')] LOOP
    BEGIN
      PERFORM public.commit_evening_fight(actor,cid,expected,turn,bad);
      RAISE EXCEPTION 'wrong scene accepted';
    EXCEPTION WHEN SQLSTATE 'PT422' THEN NULL; END;
  END LOOP;
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected,turn || '{"state":{}}',fight);
    RAISE EXCEPTION 'unmarked turn accepted';
  EXCEPTION WHEN SQLSTATE 'PT422' THEN NULL; END;
  -- A roster that doesn't match its scene takes the whole turn down with it.
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected,turn,
      jsonb_set(fight,'{encounter,combatants}',(encounter->'combatants') - 0));
    RAISE EXCEPTION 'mismatched roster';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'mismatched roster' THEN RAISE; END IF; END;
  -- Travel in another tab between the GM's answer and the save.
  UPDATE public.campaigns SET location_key='g6' WHERE id=cid;
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected,turn,fight);
    RAISE EXCEPTION 'followed the player';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  UPDATE public.campaigns SET location_key='t10' WHERE id=cid;
  IF public.read_evening(actor,cid) - 'state' - 'requestId' IS DISTINCT FROM expected
    OR EXISTS(SELECT 1 FROM public.encounters WHERE campaign_id=cid)
    OR EXISTS(SELECT 1 FROM public.campaign_scenes WHERE campaign_id=cid)
    THEN RAISE EXCEPTION 'a refused fight left something behind'; END IF;

  enc := public.commit_evening_fight(actor,cid,expected,turn,fight);
  IF (SELECT count(*) FROM public.encounters WHERE id=enc AND campaign_id=cid AND status='active'
      AND entry_command_id=req AND origin->>'phase'='life' AND origin->>'location'='t10') <> 1
    OR (SELECT count(*) FROM public.campaign_scenes WHERE encounter_id=enc AND status='combat') <> 1
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='encounter_started') <> 1
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND data ? 'eveningRequestId') <> 1
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid) <> 65
    OR (SELECT (minute,location_key,phase) FROM public.campaigns WHERE id=cid) IS DISTINCT FROM (1085,'t10'::text,'life'::text)
    THEN RAISE EXCEPTION 'the turn and the fight did not commit together'; END IF;
  IF coalesce(current_setting('request.jwt.claim.sub',true),'') <> '' THEN
    RAISE EXCEPTION 'the owner claim outlived the call'; END IF;

  -- The same delivery again, and any evening turn, while it is running.
  SELECT count(*) INTO events FROM public.campaign_events WHERE campaign_id=cid;
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected,turn,fight);
    RAISE EXCEPTION 'second fight';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.read_evening(actor,cid);
    RAISE EXCEPTION 'evening open during a fight';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid) <> events
    OR (SELECT count(*) FROM public.encounters WHERE campaign_id=cid) <> 1
    THEN RAISE EXCEPTION 'repeat delivery had an effect'; END IF;

  -- End it through the ordinary receipt, then try to stage it again.
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  PERFORM public.save_encounter_state(jsonb_build_object('encounter_id',enc,'version',
    (SELECT version FROM public.encounters WHERE id=enc),'layout_version',manifest#>'{scene,layout,version}',
    'lifecycle_version',1,'round',1,'active_index',0,'order_ids',encounter->'order_ids','status','resolved',
    'combatants','[]'::jsonb,'events','[]'::jsonb,
    'player',jsonb_build_object('hp_current',40,'wound_state','none','mortal_save_failures',0),
    'completion',jsonb_build_object('summary','Out through the door.','data',jsonb_build_object(
      'encounterId',enc,'status','resolved','sceneResult',jsonb_build_object('version',1)))));
  PERFORM set_config('request.jwt.claim.sub','',true);
  expected := public.read_evening(actor,cid) - 'state' - 'requestId';
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected,turn,fight);
    RAISE EXCEPTION 'spent request reused';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  req := gen_random_uuid();
  BEGIN
    PERFORM public.commit_evening_fight(actor,cid,expected,turn || jsonb_build_object('requestId',req,
      'state',jsonb_build_object('tension',jsonb_build_object('stage','fight','fight',req))),fight);
    RAISE EXCEPTION 'the same scene fought twice';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  IF (SELECT count(*) FROM public.encounters WHERE campaign_id=cid) <> 1
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='encounter_ended') <> 1
    OR (SELECT status FROM public.campaign_scenes WHERE campaign_id=cid) <> 'resolved'
    OR (SELECT phase FROM public.campaigns WHERE id=cid) <> 'life'
    THEN RAISE EXCEPTION 'the ending was not singular'; END IF;
END $$;
ROLLBACK;
\echo 'ok evening fight'
