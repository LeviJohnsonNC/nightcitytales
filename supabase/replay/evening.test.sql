-- Run against the replay database with psql -v ON_ERROR_STOP=1.
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters(id,user_id,name,role,creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Evening test','tech','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
  ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000002','Evening test','life','p4',2,1400);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks) VALUES
  ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,75);

-- Force a failure at the final write, after money, clock and state changed.
ALTER TABLE public.campaign_events ADD CONSTRAINT test_ledger_failure
  CHECK (summary <> 'fail at receipt') NOT VALID;

CREATE FUNCTION pg_temp.refuse(actor uuid, expected jsonb, turn jsonb, reason text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM public.commit_evening(actor, '00000000-0000-0000-0000-000000000003', expected, turn);
  RAISE EXCEPTION 'unexpected commit for %', reason;
EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE <> reason THEN RAISE; END IF;
END;
$$;

SET LOCAL ROLE service_role;
DO $$
DECLARE
  owner_id uuid := '00000000-0000-0000-0000-000000000001';
  cid uuid := '00000000-0000-0000-0000-000000000003';
  turn jsonb := '{"requestId":"00000000-0000-0000-0000-000000000004",
    "state":{"note":"private"},"cost":10,"minutes":5,"summary":"A very public event.",
    "provenance":{"provenance":{"narrator":"life","prompt_version":"v1","model":"offline","served_model":null}}}';
  next_turn jsonb := turn || jsonb_build_object('requestId',gen_random_uuid(),'cost',0,'minutes',0,'state','{"visited":true}'::jsonb);
  first_read jsonb := public.read_evening(owner_id, cid);
  expected jsonb := first_read - 'state' - 'requestId';
  saved jsonb;
  delta jsonb;
  prompt uuid := gen_random_uuid();
BEGIN
  IF first_read IS DISTINCT FROM '{"day":2,"minute":1400,"cash":75,"location":"p4","seq":0,
    "state":null,"revision":0,"requestId":null}'::jsonb THEN
    RAISE EXCEPTION 'unexpected fresh evening: %', first_read;
  END IF;
  BEGIN
    PERFORM public.read_evening(gen_random_uuid(), cid);
    RAISE EXCEPTION 'read another user’s campaign';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  PERFORM pg_temp.refuse(gen_random_uuid(),expected,turn,'PT409');
  FOR delta IN SELECT value FROM jsonb_array_elements(
    '[{"location":"p3"},{"day":1},{"minute":1399},{"cash":80},{"seq":20},{"revision":1}]')
  LOOP
    PERFORM pg_temp.refuse(owner_id,expected || delta,turn,'PT409');
  END LOOP;
  UPDATE public.campaigns SET phase='hook' WHERE id=cid;
  PERFORM pg_temp.refuse(owner_id,expected,turn,'PT409');
  UPDATE public.campaigns SET phase='life' WHERE id=cid;
  INSERT INTO public.encounters(campaign_id,status) VALUES(cid,'active');
  PERFORM pg_temp.refuse(owner_id,expected,turn,'PT409');
  DELETE FROM public.encounters WHERE campaign_id=cid;

  PERFORM pg_temp.refuse(owner_id,expected,turn || '{"minutes":40}','PT409');
  PERFORM pg_temp.refuse(owner_id,expected,turn || '{"cost":76}','PT409');
  PERFORM pg_temp.refuse(owner_id,expected,turn || '{"cost":-1}','PT422');
  PERFORM pg_temp.refuse(owner_id,expected,turn || '{"minutes":-1}','PT422');
  PERFORM pg_temp.refuse(owner_id,expected,turn || '{"minutes":0.5}','22P02');
  PERFORM pg_temp.refuse(owner_id,expected,turn || '{"summary":"fail at receipt"}','23514');
  IF public.read_evening(owner_id,cid) IS DISTINCT FROM first_read THEN
    RAISE EXCEPTION 'failed receipt changed state, money, time or ledger';
  END IF;

  PERFORM public.commit_evening(owner_id,cid,expected,turn);
  saved := public.read_evening(owner_id,cid);
  IF saved - 'seq' IS DISTINCT FROM (first_read - 'seq') || jsonb_build_object(
       'revision',1,'state',turn->'state','cash',65,'minute',1405,'requestId',turn->'requestId')
    OR NOT EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='life_action'
      AND seq=(saved->>'seq')::bigint AND summary=turn->>'summary'
      AND data = turn->'provenance' || jsonb_build_object('eveningRequestId',turn->'requestId',
        'day',2,'at','p4','eveningRevision',1,'cost',10,'minutes',5))
    THEN RAISE EXCEPTION 'incorrect first snapshot or public receipt: %', saved; END IF;

  PERFORM pg_temp.refuse(owner_id,expected,turn,'PT409');
  PERFORM pg_temp.refuse(owner_id,expected,next_turn,'PT409');
  PERFORM public.commit_evening(owner_id,cid,saved - 'state' - 'requestId',next_turn);
  saved := public.read_evening(owner_id,cid);
  PERFORM pg_temp.refuse(owner_id,saved - 'state' - 'requestId',turn,'PT409');
  IF NOT (saved @> '{"revision":2,"minute":1405,"cash":65,"state":{"visited":true}}')
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid) <> 2 THEN
    RAISE EXCEPTION 'free turn, stale write or replay changed the ledger';
  END IF;

  UPDATE public.campaigns SET location_key='p6' WHERE id=cid;
  IF NOT (public.read_evening(owner_id,cid) @> '{"revision":0,"state":null,"location":"p6"}') THEN
    RAISE EXCEPTION 'state leaked into a different location';
  END IF;
  UPDATE public.campaigns SET location_key='p4',day=3,minute=60 WHERE id=cid;
  IF public.read_evening(owner_id,cid) IS DISTINCT FROM saved || '{"day":3,"minute":60}' THEN
    RAISE EXCEPTION 'next day lost the previous visit';
  END IF;

  -- Negotiation prompts stop blocking Life when the offer expires. A live
  -- replacement with a different key cannot revive a previous negotiation.
  INSERT INTO public.campaign_situations(campaign_id,situation_key,category,title,due_day)
    VALUES(cid,'offer','hook','A short window',4);
  INSERT INTO public.campaign_events(campaign_id,type,data)
    VALUES(cid,'check_prompt','{"skillId":"trading","dv":13,"negotiation":{"ask":"pay","situationKey":"offer"}}');
  BEGIN
    PERFORM public.read_evening(owner_id,cid);
    RAISE EXCEPTION 'live negotiation ignored';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  UPDATE public.campaigns SET day=4 WHERE id=cid;
  PERFORM public.read_evening(owner_id,cid);
  UPDATE public.campaign_situations SET status='expired' WHERE campaign_id=cid AND situation_key='offer';
  INSERT INTO public.campaign_situations(campaign_id,situation_key,category,title)
    VALUES(cid,'later','hook','Another offer');
  PERFORM public.read_evening(owner_id,cid);

  INSERT INTO public.campaign_events(campaign_id,id,type,data)
    VALUES(cid,prompt,'check_prompt','{"skillId":"stealth","dv":13}');
  INSERT INTO public.campaign_events(campaign_id,type,data)
    VALUES(cid,'skill_check','{"command":"dispatch","skill_id":"stealth"}');
  BEGIN
    PERFORM public.read_evening(owner_id,cid);
    RAISE EXCEPTION 'unresolved check allowed';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  INSERT INTO public.campaign_events(campaign_id,type,data)
    VALUES(cid,'skill_check',jsonb_build_object('prompt_event_id',prompt));
  PERFORM public.read_evening(owner_id,cid);
  -- The one-at-a-time prompts on older campaigns have no prompt_event_id link.
  INSERT INTO public.campaign_events(campaign_id,type,data) VALUES
    (cid,'check_prompt','{"skillId":"stealth","dv":13}'),
    (cid,'skill_check','{"skill_id":"stealth"}');
  PERFORM public.read_evening(owner_id,cid);
END;
$$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF has_function_privilege(role_name,'public.read_evening(uuid,uuid)','execute')
      OR has_function_privilege(role_name,'public.commit_evening(uuid,uuid,jsonb,jsonb)','execute')
      OR has_table_privilege(role_name,'public.campaign_evenings','insert,update,delete,truncate')
      THEN RAISE EXCEPTION 'unexpected RPC or write access for %', role_name; END IF;
  END LOOP;
  IF has_table_privilege('anon','public.campaign_evenings','select') OR
    (SELECT count(*) FROM public.campaign_evenings) <> 1 THEN RAISE EXCEPTION 'wrong read grants'; END IF;
  BEGIN
    INSERT INTO public.campaign_events(campaign_id,type,data)
      VALUES('00000000-0000-0000-0000-000000000003','life_action','{"eveningRequestId":"spoof"}');
    RAISE EXCEPTION 'forged receipt accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.campaign_events(campaign_id,type,data)
      VALUES('00000000-0000-0000-0000-000000000003','life_action','{"eveningRevision":1}');
    RAISE EXCEPTION 'forged revision accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  INSERT INTO public.campaign_events(campaign_id,type,summary)
    VALUES('00000000-0000-0000-0000-000000000003','life_action','Ordinary Life action');
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  IF EXISTS (SELECT FROM public.campaign_evenings) THEN RAISE EXCEPTION 'foreign row visible'; END IF;
END;
$$;
ROLLBACK;
