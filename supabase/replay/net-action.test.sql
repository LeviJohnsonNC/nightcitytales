-- Disposable test data only. Execute after the baseline + all migrations.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id,user_id,name,role,creation_method) VALUES
 ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','NET test','netrunner','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
 ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','NET test','job','c3',2,1430);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks)
 VALUES ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,425);
UPDATE public.campaigns SET current_mission_id='job-00000033' WHERE id='00000000-0000-0000-0000-000000000003';
INSERT INTO public.campaign_events(campaign_id,type,data) VALUES
('00000000-0000-0000-0000-000000000003','mission_started','{"missionId":"job-00000033"}');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
 cid uuid := '00000000-0000-0000-0000-000000000003';
 p jsonb := '{
 "campaign":"00000000-0000-0000-0000-000000000003","request":"00000000-0000-0000-0000-000000000004",
 "place":"c3","minute":1430,"before":40,"after":40,"moves":[],"summary":"Connect",
 "data":{"net":{"version":1,"day":2,"rank":4,"missionId":"job-00000033","hp":40,"prefix":0,"programs":[],"actions":["jack"],"ended":false}}}';
 first_seq bigint;
 second_seq bigint;
 old jsonb;
BEGIN
 IF has_function_privilege('anon','public.save_net_action(jsonb)','execute') THEN RAISE EXCEPTION 'anon access'; END IF;
 p := p || jsonb_build_object('seq',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid));
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000009',true);
 BEGIN
   PERFORM public.save_net_action(p);
   RAISE EXCEPTION 'wrong owner admitted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'campaign not found' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 first_seq := public.save_net_action(p);
 IF first_seq<=0 OR public.save_net_action(p)<>first_seq THEN RAISE EXCEPTION 'connect retry'; END IF;
 old := p || jsonb_build_object('request',gen_random_uuid());
 IF public.save_net_action(old)<>0 THEN RAISE EXCEPTION 'stale tab'; END IF;
 p := jsonb_set(old,'{data,net,actions}','["jack","pull"]') || jsonb_build_object('seq',first_seq,'after',34);
 p := jsonb_set(p,'{data,net,ended}','true');
 BEGIN
   PERFORM public.save_net_action(p || '{"moves":[{"job":{"missionId":"job-00000033","day":2,"taken":true}}]}');
   RAISE EXCEPTION 'unauthorized move admitted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'invalid NET job move' THEN RAISE; END IF;
 END;
 IF (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=cid)<>40 THEN RAISE EXCEPTION 'partial damage'; END IF;
 p := p || '{"moves":[{"job":{"missionId":"job-00000033","day":2,"alarm":1}}]}';
 second_seq := public.save_net_action(p);
 IF second_seq<=first_seq OR public.save_net_action(p)<>second_seq OR
    (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='job_moved')<>1 OR
    (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=cid)<>34 THEN RAISE EXCEPTION 'disconnect retry'; END IF;
 IF public.save_net_action(old || jsonb_build_object('seq',second_seq,'before',34,'after',34))<>0 THEN RAISE EXCEPTION 'reopened'; END IF;
END $$;
ROLLBACK;
