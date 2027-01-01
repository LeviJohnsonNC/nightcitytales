BEGIN;

INSERT INTO auth.users(id) VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000009');
INSERT INTO public.characters(id,user_id,name,role,creation_method)
VALUES ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Feedback','netrunner','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name)
VALUES ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Feedback');
INSERT INTO public.campaign_events(campaign_id,type,summary,data,seq)
VALUES ('00000000-0000-0000-0000-000000000003','player_input','Fixture input','{}',990000);

DO $$
BEGIN
  IF has_function_privilege('anon','public.submit_campaign_feedback(uuid,uuid,text,integer,text,text,bigint,text)','execute')
    OR NOT has_table_privilege('service_role','public.campaign_feedback','select')
    OR has_table_privilege('authenticated','public.campaign_feedback','select')
    OR has_table_privilege('authenticated','public.campaign_feedback','insert')
  THEN RAISE EXCEPTION 'incorrect feedback grants'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
  cid uuid := '00000000-0000-0000-0000-000000000003';
  req uuid := gen_random_uuid();
BEGIN
  PERFORM public.submit_campaign_feedback(cid, req, '  Helpful check  ', 2, p_interaction_seq => 990000);
  PERFORM public.submit_campaign_feedback(cid, req, 'Helpful check', 2, p_interaction_seq => 990000);
  PERFORM public.submit_campaign_feedback(cid, gen_random_uuid(), 'The opening was slow', 0);
  PERFORM public.submit_campaign_feedback(cid, gen_random_uuid(), 'The price felt unclear', 2,
    p_interaction_seq => 990000, p_interaction_excerpt => 'Fixture input');
  BEGIN
    PERFORM public.submit_campaign_feedback(cid, gen_random_uuid(), 'Wrong seq', 2, p_interaction_seq => 990001);
    RAISE EXCEPTION 'invalid sequence accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.submit_campaign_feedback(cid, gen_random_uuid(), E' \n\t ', 2);
    RAISE EXCEPTION 'blank feedback accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    PERFORM public.submit_campaign_feedback(cid, gen_random_uuid(), 'No anchor', 2, p_interaction_excerpt => 'Fixture input');
    RAISE EXCEPTION 'excerpt without anchor accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000009',true);
  BEGIN
    PERFORM public.submit_campaign_feedback(cid, gen_random_uuid(), 'Other player', 2);
    RAISE EXCEPTION 'foreign campaign accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

RESET ROLE;
SET LOCAL ROLE service_role;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.campaign_feedback) <> 3 OR
     (SELECT count(*) FROM public.campaign_feedback WHERE interaction_excerpt IS NOT NULL) <> 1 OR
     NOT EXISTS (SELECT FROM public.campaign_feedback WHERE message='Helpful check' AND interaction_seq=990000 AND interaction_excerpt IS NULL)
  THEN RAISE EXCEPTION 'wrong feedback contents'; END IF;
END $$;
ROLLBACK;
