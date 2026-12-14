-- Exercise the actual invoker function with RLS, an interrupted write, a
-- dropped success reply and competing decisions from the same player turn.
BEGIN;
CREATE FUNCTION pg_temp.reject_dispatch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('test.reject_dispatch',true)='on' THEN RAISE EXCEPTION 'receipt rejected'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_dispatch BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_dispatch();

CREATE FUNCTION pg_temp.expect_dispatch_error(request jsonb, reason text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    PERFORM public.record_scene_interaction(request);
  EXCEPTION WHEN SQLSTATE 'PT409' OR raise_exception THEN
    IF reason NOT IN (SQLSTATE,SQLERRM) THEN RAISE; END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'expected %',reason;
END;
$$;

DO $$
DECLARE
  owner_id uuid := gen_random_uuid();
  runner uuid := gen_random_uuid();
  campaign uuid := gen_random_uuid();
  fight uuid;
  player_id uuid;
  witness_id uuid;
  guard_id uuid;
  initial jsonb := '{"position":{"x":5,"y":5},"officeSecurityDoorClosed":true,
    "turn":{"round":2,"actionUsed":false,"metresMoved":4}}';
  next_turn jsonb := '{"round":2,"metresMoved":4,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}';
  trace jsonb;
  request jsonb;
  verify_request jsonb;
  second_guard uuid;
  receipt jsonb;
  rival jsonb;
  retry jsonb;
  pickup jsonb;
  before_luck integer;
  attempt jsonb;
  succeeds boolean;
  scenario record;
  next_request jsonb;
  next_receipt jsonb;
  attempts jsonb;
  at_point jsonb;
BEGIN
  IF has_function_privilege('anon','public.record_scene_interaction(jsonb)','execute')
    OR NOT has_function_privilege('authenticated','public.record_scene_interaction(jsonb)','execute')
    OR (SELECT prosecdef FROM pg_proc WHERE oid='public.record_scene_interaction(jsonb)'::regprocedure)
    THEN RAISE EXCEPTION 'wrong interaction permissions'; END IF;
  INSERT INTO auth.users(id) VALUES(owner_id);
  INSERT INTO public.characters(id,user_id,name,role,creation_method)
    VALUES(runner,owner_id,'Runner','solo','streetrat');
  INSERT INTO public.character_stats(character_id,luck) VALUES(runner,5);
  INSERT INTO public.campaigns(id,user_id,character_id,name,phase,current_mission_id)
    VALUES(campaign,owner_id,runner,'Inquiry','job','job-000092d3');
  INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max)
    VALUES(campaign,40,40,20,40,40);
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  PERFORM set_config('role','authenticated',true);

  FOREACH succeeds IN ARRAY ARRAY[true,false] LOOP
    fight := gen_random_uuid();
    player_id := gen_random_uuid();
    witness_id := gen_random_uuid();
    guard_id := gen_random_uuid();
    INSERT INTO public.encounters(id,campaign_id,beat_id,round,order_ids,origin)
      VALUES(fight,campaign,'climax',2,jsonb_build_array(player_id,guard_id,witness_id),
        '{"version":1,"phase":"job","missionId":"job-000092d3","source":{"manifest":{"scene":{"context":{"evidence":{
          "exits":[{"label":"Reception"},{"label":"Staff entrance"}],
          "pickup":[{"x":5,"y":5},{"x":5,"y":7}],"controls":[{"x":7,"y":5}],"threshold":[{"x":9,"y":5}]
        }}}}}}');
    INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,
      ref,body,hp_max,hp_current,seriously_wounded_threshold,initiative,data)
      VALUES(player_id,fight,true,'Runner','friendly',7,6,40,40,20,15,initial),
        (guard_id,fight,false,'Guard','hostile',6,6,25,25,12,10,'{"key":"guard","position":{"x":11,"y":5}}'),
        (witness_id,fight,false,'Luz','neutral',5,5,20,20,10,8,'{"key":"dispatcher","position":{"x":5,"y":7}}');
    SELECT luck_current INTO before_luck FROM public.campaign_vitals WHERE campaign_id=campaign;
    trace := CASE WHEN succeeds THEN
      '{"rolls":[6],"total":15,"dv":13,"success":true,"margin":2,"critical":null,
        "modifiers":[{"label":"COOL","value":6},{"label":"Persuasion","value":1},{"label":"Luck","value":2}],
        "formula":"1d10(6) + COOL(6) + Persuasion(1) + Luck(2) = 15 vs DV13 → SUCCESS by 2"}'::jsonb
      ELSE
      '{"rolls":[2],"total":11,"dv":13,"success":false,"margin":-2,"critical":null,
        "modifiers":[{"label":"COOL","value":6},{"label":"Persuasion","value":1},{"label":"Luck","value":2}],
        "formula":"1d10(2) + COOL(6) + Persuasion(1) + Luck(2) = 11 vs DV13 → FAILED by 2"}'::jsonb END;
    request := jsonb_build_object('encounter_id',fight,'version',0,'commandId',gen_random_uuid(),
      'command','dispatch','action','handoff','exit','staff','skillId','persuasion',
      'observers',jsonb_build_array(guard_id),'expectedLuck',before_luck,'luckSpent',2,'turn',next_turn,'roll',trace);
    pickup := jsonb_build_object('encounter_id',fight,'version',0,'commandId',gen_random_uuid(),
      'command','secure','turn',next_turn);
    verify_request := (request - 'exit') || jsonb_build_object('commandId',gen_random_uuid(),
      'action','verify','skillId','bureaucracy','roll',
      replace(replace(trace::text,'COOL','INT'),'Persuasion','Bureaucracy')::jsonb);

    PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
    PERFORM pg_temp.expect_dispatch_error(request,'encounter not found');
    PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
    PERFORM pg_temp.expect_dispatch_error(request || '{"exit":"elsewhere"}','invalid dispatch exit');
    PERFORM pg_temp.expect_dispatch_error(request - 'exit','invalid dispatch exit');
    PERFORM pg_temp.expect_dispatch_error(request || '{"action":"noise"}','invalid dispatch exit');
    PERFORM pg_temp.expect_dispatch_error(request || '{"skillId":"acting"}','invalid dispatch check');
    PERFORM pg_temp.expect_dispatch_error(request || '{"luckSpent":0}','invalid dispatch check');
    PERFORM pg_temp.expect_dispatch_error(request || '{"expectedLuck":1}','PT409');
    PERFORM pg_temp.expect_dispatch_error(request - 'roll','invalid dispatch check');
    PERFORM pg_temp.expect_dispatch_error(request - 'observers','invalid dispatch observers');
    PERFORM pg_temp.expect_dispatch_error(request || jsonb_build_object('observers',jsonb_build_array(witness_id)),
      'invalid dispatch observers');
    PERFORM pg_temp.expect_dispatch_error(request || jsonb_build_object('observers',jsonb_build_array(guard_id,guard_id)),
      'invalid dispatch observers');
    UPDATE public.encounter_combatants SET defeated=true WHERE id=guard_id;
    PERFORM pg_temp.expect_dispatch_error(request,'invalid dispatch observers');
    PERFORM pg_temp.expect_dispatch_error(verify_request,'invalid dispatch observers');
    UPDATE public.encounter_combatants SET defeated=false WHERE id=guard_id;
    UPDATE public.encounter_combatants SET defeated=true WHERE id=witness_id;
    PERFORM pg_temp.expect_dispatch_error(request,'PT409');
    PERFORM pg_temp.expect_dispatch_error(verify_request,'PT409');
    UPDATE public.encounter_combatants SET defeated=false,data=jsonb_set(data,'{position,y}','9') WHERE id=witness_id;
    PERFORM pg_temp.expect_dispatch_error(request,'PT409');
    PERFORM pg_temp.expect_dispatch_error(verify_request,'PT409');
    UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position,y}','7') WHERE id=witness_id;
    UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position,x}','7') WHERE id=player_id;
    PERFORM pg_temp.expect_dispatch_error(request,'invalid dispatch access');
    PERFORM pg_temp.expect_dispatch_error(verify_request,'invalid dispatch access');
    UPDATE public.encounter_combatants SET data=initial || '{"dispatch":{"blackout":{"success":true}}}' WHERE id=player_id;
    PERFORM pg_temp.expect_dispatch_error(request,'invalid dispatch observers');
    PERFORM pg_temp.expect_dispatch_error((request - 'exit') || '{"action":"conceal"}','invalid dispatch access');
    UPDATE public.encounter_combatants SET data=initial WHERE id=player_id;
    UPDATE public.encounters SET active_index=1 WHERE id=fight;
    PERFORM pg_temp.expect_dispatch_error(request,'PT409');
    UPDATE public.encounters SET active_index=0 WHERE id=fight;

    -- Each opening starts from the same locked turn. A rejected receipt
    -- rolls back the Action, Luck and observation. Replaying a committed
    -- request returns the same receipt, even when the check failed.
    FOR scenario IN SELECT * FROM (VALUES
      ('alibi','acting','Acting','COOL'),
      ('rift','persuasion','Persuasion','COOL'),
      ('lead','acting','Acting','COOL'),
      ('sign','bureaucracy','Bureaucracy','INT'),
      ('pocket','conceal_reveal_object','Conceal/Reveal Object','INT'),
      ('report','acting','Acting','COOL'),
      ('chime','basic_tech','Basic Tech','TECH'),
      ('talk','conversation','Conversation','EMP'),
      ('scatter','athletics','Athletics','DEX'),
      ('inspect','acting','Acting','COOL'),
      ('doubt','persuasion','Persuasion','COOL'),
      ('reinforcements','acting','Acting','COOL'),
      ('signal','persuasion','Persuasion','COOL')
    ) AS d(action,skill_id,skill_name,stat) LOOP
      BEGIN
        next_request := (request - 'exit') || jsonb_build_object('commandId',gen_random_uuid(),
          'action',scenario.action,'skillId',scenario.skill_id,'roll',
          replace(replace(trace::text,'COOL',scenario.stat),'Persuasion',scenario.skill_name)::jsonb);
        IF scenario.action='rift' THEN
          PERFORM pg_temp.expect_dispatch_error(next_request,'invalid dispatch observers');
          second_guard := gen_random_uuid();
          INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,
            ref,body,hp_max,hp_current,seriously_wounded_threshold,initiative,data)
            VALUES(second_guard,fight,false,'Partner','hostile',6,6,25,25,12,7,
              '{"key":"guard_two","position":{"x":15,"y":5}}');
          UPDATE public.encounters SET order_ids=order_ids || jsonb_build_array(second_guard) WHERE id=fight;
          PERFORM pg_temp.expect_dispatch_error(next_request || jsonb_build_object(
            'observers',jsonb_build_array(guard_id,second_guard)),'invalid dispatch observers');
        END IF;
        IF scenario.action IN ('lead','reinforcements') THEN
          PERFORM pg_temp.expect_dispatch_error(next_request,'invalid dispatch exit');
          next_request := next_request || '{"exit":"reception"}';
        END IF;
        IF scenario.action='chime' THEN
          next_request := jsonb_set(next_request,'{roll}',(next_request->'roll') ||
            CASE WHEN succeeds THEN '{"total":11,"dv":9,"margin":2}'::jsonb
            ELSE '{"total":7,"dv":9,"margin":-2}'::jsonb END);
          PERFORM pg_temp.expect_dispatch_error(next_request,'invalid dispatch access');
          initial := jsonb_set(initial,'{position,x}','7');
          UPDATE public.encounter_combatants SET data=initial WHERE id=player_id;
        END IF;
        IF scenario.action IN ('signal','pocket','chime') THEN
          PERFORM pg_temp.expect_dispatch_error(next_request,'invalid dispatch observers');
          next_request := next_request || '{"observers":[]}';
        ELSE
          PERFORM pg_temp.expect_dispatch_error(next_request || '{"observers":[]}', 'invalid dispatch observers');
        END IF;
        PERFORM pg_temp.expect_dispatch_error(next_request || '{"skillId":"unknown"}','invalid dispatch check');
        IF scenario.action IN ('pocket','report','chime','rift','alibi','lead','sign') THEN
          PERFORM pg_temp.expect_dispatch_error(jsonb_set(next_request,'{roll,dv}','3'), 'invalid dispatch check');
          PERFORM pg_temp.expect_dispatch_error(jsonb_set(next_request,'{roll,success}',to_jsonb(NOT succeeds)), 'invalid dispatch check');
        END IF;
        PERFORM set_config('test.reject_dispatch','on',true);
        PERFORM pg_temp.expect_dispatch_error(next_request,'receipt rejected');
        PERFORM set_config('test.reject_dispatch','off',true);
        IF (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM initial
          OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM before_luck
          OR (SELECT version FROM public.encounters WHERE id=fight) <> 0
          THEN RAISE EXCEPTION 'partial opening after rejection %',scenario.action; END IF;
        next_receipt := public.record_scene_interaction(next_request);
        PERFORM pg_temp.expect_dispatch_error(request,'PT409');
        IF public.record_scene_interaction(next_request) IS DISTINCT FROM next_receipt
          OR next_receipt#>>'{receipt,data,action}' IS DISTINCT FROM scenario.action
          OR next_receipt#>>'{receipt,data,skill_name}' IS DISTINCT FROM scenario.skill_name
          OR (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM
            initial || (CASE WHEN succeeds AND scenario.action IN ('pocket','sign') THEN '{"evidenceTakenRound":2}'::jsonb ELSE '{}'::jsonb END)
            || jsonb_build_object('turn',next_turn,'dispatch',jsonb_build_object(scenario.action,
              jsonb_strip_nulls(jsonb_build_object('round',2,'success',succeeds,'at',initial->'position',
                'exit',next_request->>'exit','observers',next_request->'observers'))))
          OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM coalesce(before_luck,5)-2
          OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND data->>'encounterId'=fight::text) <> 1
          THEN RAISE EXCEPTION 'incorrect opening %',scenario.action; END IF;
        UPDATE public.encounters SET round=3 WHERE id=fight;
        retry := jsonb_set(jsonb_set(next_request,'{turn,round}','3'),'{turn,metresMoved}','0') || jsonb_build_object('version',1,'commandId',gen_random_uuid());
        IF scenario.action IN ('report','alibi','lead','rift') AND strpos(next_receipt#>>'{receipt,summary}',
             (SELECT name FROM public.encounter_combatants WHERE id=guard_id)) = 0 THEN
          RAISE EXCEPTION 'missing named listener';
        END IF;
        IF succeeds AND scenario.action IN ('talk','inspect','report') THEN
          PERFORM pg_temp.expect_dispatch_error(retry || jsonb_build_object('action',
            CASE scenario.action WHEN 'talk' THEN 'scatter' WHEN 'report' THEN 'talk' ELSE 'verify' END), 'invalid dispatch access');
        END IF;
        UPDATE public.encounter_combatants SET data=initial WHERE id=player_id;
        IF scenario.action IN ('pocket','sign') AND succeeds THEN
          PERFORM pg_temp.expect_dispatch_error(pickup || jsonb_build_object('version',1,'turn',retry->'turn'),'invalid scene interaction');
          PERFORM pg_temp.expect_dispatch_error(request || jsonb_build_object('version',1,'turn',retry->'turn'),'invalid dispatch access');
        END IF;
        IF (scenario.action='sign' AND succeeds) OR (scenario.action IN ('rift','lead','alibi') AND NOT succeeds) THEN
          -- Even with an old projection, the immutable receipt still binds the listener.
          PERFORM pg_temp.expect_dispatch_error((retry || jsonb_build_object('action',
            CASE WHEN scenario.action='lead' THEN 'alibi' ELSE 'lead' END,
            'exit','staff')) - (CASE WHEN scenario.action='lead' THEN 'exit' ELSE 'unused' END), 'invalid dispatch observers');
        END IF;
        IF scenario.action='chime' THEN initial := jsonb_set(initial,'{position,x}','5'); END IF;
        PERFORM pg_temp.expect_dispatch_error(retry,CASE WHEN scenario.action IN ('pocket','sign') AND succeeds THEN 'invalid dispatch access' ELSE 'PT409' END);
        RAISE SQLSTATE 'Z0001' USING MESSAGE='restore opening';
      EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;
    END LOOP;

    -- Try the paperwork challenge from this same starting turn. Both outcomes
    -- leave the file in place and defer the guard's reaction to their turn.
    BEGIN
      second_guard := gen_random_uuid();
      INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,
        ref,body,hp_max,hp_current,seriously_wounded_threshold,initiative,data)
        VALUES(second_guard,fight,false,'Second guard','hostile',6,6,25,25,12,7,
          '{"key":"guard_two","position":{"x":15,"y":5}}');
      UPDATE public.encounters SET order_ids=order_ids || jsonb_build_array(second_guard) WHERE id=fight;
      PERFORM pg_temp.expect_dispatch_error(verify_request || '{"exit":"staff"}','invalid dispatch exit');
      PERFORM pg_temp.expect_dispatch_error(verify_request || '{"observers":[]}','invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error(verify_request || jsonb_build_object(
        'observers',jsonb_build_array(guard_id,second_guard)),'invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error(verify_request || '{"skillId":"acting"}','invalid dispatch check');
      receipt := public.record_scene_interaction(verify_request);
      IF public.record_scene_interaction(verify_request) IS DISTINCT FROM receipt
        OR receipt#>>'{receipt,data,skill_id}' IS DISTINCT FROM 'bureaucracy'
        OR receipt#>>'{receipt,data,reaction}' IS DISTINCT FROM (CASE WHEN succeeds
          THEN 'Guard accepts the paperwork and agrees to stand down.'
          ELSE 'Guard refuses to sign off. The file stays on the desk.' END)
        OR (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM
          initial || jsonb_build_object('turn',next_turn,'dispatch',jsonb_build_object('verify',
            jsonb_build_object('round',2,'success',succeeds,'at',initial->'position','observers',jsonb_build_array(guard_id))))
        OR (SELECT count(*) FROM public.encounter_combatants WHERE encounter_id=fight AND side='hostile' AND NOT defeated) <> 2
        OR (SELECT status FROM public.encounters WHERE id=fight) IS DISTINCT FROM 'active'
        OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM coalesce(before_luck,5)-2
        THEN RAISE EXCEPTION 'incorrect paperwork challenge result'; END IF;
      RAISE SQLSTATE 'Z0001' USING MESSAGE='restore starting turn before handoff';
    EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;

    PERFORM set_config('test.reject_dispatch','on',true);
    PERFORM pg_temp.expect_dispatch_error(request,'receipt rejected');
    PERFORM set_config('test.reject_dispatch','off',true);
    IF (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM initial
      OR (SELECT version FROM public.encounters WHERE id=fight) IS DISTINCT FROM 0
      OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM before_luck
      OR EXISTS(SELECT 1 FROM public.campaign_events WHERE campaign_id=campaign AND data->>'encounterId'=fight::text)
      THEN RAISE EXCEPTION 'partial office action'; END IF;

    receipt := public.record_scene_interaction(request);
    IF public.record_scene_interaction(request) IS DISTINCT FROM receipt
      OR receipt->>'current' IS DISTINCT FROM 'true'
      OR receipt#>>'{receipt,type}' IS DISTINCT FROM 'skill_check'
      OR receipt#>'{receipt,roll}' IS DISTINCT FROM trace
      OR receipt#>>'{receipt,data,skill_id}' IS DISTINCT FROM 'persuasion'
      OR receipt#>>'{receipt,data,luck_spent}' IS DISTINCT FROM '2'
      OR receipt#>>'{receipt,data,reaction}' NOT LIKE '%Luz%Staff entrance%'
      OR receipt#>>'{receipt,summary}' IS DISTINCT FROM (receipt#>>'{receipt,data,reaction}') || ' ' || (trace->>'formula')
      THEN RAISE EXCEPTION 'lost reply did not recover the same roll'; END IF;
    attempt := jsonb_build_object('round',2,'success',succeeds,'at',initial->'position',
      'exit','staff','observers',jsonb_build_array(guard_id));
    IF (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM
         initial || jsonb_build_object('turn',next_turn,'dispatch',jsonb_build_object('handoff',attempt))
      OR (SELECT version FROM public.encounters WHERE id=fight) IS DISTINCT FROM 1
      OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM coalesce(before_luck,5)-2
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND data->>'encounterId'=fight::text) <> 1
      THEN RAISE EXCEPTION 'wrong handoff state'; END IF;

    rival := request || jsonb_build_object('commandId',gen_random_uuid(),'exit','reception');
    PERFORM pg_temp.expect_dispatch_error(rival,'PT409');
    PERFORM pg_temp.expect_dispatch_error(pickup,'PT409');
    PERFORM pg_temp.expect_dispatch_error(request || '{"exit":"reception"}','PT409');
    PERFORM pg_temp.expect_dispatch_error(rival || '{"version":1}','invalid interaction turn');
    UPDATE public.encounters SET round=3 WHERE id=fight;
    next_turn := next_turn || '{"round":3,"metresMoved":0}';
    retry := rival || jsonb_build_object('turn',next_turn,'version',1,'expectedLuck',coalesce(before_luck,5)-2);
    pickup := pickup || jsonb_build_object('turn',next_turn,'version',1);
    IF succeeds THEN
      PERFORM pg_temp.expect_dispatch_error(pickup,'invalid scene interaction');
      PERFORM pg_temp.expect_dispatch_error(verify_request || jsonb_build_object('turn',next_turn,'version',1),
        'invalid dispatch access');
      PERFORM pg_temp.expect_dispatch_error(retry || '{"action":"bluff"}','invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error(retry || '{"action":"reinforcements"}','invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error((retry - 'exit') || '{"action":"talk"}','invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error((retry - 'exit') || '{"action":"signal"}','invalid dispatch access');
      PERFORM pg_temp.expect_dispatch_error(retry || '{"action":"intercom"}','invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error((retry - 'exit') || '{"action":"noise"}','invalid dispatch observers');
      PERFORM pg_temp.expect_dispatch_error((retry - 'exit') || '{"action":"blackout"}','invalid dispatch access');
      -- Even an old projection with no dispatch block can't duplicate the original.
      UPDATE public.encounter_combatants SET data=initial WHERE id=player_id;
      PERFORM pg_temp.expect_dispatch_error(pickup,'invalid scene interaction');
      PERFORM pg_temp.expect_dispatch_error(retry,'invalid dispatch access');
    ELSE
      PERFORM pg_temp.expect_dispatch_error(retry,'PT409');
      UPDATE public.encounter_combatants SET data=initial WHERE id=player_id;
      PERFORM pg_temp.expect_dispatch_error(retry,'PT409');

      -- No original changed hands. Try the other checks in sequence, including
      -- a failed blackout at the controls followed by concealment at the desk.
      attempts := '{}'::jsonb;
      FOR scenario IN SELECT * FROM (VALUES
        (3,'read','human_perception','Human Perception','EMP',true),
        (4,'noise','athletics','Athletics','DEX',true),
        (5,'bluff','acting','Acting','COOL',true),
        (6,'intercom','basic_tech','Basic Tech','TECH',true),
        (7,'blackout','electronics_security_tech','Electronics/Security Tech','TECH',false),
        (8,'conceal','conceal_reveal_object','Conceal/Reveal Object','INT',true)
      ) AS d(r,action,skill_id,skill_name,stat,ok) ORDER BY r LOOP
        at_point := CASE WHEN scenario.action='blackout' THEN '{"x":7,"y":5}'::jsonb ELSE initial->'position' END;
        UPDATE public.encounters SET round=scenario.r WHERE id=fight;
        UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position}',at_point) WHERE id=player_id;
        trace := jsonb_build_object('rolls',jsonb_build_array(CASE WHEN scenario.ok THEN 8 ELSE 2 END),
          'total',CASE WHEN scenario.ok THEN 15 ELSE 9 END,'dv',13,'success',scenario.ok,
          'margin',CASE WHEN scenario.ok THEN 2 ELSE -4 END,'critical',null,
          'modifiers',jsonb_build_array(jsonb_build_object('label',scenario.stat,'value',6),
            jsonb_build_object('label',scenario.skill_name,'value',1)),
          'formula',scenario.skill_name || CASE WHEN scenario.ok THEN ' succeeded' ELSE ' failed' END);
        next_request := (request - 'exit') || jsonb_build_object('action',scenario.action,'commandId',gen_random_uuid(),
          'version',scenario.r-2,'skillId',scenario.skill_id,'roll',trace,'luckSpent',0,'expectedLuck',before_luck-2,
          'turn',jsonb_set(next_turn,'{round}',to_jsonb(scenario.r)));
        IF scenario.action IN ('bluff','intercom') THEN
          next_request := next_request || '{"exit":"reception"}';
        END IF;
        IF scenario.action IN ('bluff','intercom','noise') THEN
          PERFORM pg_temp.expect_dispatch_error(next_request || '{"observers":[]}','invalid dispatch observers');
        END IF;
        next_receipt := public.record_scene_interaction(next_request);
        attempts := attempts || jsonb_build_object(scenario.action,jsonb_strip_nulls(jsonb_build_object(
          'at',at_point,'observers',jsonb_build_array(guard_id),'round',scenario.r,
          'success',scenario.ok,'exit',next_request->>'exit')));
        IF public.record_scene_interaction(next_request) IS DISTINCT FROM next_receipt
          OR next_receipt#>>'{receipt,data,skill_id}' IS DISTINCT FROM scenario.skill_id
          OR next_receipt#>>'{receipt,data,action}' IS DISTINCT FROM scenario.action
          OR (SELECT data->'dispatch' FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM attempts
          OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM before_luck-2
          THEN RAISE EXCEPTION 'incorrect state after %',scenario.action; END IF;
      END LOOP;
      UPDATE public.encounters SET round=9 WHERE id=fight;
      pickup := jsonb_set(pickup,'{turn,round}','9') || '{"version":7}';
      PERFORM public.record_scene_interaction(pickup);
      IF (SELECT data->>'evidenceTakenRound' FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM '9'
        THEN RAISE EXCEPTION 'failed handoff blocked the normal pickup'; END IF;
      UPDATE public.encounters SET round=10 WHERE id=fight;
      PERFORM pg_temp.expect_dispatch_error(jsonb_set(retry,'{turn,round}','10') || '{"version":8}','invalid dispatch access');
    END IF;
    UPDATE public.encounters SET status='resolved' WHERE id=fight;
    IF public.record_scene_interaction(request) IS DISTINCT FROM receipt || '{"current":false}'::jsonb
      THEN RAISE EXCEPTION 'delayed replay lost the original result'; END IF;
    next_turn := next_turn || '{"round":2,"metresMoved":4}';
  END LOOP;
END;
$$;
ROLLBACK;
