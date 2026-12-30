-- A confirmed quote is a player decision in the TypeScript engine. As with Life
-- income, compare the state it read under the campaign lock. The event id IS
-- the request id. A retry cannot write the purse or hand over the goods twice.
CREATE OR REPLACE FUNCTION public.apply_shop_deal(payload jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cid uuid := (payload->>'campaign')::uuid;
  req uuid := (payload->>'request')::uuid;
  visit text := payload->>'visit';
  at_place text := payload->>'place';
  b jsonb := payload->'before';
  q jsonb := payload->'quote';
  r jsonb := payload->'receipt';
  d jsonb := r->'data';
  stack jsonb := payload->'stack';
  buying boolean := r->>'type' = 'purchase';
  price integer := (q->>'cost')::integer;
  qty integer := (q#>>'{got,quantity}')::integer;
  mins integer := (q->>'minutes')::integer;
  new_day integer := (payload#>>'{after,day}')::integer;
  new_min integer := (payload#>>'{after,minute}')::integer;
  c public.campaigns%ROWTYPE;
  cash integer;
  latest bigint;
  prior public.campaign_events%ROWTYPE;
  old jsonb;
  x jsonb;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id = cid AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  SELECT * INTO prior FROM public.campaign_events WHERE id = req AND campaign_id = cid;
  IF FOUND THEN
    RETURN prior.type IS NOT DISTINCT FROM r->>'type' AND prior.data IS NOT DISTINCT FROM d;
  END IF;
  SELECT eurobucks INTO cash FROM public.campaign_vitals WHERE campaign_id = cid FOR UPDATE;
  IF NOT FOUND OR c.status <> 'active' OR c.phase NOT IN ('life','hook')
    OR c.phase IS DISTINCT FROM b->>'phase' OR c.location_key IS DISTINCT FROM b->>'location_key'
    OR c.day IS DISTINCT FROM (b->>'day')::integer OR c.minute IS DISTINCT FROM (b->>'minute')::integer
    OR cash IS DISTINCT FROM (b->>'cash')::integer
  THEN RETURN false; END IF;

  IF req IS NULL OR coalesce(visit,'') = '' OR buying IS NULL OR r->>'type' NOT IN ('purchase','hold_placed')
    OR price IS NULL OR price NOT BETWEEN 0 AND cash OR (q->>'after')::integer IS DISTINCT FROM cash-price
    OR qty IS NULL OR qty < 1 OR coalesce(d->>'vendorId','') = '' OR coalesce(d->>'itemId','') = ''
    OR d->'vendorId' IS DISTINCT FROM q->'vendorId' OR d->'itemId' IS DISTINCT FROM q->'itemId'
    OR d->'kind' IS DISTINCT FROM q->'kind' OR d->'day' IS DISTINCT FROM to_jsonb(c.day)
    OR mins IS NULL OR mins NOT BETWEEN 0 AND 720 OR new_min NOT BETWEEN 0 AND 1439
    OR (new_day-c.day)*1440 + new_min-c.minute IS DISTINCT FROM mins
    OR (buying AND (d->'cost' IS DISTINCT FROM q->'cost' OR d->'quantity' IS DISTINCT FROM q->'quantity'
        OR d->>'visit' IS DISTINCT FROM visit OR d->'minutes' IS DISTINCT FROM q->'minutes'
        OR d->'slot' IS DISTINCT FROM q->'slot' OR (q->>'kind' = 'home') <> (payload ? 'room')))
    OR (NOT buying AND (d IS DISTINCT FROM q->'hold' OR d->'deposit' IS DISTINCT FROM q->'cost'
        OR mins <> 0 OR payload ?| ARRAY['room','stack','regulars','clocks','factions'] OR payload->'events' <> '[]'))
  THEN RAISE EXCEPTION 'invalid deal'; END IF;

  -- Shelf bookmarks and wish lists never reserve stock or change a price.
  SELECT coalesce(max(seq),0) INTO latest FROM public.campaign_events WHERE campaign_id = cid
    AND type IN ('purchase','panel_recovered','sold','hold_placed','hold_ended','haggle','job_settled','place_changed','life_fight_settled');
  IF latest IS DISTINCT FROM (b->>'seq')::bigint THEN RETURN false; END IF;
  IF buying AND (mins = 0) IS DISTINCT FROM EXISTS(
    SELECT 1 FROM public.campaign_events WHERE campaign_id = cid AND type = 'purchase'
      AND data->>'visit' = visit AND data->'vendorId' = d->'vendorId'
  ) THEN RETURN false; END IF;
  IF at_place IS NOT NULL AND (
    lower(trim(split_part(c.location_key,'@',1))) IS DISTINCT FROM at_place
    OR EXISTS(SELECT 1 FROM public.campaign_places WHERE campaign_id = cid
      AND place_key = at_place AND 'shut' = ANY(flags))
    OR EXISTS(SELECT 1 FROM public.campaign_events WHERE campaign_id = cid
      AND type = 'life_fight_settled' AND data->'day' = to_jsonb(c.day)
      AND data#>>'{marks,at}' = at_place AND coalesce(data#>>'{marks,barred}','') <> ''
      AND coalesce(data#>>'{marks,room}','') = '')
  ) THEN RETURN false; END IF;

  SELECT value INTO old FROM public.campaign_flags WHERE campaign_id = cid AND flag = 'vendor_regulars' FOR UPDATE;
  IF coalesce(old,'null'::jsonb) IS DISTINCT FROM b->'regulars' THEN RETURN false; END IF;
  IF q->>'kind' = 'home' THEN
    SELECT value INTO old FROM public.campaign_flags WHERE campaign_id = cid AND flag = 'home_room' FOR UPDATE;
    IF coalesce(old,'null'::jsonb) IS DISTINCT FROM b->'room'
      OR c.housing_id IS DISTINCT FROM b->>'housing_id' OR c.home_place_key IS DISTINCT FROM b->>'home_place_key'
      OR (buying AND (payload#>>'{room,by}' IS DISTINCT FROM req::text
        OR payload#>'{room,bill}' IS DISTINCT FROM 'null'::jsonb
        OR (payload#>>'{room,rev}')::integer IS DISTINCT FROM coalesce((old->>'rev')::integer,0)+1))
    THEN RETURN false; END IF;
  END IF;
  -- Steve needs the very panel in the saved victory and in the player's
  -- pickup receipt. The engine decides survival. Here we compare identities
  -- and prevent a second redemption, even on a different day or after a move.
  IF q->>'itemId' = 'last_stop_table' OR q ? 'panel' OR d ? 'panel' THEN
    IF NOT buying OR q->>'kind' IS DISTINCT FROM 'home'
      OR q->>'itemId' IS DISTINCT FROM 'last_stop_table' OR q->>'vendorId' IS DISTINCT FROM 'home@h3'
      OR at_place IS DISTINCT FROM 'h3' OR qty <> 1
      OR d->'panel' IS DISTINCT FROM q->'panel'
      OR payload#>'{room,room,boxes,-1,mark,panel}' IS DISTINCT FROM d->'panel'
      OR payload#>>'{room,room,boxes,-1,good}' IS DISTINCT FROM 'last_stop_table'
      OR NOT EXISTS (
        SELECT 1 FROM public.campaign_events e JOIN public.encounters enc
          ON e.id=enc.id AND enc.campaign_id=e.campaign_id
        JOIN public.encounter_combatants ec ON ec.encounter_id=enc.id AND ec.is_player
        WHERE e.campaign_id=cid AND e.type='panel_recovered' AND e.id::text=d#>>'{panel,encounterId}'
          AND enc.status='friendlies_won'
          AND e.data->'panels' @> jsonb_build_array(d->'panel')
          AND ec.data#>'{skirmish,salvage}' @> jsonb_build_array(d->'panel')
      ) OR EXISTS (
        SELECT 1 FROM public.campaign_events e WHERE e.campaign_id=cid AND e.type='purchase'
          AND e.data#>>'{panel,encounterId}'=d#>>'{panel,encounterId}'
          AND e.data#>>'{panel,id}'=d#>>'{panel,id}'
      )
    THEN RETURN false; END IF;
  END IF;
  IF buying AND q->>'kind' = 'armor' THEN
    PERFORM 1 FROM public.campaign_inventory WHERE campaign_id=cid AND slot=q->>'slot' FOR UPDATE;
    IF (SELECT coalesce(jsonb_agg(id ORDER BY id),'[]') FROM public.campaign_inventory
          WHERE campaign_id=cid AND slot=q->>'slot' AND equipped)
       IS DISTINCT FROM (SELECT coalesce(jsonb_agg(w->'id' ORDER BY w->>'id'),'[]') FROM jsonb_array_elements(q->'worn') w)
    THEN RETURN false; END IF;
  END IF;

  -- No early returns after the first write. Any conflict below rolls back the
  -- whole block, including earlier item, pressure and flag updates.
  IF buying THEN
    IF payload ? 'room' THEN
      INSERT INTO public.campaign_flags(campaign_id,flag,value) VALUES (cid,'home_room',payload->'room')
        ON CONFLICT(campaign_id,flag) DO UPDATE SET value=excluded.value;
    ELSIF stack IS NOT NULL THEN
      UPDATE public.campaign_inventory SET quantity=(stack->>'quantity')::integer
        WHERE campaign_id=cid AND id=(stack->>'id')::uuid AND item_id=q->>'itemId'
        AND kind=q->>'kind' AND kind IN ('ammunition','gear') AND quantity=(stack->>'before')::integer
        AND quantity + qty = (stack->>'quantity')::integer;
      IF NOT FOUND THEN RAISE NO_DATA_FOUND; END IF;
    ELSE
      IF (q->>'equip')::boolean THEN
        IF q->>'kind'<>'armor' THEN RAISE EXCEPTION 'invalid swap'; END IF;
        UPDATE public.campaign_inventory SET equipped=false WHERE campaign_id=cid AND slot=q->>'slot' AND equipped;
      END IF;
      INSERT INTO public.campaign_inventory(campaign_id,kind,item_id,quantity,slot,notes,equipped)
        VALUES (cid,q->>'kind',q->>'itemId',qty,q->>'slot',q#>>'{got,notes}',(q->>'equip')::boolean);
    END IF;
    IF payload ? 'regulars' THEN
      INSERT INTO public.campaign_flags(campaign_id,flag,value) VALUES (cid,'vendor_regulars',payload->'regulars')
        ON CONFLICT(campaign_id,flag) DO UPDATE SET value=excluded.value;
    END IF;
    FOR x IN SELECT * FROM jsonb_array_elements(payload->'clocks') LOOP
      IF (SELECT filled FROM public.campaign_clocks WHERE campaign_id=cid AND clock_key=x->>'clockKey' FOR UPDATE)
        IS DISTINCT FROM (x->>'before')::integer THEN RAISE NO_DATA_FOUND; END IF;
      INSERT INTO public.campaign_clocks(campaign_id,clock_key,label,filled,segments,hidden,data)
        VALUES(cid,x->>'clockKey',x->>'label',(x->>'filled')::integer,(x->>'segments')::integer,(x->>'hidden')::boolean,x->'data')
        ON CONFLICT(campaign_id,clock_key) DO UPDATE SET filled=excluded.filled;
    END LOOP;
    FOR x IN SELECT * FROM jsonb_array_elements(payload->'factions') LOOP
      IF (SELECT standing FROM public.campaign_factions WHERE campaign_id=cid AND faction_id=x->>'factionId' FOR UPDATE)
        IS DISTINCT FROM (x->>'before')::integer THEN RAISE NO_DATA_FOUND; END IF;
      INSERT INTO public.campaign_factions(campaign_id,faction_id,name,standing)
        VALUES(cid,x->>'factionId',x->>'name',(x->>'standing')::integer)
        ON CONFLICT(campaign_id,faction_id) DO UPDATE SET standing=excluded.standing;
    END LOOP;
  END IF;
  UPDATE public.campaign_vitals SET eurobucks=cash-price WHERE campaign_id=cid;
  IF mins>0 THEN UPDATE public.campaigns SET day=new_day,minute=new_min WHERE id=cid; END IF;
  INSERT INTO public.campaign_events(campaign_id,id,type,summary,data) VALUES(cid,req,r->>'type',r->>'summary',d);
  FOR x IN SELECT * FROM jsonb_array_elements(payload->'events') LOOP
    IF x->>'type' NOT IN ('oracle_roll','pressure_moved','hold_ended') THEN RAISE EXCEPTION 'invalid shop event'; END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,roll,data)
      VALUES(cid,x->>'type',x->>'summary',x->'roll',x->'data');
  END LOOP;
  RETURN true;
EXCEPTION WHEN NO_DATA_FOUND THEN RETURN false;
END
$$;
REVOKE ALL ON FUNCTION public.apply_shop_deal(jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.apply_shop_deal(jsonb) TO authenticated;
