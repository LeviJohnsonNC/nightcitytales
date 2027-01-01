-- Player feedback is independent of the campaign ledger.
CREATE TABLE public.campaign_feedback (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  submission_id uuid NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  game_day integer NOT NULL CHECK (game_day >= 0),
  place_key text CHECK (char_length(place_key) <= 100),
  game_revision text CHECK (game_revision ~ '^[0-9a-f]{16}$'),
  interaction_seq bigint CHECK (interaction_seq > 0),
  interaction_excerpt text CHECK (
    interaction_excerpt IS NULL OR (
      interaction_seq IS NOT NULL AND char_length(interaction_excerpt) BETWEEN 1 AND 6000
    )
  ),
  UNIQUE (campaign_id, submission_id)
);

ALTER TABLE public.campaign_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.campaign_feedback FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.campaign_feedback TO service_role;

CREATE FUNCTION public.submit_campaign_feedback(
  p_campaign_id uuid, p_submission_id uuid, p_message text, p_game_day integer,
  p_place_key text DEFAULT NULL, p_game_revision text DEFAULT NULL,
  p_interaction_seq bigint DEFAULT NULL, p_interaction_excerpt text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.campaigns
    WHERE id = p_campaign_id AND user_id = (SELECT auth.uid())
  ) THEN
    RAISE EXCEPTION 'campaign not found' USING ERRCODE = '42501';
  END IF;

  IF p_interaction_seq IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.campaign_events
    WHERE campaign_id = p_campaign_id AND seq = p_interaction_seq
  ) THEN
    RAISE EXCEPTION 'interaction not found in this campaign' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.campaign_feedback (
    campaign_id, submission_id, message, game_day, place_key, game_revision,
    interaction_seq, interaction_excerpt
  ) VALUES (
    p_campaign_id, p_submission_id, regexp_replace(p_message, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
    p_game_day, p_place_key, p_game_revision, p_interaction_seq, p_interaction_excerpt
  )
  ON CONFLICT (campaign_id, submission_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_campaign_feedback(uuid, uuid, text, integer, text, text, bigint, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_campaign_feedback(uuid, uuid, text, integer, text, text, bigint, text)
TO authenticated;
