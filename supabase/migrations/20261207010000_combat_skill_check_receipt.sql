-- A resolved combat check belongs in the same versioned write as its Action.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.save_encounter_state(jsonb)'::regprocedure);
  old_guard constant text := $guard$v_event->>'type' NOT IN ('attack','death_save','morale','cover_damaged')$guard$;
  new_guard constant text := $guard$v_event->>'type' NOT IN ('attack','death_save','morale','cover_damaged','skill_check')$guard$;
BEGIN
  IF strpos(definition, new_guard) > 0 THEN RETURN; END IF;
  IF strpos(definition, old_guard) = 0 THEN
    RAISE EXCEPTION 'save_encounter_state combat receipt allowlist differed from baseline';
  END IF;
  EXECUTE replace(definition, old_guard, new_guard);
END
$migration$;
