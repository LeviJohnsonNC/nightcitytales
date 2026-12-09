-- First committed roll and first agreed meeting win across refreshes and tabs.
CREATE FUNCTION public.commit_office_rendezvous(payload jsonb) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c public.campaigns%ROWTYPE;
  started public.campaign_events%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  scene public.campaign_scenes%ROWTYPE;
  action text := payload->>'action';
  result jsonb := payload->'roll';
  details jsonb := payload->'data';
  spend integer := coalesce((details->>'luck_spent')::integer, 0);
  pool integer;
  maximum integer;
  next_day integer := (payload->>'day')::integer;
  next_minute integer := (payload->>'minute')::integer;
  anchor_key text;
BEGIN
  SELECT * INTO c FROM public.campaigns
    WHERE id = (payload->>'campaign_id')::uuid AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR c.phase <> 'job' OR c.status <> 'active'
    OR c.current_mission_id IS DISTINCT FROM payload->>'mission_id' OR c.current_mission_id NOT LIKE 'job-%'
    OR c.location_key IS NULL OR c.location_key IS DISTINCT FROM payload->>'location'
  THEN RAISE EXCEPTION 'The extraction briefing has changed.'; END IF;
  PERFORM 1 FROM public.mission_progress WHERE campaign_id = c.id AND mission_id = c.current_mission_id
    AND current_beat_id = 'climax' AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'The extraction briefing has changed.'; END IF;

  SELECT * INTO started FROM public.campaign_events WHERE campaign_id = c.id AND type = 'mission_started'
    ORDER BY seq DESC LIMIT 1;
  IF NOT FOUND OR started.id IS DISTINCT FROM (payload->>'started_id')::uuid
    OR started.data->>'missionId' IS DISTINCT FROM c.current_mission_id
  THEN RAISE EXCEPTION 'This is a different job.'; END IF;

  anchor_key := 'adventure-v1:' || format('[%s,%s,"climax"]', to_json(c.id), to_json(c.current_mission_id));
  IF payload->>'anchor' IS DISTINCT FROM anchor_key THEN RAISE EXCEPTION 'Wrong office scene.'; END IF;
  SELECT * INTO scene FROM public.campaign_scenes WHERE campaign_id = c.id AND location_key = c.location_key AND anchor = anchor_key;
  IF FOUND THEN
    IF action IN ('work','service') AND action = scene.manifest#>>'{scene,layout,arena,environment,extraction,meeting}' THEN RETURN; END IF;
    RAISE EXCEPTION 'The meeting point has already been agreed.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.encounters WHERE campaign_id = c.id AND status = 'active')
  THEN RAISE EXCEPTION 'Finish the current encounter first.'; END IF;

  SELECT * INTO receipt FROM public.campaign_events WHERE campaign_id = c.id AND seq > started.seq
    AND type = 'skill_check' AND beat_id = 'climax' AND data->>'officeCasingFor' = started.id::text
    AND data->>'skill_id' = 'perception' ORDER BY seq LIMIT 1;

  IF action = 'case' THEN
    IF receipt.id IS NOT NULL THEN RETURN; END IF;
    IF details->>'officeCasingFor' IS DISTINCT FROM started.id::text OR details->>'skill_id' IS DISTINCT FROM 'perception'
      OR jsonb_typeof(result->'success') IS DISTINCT FROM 'boolean' OR details->'success' IS DISTINCT FROM result->'success'
      OR c.day IS DISTINCT FROM (payload->>'expected_day')::integer OR c.minute IS DISTINCT FROM (payload->>'expected_minute')::integer
      OR next_day IS NULL OR next_minute IS NULL OR next_minute NOT BETWEEN 0 AND 1439
      OR ((next_day::bigint - c.day) * 1440 + next_minute - c.minute) <> 5 OR spend < 0
    THEN RAISE EXCEPTION 'The casing roll or clock has changed.'; END IF;
    IF spend > 0 THEN
      SELECT luck INTO maximum FROM public.character_stats WHERE character_id = c.character_id;
      SELECT luck_current INTO pool FROM public.campaign_vitals WHERE campaign_id = c.id FOR UPDATE;
      IF NOT FOUND OR pool IS DISTINCT FROM (payload->>'expected_luck')::integer
        OR spend > least(coalesce(maximum, 0), coalesce(pool, maximum))
      THEN RAISE EXCEPTION 'The Luck pool changed.'; END IF;
      UPDATE public.campaign_vitals SET luck_current = least(maximum, coalesce(pool, maximum)) - spend WHERE campaign_id = c.id;
    END IF;
    INSERT INTO public.campaign_events(campaign_id, type, beat_id, summary, roll, data)
      VALUES(c.id, 'skill_check', 'climax', payload->>'summary', result, details);
    UPDATE public.campaigns SET day = next_day, minute = next_minute WHERE id = c.id;
  ELSIF action IN ('work','service') THEN
    IF action = 'service' AND receipt.data->'success' IS DISTINCT FROM 'true'::jsonb
    THEN RAISE EXCEPTION 'Case the service entrance successfully first.'; END IF;
    IF payload#>>'{manifest,scene,anchor}' IS DISTINCT FROM anchor_key
      OR payload#>>'{manifest,scene,layout,arena,environment,extraction,meeting}' IS DISTINCT FROM action
    THEN RAISE EXCEPTION 'The meeting point does not match the office.'; END IF;
    PERFORM public.stage_adventure_scene(jsonb_build_object(
      'campaign_id', c.id, 'manifest', payload->'manifest', 'expected', jsonb_build_object(
        'missionId',c.current_mission_id,'beatId','climax','location',c.location_key)));
  ELSE RAISE EXCEPTION 'Unknown rendezvous action.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.commit_office_rendezvous(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.commit_office_rendezvous(jsonb) TO authenticated;
