-- A false call uses the same relay as a split signal. The engine owns the
-- check. Commit its trace and cost with the effect, leaving crew orders alone.
CREATE OR REPLACE FUNCTION public.record_scene_interaction(payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  raider public.encounter_combatants%ROWTYPE;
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
  trace jsonb;
  details jsonb := '{}'::jsonb;
  target text := payload->>'target';
  destination text;
  skill_name text;
  luck_spent integer;
  luck_pool integer;
  luck_max integer;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id=e.campaign_id
    WHERE e.id=(payload->>'encounter_id')::uuid AND c.user_id=auth.uid() FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;
  SELECT * INTO receipt FROM public.campaign_events WHERE campaign_id=fight.campaign_id AND id=command_id;
  IF FOUND THEN
    IF receipt.type NOT IN ('evidence_taken','security_door','crew_directed','skill_check')
      OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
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
    IF command IS NULL OR command NOT IN ('primary','secondary','split','decoy')
      OR actor.data->>'evacuationSignal'=command
      OR jsonb_typeof(objective->'exits') IS DISTINCT FROM 'array'
      OR jsonb_array_length(objective->'exits') <> 2
      OR (command IN ('split','decoy') AND (objective->'controls' @> jsonb_build_array(actor.data->'position')) IS NOT TRUE)
      THEN RAISE EXCEPTION 'invalid scene interaction'; END IF;
    IF command='decoy' THEN
      -- A failed call spends the one chance too. An old client can save a
      -- projection without the flag, so also check the immutable receipt.
      IF actor.data ? 'evacuationDecoy' OR EXISTS (
        SELECT 1 FROM public.campaign_events WHERE campaign_id=fight.campaign_id
          AND type='skill_check' AND data->>'command'='decoy' AND data->>'encounter_id'=fight.id::text
      ) THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;

      SELECT * INTO raider FROM public.encounter_combatants
        WHERE encounter_id=fight.id AND NOT is_player AND side='hostile' AND data->>'key'='raider_one'
          AND NOT defeated AND hp_current>0 AND fight.order_ids ? id::text FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;

      destination := objective->'exits'->(CASE target WHEN 'primary' THEN 0 WHEN 'secondary' THEN 1 END)->>'label';
      skill_name := CASE payload->>'skillId' WHEN 'acting' THEN 'Acting' WHEN 'basic_tech' THEN 'Basic Tech' END;
      trace := payload->'roll';
      luck_spent := (payload->>'luckSpent')::integer;
      IF destination IS NULL OR skill_name IS NULL OR trace#>>'{modifiers,1,label}' IS DISTINCT FROM skill_name
        OR jsonb_typeof(trace->'success') IS DISTINCT FROM 'boolean'
        OR jsonb_typeof(trace->'formula') IS DISTINCT FROM 'string'
        OR jsonb_typeof(trace#>'{rolls,0}') IS DISTINCT FROM 'number'
        OR jsonb_typeof(trace->'total') IS DISTINCT FROM 'number'
        OR jsonb_typeof(trace->'dv') IS DISTINCT FROM 'number'
        OR jsonb_typeof(trace->'margin') IS DISTINCT FROM 'number'
        OR jsonb_typeof(payload->'luckSpent') IS DISTINCT FROM 'number' OR luck_spent < 0
        OR NOT (payload ? 'expectedLuck') OR jsonb_typeof(payload->'expectedLuck') NOT IN ('number','null')
        OR jsonb_path_query_array(trace, '$.modifiers[*] ? (@.label == "Luck").value')
           IS DISTINCT FROM (CASE WHEN luck_spent>0 THEN jsonb_build_array(luck_spent) ELSE '[]'::jsonb END)
        THEN RAISE EXCEPTION 'invalid decoy check'; END IF;

      IF luck_spent>0 THEN
        SELECT greatest(0, stats.luck) INTO luck_max
          FROM public.campaigns c LEFT JOIN public.character_stats stats ON stats.character_id=c.character_id
          WHERE c.id=fight.campaign_id;
        SELECT luck_current INTO luck_pool FROM public.campaign_vitals
          WHERE campaign_id=fight.campaign_id FOR UPDATE;
        IF NOT FOUND OR luck_pool IS DISTINCT FROM (payload->>'expectedLuck')::integer
          OR luck_spent>least(luck_max,greatest(0,coalesce(luck_pool,luck_max)))
          THEN RAISE EXCEPTION 'decoy Luck changed' USING ERRCODE='PT409'; END IF;
        UPDATE public.campaign_vitals SET luck_current=least(luck_max,coalesce(luck_pool,luck_max))-luck_spent
          WHERE campaign_id=fight.campaign_id;
      END IF;

      change := actor.data || jsonb_build_object('evacuationDecoy',
        jsonb_build_object('target',target,'success',trace->'success'));
      IF (trace->>'success')::boolean THEN
        UPDATE public.encounter_combatants SET data=raider.data || jsonb_build_object('intercept',
          jsonb_build_object('target',target,'source','decoy','phase','warned')) WHERE id=raider.id;
        line := raider.name || ' takes the bait — ' || destination || '.';
      ELSE
        line := raider.name || ' sees through the false call for ' || destination || '.';
      END IF;
      details := jsonb_build_object('encounter_id',fight.id,'target',target,'reaction',line,
        'intent','Send the enforcer a false lead at ' || destination,'skill_id',payload->>'skillId','skill_name',skill_name,
        'success',trace->'success','margin',trace->'margin','critical',trace->'critical','luck_spent',luck_spent);
      line := line || ' ' || (trace->>'formula');
    ELSE
      change := actor.data || jsonb_build_object('evacuationSignal',command);
      line := CASE WHEN command='split' THEN 'You switch on the relay. Each crew member heads for the nearest open pickup.'
        ELSE 'You direct the crew to ' || (objective->'exits'->(CASE WHEN command='primary' THEN 0 ELSE 1 END)->>'label') || '.' END;
    END IF;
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
  INSERT INTO public.campaign_events (id,campaign_id,beat_id,type,summary,roll,data)
    VALUES (command_id,fight.campaign_id,fight.beat_id,
      CASE WHEN command='decoy' THEN 'skill_check' WHEN rescue THEN 'crew_directed'
        WHEN command='secure' THEN 'evidence_taken' ELSE 'security_door' END,line,trace,
      details || jsonb_build_object('commandHash',fingerprint,'command',command,'encounterId',fight.id,
        'round',fight.round,'finalVersion',fight.version+1))
    RETURNING * INTO receipt;
  RETURN jsonb_build_object('current',true,'receipt',to_jsonb(receipt));
END;
$$;
REVOKE ALL ON FUNCTION public.record_scene_interaction(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_scene_interaction(jsonb) TO authenticated;
