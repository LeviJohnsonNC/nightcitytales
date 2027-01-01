-- All four kinds of work share the agreement. An accepted quote includes
-- the first move, any preparation it used, and the opening balance. No
-- second request has to succeed to make the job playable after refresh.
CREATE FUNCTION public.save_job_offer(payload jsonb)
RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public
AS $$
DECLARE
  cid uuid := (payload->>'campaign')::uuid;
  c public.campaigns%ROWTYPE;
  h public.campaign_situations%ROWTYPE;
  kind text := payload->>'kind';
  mission text := payload->>'mission';
  fee integer := (payload->>'payout')::integer;
  asked jsonb := payload->'asked';
  progress jsonb := payload->'runtime';
  first_move jsonb := payload->'opening';
  entry jsonb;
  pending public.campaign_events%ROWTYPE;
  die jsonb := payload->'check';
  person jsonb := payload->'person';
  quote jsonb := payload->'terms';
  clock_end jsonb := payload->'until';
  funds integer;
  counter text;
BEGIN
  SELECT * INTO c FROM public.campaigns WHERE id=cid AND user_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  IF c.status<>'active' OR c.phase<>'hook' THEN RETURN false; END IF;
  SELECT * INTO h FROM public.campaign_situations
    WHERE campaign_id=cid AND situation_key=payload->>'key' AND category='hook' AND status='live'
    FOR UPDATE;
  IF NOT FOUND OR mission IS NULL OR h.data->>'missionId' IS DISTINCT FROM mission THEN RETURN false; END IF;
  IF h.due_day IS NOT NULL AND c.day>=h.due_day THEN
    PERFORM public.resolve_timed_hook(jsonb_build_object('campaign_id',cid,'situation_key',h.situation_key,'command','expire'));
    RETURN false;
  END IF;
  -- Older offers may omit empty lists or the original printed fee.
  IF fee IS NULL OR fee<0 OR (h.data ? 'payout' AND (h.data->>'payout')::integer IS DISTINCT FROM fee)
     OR coalesce(h.data->'asked','[]') IS DISTINCT FROM asked
     OR coalesce(h.data->'learned','[]') IS DISTINCT FROM payload->'learned'
     OR c.day IS DISTINCT FROM (payload->>'day')::integer
     OR EXISTS (SELECT FROM public.campaign_events WHERE campaign_id=cid AND type='hook_offered'
                AND seq>(payload->>'seen')::bigint)
  THEN RAISE EXCEPTION 'The offer changed. Review the current terms.'; END IF;

  SELECT * INTO pending FROM public.campaign_events e
    WHERE e.campaign_id=cid AND e.type='check_prompt' AND e.data#>>'{negotiation,situationKey}'=h.situation_key
      AND e.seq>coalesce((SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid AND type='hook_offered'),0)
      AND NOT EXISTS (SELECT FROM public.campaign_events r WHERE r.campaign_id=cid
        AND r.type IN ('skill_check','check_retracted') AND r.data->>'prompt_event_id'=e.id::text)
    ORDER BY e.seq DESC LIMIT 1;
  IF kind='retract' THEN
    IF pending.id IS NULL OR pending.id::text IS DISTINCT FROM payload->>'id' THEN RETURN false; END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'check_retracted','Took back the question.',jsonb_build_object('prompt_event_id',pending.id));
    RETURN true;
  END IF;
  IF kind='ask' THEN
    entry := payload->'prompt';
    IF pending.id IS NOT NULL THEN RETURN false; END IF;
    IF entry->>'type' IS DISTINCT FROM 'check_prompt'
       OR entry#>>'{data,negotiation,situationKey}' IS DISTINCT FROM h.situation_key
       OR entry#>>'{data,negotiation,ask}' IS NULL OR asked ? (entry#>>'{data,negotiation,ask}')
    THEN RAISE EXCEPTION 'invalid question'; END IF;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data)
      VALUES(cid,'check_prompt',entry->>'summary',entry->'data');
    RETURN true;
  ELSIF kind='revise' THEN
    IF pending.id IS NULL OR pending.id::text IS DISTINCT FROM die#>>'{data,prompt_event_id}' THEN RETURN false; END IF;
    IF die->>'campaign_id' IS DISTINCT FROM cid::text OR die->>'type' IS DISTINCT FROM 'skill_check'
       OR c.minute IS DISTINCT FROM (payload->>'minute')::integer
       OR quote->'asked' IS DISTINCT FROM (asked || jsonb_build_array(pending.data#>>'{negotiation,ask}'))
       OR jsonb_typeof(quote->'learned') IS DISTINCT FROM 'array'
       OR (quote->>'payout')::integer IS NULL OR (quote->>'payout')::integer<fee
       OR (clock_end->>'day')::int IS NULL OR (clock_end->>'minute')::int IS NULL
       OR (clock_end->>'day')::int NOT BETWEEN c.day AND c.day+1
       OR (clock_end->>'minute')::int NOT BETWEEN 0 AND 1439
       OR ((clock_end->>'day')::int=c.day AND (clock_end->>'minute')::int<c.minute)
    THEN RAISE EXCEPTION 'The question changed. Review the offer.'; END IF;
    IF NOT public.record_life_check(die || jsonb_build_object('expected_luck',payload->'expected_luck'))
      THEN RETURN false; END IF;
    UPDATE public.campaign_situations SET data=h.data || jsonb_build_object(
      'payout',quote->'payout','asked',quote->'asked','learned',quote->'learned') WHERE id=h.id;
    UPDATE public.campaigns SET day=(clock_end->>'day')::int,minute=(clock_end->>'minute')::int WHERE id=cid;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES(cid,'hook_negotiated',payload->>'summary',
      jsonb_build_object('ask',pending.data#>>'{negotiation,ask}','success',payload->'success',
        'payout',quote->'payout','situationKey',h.situation_key,'prompt_event_id',pending.id));
    IF (clock_end->>'day')::int>c.day THEN
      INSERT INTO public.campaign_events(campaign_id,type,summary,data)
        VALUES(cid,'day_began',payload#>>'{morning,summary}',payload#>'{morning,data}');
    END IF;
  ELSIF pending.id IS NOT NULL THEN
    RAISE EXCEPTION 'Finish or take back the question first.';
  ELSIF kind='accept' THEN
    IF progress->>'mission_id' IS DISTINCT FROM mission OR progress->>'status' IS DISTINCT FROM 'active'
       OR coalesce(first_move->>'type','') NOT IN ('story_moved','job_moved')
       -- A legacy offer used the book credit as its contact. Compare with
       -- the original attribution before storing the actual speaker.
       OR (payload ? 'credit' AND h.data->>'brokerLine' IS DISTINCT FROM payload#>>'{credit,standing}')
       OR (h.data ? 'brokerKey' AND h.data->>'brokerKey' IS DISTINCT FROM coalesce(payload#>>'{credit,key}',payload->>'brokerKey'))
       OR (h.data ? 'brokerName' AND h.data->>'brokerName' IS DISTINCT FROM coalesce(payload#>>'{credit,name}',payload->>'brokerName'))
       OR (payload->>'luck')::int IS DISTINCT FROM greatest(0,(
         SELECT luck FROM public.character_stats WHERE character_id=c.character_id))
    THEN RAISE EXCEPTION 'invalid job opening'; END IF;
    entry := CASE WHEN first_move->>'type'='story_moved' THEN first_move#>'{data,story}' ELSE first_move#>'{data,job}' END;
    IF entry->>'missionId' IS DISTINCT FROM mission OR entry->'day' IS DISTINCT FROM to_jsonb(c.day)
       OR entry ? 'ended' THEN RAISE EXCEPTION 'invalid first move'; END IF;
    INSERT INTO public.mission_progress(campaign_id,mission_id,current_beat_id,completed_beats,branch_choices,objectives,status)
      VALUES(cid,mission,progress->>'current_beat_id',progress->'completed_beats',progress->'branch_choices',progress->'objectives','active')
      ON CONFLICT (campaign_id,mission_id) DO UPDATE SET
        current_beat_id=excluded.current_beat_id,completed_beats=excluded.completed_beats,
        branch_choices=excluded.branch_choices,objectives=excluded.objectives,status='active';
    INSERT INTO public.campaign_flags(campaign_id,flag,value) VALUES(cid,'current_job_payout',to_jsonb(fee))
      ON CONFLICT (campaign_id,flag) DO UPDATE SET value=excluded.value;
    UPDATE public.campaign_vitals SET luck_current=(payload->>'luck')::int WHERE campaign_id=cid
      RETURNING eurobucks INTO funds;
    IF NOT FOUND THEN RAISE EXCEPTION 'campaign vitals not found'; END IF;
    IF payload ? 'ready' THEN
      UPDATE public.campaign_flags SET value=jsonb_build_object('id',payload->>'ready','on',mission)
        WHERE campaign_id=cid AND flag='home_ready' AND value->>'id'=payload->>'ready' AND value->>'on' IS NULL;
      IF NOT FOUND THEN RAISE EXCEPTION 'Your preparation changed. Review the offer.'; END IF;
    END IF;
    UPDATE public.campaigns SET current_mission_id=mission,ip_awarded=NULL,phase='job' WHERE id=cid;
    UPDATE public.campaign_situations SET status='resolved' WHERE id=h.id;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES
      (cid,'mission_started',payload->>'summary',jsonb_build_object('missionId',mission,'payout',fee,
        'brokerKey',payload->>'brokerKey','brokerName',payload->>'brokerName',
        'learned',payload->'learned','openingCash',funds,'day',c.day)),
      (cid,first_move->>'type',first_move->>'summary',first_move->'data');
    FOR entry IN SELECT value FROM jsonb_array_elements(payload->'preparation') LOOP
      INSERT INTO public.campaign_events(campaign_id,type,summary,data)
        VALUES(cid,'life_action',entry->>'summary',entry->'data');
    END LOOP;
    counter:='jobsTaken';
  ELSIF kind='decline' THEN
    UPDATE public.campaign_situations SET status='expired' WHERE id=h.id;
    UPDATE public.campaigns SET phase='life' WHERE id=cid;
    INSERT INTO public.campaign_events(campaign_id,type,summary,data) VALUES(cid,'hook_declined','Passed on '||h.title||'.',
      jsonb_build_object('reason',payload->>'reason','title',h.title,'missionId',mission,'day',c.day));
    IF payload->'remember'='true'::jsonb THEN
      INSERT INTO public.campaign_flags(campaign_id,flag,value)
        VALUES(cid,'declined_gigs',jsonb_build_array(jsonb_build_object('title',h.title,'day',c.day)))
        ON CONFLICT (campaign_id,flag) DO UPDATE SET value=campaign_flags.value || excluded.value
          WHERE NOT campaign_flags.value @> jsonb_build_array(jsonb_build_object('title',h.title));
    END IF;
    counter:='jobsDeclined';
  ELSE
    RAISE EXCEPTION 'unknown offer response';
  END IF;
  IF person IS NOT NULL AND kind IN ('decline','revise') THEN
    UPDATE public.campaign_npcs SET disposition=(person->>'after')::int
      WHERE campaign_id=cid AND id=(person->>'id')::uuid AND disposition=(person->>'before')::int
        AND coalesce(npc_id,name)=person->>'key';
    IF NOT FOUND THEN RAISE EXCEPTION 'Your contact changed. Review the offer.'; END IF;
  END IF;
  IF counter IS NOT NULL THEN
    INSERT INTO public.campaign_flags(campaign_id,flag,value) VALUES(cid,'campaign_tally',jsonb_build_object(counter,1))
      ON CONFLICT (campaign_id,flag) DO UPDATE SET value=jsonb_set(
        CASE WHEN jsonb_typeof(campaign_flags.value)='object' THEN campaign_flags.value ELSE '{}'::jsonb END,
        ARRAY[counter],to_jsonb(1+CASE WHEN jsonb_typeof(campaign_flags.value->counter)='number'
          THEN greatest(0,trunc((campaign_flags.value->>counter)::numeric)) ELSE 0 END));
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.save_job_offer(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_job_offer(jsonb) TO authenticated;
