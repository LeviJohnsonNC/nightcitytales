BEGIN;
CREATE FUNCTION pg_temp.reject_interaction() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('test.reject_interaction',true)='on' THEN RAISE EXCEPTION 'receipt rejected'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_interaction BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_interaction();

DO $$
DECLARE
  owner_id uuid := gen_random_uuid();
  character_id uuid := gen_random_uuid();
  campaign uuid := gen_random_uuid();
  encounter uuid := gen_random_uuid();
  player_id uuid := gen_random_uuid();
  guard_id uuid := gen_random_uuid();
  take jsonb;
  relay jsonb;
  saved jsonb;
  initial jsonb := '{"position":{"x":5,"y":5},"turn":{"round":1,"metresMoved":4,"actionUsed":false}}';
BEGIN
  IF has_function_privilege('anon','public.record_scene_interaction(jsonb)','execute')
    OR NOT has_function_privilege('authenticated','public.record_scene_interaction(jsonb)','execute')
    THEN RAISE EXCEPTION 'wrong interaction grants'; END IF;
  INSERT INTO auth.users(id) VALUES(owner_id);
  INSERT INTO public.characters(id,user_id,name,role,creation_method)
    VALUES(character_id,owner_id,'Runner','solo','streetrat');
  INSERT INTO public.campaigns(id,user_id,character_id,name,phase,current_mission_id)
    VALUES(campaign,owner_id,character_id,'Inquiry','job','last_call_nightclub');
  INSERT INTO public.encounters(id,campaign_id,beat_id,order_ids,origin)
    VALUES(encounter,campaign,'evacuate',jsonb_build_array(player_id,guard_id),
      '{"version":1,"phase":"job","missionId":"last_call_nightclub","source":{"manifest":{"scene":{"context":{"evacuation":{
        "exits":[{"label":"Front door"},{"label":"Stage door"}],"controls":[{"x":7,"y":5}],"threshold":[{"x":9,"y":5}]
      }}}}}}');
  INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,
    ref,body,hp_max,hp_current,seriously_wounded_threshold,initiative,data)
    VALUES(player_id,encounter,true,'Runner','friendly',7,6,40,40,20,15,initial),
      (guard_id,encounter,false,'Guard','hostile',6,6,25,25,12,10,'{"position":{"x":9,"y":5}}');
  take := jsonb_build_object('encounter_id',encounter,'version',0,'commandId',gen_random_uuid(),
    'command','primary','turn','{"round":1,"metresMoved":4,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}'::jsonb);
  PERFORM set_config('role','authenticated',true);
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  BEGIN
    PERFORM public.record_scene_interaction(take);
    RAISE EXCEPTION 'non-owner acted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'encounter not found' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  BEGIN
    PERFORM public.record_scene_interaction(take || '{"command":"split"}');
    RAISE EXCEPTION 'used relay remotely';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid scene interaction' THEN RAISE; END IF; END;
  PERFORM set_config('test.reject_interaction','on',true);
  BEGIN
    PERFORM public.record_scene_interaction(take);
    RAISE EXCEPTION 'receipt rejection ignored';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'receipt rejected' THEN RAISE; END IF; END;
  PERFORM set_config('test.reject_interaction','off',true);
  IF (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM initial
    OR EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id=campaign)
    OR (SELECT version FROM public.encounters WHERE id=encounter) IS DISTINCT FROM 0
    THEN RAISE EXCEPTION 'partial interaction'; END IF;
  saved := public.record_scene_interaction(take);
  IF public.record_scene_interaction(take) IS DISTINCT FROM saved OR saved->>'current' <> 'true'
    OR NOT EXISTS(SELECT 1 FROM public.encounter_combatants WHERE id=player_id
      AND data->'turn'=take->'turn' AND data->>'evacuationSignal'='primary')
    THEN RAISE EXCEPTION 'lost response retry did not restore result'; END IF;
  BEGIN
    PERFORM public.record_scene_interaction(take || jsonb_build_object('commandId',gen_random_uuid()));
    RAISE EXCEPTION 'stale interaction landed';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.record_scene_interaction(take || '{"command":"split"}');
    RAISE EXCEPTION 'command ID reused';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.record_scene_interaction(take || jsonb_build_object('commandId',gen_random_uuid(),'version',1));
    RAISE EXCEPTION 'used spent Action';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid interaction turn' THEN RAISE; END IF; END;

  UPDATE public.encounters SET round=2 WHERE id=encounter;
  UPDATE public.encounter_combatants SET data=data || '{"position":{"x":7,"y":5}}' WHERE id=player_id;
  relay := take || jsonb_build_object('commandId',gen_random_uuid(),'version',1,'command','split',
    'turn','{"round":2,"metresMoved":0,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}'::jsonb);
  BEGIN
    PERFORM public.record_scene_interaction(relay || '{"command":"primary"}');
    RAISE EXCEPTION 'duplicate order spent another Action';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid scene interaction' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.record_scene_interaction(relay || '{"command":"secure"}');
    RAISE EXCEPTION 'office command accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid scene interaction' THEN RAISE; END IF; END;
  PERFORM public.record_scene_interaction(relay);
  UPDATE public.encounters SET round=3 WHERE id=encounter;
  PERFORM public.record_scene_interaction(jsonb_set(relay,'{turn,round}','3') ||
    jsonb_build_object('version',2,'command','secondary','commandId',gen_random_uuid()));
  IF (SELECT version FROM public.encounters WHERE id=encounter) IS DISTINCT FROM 3
    OR (public.record_scene_interaction(take) IS DISTINCT FROM saved || '{"current":false}'::jsonb)
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='crew_directed') <> 3
    OR (SELECT data->>'evacuationSignal' FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM 'secondary'
    THEN RAISE EXCEPTION 'delayed retry or redirect failed'; END IF;
END;
$$;

-- The public relay and the private crew order are independent. Test a
-- successful bluff on an old save, a failed sound effect and a zero-Luck call.
RESET ROLE;
DO $$
DECLARE
  owner_id uuid := gen_random_uuid();
  runner uuid := gen_random_uuid();
  campaign uuid := gen_random_uuid();
  fight uuid;
  enforcer uuid;
  player_id uuid;
  scenario text;
  spend integer;
  succeeds boolean;
  before_player jsonb := '{"position":{"x":7,"y":5},"evacuationSignal":"primary",
    "turn":{"round":2,"actionUsed":false,"metresMoved":4}}';
  before_raider jsonb := '{"key":"raider_one","position":{"x":11,"y":7},
    "intercept":{"target":"primary","source":"lookout","phase":"contesting"}}';
  trace jsonb;
  call_request jsonb;
  result jsonb;
  rival jsonb;
  initial_luck integer;
  raider_name text;
BEGIN
  INSERT INTO auth.users(id) VALUES(owner_id);
  INSERT INTO public.characters(id,user_id,name,role,creation_method)
    VALUES(runner,owner_id,'Runner','solo','streetrat');
  INSERT INTO public.character_stats(character_id,luck) VALUES(runner,5);
  INSERT INTO public.campaigns(id,user_id,character_id,name,phase,current_mission_id)
    VALUES(campaign,owner_id,runner,'Last Call','job','last_call_nightclub');
  INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max)
    VALUES(campaign,40,40,20,40,40);
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  PERFORM set_config('role','authenticated',true);

  FOREACH scenario IN ARRAY ARRAY['bluff','sound','no_luck'] LOOP
    succeeds := scenario <> 'sound';
    spend := CASE WHEN scenario='no_luck' THEN 0 ELSE 2 END;
    fight := gen_random_uuid();
    player_id := gen_random_uuid();
    enforcer := gen_random_uuid();
    raider_name := CASE WHEN scenario='bluff' THEN 'Street raider' ELSE 'Street enforcer' END;
    SELECT luck_current INTO initial_luck FROM public.campaign_vitals WHERE campaign_id=campaign;
    INSERT INTO public.encounters(id,campaign_id,beat_id,round,order_ids,origin)
      VALUES(fight,campaign,'evacuate',2,jsonb_build_array(player_id,enforcer),
        '{"version":1,"phase":"job","missionId":"last_call_nightclub","source":{"manifest":{"scene":{"context":{"evacuation":{
          "exits":[{"label":"Front door"},{"label":"Stage door"}],"controls":[{"x":7,"y":5}]
        }}}}}}');
    INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,
      ref,body,hp_max,hp_current,seriously_wounded_threshold,initiative,data)
      VALUES(player_id,fight,true,'Runner','friendly',7,6,40,40,20,15,before_player),
        (enforcer,fight,false,raider_name,'hostile',6,6,25,25,12,10,before_raider);
    trace := CASE WHEN spend=0 THEN
      '{"rolls":[6],"total":13,"dv":13,"success":true,"margin":0,"critical":null,
        "modifiers":[{"label":"COOL","value":6},{"label":"Acting","value":1}],
        "formula":"1d10(6) + COOL(6) + Acting(1) = 13 vs DV13 → SUCCESS by 0"}'::jsonb
      WHEN succeeds THEN
      '{"rolls":[6],"total":15,"dv":13,"success":true,"margin":2,"critical":null,
        "modifiers":[{"label":"COOL","value":6},{"label":"Acting","value":1},{"label":"Luck","value":2}],
        "formula":"1d10(6) + COOL(6) + Acting(1) + Luck(2) = 15 vs DV13 → SUCCESS by 2"}'::jsonb
      ELSE
      '{"rolls":[2],"total":11,"dv":13,"success":false,"margin":-2,"critical":null,
        "modifiers":[{"label":"TECH","value":6},{"label":"Basic Tech","value":1},{"label":"Luck","value":2}],
        "formula":"1d10(2) + TECH(6) + Basic Tech(1) + Luck(2) = 11 vs DV13 → FAILED by 2"}'::jsonb END;
    call_request := jsonb_build_object('encounter_id',fight,'version',0,'commandId',gen_random_uuid(),
      'command','decoy','target','secondary','skillId',CASE WHEN succeeds THEN 'acting' ELSE 'basic_tech' END,
      'roll',trace,'expectedLuck',initial_luck,'luckSpent',spend,
      'turn','{"round":2,"metresMoved":4,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}'::jsonb);
    rival := call_request || jsonb_build_object('commandId',gen_random_uuid(),'target','primary');

    UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position,x}','5') WHERE id=player_id;
    BEGIN
      PERFORM public.record_scene_interaction(call_request);
      RAISE EXCEPTION 'broadcast from off the relay';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid scene interaction' THEN RAISE; END IF; END;
    UPDATE public.encounter_combatants SET data=before_player WHERE id=player_id;
    UPDATE public.encounters SET order_ids=jsonb_build_array(player_id) WHERE id=fight;
    BEGIN
      PERFORM public.record_scene_interaction(call_request);
      RAISE EXCEPTION 'no enforcer in initiative';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    UPDATE public.encounters SET order_ids=jsonb_build_array(player_id,enforcer) WHERE id=fight;
    UPDATE public.encounter_combatants SET defeated=true WHERE id=enforcer;
    BEGIN
      PERFORM public.record_scene_interaction(call_request);
      RAISE EXCEPTION 'defeated enforcer took the bait';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    UPDATE public.encounter_combatants SET defeated=false WHERE id=enforcer;
    BEGIN
      PERFORM public.record_scene_interaction(call_request || '{"target":"split"}');
      RAISE EXCEPTION 'invalid destination';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid decoy check' THEN RAISE; END IF; END;
    BEGIN
      PERFORM public.record_scene_interaction(call_request || '{"luckSpent":1}');
      RAISE EXCEPTION 'Luck bonus and payment disagree';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid decoy check' THEN RAISE; END IF; END;
    IF spend>0 THEN
      BEGIN
        PERFORM public.record_scene_interaction(call_request || '{"expectedLuck":4}');
        RAISE EXCEPTION 'stale Luck';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    END IF;
    PERFORM set_config('test.reject_interaction','on',true);
    BEGIN
      PERFORM public.record_scene_interaction(call_request);
      RAISE EXCEPTION 'receipt rejection ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'receipt rejected' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_interaction','off',true);
    IF (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM before_player
      OR (SELECT data FROM public.encounter_combatants WHERE id=enforcer) IS DISTINCT FROM before_raider
      OR (SELECT version FROM public.encounters WHERE id=fight) IS DISTINCT FROM 0
      OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM initial_luck
      OR EXISTS(SELECT 1 FROM public.campaign_events WHERE id=(call_request->>'commandId')::uuid)
      THEN RAISE EXCEPTION 'partial decoy'; END IF;

    result := public.record_scene_interaction(call_request);
    IF public.record_scene_interaction(call_request) IS DISTINCT FROM result
      OR result->>'current' IS DISTINCT FROM 'true'
      OR result#>>'{receipt,type}' IS DISTINCT FROM 'skill_check'
      OR result#>'{receipt,roll}' IS DISTINCT FROM trace
      OR result#>>'{receipt,data,skill_id}' IS DISTINCT FROM call_request->>'skillId'
      OR result#>>'{receipt,data,luck_spent}' IS DISTINCT FROM spend::text
      OR result#>>'{receipt,data,reaction}' IS DISTINCT FROM raider_name ||
        (CASE WHEN succeeds THEN ' takes the bait — Stage door.' ELSE ' sees through the false call for Stage door.' END)
      OR result#>>'{receipt,summary}' IS DISTINCT FROM (result#>>'{receipt,data,reaction}') || ' ' || (trace->>'formula')
      THEN RAISE EXCEPTION 'lost response did not recover the roll and reaction'; END IF;
    BEGIN
      PERFORM public.record_scene_interaction(rival);
      RAISE EXCEPTION 'stale rival landed';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_scene_interaction(call_request || '{"target":"primary"}');
      RAISE EXCEPTION 'reused command ID redirected the enforcer';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    IF (SELECT data FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM
      before_player || jsonb_build_object('turn',call_request->'turn','evacuationDecoy',
        jsonb_build_object('target','secondary','success',succeeds))
      OR (SELECT data FROM public.encounter_combatants WHERE id=enforcer) IS DISTINCT FROM
        (CASE WHEN succeeds THEN before_raider || '{"intercept":{"target":"secondary","source":"decoy","phase":"warned"}}'::jsonb
             ELSE before_raider END)
      OR (SELECT version FROM public.encounters WHERE id=fight) IS DISTINCT FROM 1
      OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id=campaign) IS DISTINCT FROM coalesce(initial_luck,5)-spend
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND data->>'encounterId'=fight::text) <> 1
      THEN RAISE EXCEPTION 'decoy changed the wrong state'; END IF;

    UPDATE public.encounters SET round=3,version=2 WHERE id=fight;
    rival := rival || jsonb_build_object('version',2,'expectedLuck',coalesce(initial_luck,5)-spend,
      'turn','{"round":3,"metresMoved":0,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}'::jsonb);
    BEGIN
      PERFORM public.record_scene_interaction(rival);
      RAISE EXCEPTION 'second decoy on a fresh turn';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    IF public.record_scene_interaction(call_request) IS DISTINCT FROM result || '{"current":false}'::jsonb
      THEN RAISE EXCEPTION 'delayed decoy replay did not recover the original outcome'; END IF;
    UPDATE public.encounters SET status='resolved' WHERE id=fight;
  END LOOP;
END;
$$;
ROLLBACK;
