BEGIN;
INSERT INTO auth.users (id) VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000009');
INSERT INTO public.characters (id, user_id, name, role, creation_method) VALUES
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Played first', 'tech', 'streetrat'),
  ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'Needs opening', 'media', 'streetrat'),
  ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000009', 'Other owner', 'tech', 'streetrat');
INSERT INTO public.character_stats(character_id, hp_max, seriously_wounded_threshold) VALUES
  ('00000000-0000-0000-0000-000000000002', 40, 20),
  ('00000000-0000-0000-0000-000000000004', 30, 15);
INSERT INTO public.character_finance(character_id, eurobucks, home_place_key) VALUES
  ('00000000-0000-0000-0000-000000000002', 120, 'p4');
INSERT INTO public.campaigns(id, user_id, character_id, name, phase, day) VALUES
  ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000002', 'Played first', 'aftermath', 4),
  ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000004', 'Needs opening', 'life', 1);
INSERT INTO public.campaign_events (campaign_id, type, summary) VALUES
  ('00000000-0000-0000-0000-000000000003', 'job_settled', 'Collected the fee.'),
  ('00000000-0000-0000-0000-000000000003', 'gm_narration', 'The lights went down.');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

DO $$
DECLARE
  character_id uuid := '00000000-0000-0000-0000-000000000002';
  previous_id uuid := '00000000-0000-0000-0000-000000000003';
  pending_character uuid := '00000000-0000-0000-0000-000000000004';
  pending_run uuid := '00000000-0000-0000-0000-000000000005';
  first_night uuid := '00000000-0000-0000-0000-000000000006';
  replacement uuid;
  home jsonb := '{"placeKey":"p4","dials":{},"flags":[],"visits":6,"firstVisitDay":1,"lastVisitDay":1}';
  types text[] := ARRAY['job_settled', 'opening_selected'];
  entry record;
BEGIN
  IF has_function_privilege('anon', 'public.restart_adventure_at_opening(uuid,uuid,jsonb)', 'execute')
    OR has_function_privilege('anon', 'public.roster_adventures(text[],uuid)', 'execute') THEN
    RAISE EXCEPTION 'anonymous roster function execution granted';
  END IF;
  SELECT * INTO entry FROM public.roster_adventures(types) LIMIT 1;
  IF entry.campaign_id <> previous_id OR entry.played_at IS NULL
    OR jsonb_array_length(entry.recent_events) <> 1 OR entry.recent_events->0->>'type' <> 'job_settled'
    OR (SELECT count(*) FROM public.roster_adventures(types)) <> 2 THEN
    RAISE EXCEPTION 'activity order, recap filtering, or roster ownership is incorrect';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000009', true);
  IF EXISTS (SELECT 1 FROM public.roster_adventures(types, character_id)) THEN
    RAISE EXCEPTION 'other owner can see history';
  END IF;
  BEGIN
    PERFORM public.restart_adventure_at_opening(character_id, previous_id, home);
    RAISE EXCEPTION 'other owner can restart';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Character not found.' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);

  BEGIN
    PERFORM public.restart_adventure_at_opening(character_id, previous_id, home || '{"placeKey":"wrong"}');
    RAISE EXCEPTION 'stale home was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'The saved home has changed. Refresh your roster and try again.' THEN RAISE; END IF;
  END;
  IF (SELECT status FROM public.campaigns WHERE id = previous_id) <> 'active' THEN
    RAISE EXCEPTION 'failed replacement archived the live campaign';
  END IF;
  replacement := public.restart_adventure_at_opening(character_id, previous_id, home);
  IF replacement = previous_id OR public.restart_adventure_at_opening(character_id, previous_id, home) <> replacement
    OR (SELECT status FROM public.campaigns WHERE id = previous_id) <> 'abandoned' THEN
    RAISE EXCEPTION 'restart did not archive exactly once';
  END IF;
  SELECT * INTO entry FROM public.roster_adventures(types) r WHERE r.campaign_id = replacement;
  IF NOT FOUND OR entry.opening_pending IS DISTINCT FROM true OR entry.location_key <> 'p4'
    OR entry.day <> 1 OR entry.played_at IS NOT NULL OR jsonb_array_length(entry.recent_events) <> 0
    OR NOT EXISTS (SELECT 1 FROM public.campaign_vitals v WHERE v.campaign_id = replacement
      AND v.hp_current = 40 AND v.eurobucks = 120)
    OR NOT EXISTS (SELECT 1 FROM public.campaign_places p WHERE p.campaign_id = replacement
      AND p.place_key = 'p4' AND p.visits = 6) THEN
    RAISE EXCEPTION 'replacement failed to snapshot the sheet and its home';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.roster_adventures(types, character_id) r
    WHERE r.campaign_id = previous_id AND r.recent_events->0->>'summary' = 'Collected the fee.') THEN
    RAISE EXCEPTION 'original activity was lost';
  END IF;
  BEGIN
    UPDATE public.campaigns SET status = 'active' WHERE id = previous_id;
    RAISE EXCEPTION 'archive was updated';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'This adventure has been archived. Open your roster to continue.' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO public.campaign_events(campaign_id, type) VALUES (previous_id, 'player_input');
    RAISE EXCEPTION 'archive received an event';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.restart_adventure_at_opening(character_id, pending_run, home);
    RAISE EXCEPTION 'stale run was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'This adventure has changed. Refresh your roster and try again.' THEN RAISE; END IF;
  END;
  replacement := public.restart_adventure_at_opening(pending_character, pending_run);
  IF replacement <> pending_run
    OR NOT EXISTS (
      SELECT 1 FROM public.campaign_flags WHERE campaign_id = pending_run AND flag = 'opening_quick'
    ) THEN
    RAISE EXCEPTION 'an unpicked opening was not reused';
  END IF;
  -- Night One reserves the same event id for all doors. Run these as
  -- the player, including the read-back after a lost acknowledgement.
  INSERT INTO public.campaign_events(id, campaign_id, type, summary)
    VALUES (first_night, pending_run, 'life_narration', 'The tape winds back.')
    ON CONFLICT(id) DO NOTHING;
  INSERT INTO public.campaign_events(id, campaign_id, type, summary)
    VALUES (first_night, pending_run, 'hook_offered', 'A different choice in another tab.')
    ON CONFLICT(id) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.campaign_events WHERE campaign_id = pending_run
    AND id = first_night AND type = 'life_narration' AND summary = 'The tape winds back.') THEN
    RAISE EXCEPTION 'a second opening replaced the first or the player could not read it';
  END IF;
  INSERT INTO public.campaign_situations(campaign_id, situation_key, category, title)
    VALUES (pending_run, 'opening_just_living', 'need', 'Stay home')
    ON CONFLICT(campaign_id, situation_key) DO NOTHING;
  UPDATE public.campaign_situations SET last_shown_day = 1
    WHERE campaign_id = pending_run AND situation_key = 'opening_just_living';
  INSERT INTO public.campaign_situations(campaign_id, situation_key, category, title)
    VALUES (pending_run, 'opening_just_living', 'need', 'Stay home')
    ON CONFLICT(campaign_id, situation_key) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.campaign_situations WHERE campaign_id = pending_run
    AND situation_key = 'opening_just_living' AND last_shown_day = 1) THEN
    RAISE EXCEPTION 'retrying a choice reset the situation';
  END IF;
  FOR attempt IN 1..2 LOOP
    INSERT INTO public.campaign_flags(campaign_id, flag, value)
      VALUES (pending_run, 'opening_choice', '"just_living"')
      ON CONFLICT(campaign_id, flag) DO UPDATE SET value = excluded.value;
  END LOOP;
  IF (SELECT count(*) FROM public.campaign_events WHERE campaign_id = pending_run
    AND type = 'opening_selected') <> 1 THEN
    RAISE EXCEPTION 'a retry registered more than one opening';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.roster_adventures(types) r WHERE r.campaign_id = pending_run
    AND NOT r.opening_pending AND r.played_at IS NOT NULL AND r.recent_events->0->'data'->>'choice' = 'just_living') THEN
    RAISE EXCEPTION 'opening choice was not registered as play activity';
  END IF;
END;
$$;
ROLLBACK;
