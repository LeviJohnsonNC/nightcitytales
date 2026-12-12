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
  door jsonb;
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
    VALUES(campaign,owner_id,character_id,'Inquiry','job','job-000092d3');
  INSERT INTO public.encounters(id,campaign_id,beat_id,order_ids,origin)
    VALUES(encounter,campaign,'climax',jsonb_build_array(player_id,guard_id),
      '{"version":1,"phase":"job","missionId":"job-000092d3","source":{"manifest":{"scene":{"context":{"evidence":{
        "pickup":[{"x":5,"y":5}],"controls":[{"x":7,"y":5}],"threshold":[{"x":9,"y":5}]
      }}}}}}');
  INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,
    ref,body,hp_max,hp_current,seriously_wounded_threshold,initiative,data)
    VALUES(player_id,encounter,true,'Runner','friendly',7,6,40,40,20,15,initial),
      (guard_id,encounter,false,'Guard','hostile',6,6,25,25,12,10,'{"position":{"x":9,"y":5}}');
  take := jsonb_build_object('encounter_id',encounter,'version',0,'commandId',gen_random_uuid(),
    'command','secure','turn','{"round":1,"metresMoved":4,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}'::jsonb);
  PERFORM set_config('role','authenticated',true);
  PERFORM set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  BEGIN
    PERFORM public.record_scene_interaction(take);
    RAISE EXCEPTION 'non-owner acted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'encounter not found' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claim.sub',owner_id::text,true);
  BEGIN
    PERFORM public.record_scene_interaction(take || '{"command":"close"}');
    RAISE EXCEPTION 'operated door remotely';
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
      AND data->'turn'=take->'turn' AND data->>'evidenceTakenRound'='1')
    THEN RAISE EXCEPTION 'lost response retry did not restore result'; END IF;
  BEGIN
    PERFORM public.record_scene_interaction(take || jsonb_build_object('commandId',gen_random_uuid()));
    RAISE EXCEPTION 'stale interaction landed';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.record_scene_interaction(take || '{"command":"close"}');
    RAISE EXCEPTION 'command ID reused';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.record_scene_interaction(take || jsonb_build_object('commandId',gen_random_uuid(),'version',1));
    RAISE EXCEPTION 'used spent Action';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid interaction turn' THEN RAISE; END IF; END;

  UPDATE public.encounters SET round=2 WHERE id=encounter;
  UPDATE public.encounter_combatants SET data=data || '{"position":{"x":7,"y":5}}' WHERE id=player_id;
  door := take || jsonb_build_object('commandId',gen_random_uuid(),'version',1,'command','close',
    'turn','{"round":2,"metresMoved":0,"actionUsed":true,"shotsThisRound":0,"shotWeaponId":null}'::jsonb);
  BEGIN
    PERFORM public.record_scene_interaction(door);
    RAISE EXCEPTION 'closed door on guard';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'security door occupied' THEN RAISE; END IF; END;
  UPDATE public.encounter_combatants SET data='{"position":{"x":11,"y":5}}' WHERE id=guard_id;
  PERFORM public.record_scene_interaction(door);
  IF NOT EXISTS(SELECT 1 FROM public.encounter_combatants WHERE id=player_id
      AND data @> '{"officeSecurityDoorClosed":true,"evidenceTakenRound":1}')
    THEN RAISE EXCEPTION 'missing closed door'; END IF;
  UPDATE public.encounters SET round=3 WHERE id=encounter;
  PERFORM public.record_scene_interaction(jsonb_set(door,'{turn,round}','3') ||
    jsonb_build_object('version',2,'command','open','commandId',gen_random_uuid()));
  IF (SELECT version FROM public.encounters WHERE id=encounter) IS DISTINCT FROM 3
    OR (public.record_scene_interaction(take) IS DISTINCT FROM saved || '{"current":false}'::jsonb)
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='evidence_taken') <> 1
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='security_door') <> 2
    OR (SELECT data ? 'officeSecurityDoorClosed' FROM public.encounter_combatants WHERE id=player_id)
    THEN RAISE EXCEPTION 'delayed retry or reopening failed'; END IF;
END;
$$;
ROLLBACK;
