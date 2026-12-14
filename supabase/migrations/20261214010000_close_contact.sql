-- The engine chooses the contest, eligible audience and legal square. Keep the
-- declaration, exact roll, position, live status and one receipt indivisible.
CREATE OR REPLACE FUNCTION public.record_combat_contact(payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  fight public.encounters%ROWTYPE;
  actor public.encounter_combatants%ROWTYPE;
  target public.encounter_combatants%ROWTYPE;
  receipt public.campaign_events%ROWTYPE;
  cmd uuid := (payload#>>'{contact,commandId}')::uuid;
  evt jsonb := payload#>'{contact,event}';
  info jsonb := evt->'data';
  tactic text := info->>'kind';
  success boolean := (info->>'success')::boolean;
  terminal boolean := success AND tactic IN ('yield','restrain');
  fingerprint text := md5(payload::text);
  expected integer := (payload->>'version')::integer;
  prior jsonb;
  runner jsonb;
  affected jsonb;
  completion jsonb := payload->'completion';
  beat text;
BEGIN
  SELECT e.* INTO fight FROM public.encounters e JOIN public.campaigns c ON c.id=e.campaign_id
    WHERE e.id=(payload->>'encounter_id')::uuid AND c.user_id=auth.uid() FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'encounter not found'; END IF;
  SELECT * INTO receipt FROM public.campaign_events WHERE campaign_id=fight.campaign_id AND id=cmd;
  IF FOUND THEN
    IF receipt.type <> 'combat_contact' OR receipt.data->>'commandHash' IS DISTINCT FROM fingerprint
      THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
    RETURN jsonb_build_object('current',fight.version=expected+1,'receipt',to_jsonb(receipt));
  END IF;
  SELECT * INTO actor FROM public.encounter_combatants WHERE encounter_id=fight.id AND is_player
    AND id::text=fight.order_ids->>fight.active_index AND NOT defeated AND hp_current>0;
  IF NOT FOUND OR fight.status <> 'active' OR expected IS DISTINCT FROM fight.version
    OR payload->'order_ids' IS DISTINCT FROM fight.order_ids
    OR payload->'active_index' IS DISTINCT FROM to_jsonb(fight.active_index)
    OR payload->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR NOT EXISTS (SELECT 1 FROM public.campaigns WHERE id=fight.campaign_id AND status='active')
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
  prior := CASE WHEN actor.data#>'{turn,round}'=to_jsonb(fight.round) THEN actor.data->'turn' ELSE '{}'::jsonb END;
  SELECT * INTO target FROM public.encounter_combatants WHERE encounter_id=fight.id
    AND id::text=info->>'targetId' AND NOT is_player AND NOT defeated AND fight.order_ids ? id::text;
  IF NOT FOUND OR coalesce((prior->>'actionUsed')::boolean,false)
    OR coalesce((prior->>'shotsThisRound')::integer,0)<>0
    OR (target.side='hostile' AND target.hp_current<=0)
    OR (tactic='assist') IS DISTINCT FROM (target.side<>'hostile')
    OR info->'from' IS DISTINCT FROM target.data->'position'
    OR actor.data->'position' IS NULL OR target.data->'position' IS NULL
    OR (abs((actor.data#>>'{position,x}')::int-(target.data#>>'{position,x}')::int)
      + abs((actor.data#>>'{position,y}')::int-(target.data#>>'{position,y}')::int)) IS DISTINCT FROM 2
    THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;

  SELECT entry->'data' INTO runner FROM jsonb_array_elements(payload->'combatants') entry WHERE entry->>'id'=actor.id::text;
  SELECT entry INTO affected FROM jsonb_array_elements(payload->'combatants') entry WHERE entry->>'id'=target.id::text;
  IF cmd IS NULL OR evt->>'type' IS DISTINCT FROM 'combat_contact'
    OR evt->>'campaign_id' IS DISTINCT FROM fight.campaign_id::text
    OR nullif(evt->>'summary','') IS NULL OR info->'round' IS DISTINCT FROM to_jsonb(fight.round)
    OR tactic IS NULL OR tactic NOT IN ('grab','shove','restrain','yield','assist')
    OR jsonb_typeof(info->'success') IS DISTINCT FROM 'boolean'
    OR (tactic='assist' AND NOT success)
    OR (tactic<>'assist' AND evt#>'{roll,success}' IS DISTINCT FROM info->'success')
    OR payload ?| ARRAY['ammo','check']
    OR payload#>'{player,hp_current}' IS DISTINCT FROM to_jsonb(actor.hp_current)
    OR coalesce(payload->'events','[]') <> '[]'::jsonb
    OR runner IS NULL OR affected IS NULL
    OR runner->'position' IS DISTINCT FROM actor.data->'position'
    OR runner#>'{turn,actionUsed}' IS DISTINCT FROM 'true'::jsonb
    OR runner#>'{turn,round}' IS DISTINCT FROM to_jsonb(fight.round)
    OR runner#>'{turn,shotsThisRound}' IS DISTINCT FROM '0'::jsonb
    OR runner#>'{turn,metresMoved}' IS DISTINCT FROM coalesce(prior->'metresMoved','0'::jsonb)
    OR affected#>'{data,position}' IS DISTINCT FROM info->'to'
    OR affected->'defeated' IS DISTINCT FROM to_jsonb(terminal)
    OR (affected#>>'{data,contactOutcome}') IS DISTINCT FROM
      (CASE WHEN terminal THEN CASE WHEN tactic='restrain' THEN 'restrained' ELSE 'surrendered' END END)
    OR (tactic='grab' AND success) IS DISTINCT FROM ((affected->'data') ? 'grip')
    OR payload->>'status' IS NULL OR payload->>'status' NOT IN ('active','friendlies_won')
    OR (payload->>'status'='friendlies_won' AND (NOT terminal OR EXISTS (
      SELECT 1 FROM public.encounter_combatants WHERE encounter_id=fight.id AND side='hostile' AND NOT defeated AND id<>target.id)))
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(payload->'combatants') entry
      JOIN public.encounter_combatants c ON c.id::text=entry->>'id' AND c.encounter_id=fight.id
      WHERE entry->'hp_current' IS DISTINCT FROM to_jsonb(c.hp_current)
        OR entry->'sp_head' IS DISTINCT FROM to_jsonb(c.sp_head) OR entry->'sp_body' IS DISTINCT FROM to_jsonb(c.sp_body)
        OR (c.id<>target.id AND (entry->'defeated' IS DISTINCT FROM to_jsonb(c.defeated)
          OR (c.data ? 'position' AND entry#>'{data,position}' IS DISTINCT FROM c.data->'position'))))
    THEN RAISE EXCEPTION 'invalid close contact'; END IF;
  IF success AND tactic IN ('shove','assist') THEN
    IF (abs((info#>>'{to,x}')::int-(info#>>'{from,x}')::int)
      + abs((info#>>'{to,y}')::int-(info#>>'{from,y}')::int)) IS DISTINCT FROM 2
      OR (info#>'{to,x}' IS DISTINCT FROM info#>'{from,x}' AND info#>'{to,y}' IS DISTINCT FROM info#>'{from,y}')
      OR EXISTS (SELECT 1 FROM public.encounter_combatants WHERE encounter_id=fight.id AND NOT defeated AND data->'position'=info->'to')
      THEN RAISE EXCEPTION 'invalid contact destination'; END IF;
  ELSIF info->'to' IS DISTINCT FROM info->'from' THEN RAISE EXCEPTION 'unexpected displacement';
  END IF;

  beat := CASE WHEN fight.origin IS NULL THEN evt->>'beat_id' ELSE fight.beat_id END;
  INSERT INTO public.campaign_events(id,campaign_id,beat_id,type,summary,data,roll)
    VALUES(cmd,fight.campaign_id,beat,'combat_contact',evt->>'summary',
      info||jsonb_build_object('encounterId',fight.id,'commandHash',fingerprint),evt->'roll')
    RETURNING * INTO receipt;
  PERFORM public.save_encounter_state(payload-'contact');
  IF fight.origin IS NULL AND payload->>'status'<>'active' THEN
    IF completion->>'summary' IS NULL OR completion#>>'{data,encounterId}' IS DISTINCT FROM fight.id::text
      OR completion#>>'{data,status}' IS DISTINCT FROM payload->>'status'
      THEN RAISE EXCEPTION 'encounter completion receipt required'; END IF;
    INSERT INTO public.campaign_events(campaign_id,beat_id,type,summary,data)
      VALUES(fight.campaign_id,beat,'encounter_ended',completion->>'summary',completion->'data');
  END IF;
  RETURN jsonb_build_object('current',true,'receipt',to_jsonb(receipt));
END;
$$;
REVOKE ALL ON FUNCTION public.record_combat_contact(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_combat_contact(jsonb) TO authenticated;
