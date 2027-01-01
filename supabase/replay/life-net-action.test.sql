-- Run on the disposable replay database only.
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters(id,user_id,name,role,creation_method)
VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Stadium','netrunner','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute)
VALUES ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Stadium','life','x3',2,1080);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks)
VALUES ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,425);
INSERT INTO public.campaign_inventory(campaign_id,item_id)
VALUES ('00000000-0000-0000-0000-000000000003','cyberdeck'),('00000000-0000-0000-0000-000000000003','virtuality_goggles');

CREATE FUNCTION pg_temp.reject_net_test() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.summary='inject failure' THEN RAISE EXCEPTION 'test failure'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fail_net_test BEFORE INSERT ON public.campaign_events FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_net_test();

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  first_payload jsonb := '{
    "campaign":"00000000-0000-0000-0000-000000000003","request":"00000000-0000-0000-0000-000000000004",
    "phase":"life","place":"x3","minute":1080,"before":40,"after":40,"summary":"Connected","seq":0,"seen":0,
    "data":{"net":{"version":2,"place":"x3","device":"south_gate","day":2,"rank":4,"hp":40,"programs":[],"actions":["jack"],"ended":false,"crossed":false}}}';
  p jsonb := first_payload;
  prior bigint;
  saved bigint;
  move text;
BEGIN
  IF has_function_privilege('anon','public.save_life_net_action(jsonb)','execute') OR
    NOT has_function_privilege('authenticated','public.save_life_net_action(jsonb)','execute')
    THEN RAISE EXCEPTION 'wrong grants'; END IF;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000009',true);
  BEGIN
    PERFORM public.save_life_net_action(p);
    RAISE EXCEPTION 'wrong owner admitted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'campaign not found' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  IF public.save_life_net_action(p) <> 0 THEN RAISE EXCEPTION 'no plugs'; END IF;
  INSERT INTO public.campaign_cyberware(campaign_id,item_id,installed_day) VALUES (cid,'interface_plugs',1);
  IF public.save_life_net_action(p || '{"place":"b9"}') <> 0 OR
     public.save_life_net_action(p || '{"phase":"job"}') <> 0 OR
     public.save_life_net_action(p || '{"minute":1081}') <> 0 OR
     public.save_life_net_action(p || '{"after":41}') <> 0
    THEN RAISE EXCEPTION 'stale campaign accepted'; END IF;
  -- A new Life check can leave the place, clock, HP and NET sequence unchanged.
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
    VALUES (cid,'check_prompt','Pending check','{}');
  IF public.save_life_net_action(p)<>0 THEN RAISE EXCEPTION 'entered behind a pending check'; END IF;
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
    VALUES (cid,'check_retracted','Withdrawn','{}') RETURNING seq INTO prior;
  first_payload:=first_payload || jsonb_build_object('seen',prior);
  p:=first_payload;
  IF public.save_life_net_action(p-'seen')<>0 THEN RAISE EXCEPTION 'missing scene version'; END IF;
  saved:=public.save_life_net_action(p);
  IF saved<=0 OR public.save_life_net_action(p)<>saved THEN RAISE EXCEPTION 'retry failed'; END IF;
  IF public.save_life_net_action(p || jsonb_build_object('request',gen_random_uuid())) <> 0
    THEN RAISE EXCEPTION 'second tab admitted'; END IF;
  IF public.save_life_net_action(jsonb_set(p,'{data,net,rank}','6')) <> 0
    THEN RAISE EXCEPTION 'request collision'; END IF;
  FOREACH move IN ARRAY ARRAY['backdoor','control','open','descend','pull'] LOOP
    prior := saved;
    p:=jsonb_set(p,'{data,net,actions}',(p#>'{data,net,actions}') || to_jsonb(move))
      || jsonb_build_object('request',gen_random_uuid(),'seq',prior);
    IF move='pull' THEN
      p:=jsonb_set(p,'{data,net,ended}','true') || '{"after":33}';
    END IF;
    IF public.save_life_net_action(jsonb_set(p,'{data,net,rank}','6')) <> 0 OR
       public.save_life_net_action(jsonb_set(p,'{data,net,actions}','["jack","control","control"]')) <> 0
      THEN RAISE EXCEPTION 'history changed'; END IF;
    IF move='pull' THEN
      BEGIN
        PERFORM public.save_life_net_action(p || '{"summary":"inject failure"}');
        RAISE EXCEPTION 'expected failed insert';
      EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'test failure' THEN RAISE; END IF;
      END;
      IF (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=cid)<>40 THEN RAISE EXCEPTION 'partial damage'; END IF;
    END IF;
    saved:=public.save_life_net_action(p);
    IF saved<=prior OR public.save_life_net_action(p)<>saved THEN RAISE EXCEPTION 'retry after %', move; END IF;
  END LOOP;
  IF (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=cid)<>33 THEN RAISE EXCEPTION 'damage'; END IF;
  p:=jsonb_set(p,'{data,net,crossed}','true') || jsonb_build_object('seq',saved,'request',gen_random_uuid(),'before',33);
  prior := saved;
  saved:=public.save_life_net_action(p);
  IF saved<=prior OR public.save_life_net_action(p)<>saved OR
    public.save_life_net_action(p || jsonb_build_object('seq',saved,'request',gen_random_uuid()))<>0
    THEN RAISE EXCEPTION 'cross twice'; END IF;
  p:=jsonb_set(first_payload,'{data,net,hp}','33') || jsonb_build_object('seq',saved,'request',gen_random_uuid(),'before',33,'after',33);
  IF public.save_life_net_action(p)<>0 THEN RAISE EXCEPTION 'second connection today'; END IF;
  UPDATE public.campaigns SET day=3 WHERE id=cid;
  IF public.save_life_net_action(jsonb_set(p,'{data,net,day}','3'))<=saved THEN RAISE EXCEPTION 'new day'; END IF;
  IF EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type NOT IN ('life_net_action','check_prompt','check_retracted')) OR
    (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='life_net_action') <> 8
    THEN RAISE EXCEPTION 'wrong receipts'; END IF;
END $$;
ROLLBACK;
