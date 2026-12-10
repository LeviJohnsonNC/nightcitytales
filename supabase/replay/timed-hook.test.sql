BEGIN;

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
INSERT INTO public.characters (id, user_id, name, role, creation_method) VALUES
  ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000001', 'Rest first', 'solo', 'streetrat'),
  ('00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000001', 'Work first', 'solo', 'streetrat'),
  ('00000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000001', 'Pass', 'solo', 'streetrat');
INSERT INTO public.campaigns (id, user_id, character_id, name, status, phase, day, minute)
SELECT ('00000000-0000-0000-0000-00000000000' || n)::uuid,
  '00000000-0000-0000-0000-000000000001',
  ('00000000-0000-0000-0000-00000000000' || (n + 3))::uuid, 'Timed fixture', 'active', 'hook', 58, 1439
FROM generate_series(4, 6) AS n;
INSERT INTO public.campaign_vitals (campaign_id, hp_current, hp_max, seriously_wounded_threshold,
  humanity_current, humanity_max, eurobucks)
SELECT id, 18, 40, 20, 50, 50, 995 FROM public.campaigns WHERE name = 'Timed fixture';
INSERT INTO public.campaign_situations (campaign_id, situation_key, category, status, title, due_day, data)
SELECT id, 'offer', 'hook', 'live', 'Office retrieval', 59,
  '{"missionId":"job-00000090","payout":600,"asked":[],"learned":[]}'::jsonb
FROM public.campaigns WHERE name = 'Timed fixture';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';

DO $$
DECLARE
  rested uuid := '00000000-0000-0000-0000-000000000004';
  worked uuid := '00000000-0000-0000-0000-000000000005';
  declined uuid := '00000000-0000-0000-0000-000000000006';
  result text;
  accept jsonb := '{"situation_key":"offer","command":"accept","expected_payout":600,"runtime":
    {"mission_id":"job-00000090","current_beat_id":"background","completed_beats":[],"branch_choices":{},"objectives":[]}}';
BEGIN
  IF resolve_timed_hook(jsonb_build_object('campaign_id', rested, 'situation_key', 'offer', 'command', 'expire')) <> 'open'
  THEN RAISE EXCEPTION 'offer should be available one minute before midnight'; END IF;
  UPDATE public.campaigns SET day = 59, minute = 0 WHERE id = rested;
  result := resolve_timed_hook(accept || jsonb_build_object('campaign_id', rested));
  IF result <> 'expired' OR resolve_timed_hook(accept || jsonb_build_object('campaign_id', rested)) <> 'closed'
    OR (SELECT phase FROM public.campaigns WHERE id = rested) <> 'life'
    OR (SELECT status FROM public.campaign_situations WHERE campaign_id = rested) <> 'expired'
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id = rested) <> 995
    OR EXISTS (SELECT 1 FROM public.mission_progress WHERE campaign_id = rested)
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = rested AND type = 'hook_expired') <> 1
  THEN RAISE EXCEPTION 'stale acceptance must expire the offer without starting or charging for a job'; END IF;

  result := resolve_timed_hook(jsonb_build_object('campaign_id', worked, 'situation_key', 'offer',
      'command', 'revise', 'expected_asked', '[]'::jsonb, 'terms', '{"payout":675,"asked":["pay"],"learned":[]}'::jsonb));
  IF result <> 'revised' OR (SELECT due_day FROM public.campaign_situations WHERE campaign_id = worked) <> 59
  THEN RAISE EXCEPTION 'negotiation must preserve the deadline'; END IF;
  BEGIN
    PERFORM resolve_timed_hook(accept || jsonb_build_object('campaign_id', worked));
    RAISE EXCEPTION 'stale fee was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'The offer terms changed. Check the latest fee.' THEN RAISE; END IF;
  END;
  result := resolve_timed_hook(accept || jsonb_build_object('campaign_id', worked, 'expected_payout', 675));
  IF result <> 'accepted'
    OR resolve_timed_hook(accept || jsonb_build_object('campaign_id', worked, 'expected_payout', 675)) <> 'closed'
  THEN RAISE EXCEPTION 'accept should start the job exactly once'; END IF;
  UPDATE public.campaigns SET day = 60 WHERE id = worked;
  IF resolve_timed_hook(jsonb_build_object('campaign_id', worked, 'situation_key', 'offer', 'command', 'expire')) <> 'closed'
    OR (SELECT phase FROM public.campaigns WHERE id = worked) <> 'job'
    OR (SELECT status FROM public.campaign_situations WHERE campaign_id = worked) <> 'resolved'
    OR (SELECT value FROM public.campaign_flags WHERE campaign_id = worked AND flag = 'current_job_payout') <> '675'::jsonb
    OR (SELECT value->>'jobsTaken' FROM public.campaign_flags WHERE campaign_id = worked AND flag = 'campaign_tally') <> '1'
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = worked AND type = 'mission_started') <> 1
  THEN RAISE EXCEPTION 'the accepted contract must retain its fee and progress after the deadline'; END IF;

  result := resolve_timed_hook(jsonb_build_object('campaign_id', declined, 'situation_key', 'offer',
      'command', 'decline', 'reason', 'I pass.'));
  IF result <> 'declined'
    OR (SELECT phase FROM public.campaigns WHERE id = declined) <> 'life'
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id = declined AND type = 'hook_declined') <> 1
  THEN RAISE EXCEPTION 'passing should record a decline and return to Life'; END IF;
END $$;

SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
DO $$
BEGIN
  BEGIN
    PERFORM resolve_timed_hook('{"campaign_id":"00000000-0000-0000-0000-000000000004",
        "situation_key":"offer","command":"expire"}');
    RAISE EXCEPTION 'non-owner could resolve an offer';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'campaign not found' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;
