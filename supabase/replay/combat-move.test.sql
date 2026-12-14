BEGIN;
CREATE FUNCTION pg_temp.reject_move_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.type = 'move' AND current_setting('test.reject_move', true) = 'on'
    THEN RAISE EXCEPTION 'injected Move receipt failure'; END IF;
  IF NEW.type = current_setting('test.reject_event',true)
    THEN RAISE EXCEPTION 'injected receipt failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_move_receipt BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_move_receipt();

DO $$
DECLARE
  scene boolean;
  owner_id uuid := gen_random_uuid();
  character_id uuid;
  campaign uuid;
  encounter uuid;
  player_id uuid;
  enemy_id uuid;
  command_id uuid;
  prior_turn jsonb;
  moved_turn jsonb;
  movement jsonb;
  saved jsonb;
  second jsonb;
  second_saved jsonb;
  invalid jsonb;
  weapon_id uuid;
  reservation jsonb;
  released jsonb;
  contact jsonb;
  landing jsonb;
  aligned jsonb;
  ready jsonb := '{"round":1,"actionUsed":false,"shotsThisRound":0,"shotWeaponId":null,"metresMoved":0}';
BEGIN
  IF has_function_privilege('anon', 'public.record_combat_move(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  IF has_function_privilege('anon','public.record_combat_hold(jsonb)','execute')
    OR has_function_privilege('anon','public.resolve_held_attack(jsonb)','execute') THEN
    RAISE EXCEPTION 'anonymous hold execution granted'; END IF;
  INSERT INTO auth.users (id) VALUES (owner_id);

  FOREACH scene IN ARRAY ARRAY[false, true] LOOP
    character_id := gen_random_uuid();
    campaign := gen_random_uuid();
    encounter := gen_random_uuid();
    player_id := gen_random_uuid();
    enemy_id := gen_random_uuid();
    command_id := gen_random_uuid();
    -- A scene board Move keeps its ready Action. The typed legacy Move keeps
    -- the spent Action and both earlier attacks.
    prior_turn := CASE WHEN scene THEN
      '{"round":1,"actionUsed":false,"shotsThisRound":0,"shotWeaponId":null,"metresMoved":0}'::jsonb
      ELSE '{"round":1,"actionUsed":true,"shotsThisRound":2,"shotWeaponId":"heavy_pistol","metresMoved":0}'::jsonb END;
    moved_turn := prior_turn || '{"metresMoved":4}'::jsonb;

    INSERT INTO public.characters (id, user_id, name, role, creation_method)
      VALUES (character_id, owner_id, 'Player', 'solo', 'streetrat');
    INSERT INTO public.campaigns (id, user_id, character_id, name)
      VALUES (campaign, owner_id, character_id, 'Movement test');
    INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold,
      humanity_current, humanity_max) VALUES (campaign, 40, 40, 20, 40, 40);
    weapon_id := gen_random_uuid();
    INSERT INTO public.campaign_inventory (id,campaign_id,kind,slot,item_id,quantity,ammo_loaded)
      VALUES (weapon_id,campaign,'weapon','weapon','heavy_pistol',1,5);
    INSERT INTO public.encounters (id, campaign_id, beat_id, order_ids, origin, layout)
      VALUES (encounter, campaign, 'fight', jsonb_build_array(player_id, enemy_id),
        CASE WHEN scene THEN '{"version":1,"phase":"life"}'::jsonb END,
        CASE WHEN scene THEN
          '{"version":1,"arena":{"key":"scene:test","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":5,"y":5},"hostileSlots":[],"cover":[]}}'
          ::jsonb END);
    INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side,
      ref, body, hp_max, hp_current, seriously_wounded_threshold, initiative, data)
      VALUES (player_id, encounter, true, 'Player', 'friendly', 6, 6, 40, 40, 20, 15,
        jsonb_build_object('move', 4, 'position', '{"x":5,"y":5}'::jsonb, 'turn', prior_turn)),
        (enemy_id, encounter, false, 'Enemy', 'hostile', 5, 5, 30, 30, 15, 10,
          '{"position":{"x":5,"y":17}}');
    movement := jsonb_build_object('encounter_id', encounter, 'round', 1, 'version', 0,
      'status', 'active', 'active_index', 0, 'order_ids', jsonb_build_array(player_id, enemy_id),
      'player', '{"hp_current":40,"wound_state":"none","mortal_save_failures":0}'::jsonb,
      'combatants', jsonb_build_array(
        '{"hp_current":40,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":15}'::jsonb
          || jsonb_build_object('id', player_id, 'data', jsonb_build_object('move', 4, 'position', '{"x":5,"y":9}'::jsonb, 'turn', moved_turn)),
        '{"hp_current":30,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":10,"data":{"position":{"x":5,"y":17}}}'::jsonb
          || jsonb_build_object('id', enemy_id)),
      'move', jsonb_build_object('commandId', command_id, 'event', jsonb_build_object(
        'campaign_id', campaign, 'type', 'move', 'summary', 'Player moves 4 m.', 'beat_id', 'chosen-beat',
        'data', CASE WHEN scene THEN
          '{"metres":4,"to":{"x":5,"y":9},"path":[{"x":5,"y":5},{"x":5,"y":7},{"x":5,"y":9}],"coveredFrom":["Enemy"]}'::jsonb
          ELSE '{"metres":4,"from":12,"to":8,"towards":"closer"}'::jsonb END)));
    IF scene THEN movement := movement || '{"layout_version":1,"lifecycle_version":1,"events":[]}'; END IF;

    PERFORM set_config('role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', owner_id::text, true);
    -- A nested transaction leaves the Move fixture unchanged.
    BEGIN
      UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position}','{"x":5,"y":7}')
        WHERE id=enemy_id;
      UPDATE public.encounter_combatants SET data=jsonb_set(data,'{turn}',ready) WHERE id=player_id;
      contact := (movement-'move') || jsonb_build_object('contact',jsonb_build_object(
        'commandId',command_id,'event',jsonb_build_object('type','combat_contact','campaign_id',campaign,
        'summary','Shove','roll','{"success":true}'::jsonb,'data',jsonb_build_object('round',1,
        'targetId',enemy_id,'kind','shove','from','{"x":5,"y":7}'::jsonb,'to','{"x":7,"y":7}'::jsonb,'success',true))));
      contact := jsonb_set(contact,'{combatants,0,data,position}','{"x":5,"y":5}');
      contact := jsonb_set(contact,'{combatants,0,data,turn}',ready||'{"actionUsed":true}');
      contact := jsonb_set(contact,'{combatants,1,data,position}','{"x":7,"y":7}');
      -- An opening enemy turn left the alley player at loose metres. A
      -- refresh aligned the board, but never moved the persisted player.
      IF NOT scene THEN
        FOR landing IN SELECT value FROM jsonb_array_elements(
          '[{"x":5,"y":1},{"x":3,"y":3},{"x":5,"y":5},{"x":5,"y":3}]'::jsonb)
        LOOP
          BEGIN
            UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position}','{"x":6,"y":2}') WHERE id=player_id;
            UPDATE public.encounter_combatants SET data=jsonb_set(data,'{position}','{"x":5,"y":3}') WHERE id=enemy_id;
            second := jsonb_set(contact,'{combatants,0,data,position}','{"x":7,"y":3}');
            second := jsonb_set(second,'{combatants,1,data,position}',landing);
            second := jsonb_set(second,'{contact,event,data,from}','{"x":5,"y":3}');
            second := jsonb_set(second,'{contact,event,data,to}',landing);
            IF landing='{"x":5,"y":3}' THEN -- defender wins, no displacement
              second := jsonb_set(second,'{contact,event,data,success}','false');
              second := jsonb_set(second,'{contact,event,roll,success}','false');
            END IF;
            BEGIN
              PERFORM public.record_combat_contact(second);
              RAISE EXCEPTION 'Contact allowed an uncommitted actor shift';
            EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid close contact' THEN RAISE; END IF; END;
            aligned := jsonb_set(second-'contact','{combatants,0,data,turn}',ready);
            aligned := jsonb_set(aligned,'{combatants,1,data,position}','{"x":5,"y":3}');
            PERFORM public.save_encounter_state(aligned);
            IF EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id=campaign AND type='combat_contact')
              OR (SELECT data->'turn' FROM public.encounter_combatants WHERE id=player_id)<>ready
              THEN RAISE EXCEPTION 'alignment spent a turn or recorded a roll'; END IF;
            BEGIN
              PERFORM public.record_combat_contact(second);
              RAISE EXCEPTION 'old version accepted after alignment';
            EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
            second := jsonb_set(second,'{version}','1');
            saved := public.record_combat_contact(second);
            IF public.record_combat_contact(second) IS DISTINCT FROM saved
              OR (SELECT version FROM public.encounters WHERE id=encounter)<>2
              OR (SELECT data->'position' FROM public.encounter_combatants WHERE id=enemy_id) IS DISTINCT FROM landing
              OR (SELECT data#>'{turn,actionUsed}' FROM public.encounter_combatants WHERE id=player_id) IS DISTINCT FROM 'true'::jsonb
              OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='combat_contact')<>1
              THEN RAISE EXCEPTION 'opening alley Shove replay failed'; END IF;
            RAISE EXCEPTION 'restore alley fixture' USING ERRCODE='ZC003';
          EXCEPTION WHEN SQLSTATE 'ZC003' THEN NULL; END;
        END LOOP;
      END IF;
      BEGIN
        PERFORM public.record_combat_contact(jsonb_set(contact,'{combatants,0,data,turn,actionUsed}','false'));
        RAISE EXCEPTION 'unspent Action accepted';
      EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid close contact' THEN RAISE; END IF; END;
      BEGIN
        -- Fail the nested save after the receipt insert.
        PERFORM public.record_combat_contact(jsonb_set(contact,'{combatants,1,death_save_penalty}','-1'));
        RAISE EXCEPTION 'rejected exchange committed';
      EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid combatant state' THEN RAISE; END IF; END;
      IF EXISTS (SELECT 1 FROM public.campaign_events WHERE id=command_id)
        OR (SELECT version FROM public.encounters WHERE id=encounter)<>0
        OR (SELECT data->'turn' FROM public.encounter_combatants WHERE id=player_id)<>ready
        THEN RAISE EXCEPTION 'partial contact save'; END IF;
      BEGIN
        invalid := jsonb_set(contact,'{combatants,1,data,position}','{"x":5,"y":5}');
        PERFORM public.record_combat_contact(jsonb_set(invalid,'{contact,event,data,to}','{"x":5,"y":5}'));
        RAISE EXCEPTION 'occupied landing accepted';
      EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid contact destination' THEN RAISE; END IF; END;
      -- Last standing opponent. Keep current HP, close once, preserve event order on resend.
      BEGIN
        second := jsonb_set(contact,'{status}','"friendlies_won"');
        second := jsonb_set(second,'{combatants,1,defeated}','true');
        second := jsonb_set(second,'{combatants,1,data}','{"position":{"x":5,"y":7},"contactOutcome":"surrendered"}');
        second := jsonb_set(second,'{contact,event,data,to}','{"x":5,"y":7}');
        second := jsonb_set(second,'{contact,event,data,kind}','"yield"');
        second := second || jsonb_build_object('completion',jsonb_build_object('summary','Out alive',
          'data',jsonb_build_object('encounterId',encounter,'status','friendlies_won','sceneResult','{"version":1}'::jsonb)));
        saved := public.record_combat_contact(second);
        IF public.record_combat_contact(second) IS DISTINCT FROM saved
          OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id=encounter AND status='friendlies_won' AND version=1)
          OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id=enemy_id AND defeated AND hp_current=30)
          OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='encounter_ended'
            AND seq>(SELECT seq FROM public.campaign_events WHERE id=command_id))<>1
          OR (SELECT ammo_loaded FROM public.campaign_inventory WHERE id=weapon_id)<>5
          THEN RAISE EXCEPTION 'nonlethal ending replay'; END IF;
        RAISE EXCEPTION 'restore active encounter' USING ERRCODE='ZC002';
      EXCEPTION WHEN SQLSTATE 'ZC002' THEN NULL; END;
      saved := public.record_combat_contact(contact);
      IF public.record_combat_contact(contact) IS DISTINCT FROM saved
        OR (SELECT version FROM public.encounters WHERE id=encounter)<>1
        OR (SELECT data->'position' FROM public.encounter_combatants WHERE id=enemy_id)<>'{"x":7,"y":7}'::jsonb
        OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='combat_contact')<>1
        THEN RAISE EXCEPTION 'contact replay'; END IF;
      BEGIN
        PERFORM public.record_combat_contact(jsonb_set(contact,'{contact,commandId}',to_jsonb(gen_random_uuid())));
        RAISE EXCEPTION 'stale contact accepted';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
      BEGIN
        PERFORM public.record_combat_contact(jsonb_set(contact,'{contact,event,summary}','"changed"'));
        RAISE EXCEPTION 'modified contact accepted';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
      RAISE EXCEPTION 'restore Move fixture' USING ERRCODE='ZC001';
    EXCEPTION WHEN SQLSTATE 'ZC001' THEN NULL; END;
    PERFORM set_config('test.reject_move', 'on', true);
    BEGIN
      PERFORM public.record_combat_move(movement);
      RAISE EXCEPTION 'receipt failure was ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected Move receipt failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_move', 'off', true);

    IF EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id = campaign)
      OR (SELECT version FROM public.encounters WHERE id = encounter) <> 0
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id
        AND data->'position' = '{"x":5,"y":5}' AND data->'turn' = prior_turn)
    THEN RAISE EXCEPTION 'movement failure left partial changes'; END IF;

    BEGIN
      PERFORM public.record_combat_move(jsonb_set(movement, '{combatants,0,data,turn,actionUsed}', to_jsonb(NOT (prior_turn->>'actionUsed')::boolean)));
      RAISE EXCEPTION 'move was allowed to alter the Action';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid combat movement' THEN RAISE; END IF; END;

    saved := public.record_combat_move(movement);
    IF saved->'current' <> 'true' OR saved#>>'{receipt,id}' IS DISTINCT FROM command_id::text
      OR saved#>>'{receipt,beat_id}' IS DISTINCT FROM (CASE WHEN scene THEN 'fight' ELSE 'chosen-beat' END)
      OR NOT ((saved#>'{receipt,data}') @> (movement#>'{move,event,data}'))
      OR public.record_combat_move(movement) IS DISTINCT FROM saved
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign AND type = 'move') <> 1
      OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE id = encounter AND version = 1 AND round = 1 AND active_index = 0)
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id
        AND data->'position' = '{"x":5,"y":9}' AND data->'turn' = moved_turn)
    THEN RAISE EXCEPTION 'movement save or retry was inconsistent'; END IF;

    BEGIN
      PERFORM public.record_combat_move(jsonb_set(movement, '{move,commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'competing stale movement was accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_combat_move(jsonb_set(movement || '{"version":1}', '{move,commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'old client reset the running total';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    BEGIN
      PERFORM public.record_combat_move(jsonb_set(movement, '{move,event,summary}', '"changed"'));
      RAISE EXCEPTION 'altered command replayed as the original';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

    -- One diagonal after two straight steps. Same Action and attack counters.
    second := jsonb_set(movement || '{"version":1}', '{move,commandId}', to_jsonb(gen_random_uuid()));
    second := jsonb_set(second, '{combatants,0,data,position}', '{"x":7,"y":11}');
    second := jsonb_set(second, '{combatants,0,data,turn,metresMoved}', '7');
    second := jsonb_set(second, '{move,event,summary}', '"Player moves 3 m."');
    second := jsonb_set(second, '{move,event,data}',
      '{"metres":3,"costMetres":3,"path":[{"x":5,"y":9},{"x":7,"y":11}]}'::jsonb ||
      CASE WHEN scene THEN '{"to":{"x":7,"y":11}}'::jsonb ELSE '{"from":8,"to":5,"towards":"closer"}'::jsonb END);

    BEGIN
      PERFORM public.record_combat_move(jsonb_set(second, '{combatants,0,data,turn,metresMoved}', '3'));
      RAISE EXCEPTION 'second leg reset the counter';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    FOREACH invalid IN ARRAY ARRAY[
      jsonb_set(second, '{combatants,0,data,turn,shotsThisRound}', '1'),
      jsonb_set(second, '{combatants,0,data,move}', '8'),
      jsonb_set(second, '{move,event,data,path,0,x}', '1'),
      jsonb_set(jsonb_set(second, '{move,event,data,costMetres}', '2'), '{combatants,0,data,turn,metresMoved}', '6')
    ] LOOP
      BEGIN
        PERFORM public.record_combat_move(invalid);
        RAISE EXCEPTION 'invalid follow-up accepted';
      EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'invalid combat movement' THEN RAISE; END IF; END;
    END LOOP;

    PERFORM set_config('test.reject_move', 'on', true);
    BEGIN
      PERFORM public.record_combat_move(second);
      RAISE EXCEPTION 'second receipt failure was ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected Move receipt failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_move', 'off', true);
    IF (SELECT version FROM public.encounters WHERE id = encounter) <> 1
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign AND type = 'move') <> 1
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id
        AND data->'position' = '{"x":5,"y":9}' AND data->'turn' = moved_turn)
    THEN RAISE EXCEPTION 'failed stop damaged first leg'; END IF;

    second_saved := public.record_combat_move(second);
    IF second_saved->'current' <> 'true' OR public.record_combat_move(second) IS DISTINCT FROM second_saved
      OR public.record_combat_move(movement) IS DISTINCT FROM (saved || '{"current":false}')
      OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE id = player_id
        AND data->'position' = '{"x":7,"y":11}' AND data->'turn' = (moved_turn || '{"metresMoved":7}'))
    THEN RAISE EXCEPTION 'retry applied a stop twice or lost an Action'; END IF;
    BEGIN
      PERFORM public.record_combat_move(jsonb_set(second, '{move,commandId}', to_jsonb(gen_random_uuid())));
      RAISE EXCEPTION 'competing second leg was accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

    invalid := jsonb_set(second || '{"version":2}', '{move,commandId}', to_jsonb(gen_random_uuid()));
    invalid := jsonb_set(invalid, '{combatants,0,data,turn,metresMoved}', '10');
    invalid := jsonb_set(invalid, '{combatants,0,data,position}', '{"x":5,"y":9}');
    invalid := jsonb_set(invalid, '{move,event,data}', '{"metres":3,"costMetres":3,"path":[{"x":7,"y":11},{"x":5,"y":9}]}');
    BEGIN
      PERFORM public.record_combat_move(invalid);
      RAISE EXCEPTION 'overdrawn Move accepted';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;

    PERFORM public.save_encounter_state((second - 'move') || '{"version":2,"round":2}');
    IF public.record_combat_move(second) IS DISTINCT FROM (second_saved || '{"current":false}')
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = campaign AND type = 'move') <> 2
    THEN RAISE EXCEPTION 'late replay lost the second movement'; END IF;
    PERFORM public.record_combat_move(jsonb_set(movement || '{"version":3,"round":2}', '{move,commandId}', to_jsonb(gen_random_uuid()))
      || jsonb_build_object('combatants', jsonb_set(movement->'combatants', '{0,data,turn}',
        '{"round":2,"actionUsed":false,"shotsThisRound":0,"shotWeaponId":null,"metresMoved":4}')));
    IF (SELECT version FROM public.encounters WHERE id = encounter) <> 4
      THEN RAISE EXCEPTION 'next round did not refresh the budget'; END IF;
    -- A player reserves after a partial Move. Rejecting its receipt rolls back the spend.
    reservation := jsonb_build_object('encounter_id',encounter,'version',4,'commandId',gen_random_uuid(),
      'summary','Waiting for Enemy','beatId','fight','hold',jsonb_build_object('round',2,
        'targetId',enemy_id,'weaponId','heavy_pistol','trigger','closer','statLabel','REF','statValue',6,
        'skillLabel','Handgun','skillValue',5,'ammo',jsonb_build_object('inventoryId',weapon_id,'expectedLoaded',5,'ammoLoaded',4)));
    PERFORM set_config('test.reject_event','combat_held',true);
    BEGIN
      PERFORM public.record_combat_hold(reservation);
      RAISE EXCEPTION 'hold receipt failure ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected receipt failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_event','',true);
    IF (SELECT version FROM public.encounters WHERE id=encounter) <> 4
      OR (SELECT data ? 'held' FROM public.encounter_combatants WHERE id=player_id)
      THEN RAISE EXCEPTION 'hold partially saved'; END IF;
    saved := public.record_combat_hold(reservation);
    IF public.record_combat_hold(reservation) IS DISTINCT FROM saved OR NOT EXISTS (
      SELECT 1 FROM public.encounter_combatants WHERE id=player_id AND data->'held'=reservation->'hold'
        AND data->'turn' @> '{"round":2,"actionUsed":true,"shotsThisRound":0,"metresMoved":4}')
      OR (SELECT ammo_loaded FROM public.campaign_inventory WHERE id=weapon_id) <> 5
      THEN RAISE EXCEPTION 'reserve replay or cost incorrect'; END IF;
    FOREACH invalid IN ARRAY ARRAY[
      reservation||jsonb_build_object('commandId',gen_random_uuid()),
      reservation||jsonb_build_object('commandId',gen_random_uuid(),'version',5),
      jsonb_set(reservation,'{hold,trigger}','"step"')
    ] LOOP
      BEGIN
        PERFORM public.record_combat_hold(invalid);
        RAISE EXCEPTION 'changed, competing or already spent hold accepted';
      EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    END LOOP;
    released := (movement-'move') || jsonb_build_object('version',5,'round',3,
      'ammo',jsonb_build_object('inventory_id',weapon_id,'loaded',4),
      'events',jsonb_build_array(jsonb_build_object('campaign_id',campaign,'beat_id','fight',
        'type','attack','summary','Held Action','roll','{"total":17}'::jsonb,
        'data','{"player_attack":true,"reaction":{"round":2,"at":{"x":5,"y":15}}}'::jsonb)));
    released := jsonb_set(released,'{combatants,1,hp_current}','24');
    UPDATE public.campaign_inventory SET ammo_loaded=3 WHERE id=weapon_id;
    BEGIN
      PERFORM public.resolve_held_attack(released);
      RAISE EXCEPTION 'stale magazine overwritten';
    EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
    UPDATE public.campaign_inventory SET ammo_loaded=5 WHERE id=weapon_id;
    PERFORM set_config('test.reject_event','attack',true);
    BEGIN
      PERFORM public.resolve_held_attack(released);
      RAISE EXCEPTION 'attack receipt failure ignored';
    EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected receipt failure' THEN RAISE; END IF; END;
    PERFORM set_config('test.reject_event','',true);
    IF (SELECT version FROM public.encounters WHERE id=encounter) <> 5
      OR (SELECT ammo_loaded FROM public.campaign_inventory WHERE id=weapon_id) <> 5
      OR (SELECT hp_current FROM public.encounter_combatants WHERE id=enemy_id) <> 30
      THEN RAISE EXCEPTION 'partial release'; END IF;
    PERFORM public.resolve_held_attack(released);
    PERFORM public.resolve_held_attack(released);
    IF (SELECT version FROM public.encounters WHERE id=encounter) <> 6
      OR (SELECT ammo_loaded FROM public.campaign_inventory WHERE id=weapon_id) <> 4
      OR (SELECT hp_current FROM public.encounter_combatants WHERE id=enemy_id) <> 24
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='attack')<>1
      OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='combat_held')<>1
      OR public.record_combat_hold(reservation) IS DISTINCT FROM (saved||'{"current":false}')
      THEN RAISE EXCEPTION 'lost response duplicated or changed a held action'; END IF;
    -- A watched scene Move writes the reaction first and the Move receipt
    -- last. Reject that last insert after damage to test the whole boundary.
    IF scene THEN
      UPDATE public.encounter_combatants SET data=data || '{"watch":{"round":3,"label":"Door","zone":[{"x":5,"y":11}]}}'
        WHERE id=enemy_id;
      movement := jsonb_set(movement || '{"round":3,"version":6}', '{move,commandId}',to_jsonb(gen_random_uuid()));
      movement := jsonb_set(movement,'{move,event,data}',
        '{"metres":2,"costMetres":2,"to":{"x":5,"y":11},"path":[{"x":5,"y":9},{"x":5,"y":11}]}');
      movement := jsonb_set(movement,'{combatants,0,data,position}','{"x":5,"y":11}');
      movement := jsonb_set(movement,'{combatants,0,data,turn}',
        '{"round":3,"metresMoved":2,"actionUsed":false,"shotsThisRound":0,"shotWeaponId":null}');
      movement := jsonb_set(movement,'{combatants,0,hp_current}','35');
      movement := jsonb_set(movement,'{player,hp_current}','35');
      movement := jsonb_set(movement,'{combatants,1,hp_current}','24');
      movement := jsonb_set(movement,'{combatants,1,data,watch}',
        '{"round":3,"label":"Door","zone":[{"x":5,"y":11}],"spent":true}');
      movement := jsonb_set(movement,'{events}',
        '[{"type":"attack","summary":"Reaction","data":{"player_attack":false,"reaction":{"round":3,"at":{"x":5,"y":11}}},"roll":{"total":20}}]');
      PERFORM set_config('test.reject_move','on',true);
      BEGIN
        PERFORM public.record_combat_move(movement);
        RAISE EXCEPTION 'watched move receipt failure ignored';
      EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected Move receipt failure' THEN RAISE; END IF; END;
      PERFORM set_config('test.reject_move','off',true);
      IF (SELECT version FROM public.encounters WHERE id=encounter)<>6
        OR (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=campaign)<>40
        OR (SELECT data#>'{watch,spent}' FROM public.encounter_combatants WHERE id=enemy_id) IS NOT NULL
        OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='attack')<>1
        THEN RAISE EXCEPTION 'partial enemy reaction'; END IF;
      saved := public.record_combat_move(movement);
      IF public.record_combat_move(movement) IS DISTINCT FROM saved
        OR (SELECT version FROM public.encounters WHERE id=encounter)<>7
        OR (SELECT hp_current FROM public.campaign_vitals WHERE campaign_id=campaign)<>35
        OR (SELECT data#>'{watch,spent}' FROM public.encounter_combatants WHERE id=enemy_id) IS DISTINCT FROM 'true'::jsonb
        OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=campaign AND type='attack')<>2
        THEN RAISE EXCEPTION 'enemy reaction replay failed'; END IF;
    END IF;
    PERFORM set_config('role', 'none', true);
  END LOOP;
END;
$$;
ROLLBACK;
