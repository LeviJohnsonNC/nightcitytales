-- Evening recovery. Apply before deploying the client and server together.
-- Reads alone cannot rule out an in-flight write. Both operations take
-- commit_evening's owner lock before deciding which attempt may commit.
BEGIN;
CREATE SCHEMA evening_internal;
REVOKE ALL ON SCHEMA evening_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA evening_internal TO service_role;

-- Only interrupted, uncommitted requests need a marker. Never store player text.
CREATE TABLE evening_internal.retries (
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  attempt integer NOT NULL CHECK (attempt > 0),
  PRIMARY KEY (campaign_id, request_id)
);
ALTER TABLE evening_internal.retries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON evening_internal.retries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON evening_internal.retries TO service_role;

CREATE FUNCTION public.recover_evening(
  p_user_id uuid, p_campaign_id uuid, p_request_id uuid, p_attempt integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  snapshot jsonb;
  saved boolean;
  retry integer;
BEGIN
  PERFORM 1 FROM public.campaigns WHERE id = p_campaign_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This evening is unavailable.' USING ERRCODE = 'PT409';
  END IF;
  snapshot := public.read_evening(p_user_id, p_campaign_id);
  -- Another tab can already have written a later turn at this venue.
  SELECT EXISTS (
    SELECT FROM public.campaign_events
    WHERE campaign_id = p_campaign_id AND type = 'life_action'
      AND data ? 'eveningRequestId' AND data->>'eveningRequestId' = p_request_id::text
  ) INTO saved;
  IF NOT saved THEN
    -- Repeating a lost check cannot invalidate a newer attempt.
    INSERT INTO evening_internal.retries AS r (campaign_id, request_id, attempt)
      VALUES (p_campaign_id, p_request_id, p_attempt + 1)
      ON CONFLICT (campaign_id, request_id) DO UPDATE
        SET attempt = greatest(r.attempt, excluded.attempt)
      RETURNING attempt INTO retry;
  END IF;
  RETURN jsonb_build_object('snapshot',snapshot,'saved',saved,'retry',retry);
END;
$$;

-- Preserve the existing RPC and all its transactional checks. Only add
-- supersession under the same campaign lock, including on the first attempt.
ALTER FUNCTION public.commit_evening(uuid,uuid,jsonb,jsonb) SET SCHEMA evening_internal;
CREATE FUNCTION public.commit_evening(
  p_user_id uuid, p_campaign_id uuid, p_expected jsonb, p_turn jsonb
) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  req uuid := (p_turn->>'requestId')::uuid;
  allowed integer;
BEGIN
  PERFORM 1 FROM public.campaigns WHERE id = p_campaign_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This evening is unavailable.' USING ERRCODE = 'PT409';
  END IF;
  SELECT attempt INTO allowed FROM evening_internal.retries
    WHERE campaign_id = p_campaign_id AND request_id = req;
  IF coalesce(allowed, 0) <> coalesce((p_turn->>'attempt')::integer, 0) THEN
    RAISE EXCEPTION 'This attempt has been superseded.' USING ERRCODE = 'PT409';
  END IF;
  PERFORM evening_internal.commit_evening(p_user_id, p_campaign_id, p_expected, p_turn);
  IF allowed IS NOT NULL THEN
    DELETE FROM evening_internal.retries WHERE campaign_id = p_campaign_id AND request_id = req;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.recover_evening(uuid,uuid,uuid,integer),
  public.commit_evening(uuid,uuid,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recover_evening(uuid,uuid,uuid,integer),
  public.commit_evening(uuid,uuid,jsonb,jsonb) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
