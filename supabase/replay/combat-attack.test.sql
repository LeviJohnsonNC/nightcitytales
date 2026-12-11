-- Exercise legacy and scene-backed encounters against the same command.
BEGIN;
CREATE FUNCTION pg_temp.reject_attack_luck() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.luck_current IS DISTINCT FROM OLD.luck_current
    AND current_setting('test.reject_attack_luck', true) = 'on'
    THEN RAISE EXCEPTION 'injected attack Luck failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_attack_luck BEFORE UPDATE ON public.campaign_vitals
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_attack_luck();

CREATE FUNCTION pg_temp.assert_attack(
  encounter uuid, ammo integer, luck integer, hp integer, sp integer, shots integer, revision integer
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  campaign uuid := (SELECT campaign_id FROM public.encounters WHERE id = encounter);
BEGIN
  IF campaign IS NULL
    OR (SELECT ammo_loaded FROM public.campaign_inventory WHERE campaign_id = campaign) IS DISTINCT FROM ammo
    OR (SELECT luck_current FROM public.campaign_vitals WHERE campaign_id = campaign) IS DISTINCT FROM luck
    OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE encounter_id = encounter AND NOT is_player
      AND hp_current = hp AND sp_body = sp)
    OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE encounter_id = encounter AND is_player
      AND coalesce((data#>>'{turn,shotsThisRound}')::integer, 0) = shots
      AND coalesce((data#>>'{turn,actionUsed}')::boolean, false) = (shots > 0)
      AND coalesce((data#>>'{turn,metresMoved}')::integer, 0) = 0)
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign AND type = 'attack') <> shots
    OR (SELECT version FROM public.encounters WHERE id = encounter) IS DISTINCT FROM revision
  THEN RAISE EXCEPTION 'unexpected attack HP, SP, ammo, Luck, budget, receipt count or version'; END IF;
END;
$$;

DO $$
DECLARE
  scene boolean;
  owner_id uuid := gen_random_uuid();
  character_id uuid;
  campaign uuid;
  encounter_id uuid;
  player_id uuid;
  target_id uuid;
  weapon_id uuid;
  command_id uuid;
  shot jsonb;
  second_shot jsonb;
  final_blow jsonb;
  saved jsonb;
BEGIN
  IF has_function_privilege('anon', 'public.record_combat_attack(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  INSERT INTO auth.users (id) VALUES (owner_id);
  FOREACH scene IN ARRAY ARRAY[false, true] LOOP
    character_id := gen_random_uuid();
    INSERT INTO public.characters (id, user_id, name, role, creation_method)
    VALUES (character_id, owner_id, 'Attack test', 'solo', 'streetrat');
    INSERT INTO public.character_stats (character_id, luck) VALUES (character_id, 5);
    campaign := gen_random_uuid();
    encounter_id := gen_random_uuid();
    player_id := gen_random_uuid();
    target_id := gen_random_uuid();
    weapon_id := gen_random_uuid();
    command_id := gen_random_uuid();

    INSERT INTO public.campaigns (id, user_id, character_id, name)
      VALUES (campaign, owner_id, character_id, 'Attack test');
    INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold, humanity_current, humanity_max)
      VALUES (campaign, 40, 40, 20, 40, 40);
    INSERT INTO public.encounters (id, campaign_id, order_ids, origin, layout)
      VALUES (encounter_id, campaign, jsonb_build_array(player_id, target_id),
        CASE WHEN scene THEN '{"version":1,"phase":"life"}'::jsonb END,
        CASE WHEN scene THEN
          '{"version":1,"arena":{"key":"scene:fixture","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":9,"y":19},"hostileSlots":[],"cover":[]}}'::jsonb END);
    INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side, ref, body, hp_max, hp_current, seriously_wounded_threshold, sp_body)
      VALUES (player_id, encounter_id, true, 'Player', 'friendly', 6, 6, 40, 40, 20, 0),
        (target_id, encounter_id, false, 'Guard', 'hostile', 6, 6, 20, 20, 10, 4);
    INSERT INTO public.campaign_inventory (id, campaign_id, kind, slot, item_id, quantity, ammo_loaded)
      VALUES (weapon_id, campaign, 'weapon', 'weapon', 'heavy_pistol', 1, NULL);

    shot := jsonb_build_object(
      'encounter_id', encounter_id, 'round', 1, 'version', 0, 'active_index', 0, 'status', 'active',
      'order_ids', jsonb_build_array(player_id, target_id),
      'player', '{"hp_current":40,"wound_state":"none","mortal_save_failures":0}'::jsonb,
      'combatants', jsonb_build_array(
        '{"hp_current":40,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":15,"data":{"turn":{"round":1,"actionUsed":true,"shotsThisRound":1,"metresMoved":0}}}'::jsonb || jsonb_build_object('id', player_id),
        '{"hp_current":11,"wound_state":"light","death_save_penalty":0,"sp_head":0,"sp_body":3,"defeated":false,"initiative":8}'::jsonb || jsonb_build_object('id', target_id)),
      'ammo', jsonb_build_object('inventory_id', weapon_id, 'loaded', 7),
      'attack', jsonb_build_object('commandId', command_id, 'weaponItemId', 'heavy_pistol', 'expectedLoaded', NULL,
        'luckSpent', 2, 'expectedLuck', NULL, 'event', jsonb_build_object('type', 'attack',
          'campaign_id', campaign, 'summary', 'Hit', 'roll', '{"rolls":[8],"modifiers":[{"label":"Luck","value":2}]}'::jsonb,
          'data', '{"attacker":"Player","target":"Guard","hit":true,"hp_after":11,"sp_after":3}'::jsonb)));
    IF scene THEN shot := shot || '{"layout_version":1,"lifecycle_version":1,"events":[]}'::jsonb; END IF;

    PERFORM set_config('role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    PERFORM pg_temp.assert_attack(encounter_id, NULL, NULL, 20, 4, 0, 0);
    PERFORM set_config('test.reject_attack_luck', 'on', true);
    BEGIN
      PERFORM public.record_combat_attack(shot);
      RAISE EXCEPTION 'Luck write failure ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected attack Luck failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_attack_luck', 'off', true);
    PERFORM pg_temp.assert_attack(encounter_id, NULL, NULL, 20, 4, 0, 0);

    BEGIN
      PERFORM public.record_combat_attack(jsonb_set(shot, '{attack,expectedLoaded}', '8'));
      RAISE EXCEPTION 'stale inventory accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_combat_attack(jsonb_set(shot, '{attack,expectedLuck}', '5'));
      RAISE EXCEPTION 'stale Luck accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    PERFORM pg_temp.assert_attack(encounter_id, NULL, NULL, 20, 4, 0, 0);

    saved := public.record_combat_attack(shot);
    IF saved#>>'{receipt,id}' IS DISTINCT FROM command_id::text
      OR saved#>'{receipt,roll,rolls}' IS DISTINCT FROM '[8]'::jsonb
      OR public.record_combat_attack(shot) IS DISTINCT FROM saved
    THEN RAISE EXCEPTION 'retry did not recover the same attack receipt'; END IF;
    PERFORM pg_temp.assert_attack(encounter_id, 7, 3, 11, 3, 1, 1);

    BEGIN
      PERFORM public.record_combat_attack(jsonb_set(shot, '{attack,commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'competing attack from the same version accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_combat_attack(jsonb_set(shot, '{attack,luckSpent}', '1'));
      RAISE EXCEPTION 'reused command ID accepted with different costs';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

    PERFORM set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
    BEGIN
      PERFORM public.record_combat_attack(shot);
      RAISE EXCEPTION 'another owner recovered the receipt';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'encounter not found' THEN RAISE; END IF; END;
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);

    second_shot := jsonb_set(shot, '{version}', '1');
    second_shot := jsonb_set(second_shot, '{combatants,0,data,turn,shotsThisRound}', '2');
    second_shot := jsonb_set(second_shot, '{ammo,loaded}', '6');
    second_shot := jsonb_set(second_shot, '{attack}', (second_shot->'attack') || jsonb_build_object(
      'commandId', gen_random_uuid(), 'expectedLoaded', 7, 'luckSpent', 0,
      'event', (shot#>'{attack,event}') || '{"summary":"Miss","roll":{"rolls":[2]},"data":{"hit":false}}'::jsonb));
    PERFORM public.record_combat_attack(second_shot);
    PERFORM pg_temp.assert_attack(encounter_id, 6, 3, 11, 3, 2, 2);
    IF public.record_combat_attack(shot) IS DISTINCT FROM (saved || '{"current":false}'::jsonb)
      THEN RAISE EXCEPTION 'older receipt lost after a second shot'; END IF;

    -- Terminal attack. The completion receipt follows the attack in the Journal.
    PERFORM public.save_encounter_state(jsonb_set(jsonb_set(second_shot - 'attack' - 'ammo', '{version}', '2'), '{round}', '2'));
    final_blow := (second_shot - 'ammo') || '{"version":3,"round":2,"status":"friendlies_won"}'::jsonb;
    final_blow := jsonb_set(final_blow, '{combatants,0,data,turn}',
      '{"round":2,"actionUsed":true,"shotsThisRound":1,"metresMoved":0}');
    final_blow := jsonb_set(final_blow, '{combatants,1,defeated}', 'true');
    final_blow := jsonb_set(final_blow, '{attack}', (final_blow->'attack') || jsonb_build_object(
      'commandId', gen_random_uuid(), 'weaponItemId', 'medium_melee',
      'event', (shot#>'{attack,event}') || '{"summary":"Final hit","roll":{"rolls":[9]},"data":{"hit":true,"attack_style":"melee"}}'::jsonb));
    final_blow := final_blow || jsonb_build_object('completion', jsonb_build_object(
      'summary', 'Fight over', 'data', jsonb_build_object(
        'encounterId', encounter_id, 'status', 'friendlies_won', 'sceneResult', '{"version":1}'::jsonb)));
    saved := public.record_combat_attack(final_blow);
    IF public.record_combat_attack(final_blow) IS DISTINCT FROM saved
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter_id AND status = 'friendlies_won' AND version = 4)
      OR (SELECT count(*) FROM public.campaign_events e WHERE e.campaign_id = campaign AND e.type = 'encounter_ended') <> 1
      OR NOT EXISTS (SELECT 1 FROM public.campaign_events e JOIN public.campaign_events a
        ON a.id = (saved#>>'{receipt,id}')::uuid
        WHERE e.campaign_id = a.campaign_id AND e.type = 'encounter_ended' AND e.seq > a.seq)
      OR (SELECT ammo_loaded FROM public.campaign_inventory WHERE id = weapon_id) <> 6
    THEN RAISE EXCEPTION 'terminal attack did not preserve the outcome, receipt order or magazine'; END IF;

    PERFORM set_config('role', 'none', true);
  END LOOP;
END;
$$;
ROLLBACK;
