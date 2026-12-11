-- The attack's Journal row is also the durable receipt for the command.
CREATE OR REPLACE FUNCTION public.record_combat_attack(payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  command jsonb := payload->'attack';
  attack_event jsonb := command->'event';
  command_id uuid := (command->>'commandId')::uuid;
  expected_version integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  magazine jsonb := payload->'ammo';
  completion jsonb := payload->'completion';
  luck_spent integer := (command->>'luckSpent')::integer;
  expected_luck integer := (command->>'expectedLuck')::integer;
  receipt_beat text;
  luck_pool integer;
  luck_max integer;
  actor public.encounter_combatants%ROWTYPE;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e
    JOIN public.campaigns c ON c.id = e.campaign_id
    WHERE e.id = (payload->>'encounter_id')::uuid AND c.user_id = auth.uid()
    FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;

  -- A replay remains valid if another command has since advanced or ended the fight.
  SELECT * INTO receipt FROM public.campaign_events
    WHERE campaign_id = fight.campaign_id AND id = command_id;
  IF FOUND THEN
    IF receipt.type <> 'attack' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;
    RETURN jsonb_build_object('current', fight.version = expected_version + 1,
      'receipt', to_jsonb(receipt));
  END IF;

  IF expected_version IS DISTINCT FROM fight.version OR fight.status <> 'active'
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id = fight.campaign_id AND status = 'active')
  THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  SELECT * INTO actor FROM public.encounter_combatants
    WHERE encounter_id = fight.id AND is_player AND NOT defeated
      AND id::text = fight.order_ids->>fight.active_index;
  IF NOT FOUND OR payload->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR payload->'active_index' IS DISTINCT FROM to_jsonb(fight.active_index)
    OR payload->'order_ids' IS DISTINCT FROM fight.order_ids
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE = 'PT409'; END IF;

  IF command_id IS NULL OR attack_event->>'type' IS DISTINCT FROM 'attack'
    OR attack_event->>'campaign_id' IS DISTINCT FROM fight.campaign_id::text
    OR jsonb_typeof(attack_event->'roll') IS DISTINCT FROM 'object'
    OR jsonb_typeof(attack_event->'data') IS DISTINCT FROM 'object'
    OR luck_spent IS NULL OR luck_spent < 0
    OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'combatants') entry
      WHERE entry->>'id' = actor.id::text
        AND entry->'data'->'turn' @> jsonb_build_object('round', fight.round, 'actionUsed', true))
  THEN RAISE EXCEPTION 'invalid combat attack'; END IF;

  IF jsonb_typeof(magazine) = 'object' THEN
    -- A Counter or another inventory writer can change a magazine without
    -- touching the encounter version. Lock the exact row before saving.
    PERFORM 1 FROM public.campaign_inventory
      WHERE id = (magazine->>'inventory_id')::uuid AND campaign_id = fight.campaign_id
        AND item_id = command->>'weaponItemId' AND quantity > 0 AND condition <> 'broken'
        AND ammo_loaded IS NOT DISTINCT FROM (command->>'expectedLoaded')::integer
      FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'attack inventory changed' USING ERRCODE = 'PT409'; END IF;
  END IF;

  -- Save the attack before the encounter ending so the Journal keeps turn order.
  -- All writes are in this transaction, including the scene completion trigger.
  receipt_beat := CASE WHEN fight.origin IS NULL THEN attack_event->>'beat_id' ELSE fight.beat_id END;
  INSERT INTO public.campaign_events (id, campaign_id, beat_id, type, summary, data, roll)
    VALUES (command_id, fight.campaign_id, receipt_beat,
      'attack', attack_event->>'summary',
      (attack_event->'data') || jsonb_build_object('encounterId', fight.id, 'commandHash', fingerprint),
      attack_event->'roll')
    RETURNING * INTO receipt;
  PERFORM public.save_encounter_state(payload - 'attack');

  IF luck_spent > 0 THEN
    SELECT greatest(0, stats.luck) INTO luck_max
      FROM public.campaigns c LEFT JOIN public.character_stats stats ON stats.character_id = c.character_id
      WHERE c.id = fight.campaign_id;
    SELECT luck_current INTO luck_pool FROM public.campaign_vitals WHERE campaign_id = fight.campaign_id;
    -- save_encounter_state already holds the vitals row lock.
    IF luck_pool IS DISTINCT FROM expected_luck OR luck_spent > least(luck_max, greatest(0, coalesce(luck_pool, luck_max)))
      THEN RAISE EXCEPTION 'attack Luck changed' USING ERRCODE = 'PT409'; END IF;
    UPDATE public.campaign_vitals
      SET luck_current = least(luck_max, greatest(0, coalesce(luck_pool, luck_max))) - luck_spent
      WHERE campaign_id = fight.campaign_id;
  END IF;

  IF fight.origin IS NULL AND payload->>'status' <> 'active' THEN
    IF jsonb_typeof(completion->'summary') IS DISTINCT FROM 'string'
      OR completion->'data'->>'encounterId' IS DISTINCT FROM fight.id::text
      OR completion->'data'->>'status' IS DISTINCT FROM payload->>'status'
    THEN RAISE EXCEPTION 'encounter completion receipt required'; END IF;
    INSERT INTO public.campaign_events (campaign_id, beat_id, type, summary, data)
      VALUES (fight.campaign_id, receipt_beat,
        'encounter_ended', completion->>'summary', completion->'data');
  END IF;

  RETURN jsonb_build_object('current', true, 'receipt', to_jsonb(receipt));
END;
$$;

REVOKE ALL ON FUNCTION public.record_combat_attack(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_combat_attack(jsonb) TO authenticated;
