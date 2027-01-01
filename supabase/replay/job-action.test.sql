-- Disposable test data only. Execute after the baseline + all migrations.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id,user_id,name,role,creation_method) VALUES
 ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Job test','netrunner','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
 ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Job test','job','c3',2,1430);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks)
 VALUES ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,425);
UPDATE public.campaigns SET current_mission_id='job-00000033' WHERE id='00000000-0000-0000-0000-000000000003';
INSERT INTO public.campaign_events(campaign_id,type,data) VALUES
('00000000-0000-0000-0000-000000000003','mission_started','{"missionId":"job-00000033"}');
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
-- Save a crossing and its clock together. The second tab might be going
-- somewhere different, even when both started on the same decision.
DO $trip$
DECLARE
 c uuid := '00000000-0000-0000-0000-000000000003';
 s bigint;
 p jsonb := '{"kind":"trip","campaign":"00000000-0000-0000-0000-000000000003","mission":"job-00000033",
   "place":"c3","day":2,"minute":1430,"request":"trip-1","known":["d4"],"input":"Go there",
   "trip":{"type":"travelled","summary":"Trip","data":{"from":"c3","to":"d4","minutes":25}},
   "after":{"day":3,"minute":15,"place":"d4"}}';
BEGIN
 SELECT max(seq) INTO s FROM public.campaign_events WHERE campaign_id=c;
 p := p || jsonb_build_object('seq',s,'seen',s);
 BEGIN
   PERFORM public.save_job_action(jsonb_set(p,'{trip,summary}','"forced interruption"'));
   RAISE EXCEPTION 'trip did not interrupt';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'test interruption' THEN RAISE; END IF;
 END;
 IF NOT EXISTS(SELECT FROM public.campaigns WHERE id=c AND location_key='c3' AND day=2 AND minute=1430 AND known_places='[]')
   OR EXISTS(SELECT FROM public.campaign_events WHERE campaign_id=c AND seq>s)
   THEN RAISE EXCEPTION 'half a trip saved'; END IF;
 BEGIN
   PERFORM public.save_job_action(jsonb_set(p,'{trip,data,minutes}','26'));
   RAISE EXCEPTION 'receipt disagrees with arrival';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'trip changed' THEN RAISE; END IF;
 END;
 BEGIN
   IF public.save_job_action(p)<=s THEN RAISE EXCEPTION 'missing trip'; END IF;
   IF public.save_job_action(p)<>0 THEN RAISE EXCEPTION 'trip retry'; END IF;
   BEGIN
     PERFORM public.save_job_action(p || '{"request":"trip-2"}');
     RAISE EXCEPTION 'stale trip accepted';
   EXCEPTION WHEN raise_exception THEN
     IF SQLERRM<>'job changed, refresh before continuing' THEN RAISE; END IF;
   END;
   IF NOT EXISTS(SELECT FROM public.campaigns WHERE id=c AND location_key='d4' AND day=3 AND minute=15 AND known_places='["d4"]')
     OR (SELECT array_agg(type ORDER BY seq) FROM public.campaign_events WHERE campaign_id=c AND seq>s)
        IS DISTINCT FROM ARRAY['player_input','travelled'] THEN RAISE EXCEPTION 'wrong arrival'; END IF;
   RAISE EXCEPTION 'direct trip complete';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'direct trip complete' THEN RAISE; END IF;
 END;
 BEGIN
   p := (p - 'input') || jsonb_build_object('fromScene',jsonb_build_object('request','trip-1','seq',s));
   BEGIN
     PERFORM public.save_job_action(p);
     RAISE EXCEPTION 'missing scene permitted';
   EXCEPTION WHEN raise_exception THEN
     IF SQLERRM<>'departure scene changed' THEN RAISE; END IF;
   END;
   INSERT INTO public.campaign_events(campaign_id,type,data) VALUES(c,'life_narration','{"jobRequest":"trip-1"}');
   BEGIN
     INSERT INTO public.campaign_events(campaign_id,type,data) VALUES(c,'check_prompt','{}');
     PERFORM public.save_job_action(p);
     RAISE EXCEPTION 'travel overwrote a check';
   EXCEPTION WHEN raise_exception THEN
     IF SQLERRM<>'job changed, refresh before continuing' THEN RAISE; END IF;
   END;
   IF public.save_job_action(p)<=s THEN RAISE EXCEPTION 'missing typed trip'; END IF;
   IF public.save_job_action(p)<>0 THEN RAISE EXCEPTION 'typed trip retry'; END IF;
   IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id=c AND seq>s)<>2
     THEN RAISE EXCEPTION 'wrong typed trip event count'; END IF;
   RAISE EXCEPTION 'typed trip complete';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'typed trip complete' THEN RAISE; END IF;
 END;
END $trip$;

-- A paid standoff, then a real fight that crosses midnight. Roll the
-- subtransaction back before using the same campaign for checks and sales.
DO $fight$
DECLARE
 c uuid := '00000000-0000-0000-0000-000000000003';
 r public.campaign_events%ROWTYPE;
 p jsonb := '{"kind":"fight","campaign":"00000000-0000-0000-0000-000000000003",
 "mission":"job-00000033","place":"c3","day":2,"minute":1430,"expected_cash":425,"expected_hp":40,
 "after":{"day":2,"minute":1435,"place":"c3"},"adjustment":-25,"actions":[],
 "source":"00000000-0000-0000-0000-000000000040",
 "resolution":{"type":"life_fight_settled","summary":"Safe.","data":{"day":2,"report":"Let go.",
  "encounterId":"standoff-00000000-0000-0000-0000-000000000040","fightCash":{"spent":25,"earned":0}}}}';
BEGIN
 BEGIN
  INSERT INTO public.campaign_events(campaign_id,id,type,data)
    VALUES(c,(p->>'source')::uuid,'life_narration','{"gm_notes":{"fight":{}}}') RETURNING * INTO r;
  p := p||jsonb_build_object('seq',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=c AND type='mission_started'),'seen',r.seq);
  BEGIN
    PERFORM public.save_job_action(p||'{"expected_cash":426}');
    RAISE EXCEPTION 'changed balance was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'invalid fight cost or changed vitals' THEN RAISE; END IF;
  END;
  IF public.save_job_action(p)<=0 THEN RAISE EXCEPTION 'first standoff returned no seq'; END IF;
  IF public.save_job_action(p)<>0 THEN RAISE EXCEPTION 'duplicate standoff returned a new seq'; END IF;
  IF (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=c)<>400
   THEN RAISE EXCEPTION 'standoff paid twice or not at all'; END IF;
  UPDATE public.campaign_vitals SET hp_current=10,wound_state='serious' WHERE campaign_id=c;
  INSERT INTO public.campaign_events(campaign_id,id,type,data) VALUES
   (c,'00000000-0000-0000-0000-000000000041','life_narration','{"gm_notes":{"fight":{}}}');
  INSERT INTO public.campaign_events(campaign_id,type,data) VALUES(c,'encounter_ended',
   '{"encounterId":"00000000-0000-0000-0000-000000000043","origin":{"source":{"manifest":{"scene":{"anchor":"life-fight:00000000-0000-0000-0000-000000000041"}}}}}') RETURNING * INTO r;
  p:=p || jsonb_build_object('seen',r.seq) || '{
   "source":"00000000-0000-0000-0000-000000000041","expected_cash":400,"expected_hp":10,"minute":1435,
   "resolution":{"type":"life_fight_settled","summary":"Clear.","data":{"day":2,"report":"Went quiet.",
   "encounterId":"00000000-0000-0000-0000-000000000043","fightCash":{"earned":60,"spent":0}}},
   "adjustment":60, "recovered":{"hp_current":15,"wound_state":"serious","mortal_save_failures":0},
   "actions":[{"type":"life_action","summary":"Parts","data":{"amount":10,"card":"for_parts"}},
   {"type":"life_action","summary":"Reward","data":{"amount":50,"card":"reward_money"}}],
   "move":{"type":"job_moved","summary":"Noise","data":{"job":{"alarm":2,"day":2,"missionId":"job-00000033"}}},
   "after":{"day":3,"minute":5,"place":"g6"},"morning":{"type":"day_began","summary":"Day 3","data":{"day":3}}}';
  BEGIN
    PERFORM public.save_job_action(jsonb_set(p,'{resolution,data,encounterId}','"00000000-0000-0000-0000-000000000044"'));
    RAISE EXCEPTION 'wrong encounter admitted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'fight not over' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.save_job_action(jsonb_set(p,'{morning,summary}','"forced interruption"'));
    RAISE EXCEPTION 'trigger did not interrupt';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'test interruption' THEN RAISE; END IF;
  END;
  IF NOT EXISTS(SELECT FROM public.campaigns WHERE id=c AND day=2 AND minute=1435 AND location_key='c3')
    OR NOT EXISTS(SELECT FROM public.campaign_vitals WHERE campaign_id=c AND hp_current=10 AND eurobucks=400)
    OR EXISTS(SELECT FROM public.campaign_events WHERE campaign_id=c AND seq>r.seq)
    THEN RAISE EXCEPTION 'half a fight saved'; END IF;
  IF public.save_job_action(p)<=0 OR public.save_job_action(p)<>0 THEN RAISE EXCEPTION 'fight replay'; END IF;
  IF NOT EXISTS(SELECT FROM public.campaign_vitals WHERE campaign_id=c AND hp_current=15 AND eurobucks=460)
    OR NOT EXISTS(SELECT FROM public.campaigns WHERE id=c AND day=3 AND minute=5 AND location_key='g6')
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=c AND seq>r.seq)<>5
    THEN RAISE EXCEPTION 'wrong final fight result'; END IF;
  RAISE EXCEPTION 'fixture complete';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM<>'fixture complete' THEN RAISE; END IF;
 END;
END $fight$;

DO $$
DECLARE
 cid uuid := '00000000-0000-0000-0000-000000000003';
 p jsonb := '{"campaign":"00000000-0000-0000-0000-000000000003","mission":"job-00000033",
              "place":"c3","day":2,"minute":1430,"expected_cash":425,"expected_luck":5}';
 offer jsonb := '{"kind":"scene","request":"turn-1","scene":{"type":"life_narration","summary":"A choice.","data":{}},
     "prompt":{"id":"00000000-0000-0000-0000-000000000004","type":"check_prompt","data":{"skillId":"stealth"}}}';
 die jsonb := '{"kind":"check","ready":"role",
  "check":{"type":"skill_check","roll":{"total":12},"data":{"skill_id":"stealth","luck_spent":2,"prompt_event_id":"00000000-0000-0000-0000-000000000004"}},
  "move":{"type":"job_moved","summary":"It worked.","data":{"job":{"day":2,"missionId":"job-00000033","taken":true}}}}';
 sale jsonb := '{"kind":"scene","request":"turn-2","scene":{"type":"life_narration","summary":"Sold.","data":{}},
  "cash":150,"receipt":"Sold the item.","move":{"type":"job_moved","summary":"Sold.","data":{"job":{"day":2,"missionId":"job-00000033","ended":"sold"}}}}';
 cancel jsonb := '{"kind":"retract","retract":"00000000-0000-0000-0000-000000000004"}';
 seq1 bigint;
 seq2 bigint;
BEGIN
 IF has_function_privilege('anon','public.save_job_action(jsonb)','execute') OR
    NOT has_function_privilege('authenticated','public.save_job_action(jsonb)','execute') OR
    (SELECT prosecdef FROM pg_proc WHERE oid='public.save_job_action(jsonb)'::regprocedure)
    THEN RAISE EXCEPTION 'access grants'; END IF;
 SELECT max(seq) INTO seq1 FROM public.campaign_events WHERE campaign_id=cid;
 p := p || jsonb_build_object('seq',seq1,'seen',seq1);
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000009',true);
 BEGIN
   PERFORM public.save_job_action(p || offer);
   RAISE EXCEPTION 'wrong owner admitted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'campaign not found' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 IF public.save_job_action(p || offer)<>seq1 OR public.save_job_action(p || offer)<>0 THEN RAISE EXCEPTION 'scene retry'; END IF;
 p := p || jsonb_build_object('seen',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid));
 BEGIN
   PERFORM public.save_job_action(p || die || '{"expected_luck":3}');
   RAISE EXCEPTION 'stale luck admitted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'invalid roll or changed Luck' THEN RAISE; END IF;
 END;
 BEGIN
   PERFORM public.save_job_action(p || jsonb_set(die,'{move,summary}','"forced interruption"'));
   RAISE EXCEPTION 'partial roll';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'test interruption' THEN RAISE; END IF;
 END;
 IF (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=cid)<>5 OR
    (SELECT value->>'on' FROM public.campaign_flags WHERE campaign_id=cid AND flag='home_ready') IS NOT NULL OR
    EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='skill_check')
    THEN RAISE EXCEPTION 'roll did not roll back'; END IF;
 seq2 := public.save_job_action(p || die);
 IF seq2<=seq1 OR public.save_job_action(p || die)<>0 OR public.save_job_action(p || cancel)<>0 OR
    (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=cid)<>3 OR
    (SELECT value->>'on' FROM public.campaign_flags WHERE campaign_id=cid AND flag='home_ready') IS DISTINCT FROM p->>'mission'
    THEN RAISE EXCEPTION 'duplicate die or cost'; END IF;
 BEGIN
   PERFORM public.save_job_action(p || sale);
   RAISE EXCEPTION 'stale tab admitted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'job changed, refresh before continuing' THEN RAISE; END IF;
 END;
 p := p || jsonb_build_object('seq',seq2,'seen',seq2,'expected_luck',3);
 offer := jsonb_set(offer,'{prompt,id}','"00000000-0000-0000-0000-000000000005"') || '{"request":"reconsider"}';
 PERFORM public.save_job_action(p || offer);
 p := p || jsonb_build_object('seen',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid));
 cancel := cancel || '{"retract":"00000000-0000-0000-0000-000000000005"}';
 IF public.save_job_action(p || cancel)<>seq2 OR public.save_job_action(p || cancel)<>0 OR
    public.save_job_action(p || jsonb_set(die,'{check,data,prompt_event_id}',cancel->'retract'))<>0
    THEN RAISE EXCEPTION 'correction did not hold'; END IF;
 p := p || jsonb_build_object('seen',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid));
 BEGIN
   PERFORM public.save_job_action(p || sale || '{"receipt":"forced interruption"}');
   RAISE EXCEPTION 'partial sale';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM <> 'test interruption' THEN RAISE; END IF;
 END;
 IF (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>425 OR
    EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND summary='Sold.')
    THEN RAISE EXCEPTION 'sale did not roll back'; END IF;
 seq1 := public.save_job_action(p || sale);
 IF seq1<=seq2 OR public.save_job_action(p || sale)<>0 THEN RAISE EXCEPTION 'sale retry'; END IF;
 IF (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>575 OR
    (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='life_action')<>1
    THEN RAISE EXCEPTION 'sale receipt'; END IF;
END $$;
ROLLBACK;
