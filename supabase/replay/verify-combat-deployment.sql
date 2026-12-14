-- Read-only release check. Run in the target database before publishing a client.
-- Also verify actual API exposure with the signed-in browser smoke test.
DO $$
DECLARE
  endpoint text;
  signature regprocedure;
BEGIN
  FOREACH endpoint IN ARRAY ARRAY['record_combat_hold','resolve_held_attack','record_combat_move','record_combat_contact','record_scene_interaction'] LOOP
    signature := to_regprocedure(format('public.%I(jsonb)',endpoint));
    IF signature IS NULL OR NOT EXISTS (
      SELECT 1 FROM pg_proc
      WHERE oid = signature AND proargnames[1] = 'payload'
        AND prorettype = 'jsonb'::regtype AND NOT prosecdef
        AND has_function_privilege('authenticated',oid,'EXECUTE')
        AND NOT has_function_privilege('anon',oid,'EXECUTE')
    ) THEN
      RAISE EXCEPTION 'Check deployment of public.%(payload jsonb) and execution grants',endpoint;
    END IF;
  END LOOP;
  -- The signature predates the new tactics. An older body still answers
  -- requests but rejects the player's confirmation.
  IF NOT (pg_get_functiondef('public.record_scene_interaction(jsonb)'::regprocedure)
       LIKE ALL (ARRAY['%''pocket''%', '%''report''%', '%''chime''%'])) THEN
    RAISE EXCEPTION 'Apply the office plays migration 20261214020000 before publishing';
  END IF;
  IF NOT (pg_get_functiondef('public.record_scene_interaction(jsonb)'::regprocedure)
       LIKE ALL (ARRAY['%''alibi''%', '%''lead''%', '%''sign''%', '%''rift''%'])) THEN
    RAISE EXCEPTION 'Apply 20261214030000_living_game_master.sql before publishing';
  END IF;
END;
$$;
