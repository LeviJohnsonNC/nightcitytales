-- The planner quotes one named inventory row. The campaign lock serializes the
-- sale with shop checkout, and the request ID is the durable receipt ID.
CREATE OR REPLACE FUNCTION public.apply_shop_sale(payload jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cid uuid := (payload->>'campaign')::uuid;
  req uuid := (payload->>'request')::uuid;
  at_place text := payload->>'place';
  b jsonb := payload->'before';
  q jsonb := payload->'quote';
  wanted jsonb := q->'row';
  d jsonb := payload#>'{receipt,data}';
  inv_id uuid := (wanted->>'id')::uuid;
  paid integer := (q->>'price')::integer;
  c public.campaigns%ROWTYPE;
  item public.campaign_inventory%ROWTYPE;
  prior public.campaign_events%ROWTYPE;
  cash integer;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id = cid AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  SELECT * INTO prior FROM public.campaign_events WHERE id = req AND campaign_id = cid;
  IF FOUND THEN RETURN prior.type = 'sold' AND prior.data IS NOT DISTINCT FROM d; END IF;

  IF req IS NULL OR inv_id IS NULL OR paid IS NULL OR paid <= 0
    OR coalesce(payload#>>'{receipt,summary}', '') = ''
    OR coalesce(q->>'vendorId', '') = '' OR coalesce(q->>'itemId', '') = ''
    OR q->>'kind' IS NULL OR q->>'kind' NOT IN ('gear','weapon','armor')
    OR q->'day' IS DISTINCT FROM to_jsonb(c.day)
    OR q->'price' IS DISTINCT FROM d->'paid' OR q->'day' IS DISTINCT FROM d->'day'
    OR q->'vendorId' IS DISTINCT FROM d->'vendorId' OR q->'itemId' IS DISTINCT FROM d->'itemId'
    OR q->'kind' IS DISTINCT FROM d->'kind' OR wanted->'id' IS DISTINCT FROM d->'inventoryId'
    OR d->'quantity' IS DISTINCT FROM '1'::jsonb
    OR (at_place IS NULL AND q->>'vendorId' IS DISTINCT FROM 'fixer')
    OR (at_place IS NOT NULL AND split_part(q->>'vendorId','@',2) IS DISTINCT FROM at_place)
  THEN RETURN false; END IF;

  SELECT eurobucks INTO cash FROM public.campaign_vitals WHERE campaign_id = cid FOR UPDATE;
  IF NOT FOUND OR c.status <> 'active' OR c.phase NOT IN ('life','hook')
    OR c.phase IS DISTINCT FROM b->>'phase' OR c.location_key IS DISTINCT FROM b->>'location_key'
    OR c.day IS DISTINCT FROM (b->>'day')::integer OR c.minute IS DISTINCT FROM (b->>'minute')::integer
    OR cash IS DISTINCT FROM (b->>'cash')::integer OR (q->>'after')::integer IS DISTINCT FROM cash + paid
  THEN RETURN false; END IF;
  IF at_place IS NOT NULL AND (
    lower(trim(split_part(c.location_key,'@',1))) IS DISTINCT FROM at_place
    OR EXISTS(SELECT 1 FROM public.campaign_places WHERE campaign_id = cid
      AND place_key = at_place AND 'shut' = ANY(flags))
    OR EXISTS(SELECT 1 FROM public.campaign_events WHERE campaign_id = cid
      AND type = 'life_fight_settled' AND data->'day' = to_jsonb(c.day)
      AND data#>>'{marks,at}' = at_place AND coalesce(data#>>'{marks,barred}','') <> ''
      AND coalesce(data#>>'{marks,room}','') = '')
  ) THEN RETURN false; END IF;

  SELECT * INTO item FROM public.campaign_inventory WHERE campaign_id = cid AND id = inv_id FOR UPDATE;
  IF NOT FOUND OR item.quantity < 1 OR item.item_id IS DISTINCT FROM q->>'itemId'
    OR (CASE WHEN item.slot = 'weapon' THEN 'weapon' ELSE item.kind END) IS DISTINCT FROM q->>'kind'
    OR item.kind IS DISTINCT FROM wanted->>'kind' OR item.slot IS DISTINCT FROM wanted->>'slot'
    OR item.quantity IS DISTINCT FROM (wanted->>'quantity')::integer
    OR item.equipped IS DISTINCT FROM (wanted->>'equipped')::boolean
    OR item.ammo_loaded IS DISTINCT FROM (wanted->>'ammo_loaded')::integer
    OR item.current_sp IS DISTINCT FROM (wanted->>'current_sp')::integer
  THEN RETURN false; END IF;

  UPDATE public.campaign_inventory SET quantity = item.quantity - 1,
    equipped = item.equipped AND item.quantity > 1
    WHERE id = inv_id AND campaign_id = cid;
  UPDATE public.campaign_vitals SET eurobucks = cash + paid WHERE campaign_id = cid;
  INSERT INTO public.campaign_events(campaign_id,id,type,summary,data)
    VALUES(cid,req,'sold',payload#>>'{receipt,summary}',d);
  RETURN true;
END
$$;
REVOKE ALL ON FUNCTION public.apply_shop_sale(jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.apply_shop_sale(jsonb) TO authenticated;
