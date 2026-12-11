-- Reload is one encounter command. Its Journal row doubles as the durable retry receipt.
CREATE OR REPLACE FUNCTION public.record_combat_reload(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  command jsonb := payload->'reload';
  outcome jsonb := command->'data';
  command_id uuid := (command->>'commandId')::uuid;
  expected integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  weapon_id uuid := (payload->'ammo'->>'inventory_id')::uuid;
  actor uuid;
  spent_turn jsonb;
  stack jsonb;
  paid integer := 0;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e
    JOIN public.campaigns c ON c.id = e.campaign_id
    WHERE e.id = (payload->>'encounter_id')::uuid AND c.user_id = auth.uid()
    FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;

  -- PT409 is a final conflict. PostgREST can retry a serialization failure itself.
  SELECT * INTO receipt FROM public.campaign_events
    WHERE campaign_id = fight.campaign_id AND id = command_id;
  IF FOUND THEN
    IF receipt.type <> 'reload' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    RETURN jsonb_build_object('summary', receipt.summary, 'current', fight.version = expected + 1 AND fight.status = 'active');
  END IF;

  IF expected IS DISTINCT FROM fight.version OR fight.status <> 'active'
    OR payload->>'status' IS DISTINCT FROM 'active'
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = fight.campaign_id AND status = 'active')
  THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
  -- The engine supplies the turn and inventory plan. Bind them to the player on the clock
  -- and check the expected inventory counts, since other controls can also change them.
  SELECT id INTO actor FROM public.encounter_combatants
    WHERE encounter_id = fight.id AND is_player AND id::text = fight.order_ids->>fight.active_index
      AND (data->'turn' @> jsonb_build_object('round', fight.round, 'actionUsed', true)) IS NOT TRUE;
  SELECT entry->'data'->'turn' INTO spent_turn FROM jsonb_array_elements(payload->'combatants') entry
    WHERE entry->>'id' = actor::text;
  IF actor IS NULL OR (spent_turn @> jsonb_build_object('round', fight.round, 'actionUsed', true)) IS NOT TRUE
    OR payload->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR payload->'active_index' IS DISTINCT FROM to_jsonb(fight.active_index)
    OR payload->'order_ids' IS DISTINCT FROM fight.order_ids
  THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  IF command_id IS NULL OR jsonb_typeof(command->'reserves') IS DISTINCT FROM 'array'
    OR jsonb_typeof(command->'summary') IS DISTINCT FROM 'string'
    OR outcome->'loaded' IS DISTINCT FROM payload->'ammo'->'loaded'
    OR jsonb_typeof(outcome->'rounds') IS DISTINCT FROM 'number'
    OR (outcome->>'rounds')::integer <= 0 THEN RAISE EXCEPTION 'invalid reload'; END IF;
  PERFORM 1 FROM public.campaign_inventory
    WHERE id = weapon_id AND campaign_id = fight.campaign_id AND item_id = outcome->>'itemId'
      AND (slot = 'weapon' OR slot IS NULL OR slot LIKE 'package:%')
      AND quantity > 0 AND condition <> 'broken' AND ammo_loaded = (command->>'expectedLoaded')::integer
      AND greatest(0, ammo_loaded) + (outcome->>'rounds')::integer = (outcome->>'loaded')::integer
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'reload inventory changed' USING ERRCODE = 'PT409'; END IF;

  PERFORM public.save_encounter_state(payload - 'reload');
  FOR stack IN SELECT value FROM jsonb_array_elements(command->'reserves') LOOP
    UPDATE public.campaign_inventory SET quantity = (stack->>'after')::integer
      WHERE campaign_id = fight.campaign_id AND id = (stack->>'id')::uuid AND id <> weapon_id
        AND item_id = stack->>'itemId'
        AND (kind = 'ammunition' OR slot = 'ammunition' OR right(item_id, 5) = '_ammo')
        AND quantity = (stack->>'before')::integer
        AND (stack->>'after')::integer BETWEEN 0 AND quantity - 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'reload inventory changed' USING ERRCODE = 'PT409'; END IF;
    paid := paid + (stack->>'before')::integer - (stack->>'after')::integer;
  END LOOP;
  IF paid <> (outcome->>'rounds')::integer THEN RAISE EXCEPTION 'invalid reload inventory total'; END IF;

  INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, summary, data)
    VALUES (command_id, fight.campaign_id, fight.beat_id, 'reload', command->>'summary',
      outcome || jsonb_build_object('encounterId', fight.id, 'commandHash', fingerprint))
    RETURNING * INTO receipt;
  RETURN jsonb_build_object('summary', receipt.summary, 'current', true);
END;
$$;

REVOKE ALL ON FUNCTION public.record_combat_reload(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_combat_reload(jsonb) TO authenticated;
