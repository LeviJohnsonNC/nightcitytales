BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id,user_id,name,role,creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Runner','solo','streetrat');
INSERT INTO public.character_stats(character_id,luck) VALUES ('00000000-0000-0000-0000-000000000002',5);
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,current_mission_id,location_key,day,minute) VALUES
  ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000002','Rendezvous','job','job-0000000f','office',1,1438);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks) VALUES
  ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,500);
INSERT INTO public.mission_progress(campaign_id,mission_id,current_beat_id,status)
  VALUES ('00000000-0000-0000-0000-000000000003','job-0000000f','climax','active');
INSERT INTO public.campaign_events(id,campaign_id,type,summary,data) VALUES
  ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003',
   'mission_started','Take the job','{"missionId":"job-0000000f"}');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  anchor text := 'adventure-v1:["00000000-0000-0000-0000-000000000003","job-0000000f","climax"]';
  base jsonb := jsonb_build_object('campaign_id',cid,'anchor',anchor,'started_id','00000000-0000-0000-0000-000000000004',
    'mission_id','job-0000000f','location','office');
  casing jsonb := base || '{"action":"case","expected_day":1,"expected_minute":1438,"day":2,"minute":3,
    "expected_luck":null,"summary":"15 vs DV13","roll":{"total":15,"dv":13,"success":true},
    "data":{"skill_id":"perception","success":true,"luck_spent":1,"officeCasingFor":"00000000-0000-0000-0000-000000000004"}}';
  meeting jsonb := base || jsonb_build_object('action','service','manifest',jsonb_build_object('version',1,'scene',
    jsonb_build_object('anchor',anchor,'locationKey','office','template','adventure-composition',
    'narration','Meet inside the service entrance','layout','{"arena":{"environment":{"extraction":{"meeting":"service"}}}}'::jsonb,
    'actors','[]'::jsonb)));
BEGIN
  IF has_function_privilege('anon','public.commit_office_rendezvous(jsonb)','execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',true);
  BEGIN
    PERFORM public.commit_office_rendezvous(casing);
    RAISE EXCEPTION 'foreign campaign accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'The extraction briefing has changed.' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

  BEGIN
    PERFORM public.commit_office_rendezvous(meeting);
    RAISE EXCEPTION 'service available before casing';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Case the service entrance successfully first.' THEN RAISE; END IF; END;

  PERFORM public.commit_office_rendezvous(casing);
  PERFORM public.commit_office_rendezvous(casing);
  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='skill_check') <> 1
    OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=cid) IS DISTINCT FROM 4
    OR (SELECT (day,minute) <> (2,3) FROM public.campaigns WHERE id=cid)
  THEN RAISE EXCEPTION 'retry changed the roll, Luck, or clock'; END IF;

  PERFORM public.commit_office_rendezvous(meeting);
  PERFORM public.commit_office_rendezvous(meeting);
  BEGIN
    PERFORM public.commit_office_rendezvous(meeting || '{"action":"work"}');
    RAISE EXCEPTION 'stale choice replaced meeting';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'The meeting point has already been agreed.' THEN RAISE; END IF; END;
  IF (SELECT count(*) FROM public.campaign_scenes WHERE campaign_id=cid AND status='ready') <> 1
    OR (SELECT count(*) FROM public.encounters WHERE campaign_id=cid) <> 0
  THEN RAISE EXCEPTION 'meeting retry duplicated the scene or began combat'; END IF;
END;
$$;
ROLLBACK;
