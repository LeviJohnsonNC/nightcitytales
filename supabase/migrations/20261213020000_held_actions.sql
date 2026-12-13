-- Reserve a single conditional attack, without moving anybody or taking ammunition.
CREATE OR REPLACE FUNCTION public.record_combat_hold(payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  command_id uuid := (payload->>'commandId')::uuid;
  expected_version integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  held jsonb := payload->'hold';
  ammo jsonb := held->'ammo';
  prior jsonb;
  spent jsonb;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id=e.campaign_id
    WHERE e.id=(payload->>'encounter_id')::uuid AND c.user_id=auth.uid() FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;
  SELECT * INTO receipt FROM public.campaign_events WHERE campaign_id=fight.campaign_id AND id=command_id;
  IF FOUND THEN
    IF receipt.type <> 'combat_held' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
    RETURN jsonb_build_object('current',fight.status='active' AND fight.version=expected_version+1,'receipt',to_jsonb(receipt));
  END IF;

  SELECT * INTO actor FROM public.encounter_combatants WHERE encounter_id=fight.id AND is_player
    AND NOT defeated AND id::text=fight.order_ids->>fight.active_index
    AND NOT (wound_state='mortal' AND data->'deathSaveRound' IS DISTINCT FROM to_jsonb(fight.round));
  IF NOT FOUND OR expected_version IS DISTINCT FROM fight.version OR fight.status <> 'active'
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id=fight.campaign_id AND status='active')
    OR held->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements_text(fight.order_ids) WITH ORDINALITY AS o(id,seq)
      JOIN public.encounter_combatants c ON c.id::text=o.id AND c.encounter_id=fight.id
      WHERE o.id=held->>'targetId' AND o.seq>fight.active_index+1
        AND c.side='hostile' AND NOT c.defeated AND c.hp_current>0)
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
  prior := CASE WHEN actor.data#>'{turn,round}'=to_jsonb(fight.round) THEN actor.data->'turn' ELSE '{}'::jsonb END;
  IF coalesce((prior->>'actionUsed')::boolean,false) OR coalesce((prior->>'shotsThisRound')::integer,0)<>0
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
  IF command_id IS NULL OR nullif(payload->>'summary','') IS NULL
    OR coalesce(held->>'trigger','') NOT IN ('step','closer') OR nullif(held->>'weaponId','') IS NULL
    OR jsonb_typeof(held->'statLabel') IS DISTINCT FROM 'string' OR jsonb_typeof(held->'skillLabel') IS DISTINCT FROM 'string'
    OR jsonb_typeof(held->'statValue') IS DISTINCT FROM 'number' OR jsonb_typeof(held->'skillValue') IS DISTINCT FROM 'number'
    THEN RAISE EXCEPTION 'invalid held action'; END IF;
  IF ammo IS NOT NULL THEN
    PERFORM 1 FROM public.campaign_inventory WHERE campaign_id=fight.campaign_id
      AND id=(ammo->>'inventoryId')::uuid AND item_id=held->>'weaponId' AND quantity>0 AND condition<>'broken'
      AND ammo_loaded IS NOT DISTINCT FROM (ammo->>'expectedLoaded')::integer
      AND (ammo->>'ammoLoaded')::integer>=0
      AND (ammo_loaded IS NULL OR ammo_loaded=(ammo->>'ammoLoaded')::integer+1) FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'attack inventory changed' USING ERRCODE='PT409'; END IF;
  END IF;

  spent := jsonb_build_object('round',fight.round,'metresMoved',coalesce(prior->'metresMoved','0'::jsonb),
    'actionUsed',true,'shotsThisRound',0,'shotWeaponId',null);
  UPDATE public.encounter_combatants SET data=data||jsonb_build_object('turn',spent,'held',held)
    WHERE id=actor.id;
  UPDATE public.encounters SET version=version+1 WHERE id=fight.id;
  INSERT INTO public.campaign_events (id,campaign_id,beat_id,type,summary,data)
    VALUES (command_id,fight.campaign_id,CASE WHEN fight.origin IS NULL THEN payload->>'beatId' ELSE fight.beat_id END,
      'combat_held',payload->>'summary',jsonb_build_object('encounterId',fight.id,'round',fight.round,
      'targetId',held->>'targetId','trigger',held->>'trigger','weaponId',held->>'weaponId','commandHash',fingerprint))
    RETURNING * INTO receipt;
  RETURN jsonb_build_object('current',true,'receipt',to_jsonb(receipt));
END;
$$;

-- An inventory writer can change a magazine independently of the encounter.
-- On replay, let the original transaction verify its fingerprint first.
CREATE OR REPLACE FUNCTION public.resolve_held_attack(payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  held jsonb;
  ammo jsonb;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id=e.campaign_id
    WHERE e.id=(payload->>'encounter_id')::uuid AND c.user_id=auth.uid() FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;
  IF fight.version=(payload->>'version')::integer THEN
    SELECT data->'held' INTO held FROM public.encounter_combatants WHERE encounter_id=fight.id AND is_player AND NOT defeated;
    ammo := held->'ammo';
    IF held->'round' IS DISTINCT FROM to_jsonb(fight.round)
      OR (SELECT count(*) FROM jsonb_array_elements(payload->'events') evt WHERE evt->>'type'='attack'
        AND evt#>'{data,reaction,round}'=to_jsonb(fight.round) AND evt#>'{data,player_attack}'='true'::jsonb)<>1
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'combatants') c WHERE c->'data' ? 'held')
      OR (ammo IS NULL AND payload ? 'ammo')
      THEN RAISE EXCEPTION 'invalid held attack'; END IF;
    IF ammo IS NOT NULL THEN
      PERFORM 1 FROM public.campaign_inventory WHERE campaign_id=fight.campaign_id
        AND id=(ammo->>'inventoryId')::uuid AND item_id=held->>'weaponId' AND quantity>0 AND condition<>'broken'
        AND ammo_loaded IS NOT DISTINCT FROM (ammo->>'expectedLoaded')::integer
        AND payload->'ammo'=jsonb_build_object('inventory_id',id,'loaded',ammo->'ammoLoaded') FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'attack inventory changed' USING ERRCODE='PT409'; END IF;
    END IF;
  END IF;
  IF payload ? 'arrival' THEN RETURN public.record_backup_arrival(payload); END IF;
  RETURN public.record_combat_resolution(payload);
END;
$$;
REVOKE ALL ON FUNCTION public.record_combat_hold(jsonb), public.resolve_held_attack(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_combat_hold(jsonb), public.resolve_held_attack(jsonb) TO authenticated;
