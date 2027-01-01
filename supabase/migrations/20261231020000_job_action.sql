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
  trip jsonb := payload->'trip';
  result jsonb := payload->'resolution';
  details jsonb := result->'data';
  encounter text := details->>'encounterId';
  opening bigint;
  finish jsonb := payload->'after';
  restored jsonb := payload->'recovered';
  adjustment integer := (payload->>'adjustment')::integer;
  bonus integer;
  charge integer;
  extra jsonb;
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
  IF kind IS NULL OR kind NOT IN ('scene','check','retract','recruit','fight','trip')
    OR (kind='trip') <> (trip IS NOT NULL)
    OR (kind='fight') <> (result IS NOT NULL)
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
  IF kind='trip' THEN
    IF trip->>'type' IS DISTINCT FROM 'travelled' OR coalesce(length(req),0) NOT BETWEEN 1 AND 200
       OR move IS NOT NULL OR delta<>0 OR coalesce(length(finish->>'place'),0) NOT BETWEEN 1 AND 256
       OR finish->>'place' IS DISTINCT FROM trip#>>'{data,to}'
       OR jsonb_typeof(payload->'known') IS DISTINCT FROM 'array'
       OR (payload ? 'input' AND payload ? 'fromScene')
      THEN RAISE EXCEPTION 'invalid job trip'; END IF;
    IF EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='travelled'
               AND data->>'jobTrip'=req) THEN RETURN 0; END IF;
    -- A typed command has already written its scene. Advance the read marker
    -- to exactly that reply, never past a later decision in another tab.
    IF payload ? 'fromScene' THEN
      SELECT seq INTO seen FROM public.campaign_events WHERE campaign_id=cid
        AND type='life_narration' AND seq>seen AND data->>'jobRequest'=req;
      IF seen IS NULL THEN RAISE EXCEPTION 'departure scene changed'; END IF;
    END IF;
  END IF;
  IF kind='fight' THEN
    IF result->>'type' IS DISTINCT FROM 'life_fight_settled'
       OR coalesce(length(encounter),0) NOT BETWEEN 1 AND 200 OR payload->>'source' IS NULL
       OR coalesce(length(details->>'report'),0)=0 OR delta<>0
      THEN RAISE EXCEPTION 'invalid fight return'; END IF;
    IF EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='life_fight_settled'
                AND data->>'encounterId'=encounter) THEN RETURN 0; END IF;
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

  IF kind='trip' THEN
    IF (c.location_key IS NOT NULL AND c.location_key IS DISTINCT FROM trip#>>'{data,from}')
       OR NOT ((payload->'known') @> c.known_places)
       OR finish->>'day' IS NULL OR finish->>'minute' IS NULL
       OR (finish->>'day')::integer<c.day OR (finish->>'minute')::integer NOT BETWEEN 0 AND 1439
       OR coalesce((trip#>>'{data,minutes}')::integer,-1)<0
       OR (finish->>'day')::bigint*1440+(finish->>'minute')::int
          IS DISTINCT FROM c.day::bigint*1440+c.minute+(trip#>>'{data,minutes}')::integer
      THEN RAISE EXCEPTION 'trip changed'; END IF;
    UPDATE public.campaigns SET day=(finish->>'day')::integer,minute=(finish->>'minute')::integer,
      location_key=finish->>'place',known_places=payload->'known' WHERE id=cid;
    IF payload->>'input' IS NOT NULL THEN
      INSERT INTO public.campaign_events(campaign_id,type,summary,data)
        VALUES(cid,'player_input',payload->>'input','{}');
    END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'travelled',trip->>'summary',(trip->'data') || jsonb_build_object('jobTrip',req))
      RETURNING seq INTO latest;
    RETURN latest;
  END IF;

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

  -- Combat and a resolved standoff both lead back through the same saved report.
  -- Bind it to the actual opening, not just the campaign's active job.
  IF kind='fight' THEN
    SELECT seq INTO opening FROM public.campaign_events WHERE campaign_id=cid
      AND id=(payload->>'source')::uuid AND type='life_narration'
      AND jsonb_typeof(data#>'{gm_notes,fight}')='object' AND seq>coalesce(started,0);
    IF opening IS NULL OR details->'day' IS DISTINCT FROM to_jsonb(c.day)
       OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND seq>opening
          AND (type IN ('life_fight_settled','travelled')
           OR (type='life_narration' AND data->>'sceneId' IS NULL)))
      THEN RAISE EXCEPTION 'fight changed'; END IF;
    IF encounter='standoff-'||(payload->>'source') THEN
      IF EXISTS(SELECT FROM public.campaign_events WHERE campaign_id=cid AND seq>opening
                AND type IN ('encounter_started','encounter_ended'))
        THEN RAISE EXCEPTION 'fight already started'; END IF;
    ELSIF NOT EXISTS (
      SELECT FROM public.campaign_events WHERE campaign_id=cid AND seq>opening
        AND type='encounter_ended' AND data->>'encounterId'=encounter
        AND data#>>'{origin,source,manifest,scene,anchor}'='life-fight:'||(payload->>'source')
        AND data->>'calledOff' IS DISTINCT FROM 'true'
    ) THEN RAISE EXCEPTION 'fight not over'; END IF;
    bonus:=coalesce((details#>>'{fightCash,earned}')::integer,0);
    charge:=coalesce((details#>>'{fightCash,spent}')::integer,0);
    IF v.hp_current IS DISTINCT FROM (payload->>'expected_hp')::integer
       OR v.eurobucks IS DISTINCT FROM (payload->>'expected_cash')::integer
       OR adjustment IS DISTINCT FROM bonus-charge OR least(bonus,charge)<0
       OR (bonus>0 AND charge>0) OR v.eurobucks+adjustment<0
       OR jsonb_typeof(payload->'actions') IS DISTINCT FROM 'array'
       OR EXISTS(SELECT FROM jsonb_array_elements(payload->'actions') a WHERE a->>'type' IS DISTINCT FROM 'life_action')
       OR bonus<>(SELECT coalesce(sum((a#>>'{data,amount}')::integer),0)
                  FROM jsonb_array_elements(payload->'actions') a
                  WHERE a#>>'{data,card}' IN ('for_parts','reward_money'))
       OR (restored IS NOT NULL AND ((restored->>'hp_current')::integer IS NULL
           OR (restored->>'hp_current')::integer NOT BETWEEN greatest(1,v.hp_current) AND v.hp_max
           OR restored->>'wound_state' IS NULL OR restored->>'mortal_save_failures' IS DISTINCT FROM '0'))
      THEN RAISE EXCEPTION 'invalid fight cost or changed vitals'; END IF;
    IF (finish->>'day')::integer IS NULL OR (finish->>'minute')::integer IS NULL
       OR (finish->>'day')::integer NOT BETWEEN c.day AND c.day+1
       OR (finish->>'minute')::integer NOT BETWEEN 0 AND 1439
       OR ((finish->>'day')::integer=c.day AND (finish->>'minute')::integer<c.minute)
       OR NOT (finish ? 'place')
       OR ((finish->>'day')::integer>c.day AND payload#>>'{morning,type}' IS DISTINCT FROM 'day_began')
      THEN RAISE EXCEPTION 'invalid fight return time'; END IF;
    UPDATE public.campaign_vitals SET eurobucks=v.eurobucks+adjustment,
      hp_current=coalesce((restored->>'hp_current')::integer,v.hp_current),
      wound_state=coalesce(restored->>'wound_state',v.wound_state),
      mortal_save_failures=coalesce((restored->>'mortal_save_failures')::integer,v.mortal_save_failures)
      WHERE campaign_id=cid;
    UPDATE public.campaigns SET day=(finish->>'day')::integer,minute=(finish->>'minute')::integer,
      location_key=finish->>'place' WHERE id=cid;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'life_fight_settled',result->>'summary',details) RETURNING seq INTO latest;
    FOR extra IN SELECT value FROM jsonb_array_elements(payload->'actions') LOOP
      INSERT INTO public.campaign_events(campaign_id,type,summary,data)
        VALUES(cid,'life_action',extra->>'summary',extra->'data');
    END LOOP;
  END IF;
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
  IF kind='fight' AND (finish->>'day')::integer>c.day THEN
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'day_began',payload#>>'{morning,summary}',payload#>'{morning,data}');
  END IF;
  RETURN latest;
END $$;
REVOKE ALL ON FUNCTION public.save_job_action(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_job_action(jsonb) TO authenticated;
