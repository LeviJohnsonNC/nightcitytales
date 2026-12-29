BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id,user_id,name,role,creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Income test','tech','streetrat');
INSERT INTO public.character_stats(character_id,luck) VALUES
  ('00000000-0000-0000-0000-000000000002',5);
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
  ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Income test','hook','g6',2,1400);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks) VALUES
  ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,50);
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  terms jsonb := '{"source":"house","at":"g6","key":"house:g6","requestId":"pa","day":2,"minute":1400,"fee":100,"minutes":120}';
  p jsonb := jsonb_build_object('campaign_id',cid,'expected_cash',50,'location','g6','phase','hook','income',terms);
  quote jsonb := p || jsonb_build_object('prompt', jsonb_build_object('summary','Keep the crowd',
    'data',jsonb_build_object('skillId','acting','dv',13,'at_stake',jsonb_build_object('income',terms,'cash','none','bet',0))));
  pid uuid;
  finish jsonb;
  other jsonb;
  d jsonb;
BEGIN
  IF has_function_privilege('anon','public.life_income_day(uuid,integer)','execute')
    OR has_function_privilege('anon','public.apply_life_income(jsonb)','execute')
  THEN RAISE EXCEPTION 'anonymous access granted'; END IF;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',true);
  BEGIN
    PERFORM public.apply_life_income(quote);
    RAISE EXCEPTION 'foreign quote';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'active campaign not found' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
  VALUES (cid,'life_action','Old-format find','{"day":2,"found":50}');
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
  SELECT cid,'life_narration','Noise','{}'::jsonb FROM generate_series(1,222);
  IF NOT public.apply_life_income(quote) THEN RAISE EXCEPTION 'no quote'; END IF;
  IF public.apply_life_income(quote) THEN RAISE EXCEPTION 'repeated quote'; END IF;
  d := public.life_income_day(cid,2);
  IF jsonb_array_length(d) <> 2 OR d#>>'{0,data,found}' <> '50' THEN RAISE EXCEPTION 'lost early find'; END IF;
  pid := (d#>>'{1,id}')::uuid;
  BEGIN
    PERFORM public.apply_life_income(jsonb_set(quote,'{income,requestId}','"another"'));
    RAISE EXCEPTION 'the second tab displaced a pending check';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%roll is pending%' THEN RAISE; END IF; END;

  finish := p || jsonb_build_object(
    'check',jsonb_build_object('campaign_id',cid,'expected_luck',null,'summary','14 vs DV 13',
      'roll','{"success":true,"total":14,"dv":13}'::jsonb,
      'data',jsonb_build_object('prompt_event_id',pid,'luck_spent',1,'success',true,'skill_id','acting')),
    'receipt',jsonb_build_object('summary','Earned 100eb','data',
      jsonb_build_object('day',2,'found',100,'income',terms,'change',100)),
    'brief',jsonb_build_object('day',3));
  BEGIN
    UPDATE public.campaigns SET minute=1410 WHERE id=cid;
    IF jsonb_array_length(public.life_income_day(cid,2)) <> 1 THEN RAISE EXCEPTION 'stranded reservation'; END IF;
    PERFORM public.apply_life_income(finish);
    RAISE EXCEPTION 'stale check settled';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Life changed%' THEN RAISE; END IF; END;
  BEGIN
    -- Fail after the roll, Luck, payment AND receipt, at the last write.
    PERFORM public.apply_life_income(finish - 'brief');
    RAISE EXCEPTION 'missing brief went through';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'missing day brief' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM public.campaign_events WHERE campaign_id=cid AND type='skill_check')
    OR NOT EXISTS(SELECT 1 FROM public.campaign_vitals WHERE campaign_id=cid AND luck_current IS NULL AND eurobucks=50)
    OR NOT EXISTS(SELECT 1 FROM public.campaigns WHERE id=cid AND day=2 AND minute=1400)
  THEN RAISE EXCEPTION 'failure left half a result'; END IF;
  IF NOT public.apply_life_income(finish) THEN RAISE EXCEPTION 'no result'; END IF;
  IF public.apply_life_income(finish) THEN RAISE EXCEPTION 'double payment'; END IF;
  d := public.life_income_day(cid,2);
  IF jsonb_array_length(d) <> 2 OR d#>>'{1,data,found}' <> '100' OR public.life_income_day(cid,3) <> '[]'
    OR NOT EXISTS (SELECT 1 FROM public.campaign_vitals WHERE campaign_id=cid AND eurobucks=150 AND luck_current=4)
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id=cid AND day=3 AND minute=80 AND phase='hook')
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid AND type='day_began') <> 1
  THEN RAISE EXCEPTION 'clock, payment, Luck or receipt diverged'; END IF;

  UPDATE public.campaigns SET location_key='u8' WHERE id=cid;
  terms := '{"source":"shift","key":"shift","at":"u8","requestId":"tools","day":3,"minute":80,"fee":50,"minutes":240}';
  other := p || jsonb_build_object('expected_cash',150,'location','u8','income',terms,
    'receipt',jsonb_build_object('summary','Shift','data',jsonb_build_object('day',3,'income',terms,'found',50,'change',50)));
  BEGIN
    PERFORM public.apply_life_income(jsonb_set(other,'{expected_cash}','0'));
    RAISE EXCEPTION 'stale wallet';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Life changed%' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.apply_life_income(jsonb_set(other,'{receipt,data,found}','"50"'));
    RAISE EXCEPTION 'accepted a receipt invisible to the daily budget';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%does not balance%' THEN RAISE; END IF; END;
  BEGIN
    INSERT INTO public.campaign_places(campaign_id,place_key,flags)
      VALUES(cid,'u8',ARRAY['shut']);
    PERFORM public.apply_life_income(other);
    RAISE EXCEPTION 'a closed workplace paid';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'This workplace%' THEN RAISE; END IF; END;
  BEGIN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'life_fight_settled','Barred','{"day":3,"marks":{"at":"u8","barred":"Tool Crib"}}');
    PERFORM public.apply_life_income(other);
    RAISE EXCEPTION 'a barred workplace paid';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'This workplace%' THEN RAISE; END IF; END;
  IF NOT public.apply_life_income(other) THEN RAISE EXCEPTION 'shift rejected'; END IF;
  IF public.apply_life_income(other) THEN RAISE EXCEPTION 'shift replayed'; END IF;
  BEGIN
    PERFORM public.apply_life_income(other || jsonb_build_object('expected_cash',200,'income',
      terms || '{"minute":320,"requestId":"repeat"}'));
    RAISE EXCEPTION 'second shift';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%opening is taken%' THEN RAISE; END IF; END;

  -- A won wager and an old find fill what remains. A different key cannot
  -- squeeze even a small wage in after hundreds more unrelated events.
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
  VALUES(cid,'check_prompt','Wager','{"skillId":"athletics","at_stake":{"cash":"none","bet":60,"incomeMinutes":20}}')
  RETURNING id INTO pid;
  terms := jsonb_build_object('source','bet','key',pid,'requestId',pid,'at','u8','day',3,'minute',320,'fee',60,'minutes',20);
  other := other || jsonb_build_object('income',terms,'expected_cash',200,'check',
    jsonb_build_object('campaign_id',cid,'expected_luck',4,'summary','Win','roll','{"success":true}'::jsonb,
      'data',jsonb_build_object('prompt_event_id',pid,'success',true,'skill_id','athletics')),
    'receipt',jsonb_build_object('summary','Bet','data',jsonb_build_object('day',3,'income',terms,'found',60,'change',60)));
  IF NOT public.apply_life_income(other) THEN RAISE EXCEPTION 'wager missed'; END IF;
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
  VALUES(cid,'life_action','Another legacy find','{"day":3,"found":40}');
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
  SELECT cid,'life_narration','Noise','{}'::jsonb FROM generate_series(1,215);
  BEGIN
    PERFORM public.apply_life_income(quote || jsonb_build_object('expected_cash',260,'location','u8',
      'income','{"source":"house","at":"u8","key":"house:u8","day":3,"minute":340,"fee":100,"minutes":120,"requestId":"extra"}'::jsonb));
    RAISE EXCEPTION 'over budget';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'daily income changed' THEN RAISE; END IF; END;
  IF jsonb_array_length(public.life_income_day(cid,3)) <> 3 THEN RAISE EXCEPTION 'missing mixed receipt'; END IF;
END;
$$;
ROLLBACK;
