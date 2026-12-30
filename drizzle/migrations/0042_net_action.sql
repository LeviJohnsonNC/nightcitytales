-- Engine owns the turn. Serialize its HP, job deltas and resumable inputs together.
CREATE FUNCTION public.save_net_action(payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cid uuid := (payload->>'campaign')::uuid;
  req uuid := (payload->>'request')::uuid;
  c public.campaigns%ROWTYPE;
  previous public.campaign_events%ROWTYPE;
  d jsonb := payload->'data';
  n jsonb := d->'net';
  a jsonb := n->'actions';
  before_hp integer := (payload->>'before')::integer;
  after_hp integer := (payload->>'after')::integer;
  hp integer;
  part jsonb;
  job jsonb;
  latest bigint;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id=cid AND user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  SELECT * INTO previous FROM public.campaign_events WHERE campaign_id=cid AND id=req;
  IF FOUND THEN RETURN CASE WHEN previous.type='net_action' AND previous.data IS NOT DISTINCT FROM d THEN previous.seq ELSE 0 END; END IF;
  SELECT hp_current INTO hp FROM public.campaign_vitals WHERE campaign_id=cid FOR UPDATE;
  IF NOT FOUND OR c.status <> 'active' OR c.phase <> 'job'
    OR c.current_mission_id IS NULL OR c.current_mission_id IS DISTINCT FROM n->>'missionId'
    OR c.location_key IS NULL OR c.location_key IS DISTINCT FROM payload->>'place'
    OR c.day IS DISTINCT FROM (n->>'day')::integer OR c.minute IS DISTINCT FROM (payload->>'minute')::integer
    OR hp IS DISTINCT FROM before_hp OR after_hp IS NULL OR after_hp NOT BETWEEN 1 AND hp
  THEN RETURN 0; END IF;
  IF req IS NULL OR n->'version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(n->'ended') IS DISTINCT FROM 'boolean'
    OR jsonb_typeof(a) IS DISTINCT FROM 'array' OR a->>0 IS DISTINCT FROM 'jack'
    OR jsonb_typeof(payload->'moves') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'invalid NET action'; END IF;
  SELECT max(seq) INTO latest FROM public.campaign_events WHERE campaign_id=cid
    AND type IN ('mission_started','job_moved','net_action','story_moved');
  IF latest IS NULL OR latest IS DISTINCT FROM (payload->>'seq')::bigint THEN RETURN 0; END IF;
  SELECT * INTO previous FROM public.campaign_events WHERE campaign_id=cid AND seq=latest;
  IF previous.type='net_action' THEN
    IF previous.data#>>'{net,ended}' IS DISTINCT FROM 'false'
       OR previous.data#>'{net,actions}' IS DISTINCT FROM (a - (-1))
       OR ((previous.data->'net') - 'actions' - 'ended') IS DISTINCT FROM (n - 'actions' - 'ended')
    THEN RETURN 0; END IF;
  ELSIF jsonb_array_length(a)<>1 OR after_hp<>hp OR (n->>'hp')::integer IS DISTINCT FROM hp
    OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='net_action'
      AND seq > coalesce((SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid AND type='mission_started'),0))
  THEN RETURN 0; END IF;

  UPDATE public.campaign_vitals SET hp_current=after_hp WHERE campaign_id=cid;
  FOR part IN SELECT value FROM jsonb_array_elements(payload->'moves') LOOP
    job := part->'job';
    IF job->>'missionId' IS DISTINCT FROM c.current_mission_id OR job->'day' IS DISTINCT FROM to_jsonb(c.day)
      OR job - 'missionId' - 'day' - 'alarm' - 'learned' - 'past' <> '{}'
      OR (job ? 'past' AND (job->'past' <> '["way"]' OR a->>-1 <> 'open'))
      OR (job ? 'learned' AND (job->'learned' <> '["eyes"]' OR a->>-1 <> 'identify'))
      OR (job ? 'alarm' AND coalesce((job->>'alarm')::integer,0)<=0)
    THEN RAISE EXCEPTION 'invalid NET job move'; END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES(cid,'job_moved',payload->>'summary',part);
  END LOOP;
  INSERT INTO public.campaign_events(campaign_id,id,type,summary,data) VALUES(cid,req,'net_action',payload->>'summary',d) RETURNING seq INTO latest;
  RETURN latest;
END $$;
REVOKE ALL ON FUNCTION public.save_net_action(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_net_action(jsonb) TO authenticated;
