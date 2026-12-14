-- The Living Game Master. Extend the versioned invoker without changing
-- its signature. Only the engine can propose listeners. The transaction
-- binds them to current people, past receipts and public custody.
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
  tactic text := payload->>'action';
  way_out text := payload->>'exit';
  plan jsonb;
  dispatcher text;
  reviewer text;
  listeners text;
  available integer;
  attempt jsonb;
  intent text;
  on_success text;
  on_failure text;
  file_at_desk boolean;
  hidden boolean;
  carried boolean;
  at_desk boolean;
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
    OR (command='dispatch' AND coalesce((prior_turn->>'shotsThisRound')::int,0)>0)
    OR payload->'turn' IS DISTINCT FROM jsonb_build_object(
      'round',fight.round,'actionUsed',true,'shotsThisRound',coalesce(prior_turn->'shotsThisRound','0'::jsonb),
      'shotWeaponId',prior_turn->'shotWeaponId','metresMoved',coalesce(prior_turn->'metresMoved','0'::jsonb))
    THEN RAISE EXCEPTION 'invalid interaction turn'; END IF;

  -- Check the receipt too. A versioned save from an older client may omit
  -- fields it did not know. A second runner must never pick up the original.
  IF NOT rescue AND command IN ('secure','dispatch') THEN
    plan := coalesce(actor.data->'dispatch','{}'::jsonb);
    at_desk := (objective->'pickup' @> jsonb_build_array(actor.data->'position')) IS TRUE;
    carried := actor.data ? 'evidenceTakenRound' OR EXISTS (
      SELECT 1 FROM public.campaign_events WHERE campaign_id=fight.campaign_id
        AND data->>'encounterId'=fight.id::text AND
        (type='evidence_taken' OR (type='skill_check'
          AND data @> '{"command":"dispatch","success":true}' AND data->>'action' IN ('pocket','sign')))
    );
    file_at_desk := NOT carried AND NOT (plan @> '{"handoff":{"success":true}}')
      AND NOT EXISTS (
        SELECT 1 FROM public.campaign_events WHERE campaign_id=fight.campaign_id
          AND type='skill_check' AND data->>'encounterId'=fight.id::text
          AND data @> '{"command":"dispatch","action":"handoff","success":true}'
      );
    hidden := plan @> '{"conceal":{"success":true}}' OR plan @> '{"blackout":{"success":true}}';
  END IF;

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
      IF destination IS NULL OR skill_name IS NULL THEN RAISE EXCEPTION 'invalid decoy check'; END IF;
      intent := 'Send the enforcer a false lead at ' || destination;
      details := jsonb_build_object('target',target);
    ELSE
      change := actor.data || jsonb_build_object('evacuationSignal',command);
      line := CASE WHEN command='split' THEN 'You switch on the relay. Each crew member heads for the nearest open pickup.'
        ELSE 'You direct the crew to ' || (objective->'exits'->(CASE WHEN command='primary' THEN 0 ELSE 1 END)->>'label') || '.' END;
    END IF;
  ELSIF command='dispatch' THEN
    -- The scene supplies both the exit labels and legal access squares.
    IF tactic IN ('handoff','bluff','intercom','reinforcements','lead') THEN
      IF way_out IS NULL OR way_out NOT IN ('staff','reception') THEN RAISE EXCEPTION 'invalid dispatch exit'; END IF;
      destination := objective->'exits'->(CASE way_out WHEN 'reception' THEN 0 WHEN 'staff' THEN 1 END)->>'label';
      IF destination IS NULL THEN RAISE EXCEPTION 'invalid dispatch exit'; END IF;
    ELSIF payload ? 'exit' THEN RAISE EXCEPTION 'invalid dispatch exit';
    END IF;
    IF (tactic IN ('sign','pocket','handoff','verify','signal','scatter','conceal','intercom') AND NOT at_desk)
      OR (tactic IN ('sign','pocket','handoff','verify','signal','conceal','blackout') AND NOT file_at_desk)
      OR (tactic IN ('conceal','blackout','sign') AND hidden)
      OR (tactic='bluff' AND carried)
      OR (tactic IN ('sign','pocket','signal') AND plan ? 'handoff')
      OR (tactic='chime' AND (objective->'controls' @> jsonb_build_array(actor.data->'position')) IS NOT TRUE)
      OR (tactic IN ('verify','inspect') AND (plan @> '{"verify":{"success":true}}' OR plan @> '{"inspect":{"success":true}}'))
      OR (tactic IN ('report','talk','scatter') AND (plan @> '{"talk":{"success":true}}' OR plan @> '{"scatter":{"success":true}}' OR plan @> '{"report":{"success":true}}'))
      OR (tactic='blackout' AND NOT at_desk
        AND (objective->'controls' @> jsonb_build_array(actor.data->'position')) IS NOT TRUE)
      THEN RAISE EXCEPTION 'invalid dispatch access'; END IF;

    IF tactic IN ('alibi','sign','pocket','handoff','verify','signal') THEN
      SELECT name INTO dispatcher FROM public.encounter_combatants
        WHERE encounter_id=fight.id AND NOT is_player AND side='neutral' AND data->>'key'='dispatcher'
          AND NOT defeated AND hp_current>0 AND fight.order_ids ? id::text
          AND (tactic='alibi' OR objective->'pickup' @> jsonb_build_array(data->'position')) FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;
    END IF;
    IF jsonb_typeof(plan) IS DISTINCT FROM 'object' OR plan ? tactic OR EXISTS (
      SELECT 1 FROM public.campaign_events WHERE campaign_id=fight.campaign_id AND type='skill_check'
        AND data->>'encounterId'=fight.id::text AND data->>'command'='dispatch' AND (
          data->>'action'=tactic OR (tactic IN ('sign','pocket','signal') AND data->>'action'='handoff')
          OR (data @> '{"success":true}' AND (
            (tactic IN ('verify','inspect') AND data->>'action' IN ('verify','inspect'))
            OR (tactic IN ('report','talk','scatter') AND data->>'action' IN ('report','talk','scatter'))
          ))
        )
    ) THEN RAISE EXCEPTION 'encounter changed' USING ERRCODE='PT409'; END IF;

    IF jsonb_typeof(payload->'observers') IS DISTINCT FROM 'array'
      THEN RAISE EXCEPTION 'invalid dispatch observers'; END IF;
    IF tactic IN ('sign','rift') THEN
      SELECT count(*) INTO available FROM public.encounter_combatants
        WHERE encounter_id=fight.id AND NOT is_player AND side='hostile'
          AND NOT defeated AND hp_current>0 AND fight.order_ids ? id::text;
      IF (tactic='sign' AND available<>jsonb_array_length(payload->'observers'))
         OR (tactic='rift' AND available<2) THEN RAISE EXCEPTION 'invalid dispatch observers'; END IF;
    END IF;
    -- A private story cannot undo a witnessed transfer or a public
    -- signature. Only the specific listener who caught a lie remembers it.
    IF tactic IN ('rift','lead','alibi','bluff','intercom','noise','report','talk','scatter','reinforcements') AND
      (plan @> '{"sign":{"success":true}}' OR EXISTS (
        SELECT 1 FROM public.campaign_events e
        WHERE e.campaign_id=fight.campaign_id AND e.type='skill_check'
          AND e.data->>'encounterId'=fight.id::text AND e.data->>'command'='dispatch'
          AND ((e.data->>'action'='sign' AND e.data @> '{"success":true}')
            OR (e.data->>'action'='handoff' AND e.data @> '{"success":true}'
              AND (e.data->'observers') ?| ARRAY(SELECT jsonb_array_elements_text(payload->'observers')))
            OR (tactic IN ('rift','lead','alibi') AND e.data->>'action' IN ('rift','lead','alibi')
              AND e.data @> '{"success":false}'
              AND (e.data->'observers') ?| ARRAY(SELECT jsonb_array_elements_text(payload->'observers'))))
      )) THEN RAISE EXCEPTION 'invalid dispatch observers'; END IF;

    -- The engine computes visibility. Bind that snapshot to distinct active
    -- hostiles in this encounter, even when the proposed set is empty.
    IF (tactic='handoff' AND hidden AND payload->'observers'<>'[]'::jsonb)
      OR (tactic IN ('pocket','chime','signal') AND payload->'observers'<>'[]'::jsonb)
      OR (tactic IN ('verify','inspect','doubt','rift','lead') AND jsonb_array_length(payload->'observers')<>1)
      OR (tactic IN ('rift','lead','alibi','bluff','intercom','noise','report','talk','scatter','reinforcements') AND payload->'observers'='[]'::jsonb)
      OR jsonb_array_length(payload->'observers') <> (
        SELECT count(*) FROM public.encounter_combatants WHERE encounter_id=fight.id
          AND NOT is_player AND side='hostile' AND NOT defeated AND hp_current>0
          AND fight.order_ids ? id::text AND payload->'observers' ? id::text
          AND NOT (tactic IN ('rift','lead','alibi','bluff','intercom','noise','report','talk','scatter','reinforcements') AND plan @> '{"handoff":{"success":true}}'
            AND plan#>'{handoff,observers}' ? id::text)
      ) THEN RAISE EXCEPTION 'invalid dispatch observers'; END IF;
    IF tactic IN ('verify','inspect','doubt','rift','lead') THEN
      -- The engine selects the named or nearest guard. Their response still
      -- happens on their initiative, after this Action is committed.
      SELECT name INTO reviewer FROM public.encounter_combatants
        WHERE encounter_id=fight.id AND id::text=payload#>>'{observers,0}';
    END IF;

    IF tactic IN ('report','alibi') THEN
      SELECT string_agg(name, ', ' ORDER BY name,id) INTO listeners
        FROM public.encounter_combatants WHERE encounter_id=fight.id
          AND payload->'observers' ? id::text;
    END IF;

    -- Only the named check can commit its effect. The journal comes from
    -- the chosen action and persisted scene, never from the typed request.
    SELECT d.skill_name,d.intent,d.on_success,d.on_failure INTO skill_name,intent,on_success,on_failure
    FROM (VALUES
      ('alibi','acting','Acting','Give ' || dispatcher || ' an alibi with ' || listeners,
       'You give ' || dispatcher || ' an alibi. Watching you through next round — ' || listeners || '. They can still attack.',
       'The alibi for ' || dispatcher || ' falls apart in front of ' || listeners || '. They won’t buy another personal story.'),
      ('rift','persuasion','Persuasion','Turn ' || reviewer || ' against their partner',
       reviewer || ' suspects a double-cross. They’ll spend their next turn demanding answers.',
       reviewer || ' calls your story a lie. They won’t buy another personal story.'),
      ('lead','acting','Acting','Give ' || reviewer || ' a false lead toward ' || destination,
       reviewer || ' takes the bait. They’ll investigate ' || destination || ' on their turn.',
       reviewer || ' sees through the tip about ' || destination || '. They won’t buy another personal story.'),
      ('sign','bureaucracy','Bureaucracy','Sign for the original at the transfer desk',
       dispatcher || ' logs your signature. You carry the original. The crew will check the register, then cover the exits.',
       dispatcher || ' refuses your signature. The original stays on the desk.'),
      ('pocket','conceal_reveal_object','Conceal/Reveal Object','Receive the signed file from ' || dispatcher || ' under the desk',
       dispatcher || ' slips you the signed original and keeps working. You have the file, unseen.',
       dispatcher || ' pulls back. The signed original stays on the desk.'),
      ('report','acting','Acting','Stage a live witness report',
       'Your staged call holds the attention of ' || listeners || '.' ||
         CASE WHEN file_at_desk THEN ' They can miss the exchange through next round.' ELSE '' END,
       'Your staged call fails to distract ' || listeners || '.'),
      ('chime','basic_tech','Basic Tech','Arm the service door chime',
       'Chime armed. The first guard through the service door will stop at the threshold.',
       'The door panel stays silent. No warning will sound.'),
      ('talk','conversation','Conversation','Keep the guards talking',
       'You get them talking. There’s a moment to pass the original unseen.',
       'They cut you off. Nobody looks away.'),
      ('scatter','athletics','Athletics','Sweep the loose papers off the desk',
       'Loose sheets fly. The guards watching the desk look down.',
       'The stack barely shifts. Nobody looks away.'),
      ('inspect','acting','Acting','Pose as an inspector for ' || reviewer,
       reviewer || ' buys your story and agrees to stand down.',
       reviewer || ' wants ID. The inspection story falls apart.'),
      ('doubt','persuasion','Persuasion','Warn ' || reviewer || ' of a setup',
       reviewer || ' hesitates. Their next turn starts with a Morale check.',
       reviewer || ' shrugs off the warning.'),
      ('reinforcements','acting','Acting','Claim reinforcements are coming through ' || destination,
       'They believe help is coming through ' || destination || '.',
       'Nobody buys your story about reinforcements at ' || destination || '.'),
      ('signal','persuasion','Persuasion','Arrange a signal with ' || dispatcher,
       dispatcher || ' agrees to wait. “Pass me the original when it’s time.”',
       dispatcher || ' won’t promise any extra time.'),
      ('handoff','persuasion','Persuasion','Ask ' || dispatcher || ' to take the original via ' || destination,
       dispatcher || ' takes the signed file. “I’ll try ' || destination || '.”',
       dispatcher || ' backs away. “' || destination || '? I can’t.” The file stays on the desk.'),
      ('verify','bureaucracy','Bureaucracy','Verify the chain of custody with ' || dispatcher,
       reviewer || ' accepts the paperwork and agrees to stand down.',
       reviewer || ' refuses to sign off. The file stays on the desk.'),
      ('bluff','acting','Acting','Pass off an empty folder as the original en route to ' || destination,
       'You sell the empty folder as the original, calling out ' || destination || '.',
       'The bluff falls flat. Nobody follows the empty folder toward ' || destination || '.'),
      ('intercom','basic_tech','Basic Tech','Stage a distraction at ' || destination,
       'The intercom crackles to life at ' || destination || '.',
       'A click and silence. The intercom at ' || destination || ' stays quiet.'),
      ('blackout','electronics_security_tech','Electronics/Security Tech','Trip the office lights',
       'Emergency lights kick in. Too dark to identify the paperwork.',
       'The office lights stay on.'),
      ('conceal','conceal_reveal_object','Conceal/Reveal Object','Hide the signed file in a plain sleeve',
       'The signed file sits inside a plain sleeve on the desk.',
       'The sleeve snags. The file stays in plain sight.'),
      ('read','human_perception','Human Perception','Read the guards’ reactions',
       'You pick up the guards’ tells.', 'You can’t get a read on the guards.'),
      ('noise','athletics','Athletics','Draw attention with a crash',
       'A crash echoes from your position.', 'Barely a clatter. Nobody turns.')
    ) AS d(action,skill_id,skill_name,intent,on_success,on_failure)
    WHERE d.action=tactic AND d.skill_id=payload->>'skillId';
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid dispatch check'; END IF;
  ELSIF command='secure' AND file_at_desk AND at_desk THEN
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

  -- Both public-channel deceptions and Dispatch actions use the same
  -- roll-and-Luck contract and return the original result after a lost reply.
  IF command IN ('decoy','dispatch') THEN
    trace := payload->'roll';
    luck_spent := (payload->>'luckSpent')::integer;
    IF trace#>>'{modifiers,1,label}' IS DISTINCT FROM skill_name
      OR jsonb_typeof(trace->'success') IS DISTINCT FROM 'boolean'
      OR jsonb_typeof(trace->'formula') IS DISTINCT FROM 'string'
      OR jsonb_typeof(trace#>'{rolls,0}') IS DISTINCT FROM 'number'
      OR jsonb_typeof(trace->'total') IS DISTINCT FROM 'number'
      OR jsonb_typeof(trace->'dv') IS DISTINCT FROM 'number'
      OR jsonb_typeof(trace->'margin') IS DISTINCT FROM 'number'
      OR (command='dispatch' AND tactic IN ('chime','report','pocket','lead','alibi','sign','rift') AND (
        trace->>'dv' IS DISTINCT FROM CASE WHEN tactic='chime' THEN '9' ELSE '13' END
        OR (trace->>'success')::boolean IS DISTINCT FROM ((trace->>'total')::numeric > (trace->>'dv')::numeric)
      ))
      OR jsonb_typeof(payload->'luckSpent') IS DISTINCT FROM 'number' OR luck_spent < 0
      OR NOT (payload ? 'expectedLuck') OR jsonb_typeof(payload->'expectedLuck') NOT IN ('number','null')
      OR jsonb_path_query_array(trace, '$.modifiers[*] ? (@.label == "Luck").value')
         IS DISTINCT FROM (CASE WHEN luck_spent>0 THEN jsonb_build_array(luck_spent) ELSE '[]'::jsonb END)
      THEN RAISE EXCEPTION 'invalid % check',command; END IF;

    IF luck_spent>0 THEN
      SELECT greatest(0, stats.luck) INTO luck_max
        FROM public.campaigns c LEFT JOIN public.character_stats stats ON stats.character_id=c.character_id
        WHERE c.id=fight.campaign_id;
      SELECT luck_current INTO luck_pool FROM public.campaign_vitals
        WHERE campaign_id=fight.campaign_id FOR UPDATE;
      IF NOT FOUND OR luck_pool IS DISTINCT FROM (payload->>'expectedLuck')::integer
        OR luck_spent>least(luck_max,greatest(0,coalesce(luck_pool,luck_max)))
        THEN RAISE EXCEPTION '% Luck changed',command USING ERRCODE='PT409'; END IF;
      UPDATE public.campaign_vitals SET luck_current=least(luck_max,coalesce(luck_pool,luck_max))-luck_spent
        WHERE campaign_id=fight.campaign_id;
    END IF;

    IF command='decoy' THEN
      change := actor.data || jsonb_build_object('evacuationDecoy',
        jsonb_build_object('target',target,'success',trace->'success'));
      IF (trace->>'success')::boolean THEN
        UPDATE public.encounter_combatants SET data=raider.data || jsonb_build_object('intercept',
          jsonb_build_object('target',target,'source','decoy','phase','warned')) WHERE id=raider.id;
        line := raider.name || ' takes the bait — ' || destination || '.';
      ELSE
        line := raider.name || ' sees through the false call for ' || destination || '.';
      END IF;
    ELSE
      attempt := jsonb_build_object('round',fight.round,'success',trace->'success',
        'observers',payload->'observers','at',actor.data->'position');
      IF way_out IS NOT NULL THEN attempt := attempt || jsonb_build_object('exit',way_out); END IF;
      change := actor.data || jsonb_build_object('dispatch',plan || jsonb_build_object(tactic,attempt));
      -- One receipt owns both the roll and the pickup. No second secure command.
      IF tactic IN ('pocket','sign') AND (trace->>'success')::boolean THEN
        change := change || jsonb_build_object('evidenceTakenRound',fight.round);
      END IF;
      details := attempt || jsonb_build_object('action',tactic);
      line := CASE WHEN (trace->>'success')::boolean THEN on_success ELSE on_failure END;
    END IF;
    details := details || jsonb_build_object('encounter_id',fight.id,'reaction',line,'intent',intent,
      'skill_id',payload->>'skillId','skill_name',skill_name,'success',trace->'success',
      'margin',trace->'margin','critical',trace->'critical','luck_spent',luck_spent);
    line := line || ' ' || (trace->>'formula');
  END IF;

  UPDATE public.encounter_combatants SET data=change || jsonb_build_object('turn',payload->'turn') WHERE id=actor.id;
  UPDATE public.encounters SET version=version+1, last_command=NULL WHERE id=fight.id;
  INSERT INTO public.campaign_events (id,campaign_id,beat_id,type,summary,roll,data)
    VALUES (command_id,fight.campaign_id,fight.beat_id,
      CASE WHEN command IN ('decoy','dispatch') THEN 'skill_check' WHEN rescue THEN 'crew_directed'
        WHEN command='secure' THEN 'evidence_taken' ELSE 'security_door' END,line,trace,
      details || jsonb_build_object('commandHash',fingerprint,'command',command,'encounterId',fight.id,
        'round',fight.round,'finalVersion',fight.version+1))
    RETURNING * INTO receipt;
  RETURN jsonb_build_object('current',true,'receipt',to_jsonb(receipt));
END;
$$;
REVOKE ALL ON FUNCTION public.record_scene_interaction(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_scene_interaction(jsonb) TO authenticated;
