-- Only the acting character's Action and the selected interaction can change.
-- Access squares come from the immutable scene, never the request.
CREATE OR REPLACE FUNCTION public.record_scene_interaction(payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  command_id uuid := (payload->>'commandId')::uuid;
  command text := payload->>'command';
  expected integer := (payload->>'version')::integer;
  fingerprint text := md5(payload::text);
  objective jsonb;
  rescue boolean := false;
  prior_turn jsonb;
  change jsonb;
  line text;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id=e.campaign_id
    WHERE e.id=(payload->>'encounter_id')::uuid AND c.user_id=auth.uid() FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;
  SELECT * INTO receipt FROM public.campaign_events WHERE campaign_id=fight.campaign_id AND id=command_id;
  IF FOUND THEN
    IF receipt.type NOT IN ('evidence_taken','security_door','crew_directed') OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
    RETURN jsonb_build_object('current', fight.status='active' AND fight.version=expected+1,
      'receipt', to_jsonb(receipt));
  END IF;

  rescue := fight.beat_id='evacuate' AND fight.origin->>'missionId' IN
    ('last_call_nightclub','last_call_garage','last_call_warehouse','last_call_intersection');
  IF rescue THEN
    objective := fight.origin#>'{source,manifest,scene,context,evacuation}';
  ELSIF fight.beat_id='climax' THEN
    objective := fight.origin#>'{source,manifest,scene,context,evidence}';
  END IF;
  IF expected IS DISTINCT FROM fight.version OR fight.status <> 'active'
    OR jsonb_typeof(objective) IS DISTINCT FROM 'object'
    OR NOT EXISTS (SELECT 1 FROM public.campaigns c WHERE c.id=fight.campaign_id AND c.status='active'
      AND c.phase='job' AND c.current_mission_id=fight.origin->>'missionId')
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;

  SELECT * INTO actor FROM public.encounter_combatants
    WHERE encounter_id=fight.id AND is_player AND NOT defeated AND hp_current>0
      AND id::text=fight.order_ids->>fight.active_index FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
  prior_turn := CASE WHEN actor.data#>'{turn,round}'=to_jsonb(fight.round)
    THEN actor.data->'turn' ELSE '{}'::jsonb END;
  IF prior_turn @> '{"actionUsed":true}' OR command_id IS NULL
    OR payload->'turn' IS DISTINCT FROM jsonb_build_object(
      'round',fight.round,'actionUsed',true,'shotsThisRound',coalesce(prior_turn->'shotsThisRound','0'::jsonb),
      'shotWeaponId',prior_turn->'shotWeaponId','metresMoved',coalesce(prior_turn->'metresMoved','0'::jsonb))
    THEN RAISE EXCEPTION 'invalid interaction turn'; END IF;

  IF rescue THEN
    IF command IS NULL OR command NOT IN ('primary','secondary','split')
      OR actor.data->>'evacuationSignal'=command
      OR jsonb_typeof(objective->'exits') IS DISTINCT FROM 'array'
      OR jsonb_array_length(objective->'exits') <> 2
      OR (command='split' AND (objective->'controls' @> jsonb_build_array(actor.data->'position')) IS NOT TRUE)
      THEN RAISE EXCEPTION 'invalid scene interaction'; END IF;
    change := actor.data || jsonb_build_object('evacuationSignal',command);
    line := CASE WHEN command='split' THEN 'You switch on the relay. Each crew member heads for the nearest open pickup.'
      ELSE 'You direct the crew to ' || (objective->'exits'->(CASE WHEN command='primary' THEN 0 ELSE 1 END)->>'label') || '.' END;
  ELSIF command='secure' AND NOT (actor.data ? 'evidenceTakenRound')
    AND objective->'pickup' @> jsonb_build_array(actor.data->'position') THEN
    change := actor.data || jsonb_build_object('evidenceTakenRound',fight.round);
    line := 'You secured the signed file at the transfer desk.';
  ELSIF command IN ('open','close')
    AND objective->'controls' @> jsonb_build_array(actor.data->'position')
    AND (command='open')=coalesce(actor.data @> '{"officeSecurityDoorClosed":true}',false) THEN
    IF command='close' AND EXISTS (SELECT 1 FROM public.encounter_combatants
      WHERE encounter_id=fight.id AND objective->'threshold' @> jsonb_build_array(data->'position'))
      THEN RAISE EXCEPTION 'security door occupied'; END IF;
    change := CASE WHEN command='close' THEN actor.data || '{"officeSecurityDoorClosed":true}'::jsonb
      ELSE actor.data - 'officeSecurityDoorClosed' END;
    line := CASE WHEN command='close' THEN 'You closed the security door.' ELSE 'You opened the security door.' END;
  ELSE RAISE EXCEPTION 'invalid scene interaction';
  END IF;

  UPDATE public.encounter_combatants SET data=change || jsonb_build_object('turn',payload->'turn') WHERE id=actor.id;
  UPDATE public.encounters SET version=version+1, last_command=NULL WHERE id=fight.id;
  INSERT INTO public.campaign_events (id,campaign_id,beat_id,type,summary,data)
    VALUES (command_id,fight.campaign_id,fight.beat_id,
      CASE WHEN rescue THEN 'crew_directed' WHEN command='secure' THEN 'evidence_taken' ELSE 'security_door' END,line,
      jsonb_build_object('commandHash',fingerprint,'command',command,'encounterId',fight.id,
        'round',fight.round,'finalVersion',fight.version+1))
    RETURNING * INTO receipt;
  RETURN jsonb_build_object('current',true,'receipt',to_jsonb(receipt));
END;
$$;
REVOKE ALL ON FUNCTION public.record_scene_interaction(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_scene_interaction(jsonb) TO authenticated;
