-- The Action and pickup receipt have the same commit boundary. A stale or
-- repeated versioned save cannot produce an extra receipt.
CREATE FUNCTION public.record_warehouse_manifest_pickup() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
  INSERT INTO public.campaign_events(campaign_id, beat_id, type, summary, data)
  SELECT e.campaign_id, e.beat_id, 'manifest_taken', 'You took the warehouse manifest.',
    jsonb_build_object('encounterId', e.id, 'round', NEW.data->'manifestTakenRound')
  FROM public.encounters e
  WHERE e.id=NEW.encounter_id
    AND e.origin->>'missionId'='warehouse_manifest'
    AND e.layout #> '{arena,environment,manifest}' IS NOT NULL;
  RETURN NEW;
END;
$$;

CREATE TRIGGER warehouse_manifest_pickup AFTER UPDATE OF data ON public.encounter_combatants
FOR EACH ROW
WHEN (NEW.is_player AND OLD.data->'manifestTakenRound' IS NULL
  AND jsonb_typeof(NEW.data->'manifestTakenRound')='number')
EXECUTE FUNCTION public.record_warehouse_manifest_pickup();

REVOKE ALL ON FUNCTION public.record_warehouse_manifest_pickup() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_warehouse_manifest_pickup() TO authenticated, service_role;
