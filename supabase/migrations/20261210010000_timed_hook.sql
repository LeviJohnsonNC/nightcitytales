-- Resolve a timed retrieval against the saved clock. The campaign lock makes
-- accepting, passing, checking expiry, and clock writes agree on the order.
CREATE FUNCTION public.resolve_timed_hook(payload jsonb)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  c public.campaigns%ROWTYPE;
  h public.campaign_situations%ROWTYPE;
  command text := payload->>'command';
  progress jsonb := payload->'runtime';
  mission text;
  payout integer;
  tally_key text;
BEGIN
  SELECT * INTO c FROM public.campaigns
  WHERE id = (payload->>'campaign_id')::uuid AND user_id = auth.uid()
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'campaign not found'; END IF;
  IF c.status <> 'active' OR c.phase <> 'hook' THEN RETURN 'closed'; END IF;

  SELECT * INTO h FROM public.campaign_situations
  WHERE campaign_id = c.id AND situation_key = payload->>'situation_key'
    AND category = 'hook' AND status = 'live' AND due_day IS NOT NULL
  FOR UPDATE;
  IF NOT FOUND THEN RETURN 'closed'; END IF;
  mission := h.data->>'missionId';
  payout := (h.data->>'payout')::integer;

  IF c.day >= h.due_day THEN
    UPDATE public.campaign_situations SET status = 'expired' WHERE id = h.id;
    UPDATE public.campaigns SET phase = 'life' WHERE id = c.id;
    INSERT INTO public.campaign_events (campaign_id, type, summary, data)
    VALUES (c.id, 'hook_expired', h.title || ' offer expired.',
      jsonb_build_object('situationKey', h.situation_key, 'missionId', mission, 'day', h.due_day));
    RETURN 'expired';
  END IF;

  IF command = 'expire' THEN RETURN 'open'; END IF;
  IF command = 'revise' THEN
    IF h.data->'asked' IS DISTINCT FROM payload->'expected_asked' THEN
      RAISE EXCEPTION 'The offer terms changed. Check the latest fee.';
    END IF;
    UPDATE public.campaign_situations SET data = h.data || jsonb_build_object(
      'payout', payload->'terms'->'payout',
      'asked', payload->'terms'->'asked',
      'learned', payload->'terms'->'learned')
    WHERE id = h.id;
    RETURN 'revised';
  END IF;
  IF command = 'decline' THEN
    UPDATE public.campaign_situations SET status = 'expired' WHERE id = h.id;
    UPDATE public.campaigns SET phase = 'life' WHERE id = c.id;
    INSERT INTO public.campaign_events (campaign_id, type, summary, data)
    VALUES (c.id, 'hook_declined', 'Passed on ' || h.title || '.',
      jsonb_build_object('reason', payload->>'reason', 'title', h.title, 'missionId', mission, 'day', c.day));
    tally_key := 'jobsDeclined';
  ELSIF command = 'accept' THEN
    IF mission IS NULL OR payout IS NULL OR payout < 0
      OR progress->>'mission_id' IS DISTINCT FROM mission
      OR (payload->>'expected_payout')::integer IS DISTINCT FROM payout
    THEN RAISE EXCEPTION 'The offer terms changed. Check the latest fee.'; END IF;

    INSERT INTO public.mission_progress
      (campaign_id, mission_id, current_beat_id, completed_beats, branch_choices, objectives, status)
    VALUES (c.id, mission, progress->>'current_beat_id', progress->'completed_beats',
      progress->'branch_choices', progress->'objectives', 'active');
    INSERT INTO public.campaign_flags (campaign_id, flag, value)
    VALUES (c.id, 'current_job_payout', to_jsonb(payout))
    ON CONFLICT (campaign_id, flag) DO UPDATE SET value = EXCLUDED.value;

    UPDATE public.campaign_vitals SET luck_current = coalesce(
      (SELECT greatest(0, luck) FROM public.character_stats WHERE character_id = c.character_id), 0)
    WHERE campaign_id = c.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'campaign vitals not found'; END IF;
    UPDATE public.campaign_situations SET status = 'resolved' WHERE id = h.id;
    UPDATE public.campaigns SET current_mission_id = mission, ip_awarded = NULL, phase = 'job'
    WHERE id = c.id;
    INSERT INTO public.campaign_events (campaign_id, type, summary, data)
    VALUES (c.id, 'mission_started', 'Took the job: ' || h.title || ' at ' || payout || 'eb',
      jsonb_build_object('missionId', mission, 'payout', payout,
        'brokerKey', h.data->>'brokerKey', 'brokerName', h.data->>'brokerName'));
    tally_key := 'jobsTaken';
  ELSE
    RAISE EXCEPTION 'invalid timed offer command';
  END IF;

  INSERT INTO public.campaign_flags (campaign_id, flag, value)
  VALUES (c.id, 'campaign_tally', jsonb_build_object(tally_key, 1))
  ON CONFLICT (campaign_id, flag) DO UPDATE SET value = jsonb_set(
    CASE WHEN jsonb_typeof(campaign_flags.value) = 'object' THEN campaign_flags.value ELSE '{}' END,
    ARRAY[tally_key], to_jsonb(1 + CASE WHEN jsonb_typeof(campaign_flags.value->tally_key) = 'number'
      THEN greatest(0, trunc((campaign_flags.value->>tally_key)::numeric)) ELSE 0 END));
  RETURN CASE WHEN command = 'accept' THEN 'accepted' ELSE 'declined' END;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_timed_hook(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_timed_hook(jsonb) TO authenticated;
