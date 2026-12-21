-- Run after migration replay alongside evening.test.sql.
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters(id,user_id,name,role,creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Recovery','tech','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
  ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000002','Recovery','life','t10',1,1080);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks) VALUES
  ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,75);

-- A failed ledger write must leave the retry available.
ALTER TABLE public.campaign_events ADD CONSTRAINT test_retry_failure
  CHECK (summary <> 'fail at receipt') NOT VALID;

SET LOCAL ROLE service_role;
DO $$
DECLARE
  actor uuid := '00000000-0000-0000-0000-000000000001';
  cid uuid := '00000000-0000-0000-0000-000000000003';
  req uuid := gen_random_uuid();
  turn jsonb := jsonb_build_object('requestId',req,'minutes',5,'cost',10,'summary','Local test','state','{}'::jsonb);
  initial jsonb := public.read_evening(actor,cid);
  expected jsonb := initial - 'state' - 'requestId';
  result jsonb;
  api text;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'evening_internal.retries'::regclass)
    THEN RAISE EXCEPTION 'retry markers require RLS'; END IF;
  FOREACH api IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_schema_privilege(api,'evening_internal','USAGE')
      OR has_table_privilege(api,'evening_internal.retries','SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      OR has_function_privilege(api,'public.recover_evening(uuid,uuid,uuid,integer)','EXECUTE')
      OR has_function_privilege(api,'public.commit_evening(uuid,uuid,jsonb,jsonb)','EXECUTE')
      OR has_function_privilege(api,'evening_internal.commit_evening(uuid,uuid,jsonb,jsonb)','EXECUTE')
      THEN RAISE EXCEPTION 'unexpected permissions for %',api; END IF;
  END LOOP;
  BEGIN
    PERFORM public.recover_evening(gen_random_uuid(),cid,req,0);
    RAISE EXCEPTION 'foreign recovery allowed';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  IF EXISTS (SELECT FROM evening_internal.retries) THEN RAISE EXCEPTION 'foreign marker'; END IF;

  result := public.recover_evening(actor,cid,req,0);
  IF result IS DISTINCT FROM jsonb_build_object('snapshot',initial,'saved',false,'retry',1)
     OR result IS DISTINCT FROM public.recover_evening(actor,cid,req,0)
     THEN RAISE EXCEPTION 'lost check'; END IF;
  result := public.recover_evening(actor,cid,req,1);
  IF result->>'retry' IS DISTINCT FROM '2'
     OR result IS DISTINCT FROM public.recover_evening(actor,cid,req,0)
     THEN RAISE EXCEPTION 'old recovery'; END IF;
  FOR i IN 0..1 LOOP
    BEGIN
      PERFORM public.commit_evening(actor,cid,expected,turn || jsonb_build_object('attempt',i));
      RAISE EXCEPTION 'late write';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  END LOOP;
  BEGIN
    PERFORM public.commit_evening(actor,cid,expected,turn || '{"attempt":2,"summary":"fail at receipt"}');
    RAISE EXCEPTION 'fault injection missed';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF initial IS DISTINCT FROM public.read_evening(actor,cid) OR
    (SELECT attempt FROM evening_internal.retries WHERE campaign_id=cid AND request_id=req) IS DISTINCT FROM 2
    THEN RAISE EXCEPTION 'recovery or rollback changed game or retry'; END IF;
  PERFORM public.commit_evening(actor,cid,expected,turn || '{"attempt":2}');
  IF EXISTS (SELECT FROM evening_internal.retries) THEN RAISE EXCEPTION 'receipt must replace marker'; END IF;
  result := public.recover_evening(actor,cid,req,0);
  IF (result @> '{"saved":true,"retry":null,"snapshot":{"cash":65,"minute":1085,"revision":1}}') IS NOT TRUE
    THEN RAISE EXCEPTION 'wrong first receipt'; END IF;
  -- An old client can still submit a new turn without an attempt.
  PERFORM public.commit_evening(actor,cid,(result->'snapshot') - 'state' - 'requestId',
    turn || jsonb_build_object('requestId',gen_random_uuid(),'cost',0,'minutes',0));
  result := public.recover_evening(actor,cid,req,2);
  IF (result @> '{"saved":true,"retry":null,"snapshot":{"cash":65,"minute":1085,"revision":2}}') IS NOT TRUE
    THEN RAISE EXCEPTION 'missed earlier receipt'; END IF;
  BEGIN
    PERFORM public.commit_evening(actor,cid,(result->'snapshot') - 'state' - 'requestId',turn);
    RAISE EXCEPTION 'charged an old request';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid) <> 2
    OR EXISTS (SELECT FROM evening_internal.retries WHERE campaign_id=cid)
    THEN RAISE EXCEPTION 'replay changed receipts or left a retry'; END IF;
END;
$$;
ROLLBACK;
