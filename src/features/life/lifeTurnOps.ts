/**
 * One Life turn and the checks it settles: `liveTurn`, the engine rolling
 * what is small, a search, `commitLifeCheck` and a negotiation's result.
 * These call one another in a loop (a turn may roll a check, and a settled
 * check narrates another turn), so they share a module rather than importing
 * each other in a circle. Split out of lifeOps.ts, which re-exports them.
 * No React and no TanStack Query in here.
 */

import { interactionData, readCounterTalk, readInteraction } from "@/engine/ledger";
import { interactionNote, turnContext } from "./interactionNote";
import { listSceneItems } from "@/lib/backend/chatInventory";
import {
  inventoryPlayerInput,
  inventoryRequestOf,
  sceneInventoryPrompt,
} from "@/features/campaign/chatInventory";
import { isInventoryAction } from "@/features/narration/chatInventory";
import { currentAgentCall, resolveAgentCall } from "./lifeAgentCall";
import { checkResolvedLine } from "./checkResult";
import {
  readTheirId,
  advanceClock,
  asksForLocalWork,
  clampActionMinutes,
  looksForWork,
  readGmStakes,
  readLifeIncome,
  AGENT_CALL_ENDED,
  agentCallEventData,
  clampDisposition,
  describePosition,
  hookAskSpec,
  isOpenJob,
  settleHookAsk,
  type HookAsk,
  recognitionRoll,
  type WoundStateCode,
  mayRollItself,
  DEFAULT_START,
  DEDUCTION_SKILL,
  isSearchSkill,
  searchWith,
  truthsAt,
  resolvePosition,
  TIME_COSTS,
} from "@/engine";
import {
  appendCampaignEvent,
  findCampaignNpc,
  listCampaignEvents,
  recordTruthDiscovery,
  recordLifeCheck,
  resolveTimedHook,
  setSituationStatus,
  type CampaignEventInsert,
  type Json,
} from "@/lib/backend";
import { currentLifeRoll, lifeRollOutcome } from "./lifeCheckView";
import { aroundCheck } from "./gm/tonight";
import { recordCheckOnJob, type LifeTrip, travelInLife } from "./jobAction";
import { opposedCheckEvent, skillCheckEvent } from "@/features/campaign/skillCheckLog";
import {
  facedownOutcomeLine,
  pendingChecksFrom,
  type CheckRoll,
  type PendingCheck,
} from "@/features/play/checkPrompt";
import { renderLifeUserPrompt, type LifeContext } from "./lifeContext";
import { lifeTurnFn } from "./lifeTurn.server";
import { askTagFrom, saidNo, saidYes, type LifeHook } from "./hookOffer";
import { markDealtWith } from "@/features/campaign/castSeeding";
import { applyInsight, insightLine } from "@/features/campaign/socialInsight";
import { settleMoves } from "@/features/campaign/worldTick";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { arcSituationKey, noteArcInvolvement } from "@/features/campaign/arcs";
import { saidBefore } from "@/features/narration/narratorRules";
import { arrivalLine, describeTravelOutcome } from "./lifeModel";
import { type LifeBundle, type TurnOptions, loadLife, onLiveState } from "./lifeBundleOps";
import { buildContext } from "./lifeContextOps";
import { applyResponse, dayBegan } from "./lifeApplyOps";
import { takeLocalTurn, saveIncomeRoll } from "./lifeIncomeOps";
import { simpleAgreement } from "./jobIntent";
import { online } from "@/engine/netrun/afterHours";
import { netIntent } from "./netIntent";
import { atStadium, netTurn, netReader, type NetResponse } from "./netReader";
import { jobCard } from "./lifeJob";
import { storyCard, firstCall } from "./lifeStory";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import { jobIncomeLimit, noPay, shiftCommand, workHere } from "./localWork";
import { consultOracles } from "./lifeOracleOps";
import { counterConversation } from "./counterConversation";
import { commitOffer, acceptHook, passOnHook, pushHook } from "./lifeHookOps";
import { onTheirTrouble } from "./friendOps";
import { planJobRoll } from "./lifeJobOps";
import { enemyKeyOf, noteHunt } from "./wantOps";
import { gmTakes, gmTurn, isGmCheck, settleGmCheck } from "./gm/gmTurnOps";
import type { GmAnswer } from "./gm/schema";
import type { LifeTurnResult } from "./lifeTurn.server";

/** Commit the hang-up directly. Closing the line costs no narrative turn. */
export async function endAgentCall(campaignId: string, contactKey: string): Promise<void> {
  const call = currentAgentCall(await listCampaignEvents(campaignId));
  if (call?.contactKey !== contactKey) return;
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: AGENT_CALL_ENDED,
    summary: `Call ended with ${call.name}.`,
    data: agentCallEventData(call),
  });
}

function pendingLifeChecks(fresh: LifeBundle) {
  return pendingChecksFrom(
    fresh.events,
    fresh.character,
    fresh.vitals.wound_state as WoundStateCode,
    {
      vitals: fresh.vitals,
      inventory: fresh.inventory,
      cyberware: fresh.cyberware,
      districtKey:
        resolvePosition(fresh.campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
      reputation: fresh.climb.reputation.level,
    },
  );
}

export function currentLifeCheck(bundle: LifeBundle) {
  return (
    pendingLifeChecks(bundle).find((pending) => {
      const negotiation = askTagFrom(bundle.events.find((event) => event.id === pending.eventId));
      return !negotiation || negotiation.situationKey === bundle.hook?.situationKey;
    }) ?? null
  );
}

/** One Life turn: the player says something, the world answers. */
export async function liveTurn(
  bundle: LifeBundle,
  input: string,
  turn: TurnOptions = {},
): Promise<void | NetResponse> {
  // A direct NET command belongs to the deck. No ordinary turn, oracle,
  // charge for a suggestion or narrator call can get ahead of the save.
  const directInput =
    input.trim() &&
    !turn.options &&
    !turn.fixedResult &&
    !turn.continuation &&
    !turn.resolved &&
    !turn.settled &&
    !turn.replyTo;
  if (directInput) {
    const recordNet = (result: NetResponse | void, requestId = turn.requestId) => {
      interactionNote(
        bundle,
        { source: "net", ...(requestId && { requestId }), ...(result && { reply: result.notice }) },
        input,
      );
      return result;
    };
    if (bundle.localNet || bundle.job?.net?.trace) {
      const reader = netReader(bundle);
      if (reader && online(reader.run))
        return recordNet({ notice: "Finish this run in the deck before acting in Life." });
    }
    const gate = atStadium(bundle) && bundle.character.character.role === "netrunner";
    const command = netIntent(input.trim(), gate);
    if (command) {
      if (currentLifeCheck(bundle))
        return recordNet({ notice: "Resolve the pending check before using the reader." });
      const id = turn.requestId ?? crypto.randomUUID();
      return recordNet(await netTurn(bundle, command, id), id);
    }
  }
  if ((bundle.job || bundle.story) && !turn.options && !turn.fixedResult && !turn.continuation) {
    const unavailable = jobIncomeLimit(input);
    if (unavailable) throw new Error(unavailable);
  }
  let requestId = turn.requestId;
  // Replaying an accepted shift or pitch must leave the original saved scene
  // in place too. The database still arbitrates races between stale tabs.
  if (
    requestId &&
    input.trim() &&
    bundle.events.some(
      (event) =>
        (event.type === "life_narration" &&
          ((event.data as { jobRequest?: string })?.jobRequest === requestId ||
            (readCounterTalk(event.data) &&
              readInteraction(event.data).requestId === requestId))) ||
        (event.type === "life_action" && readLifeIncome(event.data)?.requestId === requestId) ||
        (event.type === "check_prompt" &&
          readGmStakes(event.data)?.income?.requestId === requestId),
    )
  )
    return;
  if (input.trim()) {
    const playerInput = await appendCampaignEvent({
      campaign_id: bundle.campaign.id,
      type: "player_input",
      summary: input,
      data: interactionData({
        ...turnContext(bundle),
        source: turn.source ?? "typed",
        ...(requestId && { requestId }),
      }),
    });
    requestId ??= playerInput.id;
  }
  // "I'll take it" at a counter answers the seller. Keep a background
  // offer out of both the one-tap path and the GM's available decisions.
  // A player can still explicitly take or decline the job mid-conversation.
  const call = bundle.hook && currentAgentCall(bundle.events);
  const speaker = turn.replyTo ?? call?.contactKey;
  const counter =
    input.trim() &&
    !turn.options &&
    !turn.fixedResult &&
    !turn.continuation &&
    !turn.resolved &&
    !turn.settled &&
    !turn.spend
      ? await counterConversation(bundle, input.trim(), turn.replyTo)
      : undefined;
  const otherConversation =
    counter ||
    (bundle.hook &&
      speaker &&
      speaker !== bundle.hook.offer.brokerKey &&
      !/\b(?:take|accept|do|decline|refuse|pass on|turn down) (?:the|this|that|your) (?:job|gig|contract)\b/i.test(
        input,
      ));
  if (
    input.trim() &&
    bundle.hook &&
    !otherConversation &&
    !turn.options &&
    !turn.fixedResult &&
    !turn.continuation &&
    !turn.resolved &&
    !turn.spend &&
    !call
  ) {
    const decision = simpleAgreement(input);
    if (decision) return takeTheJob(bundle, decision === "go");
  }
  const oracle =
    turn.fixedResult || counter
      ? undefined
      : (turn.oracle ?? (await consultOracles(bundle, input, turn)));
  const inventoryLocation = bundle.campaign.location_key ?? DEFAULT_START;
  const asked: TurnOptions = {
    ...turn,
    counter,
    ...(requestId ? { requestId } : {}),
    inventoryLocation,
    ...(oracle ? { oracle } : {}),
    recognition: turn.recognition ?? recognitionRoll(bundle.climb.reputation.level),
    ...(input.trim() && !turn.said ? { said: input.trim() } : {}),
  };
  const player = asked.said ?? input;
  const local =
    !counter &&
    requestId &&
    player &&
    !turn.options &&
    !turn.fixedResult &&
    !turn.settled &&
    !turn.resolvedCheckId &&
    (!turn.resolved || turn.continuation) &&
    !turn.spend &&
    workHere(bundle);
  const direct = local && !noPay(player) && (turn.local ?? shiftCommand(player));
  if (direct && requestId) {
    await takeLocalTurn(bundle, requestId, direct);
    return;
  }
  if (!counter) bundle = onTheirTrouble(bundle, input);
  const context = buildContext(bundle, asked);
  if (otherConversation) context.hookOnTable = null;
  // The GM answers for all of Life. What it wants done is applied below exactly as the
  // old narrator's proposals were: that one is left with the list of options, which is
  // not something anybody lived.
  const gm = gmTakes(turn) ? await gmTurn(bundle, context, input, asked) : null;
  // Indirect phrasing recognized by the GM can show a reader, never
  // consume a connection or grant a roll, even if the model proposed both.
  if (directInput && gm?.answer.reader) {
    const result = await netTurn(bundle, "scan", requestId!);
    if (result) interactionNote(bundle, { requestId: requestId!, reply: result.notice });
    return result;
  }
  if (
    gm &&
    local &&
    requestId &&
    !gm.answer.notes.fight &&
    !gm.answer.does.some((a) => a.kind === "travel")
  ) {
    const pitch = gm.answer.earn;
    const askingHere = asksForLocalWork(player);
    const quietWire = !bundle.hook && !context.wire && looksForWork(player);
    // Only a deliberate shift choice above can spend four hours. If the GM
    // hears an inquiry as acceptance, show the terms and leave the choice open.
    if (!noPay(player)) {
      if (pitch && (pitch.payer === "house" || pitch.payer === "crowd")) {
        await takeLocalTurn(bundle, requestId, pitch, gm.answer);
        return;
      }
      if (
        (pitch || askingHere || quietWire) &&
        (!context.wire || askingHere || gm.answer.offer !== "made") &&
        !gm.answer.check &&
        !gm.answer.does.length
      ) {
        await takeLocalTurn(
          bundle,
          requestId,
          { kind: "ask" },
          gm.answer,
          quietWire && !askingHere,
        );
        return;
      }
    }
  }
  const answered = gm?.response ?? (await narrated(bundle, context, input, asked));
  // A continuation finishes what the player asked; it does not go anywhere
  // else. Dropped here, before anything is applied, so a second trip can
  // neither be taken nor charged for.
  const response = turn.continuation
    ? {
        ...answered,
        proposedActions: answered.proposedActions.filter(
          (a) => a.kind !== "travel" && a.kind !== "hook_offer",
        ),
      }
    : answered;
  // A suggestion is only a draft. In particular, a made-up fee must never
  // travel through the option-card spend path in addition to a real price.
  if (turn.options && (bundle.job || bundle.story || bundle.hook)) {
    response.actions = response.actions
      .filter((card) => bundle.hook || !jobIncomeLimit(card.label))
      .map((card) => ({ ...card, knownCost: null }));
  }
  const refreshed = await onLiveState(bundle);
  if (
    (bundle.job || bundle.story || bundle.hook || counter) &&
    (refreshed.campaign.phase !== bundle.campaign.phase ||
      refreshed.campaign.location_key !== bundle.campaign.location_key ||
      refreshed.campaign.current_mission_id !== bundle.campaign.current_mission_id ||
      refreshed.clock.day !== bundle.clock.day ||
      refreshed.clock.minute !== bundle.clock.minute)
  ) {
    throw new Error("The scene changed while you were away. Refresh before continuing.");
  }
  bundle = refreshed;
  const stakes = gm?.answer.check?.stakes;
  if (stakes && local && (noPay(player) || gm?.answer.earn)) {
    stakes.cash = "none";
    stakes.bet = 0;
  }
  if (stakes && workHere(bundle) && (stakes.bet || stakes.cash !== "none")) {
    // As with a wage, the roll and its time must survive or fail together.
    stakes.incomeMinutes = clampActionMinutes(asked.minutes ?? response.timeSpent);
    asked.minutes = 0;
  }
  let agentCall = resolveAgentCall(response.agentCall, context, asked.said ?? input);
  // A reply may arrive after a hang-up or travel in another tab.
  if (agentCall && agentCall.contactKey === context.agentCall?.contactKey) {
    const liveCall = currentAgentCall(await listCampaignEvents(bundle.campaign.id));
    if (liveCall?.contactKey !== agentCall.contactKey) agentCall = null;
  }
  const outcome = await applyResponse(bundle, response, asked, agentCall, gm?.answer);
  if (outcome.duplicate) return;
  if (gm && !turn.fixedResult) {
    // Somebody walking up while they only looked round has not been dealt with yet.
    if (asked.said && !counter) await dealtWith(bundle, gm.answer);
    const ended =
      !otherConversation &&
      !asksForLocalWork(player) &&
      !gm.answer.earn &&
      (await answerOffer(bundle, gm.answer.offer, asked.said));
    // "I'm in, on my way": the job is theirs, and they still have to get there.
    if (ended && !outcome.travelled) return;
  }

  // Somebody came over, because the engine said so before the turn ran. It is
  // written down so it happens once an evening, not once a turn.
  const over = context.place?.whoIsHere;
  if (!counter && over?.comingOver) {
    await appendCampaignEvent({
      campaign_id: bundle.campaign.id,
      type: "cast_approached",
      summary: `${over.name} came over to them.`,
      data: { npcKey: over.key, day: bundle.clock.day } as unknown as Json,
    });
  }

  // The model wrote its prose before the engine had decided anything, so a trip
  // it described is its own guess at where the player ended up. Now that the
  // move is committed, tell it what actually happened and let it write the
  // arrival. Without this the narration can walk you east while the pin, the
  // header and the ledger all say you went west.
  const correction = describeTravelOutcome(outcome);
  const arrived = arrivalLine(outcome);
  if (correction && !turn.fixedResult && !turn.continuation) {
    if (outcome.travelled && asked.said) {
      // They got there, and there may be more to what they said: "walk to the
      // bar AND sit down at the counter". The arrival is narrated as a turn of
      // its own that can finish the job — spend at the engine's price, reach
      // for kit, call for dice — rather than as prose that stops at the door.
      // Reloaded, not patched: the trip moved the clock and may have cost
      // money, and this turn writes both from what the bundle says.
      const fresh = await loadLife(bundle.campaign.id);
      await liveTurn({ ...fresh, current: bundle.current, inScene: true }, "", {
        resolved:
          correction +
          (response.proposedActions.some(isInventoryAction)
            ? " Inventory actions before departure were already attempted. Resolve only inventory actions requested after arrival."
            : ""),
        said: asked.said,
        ...(requestId ? { requestId } : {}),
        continuation: true,
        ...(arrived ? { arrived } : {}),
        // Nothing is re-rolled for the second half of one evening's errand.
        oracle: {},
      });
      return;
    }
    const fresh = { ...bundle, events: await listCampaignEvents(bundle.campaign.id) };
    await liveTurn(fresh, "", {
      minutes: 0,
      resolved: correction,
      fixedResult: true,
      ...(outcome.travelChoices?.length ? { cards: outcome.travelChoices } : {}),
    });
    return;
  }

  // Acting on a situation about a person IS dealing with them. Only a turn the
  // player actually typed counts: opening the moment, or asking what the
  // options are, is not the same as picking up the phone.
  const npcKey = bundle.current?.npcKey;
  if (!gm && npcKey && input.trim() && !turn.options) {
    const seen = bundle.npcs.find((n) => n.npc_id === npcKey);
    // The row as written: the arc write below replaces `data` whole, and
    // building it from the row read before would drop `lastSeenDay`.
    const npc = seen ? await markDealtWith(bundle.campaign.id, seen, bundle.clock.day) : undefined;
    // A move the world made is answered by dealing with the person who made it.
    // Unlike the derived `person_` situations, a move is written rather than
    // re-derived, so nothing else would ever take it off the board.
    await settleMoves(bundle.campaign.id, npcKey);
    // And a beat of their own story is answered by getting involved in it,
    // which is what turns the ending the warm way and tells the player what
    // was really going on.
    if (npc && bundle.current?.key === arcSituationKey(npcKey)) {
      await noteArcInvolvement(bundle.campaign.id, npc);
    }
  }

  // Only worth a reload when the narrator actually marked something small.
  if (response.proposedActions.some((a) => a.kind === "skill_check" && a.stakes === "low")) {
    await rollWhatIsSmall(bundle, turn);
  }
}

/** The narrator Life had before the GM. It still writes the list of options. */
async function narrated(
  bundle: LifeBundle,
  context: LifeContext,
  input: string,
  turn: TurnOptions,
): Promise<LifeTurnResult> {
  const opening = turn.options
    ? "(the player is asking what they could do here)"
    : "(open the moment)";
  const itemsHere =
    !turn.fixedResult && !turn.options
      ? await listSceneItems(
          bundle.campaign.id,
          turn.inventoryLocation ?? bundle.campaign.location_key ?? DEFAULT_START,
        )
      : [];
  return lifeTurnFn({
    data: {
      userPrompt: renderLifeUserPrompt(context, input || opening) + sceneInventoryPrompt(itemsHere),
    },
  });
}

/**
 * The people the GM says they really dealt with. Seeing to somebody answers whatever
 * that person had started: a move the world made, or a beat of their own story. Being
 * in a scene while their trouble waits somewhere else does not.
 */
async function dealtWith(bundle: LifeBundle, { met, call, people }: GmAnswer): Promise<void> {
  // Somebody on the phone has not been looked in the eye.
  const phoned = [call, currentAgentCall(bundle.events)?.contactKey];
  const enemy = enemyKeyOf(bundle.npcs);
  if (enemy && met.includes(enemy) && !phoned.includes(enemy)) await noteHunt(bundle, "faced");
  const seen = new Set([...met, call, ...people.warmer.map((w) => w.who)]);
  const known = bundle.npcs.map((n) => n.npc_id ?? n.name).filter((key) => seen.has(key));
  for (const key of known) {
    // Read again: this same turn may have written down how well they stare back.
    const row = await findCampaignNpc(bundle.campaign.id, key);
    if (!row) continue;
    const npc = await markDealtWith(bundle.campaign.id, row, bundle.clock.day);
    // A returned call can be about a message other than the primary
    // situation. Keep the grudge, appointment or other caller intact.
    const message = bundle.situations.find(
      (s) => s.status === "live" && s.key === `moved_${key}` && s.data?.["why"] === "calls",
    );
    if (message && call === key) {
      await setSituationStatus(bundle.campaign.id, message.key, "resolved");
      continue;
    }
    if (bundle.current?.npcKey !== key) continue;
    await settleMoves(bundle.campaign.id, key);
    if (bundle.current.key === arcSituationKey(key))
      await noteArcInvolvement(bundle.campaign.id, npc);
  }
}

/** Their answer to the job on the table, said out loud. True when that ends the turn. */
async function answerOffer(
  bundle: LifeBundle,
  offer: GmAnswer["offer"],
  said: string | undefined,
): Promise<boolean> {
  if (!bundle.hook || !said || offer === "none" || offer === "made") return false;
  // Their reply may itself have taken them into the next day. Use the
  // actual clock with the original quote. Storage checks both.
  bundle = await onLiveState(bundle);
  if (offer === "no") {
    if (!saidNo(said)) return false;
    await passOnHook(bundle, said);
    return false;
  }
  if (offer === "yes") {
    if (!saidYes(said)) return false;
    await acceptHook(bundle);
  } else await pushHook(bundle, offer);
  return true;
}

/** Take the offer from its own button. A job Life's own Game Master runs starts with the
 * broker saying what it is; any other one opens on its own first scene. */
export async function takeTheJob(bundle: LifeBundle, depart = false): Promise<void> {
  const { hook } = bundle;
  await acceptHook(bundle);
  if (!hook || !isOpenJob(hook.mission)) return;
  const { brokerName } = hook.offer;
  const accepted = await loadLife(bundle.campaign.id);
  if (depart) {
    const mode = liveVehicleRule(accepted.campaign, accepted.character);
    const job = jobCard({ ...accepted, vehicle: mode });
    const story = storyCard({ ...accepted, vehicle: mode });
    const stop =
      job?.go ??
      (story?.meetingAt
        ? story.places.find((p) => p.placeKey === story.meetingAt)
        : story && !story.here.length && story.places.length === 1
          ? story.places[0]
          : undefined);
    if (stop)
      return goToTheJob(
        {
          ...accepted,
          to: stop.placeKey,
          minutes: stop.minutes,
          ...(mode && { mode }),
        },
        true,
      );
  }
  // A call already saved at acceptance is the opening scene. Give the
  // player the line directly, even offline, without answering it for them.
  if (firstCall(accepted.story)) return;
  try {
    await liveTurn({ ...accepted, inScene: true }, "", {
      minutes: 0,
      resolved: `The player has just said yes to ${brokerName}. The agreement is saved. Give one short reaction in their voice and one concrete opening the player already knows about. No briefing, repeated terms, new deal, travel or assumed next move. Keep them where they are.`,
      fixedResult: true,
    });
  } catch {
    interactionNote(accepted, { failed: "reply" });
    // The job is taken and its card says all of this. A Game Master who could not be
    // reached just now is no reason to tell the player that saying yes did not work.
  }
}

/** A trip to where the job is, by a button. Pressing it says so, and walking up to the
 * place is a scene: the Game Master writes it, which no other trip by a button gets. */
export async function goToTheJob(trip: LifeTrip, alreadySaid = false): Promise<void> {
  const { id, location_key: from } = trip.campaign;
  const { minutes } = await travelInLife(
    trip,
    alreadySaid ? {} : { input: `Go to ${describePosition(trip.to)}` },
  );
  const bundle = await loadLife(id);
  const line = `From ${describePosition(from ?? DEFAULT_START)} to ${describePosition(trip.to)}, ${minutes} minutes.`;
  try {
    await liveTurn({ ...bundle, inScene: true }, "", {
      resolved: line,
      arrived: `${line} They have only just got there, and nobody there has seen them yet.`,
      fixedResult: true,
    });
  } catch {
    interactionNote(bundle, { failed: "reply" });
    // They are there, and the card says what they can see. It can be asked about.
  }
}

/** Turn the offer down from its own button, and let the broker have their say. */
export async function declineHook(bundle: LifeBundle, reason: string): Promise<void> {
  const { hook } = bundle;
  if (!hook || !(await passOnHook(bundle, reason))) return;
  const events = await listCampaignEvents(bundle.campaign.id);
  await liveTurn(
    { ...bundle, events, hook: null },
    `${hook.terms.basePayout ? "I turn the work down." : "I tell them not tonight."} ${reason}`.trim(),
    {
      source: "button",
      minutes: TIME_COSTS.conversation,
      resolved: `The player DECLINED the offer "${hook.mission.title}". Let ${hook.offer.brokerName} react in character and move on.${readTheirId(hook.missionId) ? " It was no job: it was a friend asking for the player, and they are going on their own." : ""} That job is gone; do not offer it again.`,
    },
  );
}

/**
 * Roll the check this turn just posted, if it is small enough not to need the
 * player.
 *
 * The narrator marks a check low-stakes; the engine decides (`mayRollItself`).
 * When both agree, the check is rolled here with no Luck and settled exactly as
 * if the player had pressed the button — same roll, same ledger row, same
 * follow-up — so the only thing the player loses is the wait. The row is
 * marked as automatic and the log shows it.
 *
 * Only a check posted by THIS turn, and only when it posted exactly one: an
 * older prompt the player has not rolled yet was put in front of them and is
 * theirs to press, and rolling one of two would reorder what they were asked.
 */
async function rollWhatIsSmall(before: LifeBundle, turn: TurnOptions): Promise<void> {
  if (turn.options || turn.fixedResult || turn.autoRolled) return;
  const posted = new Set(before.events.map((e) => e.id));
  const fresh = await loadLife(before.campaign.id);
  const pending = pendingLifeChecks(fresh);
  // Exactly one new check: rolling one of two would reorder what was asked.
  const newChecks = pending.filter((p) => !posted.has(p.eventId));
  if (newChecks.length !== 1) return;
  const check = newChecks[0]!;
  const prompt = fresh.events.find((e) => e.id === check.eventId);
  // A negotiation's check settles the terms of a job; that is never small.
  if (askTagFrom(prompt)) return;
  const marked = (prompt?.data as { stakes?: unknown } | null)?.stakes === "low";
  if (
    !mayRollItself({
      lowStakes: marked,
      dv: check.dv,
      opposed: check.opposition !== null,
      inCombat: false,
    })
  ) {
    return;
  }
  const roll = rollPendingCheck({
    campaign: fresh.campaign,
    character: fresh.character,
    vitals: fresh.vitals,
    inventory: fresh.inventory,
    cyberware: fresh.cyberware,
    pending: check,
  });
  await commitLifeCheck(fresh, check, roll, { auto: true });
}

/**
 * Looking for something, and what the engine says is there.
 *
 * The whole point of `truth.ts`. A check that searches a place no longer asks
 * the narrator what is here — inventing is cheaper than refusing, so the answer
 * to a good roll was always a hidden safe that had not existed a moment before,
 * and a discovery that could have been anything was not a discovery. The engine
 * decides which of the facts ALREADY TRUE here the number reaches, records it,
 * and hands the model the one line it is allowed to narrate.
 *
 * Three outcomes and the third is the interesting one. Finding nothing is a
 * real answer rather than a wasted turn: satisfying yourself a room is clean is
 * information in a game about investigation, and it is the honest thing to say
 * when the alternative is inventing something so the roll was not wasted.
 *
 * Returns null when this is not a search at all, and when `campaign_truths` has
 * not been migrated yet — in which case searching narrates exactly the way it
 * always has, rather than silently finding nothing forever.
 */
async function applySearch(
  bundle: LifeBundle,
  pending: PendingCheck,
  roll: CheckRoll,
  /** Only an actual find, as the bare fact: the GM's own stakes cover the rest. */
  onlyFinds = false,
): Promise<string | null> {
  if (!bundle.truthsAvailable || roll.kind !== "dv") return null;
  // Only a Skill that finds things gets a search outcome. Without this a
  // successful Athletics roll came back with "you satisfy yourself there is
  // nothing here" — the character was climbing a fence.
  //
  // Skill rather than stated intent, which is the honest limit of this slice: a
  // Perception check rolled to spot a tail, in a room that happens to hold
  // something, reads as having missed the thing in the room. Tying an outcome
  // to a parsed intent is the model's judgement, and this module exists
  // precisely to stop the model deciding what is here.
  if (!isSearchSkill(pending.skillId)) return null;
  const at = resolvePosition(bundle.campaign.location_key ?? DEFAULT_START);
  if (!at?.placeKey) return null;

  // A conclusion about a place is drawn from the facts about that place, so
  // unlike on a job — where the subject is the whole case — the pool is the
  // same either way. What differs is that a conclusion is gated by its
  // prerequisites rather than by the die, and that failing to make a
  // connection is not failing to find an object.
  const deducing = pending.skillId === DEDUCTION_SKILL;
  const truths = truthsAt(at.placeKey, bundle.places[at.placeKey]);
  const search = searchWith({
    truths,
    skillId: pending.skillId,
    discovered: bundle.discoveredTruths,
    total: roll.result.total,
  });

  if (onlyFinds && (search.outcome === "nothing" || search.outcome === "missed")) return null;
  if (search.outcome === "nothing") {
    // Only worth saying when the roll actually landed. A failed search that
    // found nothing tells the character nothing at all — and a conclusion that
    // is not available stays silent either way, because "there was nothing to
    // work out" may only mean the pieces have not been found yet.
    if (!roll.result.success || deducing) return null;
    return (
      "They searched properly and there is NOTHING here to find. Say so plainly: " +
      "the place is what it appears to be. Do not invent something small so the " +
      "roll was not wasted — knowing a room is clean is worth knowing."
    );
  }
  if (search.outcome === "missed") {
    return deducing
      ? "They turned it over and it did NOT come together. There is something to be worked out " +
          "about this place and this was not the moment — narrate the thinking and the " +
          "not-quite, and do not hint at what it was."
      : "They did not find it. There IS something here and the search did not reach " +
          "it — narrate the looking and the coming up empty, and do not hint at what " +
          "was missed or how close they came.";
  }

  const stored = await recordTruthDiscovery(bundle.campaign.id, {
    truthKey: search.truth.key,
    discoveredDay: bundle.clock.day,
    viaSkill: pending.skillId,
  });
  if (!stored) return null;
  await appendCampaignEvent({
    campaign_id: bundle.campaign.id,
    type: "truth_found",
    summary: search.truth.fact,
    data: { truthKey: search.truth.key, placeKey: at.placeKey } as unknown as Json,
  });
  if (onlyFinds) return search.truth.fact;
  return deducing
    ? `They WORKED IT OUT, and this is the conclusion, exactly: ${search.truth.fact} ` +
        "Narrate the character reaching that, off what they already knew about this place. Do " +
        "not add a second conclusion beside it, and do not carry it further than it goes."
    : `They FOUND something, and this is it, exactly: ${search.truth.fact} ` +
        "That is the discovery — narrate them noticing it. Do not add a second find " +
        "beside it and do not enlarge on what it means.";
}

/** Roll a Life check the player pressed, then let the world answer it. */
export async function commitLifeCheck(
  bundle: LifeBundle,
  pending: PendingCheck,
  roll: CheckRoll,
  /** `auto` when the engine rolled it without the player (see rollWhatIsSmall). */
  opts: { auto?: boolean } = {},
): Promise<void> {
  const campaignId = bundle.campaign.id;
  const requestId = inventoryRequestOf(inventoryPlayerInput(bundle.events, pending.eventId));
  const inventoryResult = {
    ...(requestId ? { requestId } : {}),
    inventoryCheckSucceeded: roll.result.success === true,
  };

  const tag = askTagFrom(bundle.events.find((event) => event.id === pending.eventId));
  const hook = tag && bundle.hook?.situationKey === tag.situationKey ? bundle.hook : null;
  if (tag && !hook) return;
  if (hook?.dueDay !== undefined) {
    const result = await resolveTimedHook(campaignId, hook.situationKey, { command: "expire" });
    if (result !== "open") return;
  }
  const context = {
    skillId: pending.skillId,
    skillName: pending.skillName,
    intent: pending.intent,
    promptEventId: pending.eventId,
    luckSpent: roll.luckSpent,
    ...(opts.auto ? { auto: true } : {}),
  };
  const npcKey = hook?.offer.brokerKey ?? pending.opposition?.npcKey;
  const event =
    roll.kind === "opposed"
      ? opposedCheckEvent(campaignId, roll.result, { ...context, ...(npcKey ? { npcKey } : {}) })
      : skillCheckEvent(campaignId, roll.result, context);

  const stakes = readGmStakes(bundle.events.find((e) => e.id === pending.eventId)?.data);
  if (tag && hook) {
    await settleNegotiation(bundle, hook, tag.ask, pending, roll, event);
    return;
  }
  const money = await saveIncomeRoll(
    bundle,
    stakes,
    event,
    pending.eventId,
    roll.result.success === true,
  );
  if (money === false) return;
  const plan =
    stakes && (bundle.job || bundle.story)
      ? planJobRoll(bundle, stakes, roll.result.success === true)
      : null;
  if (money === null && (bundle.job || bundle.story)) {
    const seq = await recordCheckOnJob(bundle, event, !!roll.readied, plan);
    if (!seq) return;
    if (plan?.job) plan.job = { ...plan.job, seq };
    if (plan?.story) plan.story = { ...plan.story, seq };
  } else if (money === null && opts.auto) {
    await appendCampaignEvent(event);
  } else if (money === null && !(await recordLifeCheck(event, bundle.vitals.luck_current))) return;

  if (isGmCheck(bundle, pending.eventId)) {
    const about = pending.opposition ?? pending.target;
    const read = about
      ? await applyInsight({
          campaignId,
          npcKey: about.npcKey,
          skillId: pending.skillId,
          success: roll.result.success === true,
          margin: roll.result.margin,
          today: bundle.clock.day,
        })
      : null;
    const found = stakes?.income ? null : await applySearch(bundle, pending, roll, true);
    const backedDown = facedownOutcomeLine(pending, roll.result.success === true).trim();
    const settled = await settleGmCheck(
      bundle,
      pending,
      roll,
      [
        ...(backedDown ? [backedDown] : []),
        ...(found ? [found] : []),
        ...(read ? [read.text] : []),
      ],
      money,
      plan,
    );
    await liveTurn(settled.bundle, "", settled.turn);
    return;
  }

  if (roll.kind === "opposed") {
    const verdict = roll.result.success
      ? `SUCCESS by ${Math.abs(roll.result.margin)}`
      : roll.result.tie
        ? "FAILURE — tied, and a tie goes to the one resisting"
        : `FAILURE by ${Math.abs(roll.result.margin)}`;
    const read = pending.opposition?.npcKey
      ? await applyInsight({
          campaignId,
          npcKey: pending.opposition.npcKey,
          skillId: pending.skillId,
          success: roll.result.success,
          margin: roll.result.margin,
          today: bundle.clock.day,
        })
      : null;
    const fresh = { ...bundle, events: await listCampaignEvents(campaignId) };
    await liveTurn(fresh, "", {
      minutes: 0,
      resolvedCheckId: pending.eventId,
      ...inventoryResult,
      ...saidBefore(bundle.events, pending.eventId),
      resolved:
        `The ${pending.skillName} check against ${pending.opposition?.npcName ?? "them"} is RESOLVED: ${verdict}, for the intent "${pending.intent}".` +
        facedownOutcomeLine(pending, roll.result.success) +
        insightLine(read),
    });
    return;
  }

  const dv = pending.dv ?? 0;
  // What the engine says was there to find, before the narrator is asked to
  // describe the looking.
  const found = await applySearch(bundle, pending, roll);
  // And what a check aimed at a PERSON read about them. Not only the opposed
  // ones: a Social check settled against a DV is the same exchange, and while
  // this only ran on the opposed branch the shape table reached almost nothing
  // — Human Perception's whole point is that watching somebody needs no
  // contest, and a contest was the only way in.
  const read = pending.target
    ? await applyInsight({
        campaignId,
        npcKey: pending.target.npcKey,
        skillId: pending.skillId,
        // A roll made against no DV has no verdict, and no verdict is not a
        // win — the same reading the negotiation path takes.
        success: roll.result.success === true,
        margin: roll.result.total - dv,
        today: bundle.clock.day,
      })
    : null;
  const fresh = { ...bundle, events: await listCampaignEvents(campaignId) };
  await liveTurn(fresh, "", {
    minutes: 0,
    resolvedCheckId: pending.eventId,
    ...inventoryResult,
    ...saidBefore(bundle.events, pending.eventId),
    ...(opts.auto ? { autoRolled: true } : {}),
    resolved: checkResolvedLine({
      skillName: pending.skillName,
      formula: roll.result.formula,
      success: roll.result.success === true,
      margin: roll.result.total - dv,
      intent: pending.intent,
      extra: (found ? ` ${found}` : "") + insightLine(read),
    }),
  });
}

/**
 * What a push bought. The engine decides: the fee moves or it does not, the name
 * is given up or it is not, and the model is handed the result to describe after
 * the fact, exactly as it is for any other roll.
 */
async function settleNegotiation(
  bundle: LifeBundle,
  hook: LifeHook,
  ask: HookAsk,
  pending: PendingCheck,
  roll: CheckRoll,
  event: CampaignEventInsert,
): Promise<void> {
  const campaignId = bundle.campaign.id;
  const spec = hookAskSpec(ask);

  const success = roll.result.success === true;
  const margin = roll.result.margin;

  const outcome = settleHookAsk(hook.terms, hook.offer, ask, { success, margin });
  const until = advanceClock(bundle.clock, spec.minutes);
  const npc =
    outcome.dispositionDelta === 0 ? null : await findCampaignNpc(campaignId, hook.offer.brokerKey);
  if (
    !(await commitOffer(bundle, {
      kind: "revise",
      check: event,
      expected_luck: bundle.vitals.luck_current,
      success,
      terms: outcome.terms,
      summary: outcome.summary,
      until,
      ...(until.day > bundle.clock.day && { morning: dayBegan(bundle, until.day) }),
      ...(npc && {
        person: {
          id: npc.id,
          key: hook.offer.brokerKey,
          before: npc.disposition,
          after: clampDisposition(npc.disposition + outcome.dispositionDelta),
        },
      }),
    }))
  )
    return;
  // Only a push made AGAINST the broker reads the broker. Asking around the
  // street is a check about the job, with the fixer nowhere in the room.
  const read = spec.opposedBy
    ? await applyInsight({
        campaignId,
        npcKey: hook.offer.brokerKey,
        skillId: pending.skillId,
        success,
        margin,
        today: bundle.clock.day,
      })
    : null;

  const resolved = [
    `The player pushed on the offer (${spec.label.toLowerCase()}) and the ${pending.skillName} check is RESOLVED: ${success ? "SUCCESS" : "FAILURE"}.`,
    `The engine has already applied it: ${outcome.summary}`,
    outcome.revealed ? `They now know this, and did not before: ${outcome.revealed}` : "",
    read?.kind === "learned"
      ? `Leaning on them that hard also showed something: ${read.text} Play it as a tell.`
      : (read?.text ?? ""),
    `Narrate the exchange in ${hook.offer.brokerName}'s voice. Do not change the fee, do not add terms, and do not offer anything the engine did not.`,
  ]
    .filter(Boolean)
    .join(" ");

  const fresh = await loadLife(campaignId);
  if (fresh.hook?.situationKey !== hook.situationKey) return;
  await liveTurn(fresh, "", {
    minutes: 0,
    fixedResult: true,
    resolved,
    resolvedCheckId: pending.eventId,
  });
}

/** Tell a durable result after a lost response, even on a new device. No new
 * search, roll, payment, move or clock tick can come from the second telling. */
export async function retryJobReply(campaignId: string, id: string) {
  const bundle = await loadLife(campaignId);
  if (!bundle.job && !bundle.story) return;
  const saved = currentLifeRoll(bundle.events);
  if (!saved || saved.promptId !== id || lifeRollOutcome(saved, bundle.events)) return;
  const stakes = readGmStakes(bundle.events.find((e) => e.id === id)?.data);
  const { before, player, sofar, paid } = aroundCheck(bundle.events, id);
  const worked = saved.roll.result.success === true;
  const data = saved.event.data as {
    jobResult?: { also?: string[]; got?: string; kept?: string };
  } | null;
  const result = data?.jobResult;
  const also = Array.isArray(result?.also) ? result.also.filter((s) => typeof s === "string") : [];
  await liveTurn({ ...bundle, inScene: true }, "", {
    requestId: id + ":after",
    fixedResult: true,
    minutes: 0,
    resolvedCheckId: id,
    said: player,
    settled: {
      before,
      player,
      sofar,
      heard: null,
      rolled: {
        skill: saved.skillName,
        worked,
        ...(worked
          ? { win: stakes?.win ?? "It worked." }
          : { lose: stakes?.lose ?? "It did not work." }),
        ...(also.length && { also }),
        ...(typeof result?.got === "string" && { got: result.got }),
        ...(typeof result?.kept === "string" && { kept: result.kept }),
        ...(paid.length && { paid: paid.slice(0, 8) }),
      },
    },
  });
}
