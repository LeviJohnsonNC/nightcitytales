-- One roll (or its correction), one consequence and its cost. Rules and prices
-- are decided in TypeScript. This function checks ownership, the read version
-- and the shape of each write, then commits the group or nothing.
CREATE FUNCTION public.save_job_action(payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  cid uuid := (payload->>'campaign')::uuid;
  c public.campaigns%ROWTYPE;
  v public.campaign_vitals%ROWTYPE;
  kind text := payload->>'kind';
  req text := payload->>'request';
  scene jsonb := payload->'scene';
  prompt jsonb := payload->'prompt';
  die jsonb := payload->'check';
  pid uuid := coalesce(payload->>'retract',die#>>'{data,prompt_event_id}')::uuid;
  fight jsonb := die#>'{data,standoff}';
  move jsonb := payload->'move';
  part jsonb;
  delta integer := coalesce((payload->>'cash')::integer,0);
  spent integer := coalesce((die#>>'{data,luck_spent}')::integer,0);
  max_luck integer;
  pool integer;
  prep text := payload->>'ready';
  started bigint;
  latest bigint;
  seen bigint := (payload->>'seen')::bigint;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id=cid AND user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  IF kind IS NULL OR kind NOT IN ('scene','check','retract','recruit')
    OR (kind='scene') <> (scene IS NOT NULL)
    OR (kind='check') <> (die IS NOT NULL)
    OR (kind='retract') <> (payload ? 'retract')
    OR (kind IN ('check','retract')) <> (pid IS NOT NULL)
    OR (kind='retract' AND move IS NOT NULL)
    OR (kind='recruit' AND move#>>'{data,story,crew,id}' IS NULL)
    OR (kind<>'check' AND prep IS NOT NULL)
    OR (prompt IS NOT NULL AND (prompt->>'type' IS DISTINCT FROM 'check_prompt'
        OR prompt->>'id' IS NULL OR kind NOT IN ('scene','check')))
  THEN RAISE EXCEPTION 'invalid job action'; END IF;

  -- Retry recognition precedes version checks. Zero stops the caller before
  -- secondary effects or a second narration, including after a lost response.
  IF kind='scene' THEN
    IF scene->>'type' IS DISTINCT FROM 'life_narration' OR coalesce(length(req),0) NOT BETWEEN 1 AND 200
      THEN RAISE EXCEPTION 'invalid job scene'; END IF;
    IF EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='life_narration'
               AND data->>'jobRequest'=req) THEN RETURN 0; END IF;
  END IF;
  IF pid IS NOT NULL AND EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid
    AND type IN ('skill_check','check_retracted') AND data->>'prompt_event_id'=pid::text)
    THEN RETURN 0; END IF;
  IF fight IS NOT NULL THEN
    IF prompt IS NULL OR prompt#>'{data,standoff}' IS DISTINCT FROM fight
      OR fight->>'fight' IS NULL OR fight->>'n' IS NULL
      THEN RAISE EXCEPTION 'invalid standoff'; END IF;
    IF EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='skill_check'
      AND data#>>'{standoff,fight}'=fight->>'fight' AND data#>>'{standoff,n}'=fight->>'n')
      THEN RETURN 0; END IF;
  END IF;

  SELECT * INTO v FROM public.campaign_vitals WHERE campaign_id=cid FOR UPDATE;
  IF NOT FOUND OR c.status IS DISTINCT FROM 'active' OR c.phase IS DISTINCT FROM 'job'
    OR c.current_mission_id IS NULL OR c.current_mission_id IS DISTINCT FROM payload->>'mission'
    OR c.day IS DISTINCT FROM (payload->>'day')::integer OR c.minute IS DISTINCT FROM (payload->>'minute')::integer
    OR c.location_key IS DISTINCT FROM payload->>'place'
    THEN RAISE EXCEPTION 'job changed, refresh before continuing'; END IF;
  SELECT max(seq) FILTER (WHERE type='mission_started'),max(seq) INTO started,latest
    FROM public.campaign_events WHERE campaign_id=cid
    AND type IN ('mission_started','job_moved','story_moved','net_action');
  IF latest IS NULL OR latest IS DISTINCT FROM (payload->>'seq')::bigint OR seen IS NULL
    OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND seq>seen
      AND type IN ('life_narration','check_prompt','skill_check','check_retracted','travelled',
                   'encounter_started','encounter_ended','life_fight_settled'))
    THEN RAISE EXCEPTION 'job changed, refresh before continuing'; END IF;

  IF move IS NOT NULL THEN
    part := CASE move->>'type' WHEN 'story_moved' THEN move#>'{data,story}' WHEN 'job_moved' THEN move#>'{data,job}' END;
    IF part->>'missionId' IS DISTINCT FROM c.current_mission_id OR part->'day' IS DISTINCT FROM to_jsonb(c.day)
      OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND seq>coalesce(started,0)
        AND ((type='job_moved' AND data#>>'{job,ended}' IS NOT NULL) OR
             (type='story_moved' AND data#>>'{story,ended}' IS NOT NULL)))
      THEN RAISE EXCEPTION 'invalid job move'; END IF;
  END IF;
  IF (delta>0) IS DISTINCT FROM coalesce(move->>'type'='job_moved' AND part->>'ended'='sold',false)
    OR (delta<>0 AND (kind NOT IN ('scene','recruit') OR payload->>'receipt' IS NULL
        OR v.eurobucks IS DISTINCT FROM (payload->>'expected_cash')::integer
        OR v.eurobucks+delta<0 OR (delta<0 AND move->>'type' IS DISTINCT FROM 'story_moved')))
    THEN RAISE EXCEPTION 'invalid job payment or changed balance'; END IF;

  IF scene IS NOT NULL THEN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES
      (cid,'life_narration',scene->>'summary',(scene->'data') || jsonb_build_object('jobRequest',req));
  END IF;
  IF prompt IS NOT NULL THEN
    IF kind='check' AND (fight IS NULL OR (prompt->>'id')::uuid IS DISTINCT FROM pid)
      THEN RAISE EXCEPTION 'mismatched standoff prompt'; END IF;
    INSERT INTO public.campaign_events(campaign_id,id,type,summary,data) VALUES
      (cid,(prompt->>'id')::uuid,'check_prompt',prompt->>'summary',prompt->'data');
  END IF;
  IF pid IS NOT NULL AND NOT EXISTS (
    SELECT FROM public.campaign_events WHERE campaign_id=cid AND id=pid AND type='check_prompt'
      AND seq>coalesce(started,0) AND (data->'standoff') IS NOT DISTINCT FROM fight
      AND (kind='retract' OR data->>'skillId'=die#>>'{data,skill_id}'))
    THEN RAISE EXCEPTION 'job prompt not found'; END IF;
  IF kind='retract' THEN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES
      (cid,'check_retracted','Took back the unrolled check.',jsonb_build_object('prompt_event_id',pid));
  END IF;
  IF kind='check' THEN
    IF die->>'type' IS DISTINCT FROM 'skill_check' OR jsonb_typeof(die->'roll') IS DISTINCT FROM 'object'
      OR spent<0 OR v.luck_current IS DISTINCT FROM (payload->>'expected_luck')::integer
      THEN RAISE EXCEPTION 'invalid roll or changed Luck'; END IF;
    IF spent>0 THEN
      SELECT greatest(0,luck) INTO max_luck FROM public.character_stats WHERE character_id=c.character_id;
      pool := least(max_luck,greatest(0,coalesce(v.luck_current,max_luck)));
      IF max_luck IS NULL OR spent>pool THEN RAISE EXCEPTION 'not enough Luck'; END IF;
      UPDATE public.campaign_vitals SET luck_current=pool-spent WHERE campaign_id=cid;
    END IF;
    IF prep IS NOT NULL THEN
      UPDATE public.campaign_flags SET value=jsonb_build_object('id',prep,'on',c.current_mission_id)
        WHERE campaign_id=cid AND flag='home_ready' AND value->>'id'=prep AND value->>'on' IS NULL;
      IF NOT FOUND THEN RAISE EXCEPTION 'preparation changed'; END IF;
    END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,roll,data) VALUES
      (cid,'skill_check',die->>'summary',die->'roll',die->'data');
  END IF;
  IF move IS NOT NULL THEN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES
      (cid,move->>'type',move->>'summary',move->'data') RETURNING seq INTO latest;
  END IF;
  IF delta<>0 THEN
    UPDATE public.campaign_vitals SET eurobucks=v.eurobucks+delta WHERE campaign_id=cid;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES
      (cid,'life_action',payload->>'receipt',jsonb_build_object('amount',abs(delta),'jobCash',delta,'moveSeq',latest));
  END IF;
  RETURN latest;
END $$;
REVOKE ALL ON FUNCTION public.save_job_action(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_job_action(jsonb) TO authenticated;
