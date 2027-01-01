-- One local connection per game day. The rules client replays these inputs,
-- independently of mission history. Commit damage and the receipt together.
CREATE FUNCTION public.save_life_net_action(payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cid uuid := (payload->>'campaign')::uuid;
  req uuid := (payload->>'request')::uuid;
  c public.campaigns%ROWTYPE;
  prior public.campaign_events%ROWTYPE;
  d jsonb := payload->'data';
  n jsonb := d->'net';
  a jsonb := n->'actions';
  old jsonb;
  hp integer;
  remaining integer := (payload->>'after')::integer;
  seen bigint := (payload->>'seen')::bigint;
  saved bigint;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id=cid AND user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  SELECT * INTO prior FROM public.campaign_events WHERE campaign_id=cid AND id=req;
  IF FOUND THEN
    RETURN CASE WHEN prior.type='life_net_action' AND prior.data IS NOT DISTINCT FROM d
      THEN prior.seq ELSE 0 END;
  END IF;

  SELECT hp_current INTO hp FROM public.campaign_vitals WHERE campaign_id=cid FOR UPDATE;
  IF NOT FOUND OR c.status IS DISTINCT FROM 'active' OR c.phase NOT IN ('life','hook')
    OR c.phase IS DISTINCT FROM payload->>'phase'
    OR c.location_key IS DISTINCT FROM 'x3' OR c.location_key IS DISTINCT FROM payload->>'place'
    OR c.location_key IS DISTINCT FROM n->>'place' OR n->>'device' IS DISTINCT FROM 'south_gate'
    OR c.day IS DISTINCT FROM (n->>'day')::integer OR c.minute IS DISTINCT FROM (payload->>'minute')::integer
    OR hp IS DISTINCT FROM (payload->>'before')::integer OR remaining IS NULL OR remaining NOT BETWEEN 1 AND hp
    -- Other Life turns can post checks or start a fight without advancing the
    -- clock. The deck's own receipts are checked independently below.
    OR seen IS NULL OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND seq>seen
      AND type IN ('player_input','life_narration','check_prompt','skill_check','check_retracted',
                   'travelled','encounter_started','encounter_ended','life_fight_settled','phase_changed'))
    OR EXISTS (SELECT FROM public.encounters WHERE campaign_id=cid AND status='active')
    OR NOT EXISTS (SELECT FROM public.characters WHERE id=c.character_id AND role='netrunner')
  THEN RETURN 0; END IF;

  IF req IS NULL OR n->'version' IS DISTINCT FROM '2'::jsonb OR d-'net' <> '{}'
    OR n - ARRAY['version','place','device','day','hp','rank','programs','actions','ended','crossed'] <> '{}'
    OR jsonb_typeof(n->'ended') IS DISTINCT FROM 'boolean'
    OR jsonb_typeof(n->'crossed') IS DISTINCT FROM 'boolean'
    OR jsonb_typeof(n->'programs') IS DISTINCT FROM 'array'
    OR jsonb_typeof(n->'rank') IS DISTINCT FROM 'number'
    OR jsonb_typeof(n->'hp') IS DISTINCT FROM 'number'
    OR jsonb_typeof(n->'day') IS DISTINCT FROM 'number'
    OR jsonb_typeof(a) IS DISTINCT FROM 'array' OR a->>0 IS DISTINCT FROM 'jack'
    OR NOT (a <@ '["jack","worm","armor","pathfinder","backdoor","control","open","divert","descend","slide","sword","zap","identify","out","pull"]'::jsonb)
    OR (a->>-1 IN ('out','pull') AND n->'ended'<>'true')
    OR payload ? 'moves'
  THEN RAISE EXCEPTION 'invalid local NET action'; END IF;

  SELECT * INTO prior FROM public.campaign_events WHERE campaign_id=cid AND type='life_net_action'
    ORDER BY seq DESC LIMIT 1;
  IF coalesce(prior.seq,0) IS DISTINCT FROM (payload->>'seq')::bigint THEN RETURN 0; END IF;
  old := prior.data->'net';
  IF prior.seq IS NULL OR (old->>'day')::integer < c.day THEN
    IF a <> '["jack"]' OR remaining<>hp OR n->'hp'<>to_jsonb(hp)
       OR n->'crossed'<>'false' OR n->'ended'<>'false'
       OR NOT EXISTS (SELECT FROM public.campaign_cyberware WHERE campaign_id=cid AND item_id='interface_plugs')
       OR NOT EXISTS (
         SELECT FROM public.campaign_inventory WHERE campaign_id=cid AND item_id='cyberdeck' AND quantity>0 AND condition<>'broken'
         UNION ALL
         SELECT FROM public.campaign_cyberware WHERE campaign_id=cid AND item_id IN ('cyberdeck','cyberarm_cyberdeck'))
       OR NOT EXISTS (
         SELECT FROM public.campaign_inventory WHERE campaign_id=cid AND item_id='virtuality_goggles' AND quantity>0 AND condition<>'broken'
         UNION ALL
         SELECT FROM public.campaign_cyberware WHERE campaign_id=cid AND item_id IN ('virtuality','virtuality_goggles'))
    THEN RETURN 0; END IF;
  ELSIF n->'crossed'='true' THEN
    -- Walking through the open gate is a separate physical choice after exit.
    IF remaining<>hp OR old->'ended' IS DISTINCT FROM 'true' OR NOT (a ? 'open')
       OR old IS DISTINCT FROM jsonb_set(n,'{crossed}','false')
    THEN RETURN 0; END IF;
  ELSIF old->'ended' IS DISTINCT FROM 'false' OR a->>-1='jack'
     OR old->'actions' IS DISTINCT FROM (a - (-1))
     OR (old-'actions'-'ended') IS DISTINCT FROM (n-'actions'-'ended')
  THEN RETURN 0; END IF;

  IF remaining<>hp THEN UPDATE public.campaign_vitals SET hp_current=remaining WHERE campaign_id=cid; END IF;
  INSERT INTO public.campaign_events(campaign_id,id,type,summary,data)
    VALUES(cid,req,'life_net_action',payload->>'summary',d) RETURNING seq INTO saved;
  RETURN saved;
END $$;
REVOKE ALL ON FUNCTION public.save_life_net_action(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_life_net_action(jsonb) TO authenticated;
