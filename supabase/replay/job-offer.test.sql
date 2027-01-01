-- Disposable test data only. Execute after the baseline + all migrations.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id,user_id,name,role,creation_method) VALUES
 ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Offer test','netrunner','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
 ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Offer test','hook','c3',2,1430);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks)
 VALUES ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,425);
INSERT INTO public.campaign_situations(campaign_id,situation_key,category,title,due_day,data)
VALUES('00000000-0000-0000-0000-000000000003','h','hook','Example offer',4,
  '{"missionId":"story","payout":800,"asked":[],"learned":[],"brokerKey":"b","brokerName":"B"}');
INSERT INTO public.campaign_events(campaign_id,type,summary,data)
VALUES('00000000-0000-0000-0000-000000000003','hook_offered','Offer','{"missionId":"story","situationKey":"h"}');
INSERT INTO public.campaign_npcs(id,campaign_id,npc_id,name,disposition)
VALUES('00000000-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000003','b','B',1);
INSERT INTO public.character_stats(character_id,luck) VALUES ('00000000-0000-0000-0000-000000000002',5);
UPDATE public.campaign_vitals SET luck_current=5 WHERE campaign_id='00000000-0000-0000-0000-000000000003';
INSERT INTO public.campaign_flags(campaign_id,flag,value) VALUES
 ('00000000-0000-0000-0000-000000000003','home_ready','{"id":"role","on":null}');

-- Fail on the last row, after the vitals write, to test transaction rollback.
CREATE FUNCTION pg_temp.fail_job_save() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.summary='forced interruption' THEN RAISE EXCEPTION 'test interruption'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER test_interruption BEFORE INSERT ON public.campaign_events
 FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_job_save();

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  p jsonb := '{"campaign":"00000000-0000-0000-0000-000000000003","key":"h","mission":"story","payout":800,
    "minute":1430,"day":2,"asked":[],"learned":[]}';
  yes jsonb := '{"kind":"accept","brokerKey":"b","brokerName":"B","luck":5,"ready":"role","summary":"Agreed",
    "runtime":{"mission_id":"story","status":"active","current_beat_id":"open","completed_beats":[],"objectives":[],"branch_choices":{}},
    "opening":{"type":"story_moved","summary":"First","data":{"story":{"missionId":"story","day":3,"hinted":["a"]}}},
    "preparation":[{"summary":"Prepared","data":{"card":"made_calls"}}]}';
  ask jsonb := '{"kind":"ask","prompt":{"type":"check_prompt","summary":"Ask","data":{"negotiation":{"ask":"risk","situationKey":"h"}}}}';
  roll jsonb := '{"kind":"revise","summary":"Heard","success":true,"expected_luck":5,
    "check":{"type":"skill_check","campaign_id":"00000000-0000-0000-0000-000000000003","summary":"Check","roll":{"total":16},"data":{"luck_spent":2}},
    "terms":{"payout":800,"asked":["risk"],"learned":["risk"]},"until":{"day":3,"minute":35},"morning":{"summary":"Day 3","data":{"day":3}}}';
  pid uuid;
  old jsonb;
BEGIN
  IF has_function_privilege('anon','public.save_job_offer(jsonb)','execute') OR
     NOT has_function_privilege('authenticated','public.save_job_offer(jsonb)','execute') OR
     (SELECT prosecdef FROM pg_proc WHERE oid='public.save_job_offer(jsonb)'::regprocedure)
     THEN RAISE EXCEPTION 'bad permissions'; END IF;
  SELECT p || jsonb_build_object('seen',max(seq)) INTO p FROM public.campaign_events WHERE campaign_id=cid;
  BEGIN
    PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000010',true);
    PERFORM public.save_job_offer(p || ask);
    RAISE EXCEPTION 'another owner got in';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'campaign not found' THEN RAISE; END IF; END;

  -- The same transaction must cover passing, expiry, and both kinds of quote.
  BEGIN
    UPDATE public.campaign_situations SET due_day=2 WHERE campaign_id=cid;
    IF public.save_job_offer(p || yes) THEN RAISE EXCEPTION 'accepted expired offer'; END IF;
    IF (SELECT phase FROM public.campaigns WHERE id=cid)<>'life'
       THEN RAISE EXCEPTION 'expired offer was still live'; END IF;
    RAISE EXCEPTION 'rollback expired';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'rollback expired' THEN RAISE; END IF; END;
  BEGIN
    UPDATE public.campaign_situations SET due_day=NULL WHERE campaign_id=cid;
    IF NOT public.save_job_offer(p || '{"kind":"decline","reason":"Busy.","remember":false,
       "person":{"id":"00000000-0000-0000-0000-000000000008","key":"b","before":1,"after":0}}') THEN RAISE EXCEPTION 'refusal failed'; END IF;
    IF (SELECT disposition FROM public.campaign_npcs WHERE campaign_id=cid)<>0 OR
       (SELECT phase FROM public.campaigns WHERE id=cid)<>'life' OR
       EXISTS (SELECT FROM public.campaign_flags WHERE campaign_id=cid AND flag='declined_gigs')
      THEN RAISE EXCEPTION 'personal refusal lost'; END IF;
    RAISE EXCEPTION 'rollback declined';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'rollback declined' THEN RAISE; END IF; END;
  BEGIN
    IF NOT public.save_job_offer(p || '{"kind":"decline","reason":"Busy.","remember":true}') THEN RAISE EXCEPTION 'refusal failed'; END IF;
    IF NOT EXISTS(SELECT FROM public.campaign_flags WHERE campaign_id=cid AND flag='declined_gigs'
          AND value#>>'{0,title}'='Example offer') OR public.save_job_offer(p || yes)
      THEN RAISE EXCEPTION 'refusal lost'; END IF;
    RAISE EXCEPTION 'rollback declined';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'rollback declined' THEN RAISE; END IF; END;

  BEGIN
    UPDATE public.campaign_situations SET data=data ||
      '{"brokerKey":"old","brokerName":"Credit","brokerLine":"Source"}' WHERE campaign_id=cid;
    IF NOT public.save_job_offer(p || jsonb_set(yes,'{opening,data,story,day}','2') || '{"credit":{"key":"old","name":"Credit","standing":"Source"}}')
       THEN RAISE EXCEPTION 'legacy credit refused'; END IF;
    IF NOT EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='mission_started'
         AND data->>'brokerKey'='b' AND data->>'brokerName'='B')
      THEN RAISE EXCEPTION 'legacy credit lost'; END IF;
    RAISE EXCEPTION 'rollback credit';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'rollback credit' THEN RAISE; END IF; END;

  IF NOT public.save_job_offer(p || ask) OR public.save_job_offer(p || ask)
    THEN RAISE EXCEPTION 'double question'; END IF;
  SELECT id INTO pid FROM public.campaign_events WHERE type='check_prompt' AND campaign_id=cid;
  BEGIN
    PERFORM public.save_job_offer(p || yes);
    RAISE EXCEPTION 'pending question skipped';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Finish or take back the question first.' THEN RAISE; END IF; END;
  IF NOT public.save_job_offer(p || jsonb_build_object('kind','retract','id',pid))
    OR public.save_job_offer(p || jsonb_set(roll,'{check,data,prompt_event_id}',to_jsonb(pid)))
    OR NOT public.save_job_offer(p || ask)
    THEN RAISE EXCEPTION 'correction failed'; END IF;
  SELECT id INTO pid FROM public.campaign_events WHERE type='check_prompt' AND campaign_id=cid ORDER BY seq DESC LIMIT 1;
  roll:=jsonb_set(roll,'{check,data,prompt_event_id}',to_jsonb(pid));
  BEGIN
    PERFORM public.save_job_offer(p || roll || '{"summary":"forced interruption"}');
    RAISE EXCEPTION 'missing interruption';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'test interruption' THEN RAISE; END IF; END;
  IF (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=cid)<>5 OR
    (SELECT day FROM public.campaigns WHERE id=cid)<>2 OR
    EXISTS(SELECT FROM public.campaign_events WHERE type='skill_check' AND campaign_id=cid) THEN RAISE EXCEPTION 'partial revision'; END IF;
  IF NOT public.save_job_offer(p || roll) THEN RAISE EXCEPTION 'revision rollback failed'; END IF;
  IF (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=cid)<>3 OR
     (SELECT day FROM public.campaigns WHERE id=cid)<>3 OR
     (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='day_began')<>1
     THEN RAISE EXCEPTION 'roll cost lost'; END IF;
  old:=p || '{"day":3,"minute":35}';
  BEGIN
    PERFORM public.save_job_offer(old || yes);
    RAISE EXCEPTION 'stale terms accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'The offer changed. Review the current terms.' THEN RAISE; END IF; END;
  p:=old || '{"asked":["risk"],"learned":["risk"]}';
  BEGIN
    PERFORM public.save_job_offer(p || yes || '{"brokerKey":"another"}');
    RAISE EXCEPTION 'changed broker accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'invalid job opening' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.save_job_offer(p || yes || '{"luck":8}');
    RAISE EXCEPTION 'invalid luck accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'invalid job opening' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.save_job_offer(p || jsonb_set(yes,'{preparation,0,summary}','"forced interruption"'));
    RAISE EXCEPTION 'missing start interruption';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'test interruption' THEN RAISE; END IF; END;
  IF EXISTS(SELECT FROM public.mission_progress WHERE campaign_id=cid) OR
     EXISTS(SELECT FROM public.campaign_events WHERE type='mission_started' AND campaign_id=cid) OR
     (SELECT phase FROM public.campaigns WHERE id=cid)<>'hook' OR
     (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=cid)<>3 OR
     (SELECT value->>'on' FROM public.campaign_flags WHERE campaign_id=cid AND flag='home_ready') IS NOT NULL
     THEN RAISE EXCEPTION 'partial acceptance'; END IF;
  IF NOT public.save_job_offer(p || yes) OR public.save_job_offer(p || yes)
    THEN RAISE EXCEPTION 'duplicate acceptance'; END IF;
  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='mission_started'
      AND data->>'openingCash'='425' AND data->'learned'='["risk"]')<>1 OR
     (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='story_moved')<>1 OR
     (SELECT value->>'jobsTaken' FROM public.campaign_flags WHERE campaign_id=cid AND flag='campaign_tally') IS DISTINCT FROM '1' OR
     (SELECT value->>'on' FROM public.campaign_flags WHERE campaign_id=cid AND flag='home_ready') IS DISTINCT FROM 'story' OR
     (SELECT phase FROM public.campaigns WHERE id=cid)<>'job'
     THEN RAISE EXCEPTION 'incomplete start'; END IF;
END $$;

-- Follow that accepted story through payment and back into Life. A late
-- ledger failure must roll back the new contact with the cash. Replaying
-- with a different plan must return the actual first receipt unchanged.
DO $return_to_life$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  start_id uuid;
  plan jsonb;
  saved jsonb;
  replayed jsonb;
  receipt jsonb := '{
    "missionId":"story","day":3,"brokerKey":"b","brokerName":"B",
    "payment":{"agreed":800,"paid":800},
    "people":[{"key":"crew","name":"Ari","before":null,"after":1}],
    "jobAfter":{
      "contacts":[{"key":"crew","name":"Ari","fact":"You brought back the van.",
                   "cost":"Ari had to work late.","call":"Where did you park?"}],
      "places":[{"at":"c3","sight":"There is new paint on the loading bay."}]
    }
  }';
BEGIN
  SELECT id INTO STRICT start_id FROM public.campaign_events
    WHERE campaign_id=cid AND type='mission_started';
  plan := jsonb_build_object(
    'campaign_id',cid, 'job_event_id',start_id, 'mission_id','story',
    'summary','Paid in full.', 'receipt',receipt, 'payment',receipt->'payment',
    'npcs','[{"npc_key":"crew","name":"Ari","disposition":1}]'::jsonb,
    'completion','{"summary":"Back by dawn.","beat_id":"close","data":{"missionId":"story"}}'::jsonb,
    'tally','{"jobsTaken":1,"jobsFinished":1}'::jsonb
  );

  BEGIN
    PERFORM public.settle_job(plan || '{"summary":"forced interruption"}');
    RAISE EXCEPTION 'settlement interruption missing';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'test interruption' THEN RAISE; END IF;
  END;
  IF (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid) IS DISTINCT FROM 425
    OR EXISTS (SELECT FROM public.campaign_npcs WHERE campaign_id=cid AND npc_id='crew')
    OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type IN ('mission_completed','job_settled'))
    OR (SELECT phase FROM public.campaigns WHERE id=cid) IS DISTINCT FROM 'job'
    THEN RAISE EXCEPTION 'partial effects after interrupted settlement'; END IF;

  saved := public.settle_job(plan);
  replayed := public.settle_job(plan || '{
    "receipt":{},"payment":{"agreed":800,"paid":400},
    "npcs":[{"npc_key":"crew","name":"Ari","disposition":-2}]
  }');
  IF saved->'already_settled' IS DISTINCT FROM 'false'::jsonb
    OR replayed->'already_settled' IS DISTINCT FROM 'true'::jsonb
    OR replayed->'event_id' IS DISTINCT FROM saved->'event_id'
    OR saved->'receipt' IS DISTINCT FROM receipt OR replayed->'receipt' IS DISTINCT FROM receipt
    THEN RAISE EXCEPTION 'a replay changed the consequences'; END IF;

  PERFORM public.close_aftermath(jsonb_build_object('campaign_id',cid,'luck_current',5));
  PERFORM public.close_aftermath(jsonb_build_object('campaign_id',cid,'luck_current',5));
  IF NOT EXISTS (SELECT FROM public.campaigns WHERE id=cid AND phase='life' AND current_mission_id IS NULL)
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid) IS DISTINCT FROM 1225
    OR (SELECT disposition FROM public.campaign_npcs WHERE campaign_id=cid AND npc_id='crew') IS DISTINCT FROM 1
    OR (SELECT data FROM public.campaign_events WHERE campaign_id=cid AND type='job_settled') IS DISTINCT FROM receipt
    THEN RAISE EXCEPTION 'missing or repeated payment, contact or receipt back in Life'; END IF;
END $return_to_life$;

ROLLBACK;
