-- Life's recent prose is bounded. Today's takings and outstanding promises are not.
-- One row per receipt (including old finds and bet wins) or still-open quote.
CREATE OR REPLACE FUNCTION public.life_income_day(p_campaign uuid, p_day integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.seq), '[]'::jsonb)
  FROM public.campaign_events e
  WHERE e.campaign_id = p_campaign AND EXISTS (
    SELECT 1 FROM public.campaigns WHERE id = p_campaign AND user_id = auth.uid()
  ) AND (
    (e.type = 'life_action' AND e.data @> jsonb_build_object('day', p_day)
      AND (e.data ? 'income' OR jsonb_typeof(e.data->'found') = 'number'))
    OR (e.type = 'check_prompt' AND e.data#>>'{at_stake,income,day}' = p_day::text
      -- The player can leave in another tab. Never strand an unrollable
      -- prompt or hold its money after the location or time has changed.
      AND EXISTS (
        SELECT 1 FROM public.campaigns c
        WHERE c.id = p_campaign AND c.phase IN ('life','hook') AND c.day = p_day
          AND e.data#>'{at_stake,income,minute}' = to_jsonb(c.minute)
          AND e.data#>>'{at_stake,income,at}' = lower(trim(split_part(c.location_key, '@', 1)))
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.campaign_events s
        WHERE s.campaign_id = p_campaign AND s.type = 'skill_check'
          AND s.data->>'prompt_event_id' = e.id::text
      ))
  )
$$;

-- The campaign lock serializes the quote, check, Luck, wallet, clock and receipt.
-- The engine sends the terms. Check the envelope again under the lock so a stale
-- browser can neither consume a second purse nor short a promised wage.
CREATE OR REPLACE FUNCTION public.apply_life_income(payload jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cid uuid := (payload->>'campaign_id')::uuid;
  c public.campaigns%ROWTYPE;
  i jsonb := payload->'income';
  src text := i->>'source';
  need text := i->>'key';
  req text := i->>'requestId';
  fee integer := (i->>'fee')::integer;
  mins integer := (i->>'minutes')::integer;
  prompt jsonb := payload->'prompt';
  result jsonb := payload->'check';
  pid uuid := (result#>>'{data,prompt_event_id}')::uuid;
  scene jsonb := payload->'scene';
  stakes jsonb;
  won boolean := (result#>>'{data,success}')::boolean;
  today jsonb;
  earned integer;
  cash integer;
  delta integer;
  new_day integer;
BEGIN
  SELECT * INTO c FROM public.campaigns
    WHERE id = cid AND user_id = auth.uid() AND status = 'active'
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'active campaign not found'; END IF;
  -- A lost response can come back after midnight or after the next turn.
  IF EXISTS (
    SELECT 1 FROM public.campaign_events e WHERE e.campaign_id = cid AND (
      (e.type = 'life_action' AND e.data#>>'{income,requestId}' = req)
      OR (result IS NULL AND e.type = 'check_prompt' AND e.data#>>'{at_stake,income,requestId}' = req)
      OR (e.type = 'skill_check' AND e.data->>'prompt_event_id' = pid::text)
    )
  ) THEN RETURN false; END IF;
  SELECT eurobucks INTO cash FROM public.campaign_vitals WHERE campaign_id = cid FOR UPDATE;
  IF NOT FOUND OR c.phase NOT IN ('life','hook') OR c.phase IS DISTINCT FROM payload->>'phase'
    OR cash IS DISTINCT FROM (payload->>'expected_cash')::integer
    OR c.location_key IS DISTINCT FROM payload->>'location'
    OR c.day IS DISTINCT FROM (i->>'day')::integer OR c.minute IS DISTINCT FROM (i->>'minute')::integer
  THEN RAISE EXCEPTION 'Life changed before the payment. Refresh and try again.'; END IF;
  IF coalesce(req,'') = '' OR coalesce(need,'') = '' OR fee IS NULL OR fee < 0
    OR mins IS NULL OR mins NOT BETWEEN 0 AND 720 OR src IS NULL
    OR src NOT IN ('house','crowd','shift','search','find','bet')
    OR jsonb_typeof(i->'requestId') IS DISTINCT FROM 'string'
    OR jsonb_typeof(i->'key') IS DISTINCT FROM 'string'
    OR jsonb_typeof(i->'at') IS DISTINCT FROM 'string'
    OR i->'day' IS DISTINCT FROM to_jsonb(c.day)
    OR i->'minute' IS DISTINCT FROM to_jsonb(c.minute)
    OR i->'minutes' IS DISTINCT FROM to_jsonb(mins)
    OR i->'fee' IS DISTINCT FROM to_jsonb(fee)
    OR (src NOT IN ('find','bet') AND
      lower(trim(split_part(c.location_key, '@', 1))) IS DISTINCT FROM i->>'at')
  THEN RAISE EXCEPTION 'invalid local terms'; END IF;

  -- A door can shut between seeing the card and committing it. A quote
  -- already accepted keeps its terms when its roll settles.
  IF result IS NULL AND (
    EXISTS(SELECT 1 FROM public.campaign_places p WHERE p.campaign_id = cid
      AND p.place_key = i->>'at' AND 'shut' = ANY(p.flags))
    OR EXISTS(SELECT 1 FROM public.campaign_events e WHERE e.campaign_id = cid
      AND e.type = 'life_fight_settled' AND e.data->'day' = to_jsonb(c.day)
      AND e.data#>>'{marks,at}' = i->>'at'
      AND coalesce(e.data#>>'{marks,barred}', '') <> ''
      AND coalesce(e.data#>>'{marks,room}', '') = '')
  ) THEN RAISE EXCEPTION 'This workplace is no longer open to you.'; END IF;

  today := public.life_income_day(cid,c.day);
  SELECT coalesce(sum(greatest(0,(e#>>'{data,found}')::numeric)),0) INTO earned
    FROM jsonb_array_elements(today) e
    WHERE jsonb_typeof(e#>'{data,found}') = 'number';
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(today) e WHERE
      (e->>'type' = 'life_action' AND e#>>'{data,income,key}' = need)
      OR (e->>'type' = 'check_prompt' AND e->>'id' IS DISTINCT FROM pid::text)
  ) THEN RAISE EXCEPTION 'That opening is taken or a roll is pending.'; END IF;
  IF fee > 0 AND earned + fee > 150 THEN RAISE EXCEPTION 'daily income changed'; END IF;

  IF src IN ('house','crowd') THEN
    IF fee <> (CASE WHEN src = 'house' THEN 100 ELSE 75 END) OR mins <> 120
      OR need IS DISTINCT FROM src || ':' || (i->>'at')
    THEN RAISE EXCEPTION 'invalid skilled fee'; END IF;
    IF prompt IS NOT NULL THEN
      IF result IS NOT NULL OR prompt#>'{data,at_stake,income}' IS DISTINCT FROM i
        OR prompt#>>'{data,at_stake,cash}' IS DISTINCT FROM 'none'
        OR prompt#>>'{data,at_stake,bet}' IS DISTINCT FROM '0'
        OR prompt#>>'{data,dv}' IS DISTINCT FROM '13'
        OR coalesce(prompt#>>'{data,skillId}','') = ''
      THEN RAISE EXCEPTION 'invalid paid prompt'; END IF;
    ELSIF pid IS NULL THEN RAISE EXCEPTION 'missing paid roll'; END IF;
  ELSIF prompt IS NOT NULL THEN RAISE EXCEPTION 'unexpected paid prompt';
  ELSIF src IN ('shift','search') THEN
    IF result IS NOT NULL OR i->>'at' NOT IN ('l3','u3','u7','u8') OR i->>'at' IS NULL
      OR (src = 'shift' AND (need <> 'shift' OR mins <> 240 OR fee <> 50))
      OR (src = 'search' AND (need <> 'search:' || req OR mins <> 60 OR fee <> 0))
    THEN RAISE EXCEPTION 'invalid shift'; END IF;
  ELSIF pid IS NULL OR req <> pid::text OR need <> req THEN
    RAISE EXCEPTION 'missing roll for find or bet';
  END IF;

  IF scene IS NOT NULL THEN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
    VALUES(cid,'life_narration',scene->>'summary',scene->'data');
  END IF;
  IF prompt IS NOT NULL THEN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
    VALUES(cid,'check_prompt',prompt->>'summary',prompt->'data');
    RETURN true;
  END IF;

  IF result IS NOT NULL THEN
    SELECT data->'at_stake' INTO stakes FROM public.campaign_events
      WHERE campaign_id = cid AND id = pid AND type = 'check_prompt'
        AND data->>'skillId' = result#>>'{data,skill_id}';
    IF stakes IS NULL OR won IS NULL OR (result->>'campaign_id')::uuid IS DISTINCT FROM cid
      OR (result#>>'{roll,success}')::boolean IS DISTINCT FROM won
      OR (src IN ('house','crowd') AND stakes->'income' IS DISTINCT FROM i)
      OR (src IN ('find','bet') AND (stakes ? 'income' OR mins <> coalesce((stakes->>'incomeMinutes')::int,0)))
      OR (src = 'bet' AND (coalesce((stakes->>'bet')::int,0) <= 0
          OR fee <> least((stakes->>'bet')::int,cash,greatest(0,150-earned))))
      OR (src = 'find' AND (coalesce((stakes->>'bet')::int,0) <> 0
          OR coalesce(stakes->>'cash','none') NOT IN ('small','decent')
          OR fee > CASE WHEN NOT won THEN 0 WHEN stakes->>'cash' = 'small' THEN 30 ELSE 150 END))
    THEN RAISE EXCEPTION 'roll does not match its terms'; END IF;
    IF NOT public.record_life_check(result) THEN RAISE EXCEPTION 'roll already saved'; END IF;
  END IF;

  delta := CASE WHEN won IS FALSE THEN CASE WHEN src = 'bet' THEN -fee ELSE 0 END ELSE fee END;
  IF cash + delta < 0 OR payload#>'{receipt,data,income}' IS DISTINCT FROM i
    OR payload#>'{receipt,data,day}' IS DISTINCT FROM to_jsonb(c.day)
    OR payload#>'{receipt,data,change}' IS DISTINCT FROM to_jsonb(delta)
    OR coalesce(payload#>'{receipt,data,found}','0'::jsonb) <> to_jsonb(greatest(0,delta))
  THEN RAISE EXCEPTION 'income receipt does not balance'; END IF;
  UPDATE public.campaign_vitals SET eurobucks = cash + delta WHERE campaign_id = cid;
  INSERT INTO public.campaign_events(campaign_id,type,summary,data)
    VALUES(cid,'life_action',payload#>>'{receipt,summary}',payload#>'{receipt,data}');
  new_day := c.day + (c.minute + mins) / 1440;
  UPDATE public.campaigns SET day = new_day, minute = (c.minute + mins) % 1440 WHERE id = cid;
  IF new_day > c.day THEN
    IF payload#>'{brief,day}' IS DISTINCT FROM to_jsonb(new_day) THEN RAISE EXCEPTION 'missing day brief'; END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'day_began','Day ' || new_day,payload->'brief');
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.life_income_day(uuid,integer), public.apply_life_income(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.life_income_day(uuid,integer), public.apply_life_income(jsonb) TO authenticated;
