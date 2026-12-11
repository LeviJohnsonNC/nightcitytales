-- One scene-backed fight, two reserve stacks. All fixtures and fault injection roll back.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id, user_id, name, role, creation_method)
VALUES ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Reload test', 'solo', 'streetrat');
INSERT INTO public.campaigns (id, user_id, character_id, name)
VALUES ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Reload test');
INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold, humanity_current, humanity_max)
VALUES ('00000000-0000-0000-0000-000000000003', 40, 40, 20, 40, 40);
INSERT INTO public.encounters (id, campaign_id, order_ids, origin, layout)
VALUES ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003',
  '["00000000-0000-0000-0000-000000000005"]', '{"version":1,"phase":"life"}',
  '{"version":1,"arena":{"key":"scene:fixture","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":9,"y":19},"hostileSlots":[],"cover":[]}}');
INSERT INTO public.encounter_combatants (id, encounter_id, is_player, name, side, ref, body, hp_max, hp_current, seriously_wounded_threshold)
VALUES ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000004', true, 'Player', 'friendly', 6, 6, 40, 40, 20);
INSERT INTO public.campaign_inventory (id, campaign_id, kind, slot, item_id, quantity, ammo_loaded) VALUES
  ('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003', 'weapon', 'weapon', 'heavy_pistol', 1, 5),
  ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000003', 'ammunition', 'ammunition', 'basic_ammo', 1, NULL),
  ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', 'ammunition', 'ammunition', 'basic_ammo', 20, NULL);

CREATE FUNCTION pg_temp.reject_reload() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.type = 'reload' AND current_setting('test.reject_reload', true) = 'yes'
    THEN RAISE EXCEPTION 'injected receipt failure'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reject_reload BEFORE INSERT ON public.campaign_events
FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_reload();

CREATE FUNCTION pg_temp.assert_reload(loaded integer, reserve integer, spent boolean, receipts integer, revision integer)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.campaign_inventory WHERE item_id = 'heavy_pistol' AND ammo_loaded = loaded)
    OR (SELECT sum(quantity) FROM public.campaign_inventory WHERE kind = 'ammunition') IS DISTINCT FROM reserve::bigint
    OR NOT EXISTS (SELECT 1 FROM public.encounter_combatants WHERE is_player
      AND coalesce((data#>>'{turn,actionUsed}')::boolean, false) = spent
      AND coalesce((data#>>'{turn,metresMoved}')::integer, 0) = 0)
    OR (SELECT count(*) FROM public.campaign_events WHERE type = 'reload') <> receipts
    OR NOT EXISTS (SELECT 1 FROM public.encounters WHERE version = revision)
    THEN RAISE EXCEPTION 'unexpected magazine, reserve, turn budget, receipt count or encounter version'; END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  payload jsonb := '{
    "encounter_id":"00000000-0000-0000-0000-000000000004","round":1,"version":0,
    "layout_version":1,"lifecycle_version":1,"events":[],"active_index":0,"status":"active",
    "order_ids":["00000000-0000-0000-0000-000000000005"],
    "player":{"hp_current":40,"wound_state":"none","mortal_save_failures":0},
    "combatants":[{"id":"00000000-0000-0000-0000-000000000005","hp_current":40,"wound_state":"none","death_save_penalty":0,"sp_head":0,"sp_body":0,"defeated":false,"initiative":15,"data":{"turn":{"round":1,"actionUsed":true,"metresMoved":0}}}],
    "ammo":{"inventory_id":"00000000-0000-0000-0000-000000000006","loaded":8},
    "reload":{"commandId":"00000000-0000-0000-0000-000000000009","expectedLoaded":5,
      "summary":"Reloaded the Heavy Pistol — 3 rounds, 8/8.","data":{"itemId":"heavy_pistol","loaded":8,"rounds":3},
      "reserves":[{"id":"00000000-0000-0000-0000-000000000007","itemId":"basic_ammo","before":1,"after":0},
                  {"id":"00000000-0000-0000-0000-000000000008","itemId":"basic_ammo","before":20,"after":18}]}
  }';
  rival jsonb := jsonb_set(payload, '{reload,commandId}', '"00000000-0000-0000-0000-000000000010"');
  saved jsonb;
BEGIN
  IF has_function_privilege('anon', 'public.record_combat_reload(jsonb)', 'execute') THEN
    RAISE EXCEPTION 'anonymous execution granted'; END IF;
  PERFORM pg_temp.assert_reload(5, 21, false, 0, 0);
  PERFORM set_config('test.reject_reload', 'yes', true);
  BEGIN
    PERFORM public.record_combat_reload(payload);
    RAISE EXCEPTION 'receipt failure ignored';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'injected receipt failure' THEN RAISE; END IF; END;
  PERFORM pg_temp.assert_reload(5, 21, false, 0, 0);
  PERFORM set_config('test.reject_reload', 'no', true);

  BEGIN
    PERFORM public.record_combat_reload(jsonb_set(payload, '{reload,reserves,1,before}', '19'));
    RAISE EXCEPTION 'stale reserve accepted';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  PERFORM pg_temp.assert_reload(5, 21, false, 0, 0);

  BEGIN
    PERFORM public.record_combat_reload(jsonb_set(payload, '{reload,expectedLoaded}', '6'));
    RAISE EXCEPTION 'stale magazine accepted';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  PERFORM pg_temp.assert_reload(5, 21, false, 0, 0);

  saved := public.record_combat_reload(payload);
  IF saved IS DISTINCT FROM jsonb_build_object('summary', payload#>>'{reload,summary}', 'current', true)
    OR public.record_combat_reload(payload) IS DISTINCT FROM saved THEN RAISE EXCEPTION 'retry lost saved result'; END IF;
  PERFORM pg_temp.assert_reload(8, 18, true, 1, 1);
  BEGIN
    PERFORM public.record_combat_reload(rival);
    RAISE EXCEPTION 'stale competing reload accepted';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.record_combat_reload(jsonb_set(payload, '{reload,summary}', '"Different command"'));
    RAISE EXCEPTION 'reused receipt ID accepted for a different command';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  BEGIN
    PERFORM public.record_combat_reload(jsonb_set(rival, '{version}', '1'));
    RAISE EXCEPTION 'spent Action accepted';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL; END;
  PERFORM pg_temp.assert_reload(8, 18, true, 1, 1);

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000099', true);
  BEGIN
    PERFORM public.record_combat_reload(payload);
    RAISE EXCEPTION 'another owner recovered the receipt';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'encounter not found' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);

  -- A later encounter save must not erase the earlier command's outcome or restart its turn.
  PERFORM public.save_encounter_state(jsonb_set(payload - 'reload' - 'ammo', '{version}', '1'));
  IF public.record_combat_reload(payload) IS DISTINCT FROM (saved || '{"current":false}'::jsonb)
    THEN RAISE EXCEPTION 'late retry lost its receipt'; END IF;
  PERFORM pg_temp.assert_reload(8, 18, true, 1, 2);
END;
$$;
ROLLBACK;
