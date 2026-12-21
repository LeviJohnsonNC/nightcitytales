-- An evening that ends in a drawn gun. Apply before deploying the client and
-- server together. Adds one function and changes nothing that already exists.
--
-- The evening turn, the scene and initiative commit together or not at all.
-- commit_evening keeps every guard it already has: owner, active Life campaign,
-- place, clock, cash, ledger sequence, evening revision, no active encounter,
-- no pending check, one receipt per request and no superseded attempt.
CREATE FUNCTION public.commit_evening_fight(
  p_user_id uuid, p_campaign_id uuid, p_expected jsonb, p_turn jsonb, p_fight jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  c public.campaigns%ROWTYPE;
  scene jsonb := p_fight#>'{manifest,scene}';
  staged jsonb;
  encounter uuid;
  prior_sub text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  prior_claims text := coalesce(current_setting('request.jwt.claims', true), '');
BEGIN
  -- Takes the owner lock, checks the whole snapshot and writes the turn.
  PERFORM public.commit_evening(p_user_id, p_campaign_id, p_expected, p_turn);
  SELECT * INTO c FROM public.campaigns WHERE id = p_campaign_id;

  -- Staging can move a player to a scene. This one may only be where they are.
  IF scene->>'locationKey' IS DISTINCT FROM c.location_key
    OR scene->>'anchor' IS NULL OR scene->>'anchor' NOT LIKE 'life-v1:%'
    OR p_turn#>>'{state,tension,stage}' IS DISTINCT FROM 'fight'
    OR p_turn#>>'{state,tension,fight}' IS DISTINCT FROM p_turn->>'requestId' THEN
    RAISE EXCEPTION 'Invalid evening turn.' USING ERRCODE = 'PT422';
  END IF;

  -- The scene functions authorize auth.uid(). The caller is the service role,
  -- acting for the authenticated owner checked above, for this transaction.
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
    (coalesce(nullif(prior_claims, ''), '{}')::jsonb || jsonb_build_object('sub', p_user_id))::text, true);
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'evening owner could not be established';
  END IF;

  staged := public.stage_authored_scene(jsonb_build_object(
    'campaign_id', c.id, 'manifest', p_fight->'manifest'));
  -- One fight per scene. A finished one is history, not a second chance.
  IF staged->>'status' IS DISTINCT FROM 'ready' THEN
    RAISE EXCEPTION 'That fight has already happened. Refresh to continue.' USING ERRCODE = 'PT409';
  END IF;
  encounter := public.start_persisted_scene_encounter((p_fight->'encounter') || jsonb_build_object(
    'campaign_id', c.id, 'beat_id', NULL, 'lifecycle_version', 1,
    'command_id', p_turn->'requestId',
    'expected_origin', jsonb_build_object(
      'phase', c.phase, 'location', c.location_key, 'missionId', c.current_mission_id),
    'scene_ref', jsonb_build_object('id', staged->'id', 'revision', staged->'revision')));

  PERFORM set_config('request.jwt.claim.sub', prior_sub, true);
  PERFORM set_config('request.jwt.claims', prior_claims, true);
  RETURN encounter;
END;
$$;

REVOKE ALL ON FUNCTION public.commit_evening_fight(uuid,uuid,jsonb,jsonb,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_evening_fight(uuid,uuid,jsonb,jsonb,jsonb) TO service_role;
NOTIFY pgrst, 'reload schema';
