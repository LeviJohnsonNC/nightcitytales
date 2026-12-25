import { battlefieldFor, ONE_ACTION, seededRng } from "@/engine";
import { observationPreview, tellText, type ObservationChoice } from "@/engine/socialAttempt";
import { contactVerdict } from "@/engine/closeContact";
import { appealPreview } from "@/engine/appeal";
import { effectiveStatsRecord } from "./playModel";
import { fightingSpirit, nerveTell, nervePreview, type Perception } from "@/engine/readNerve";
import {
  observationEventData,
  nerveEventData,
  appealEventData,
  interventionEventData,
  LEDGER_EVENTS,
} from "@/engine/ledger";
import { resolveOpposedCheck } from "@/engine/opposedCheck";
import {
  attentionFor,
  interventionPreview,
  type ProtectionChoice,
  type Voice,
} from "@/engine/intervention";
import {
  EncounterChangedError,
  saveLiveEncounter,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import type { CampaignEventInsert, Json } from "@/lib/backend";
import { finishCombatAction, snapshotFor, type CombatBundle } from "./combatOps";
import { publishCombatFrames } from "./combatPlayback";
import { spendTurn } from "./encounterModel";
import { activeWatch } from "./heldAction";
import { crewOpposition } from "./crewRoute";
import { contactProfile } from "./closeContact";

export function voiceFor(bundle: CombatBundle): Voice {
  const { cool, persuasion } = contactProfile(bundle);
  return {
    cool,
    persuasion,
    acting: bundle.character.skills.find((s) => s.skill_id === "acting")?.level ?? 0,
  };
}

export function canProtect(live: LiveEncounter) {
  return !!(live.origin && (live.sceneContext?.evidence || live.sceneContext?.evacuation));
}

export function interventionStakes(live: LiveEncounter, targetId: string) {
  const danger = activeWatch(live),
    order = crewOpposition(live);
  const watch = danger?.actor.id === targetId ? danger.label : null;
  const intercept =
    order?.enforcerId === targetId && order.source === "lookout" && order.phase !== "spent"
      ? order.label
      : null;
  return { watch, intercept };
}

// Shared by the hypothetical win and the committed roll. No roll, events or
// initiative advance here. The guard's answer is always a separate activation.
export function interventionEffect(
  live: LiveEncounter,
  check: NonNullable<ReturnType<typeof interventionPreview>>,
  method: ProtectionChoice["method"],
  success: boolean,
) {
  const { actor, target, person } = check;
  const runner = live.data[actor.id]!,
    guard = live.data[target.id]!;
  const { round } = live.state;
  const { watch, intercept } = success
    ? interventionStakes(live, target.id)
    : { watch: null, intercept: null };
  const saved: LiveEncounter = {
    ...live,
    data: {
      ...live.data,
      [actor.id]: { ...runner, turn: spendTurn(runner.turn, round, ONE_ACTION) },
      [target.id]: {
        ...guard,
        attention: attentionFor(
          {
            ...(check.bargain && { bargain: true }),
            ...(check.standstill && { standstill: true }),
            personId: person.id,
            method,
          },
          runner.position,
          round,
          success,
        ),
        ...(watch && guard.watch ? { watch: { ...guard.watch, spent: true } } : {}),
        ...(intercept && guard.intercept
          ? { intercept: { ...guard.intercept, phase: "spent" } }
          : {}),
      },
    },
  };
  return { saved, watch, intercept };
}

export function stageIntervention(
  live: LiveEncounter,
  choice: ProtectionChoice,
  voice: Voice,
  commandId: string,
  submittedAt: number,
) {
  if (!live.origin || (!canProtect(live) && !live.state.combatants[choice.personId]?.isPlayer))
    throw new EncounterChangedError();
  const check = interventionPreview({ ...live, arena: battlefieldFor(live) }, voice, choice);
  if (!check || check.reason) throw new EncounterChangedError();
  const { actor, target, person, a, b } = check;
  const roll = resolveOpposedCheck(a.roll, b.roll, seededRng(parseInt(commandId.slice(0, 8), 16)), {
    now: () => new Date(submittedAt),
  });
  const { saved, watch, intercept } = interventionEffect(live, check, choice.method, roll.success);
  const { round } = live.state;
  const data = interventionEventData({
    round,
    commandId,
    encounterId: live.id,
    targetId: target.id,
    target: target.name,
    personId: person.id,
    person: person.name,
    method: choice.method,
    ...(check.bargain && { bargain: true }),
    ...(check.standstill && { standstill: true }),
    success: roll.success,
    margin: roll.margin,
    watch,
    intercept,
  });
  const summary = [
    check.bargain
      ? target.name +
        (roll.success
          ? " agrees to give ground next activation if you keep your distance."
          : " refuses the bargain. Their plan stands.")
      : check.standstill
        ? "Negotiate a pause · " +
          target.name +
          (roll.success
            ? " agrees to hold position for one activation."
            : " rejects the pause. Their plan stands.")
        : (person.id === actor.id ? "Draw attention" : "Buy time for " + person.name) +
          " · " +
          target.name +
          (roll.success ? " turns to you." : " refuses the distraction. Their plan stands."),
    watch && "Watch broken at " + watch + ".",
    intercept && "Interception at " + intercept + " called off.",
    contactVerdict(roll),
  ]
    .filter(Boolean)
    .join(" ");
  return { saved, summary, data, roll, actor, target };
}

export function perceptionFor(bundle: CombatBundle): Perception {
  const stats = effectiveStatsRecord(bundle.character, {
    vitals: bundle.vitals,
    inventory: bundle.inventory,
    cyberware: bundle.cyberware,
  });
  return {
    emp: stats["emp"] ?? 0,
    humanPerception:
      bundle.character.skills.find((s) => s.skill_id === "human_perception")?.level ?? 0,
  };
}

export type RulingChoice = ProtectionChoice | ObservationChoice | "appeal" | "nerve";

export function stageObservation(
  live: LiveEncounter,
  choice: ObservationChoice,
  profile: Perception,
  commandId: string,
  submittedAt: number,
) {
  const check = observationPreview({ ...live, arena: battlefieldFor(live) }, profile, choice);
  if (!live.origin || !check || check.reason) throw new EncounterChangedError();
  const { actor, a, strongest, subjects } = check;
  const roll = resolveOpposedCheck(
    a.roll,
    strongest.defense.roll,
    seededRng(parseInt(commandId.slice(0, 8), 16)),
    { now: () => new Date(submittedAt) },
  );
  const round = live.state.round;
  const observation = {
    kind: choice.kind,
    ids: [...choice.ids],
    round,
    success: roll.success,
    tells: roll.success
      ? subjects.map(({ c, defense }) => ({ id: c.id, resolve: defense.base }))
      : [],
  };
  const player = live.data[actor.id]!;
  const saved = {
    ...live,
    data: {
      ...live.data,
      [actor.id]: { ...player, turn: spendTurn(player.turn, round, ONE_ACTION), observation },
    },
  };
  const data = observationEventData({
    ...observation,
    encounterId: live.id,
    commandId,
    margin: roll.margin,
    opposedBy: strongest.c.name,
  });
  const result = subjects
    .map(({ c }) => c.name + (roll.success ? " · " + tellText(observation, c.id) : ""))
    .join(". ");
  const summary =
    (choice.kind === "probe" ? "Draw out a reaction" : "Study their composure") +
    " · " +
    result +
    (roll.success ? ". A read on pressure alone." : ". Nothing gave them away.") +
    " " +
    contactVerdict(roll);
  return { saved, data, summary, roll, actor, target: strongest.c };
}

export function stageNerve(
  live: LiveEncounter,
  profile: Perception,
  commandId: string,
  submittedAt: number,
) {
  const arena = battlefieldFor(live);
  const preview = nervePreview({ ...live, arena }, profile);
  if (!live.origin || !preview?.strongest || preview.reason) throw new EncounterChangedError();
  const { actor, seen, strongest, a } = preview;
  const roll = resolveOpposedCheck(
    a.roll,
    strongest.defense.roll,
    seededRng(parseInt(commandId.slice(0, 8), 16)),
    { now: () => new Date(submittedAt) },
  );
  const { round } = live.state;
  const player = live.data[actor.id]!;
  const insights = roll.success
    ? seen.map(({ id }) => ({
        id,
        mentality: fightingSpirit(
          live.data[id]!,
          !!live.sceneContext?.evacuation,
          !!arena.environment?.garageHoldout?.lookout,
        ).mentality,
      }))
    : [];
  const nerve = { round, success: roll.success, insights };
  const saved: LiveEncounter = {
    ...live,
    data: {
      ...live.data,
      [actor.id]: { ...player, turn: spendTurn(player.turn, round, ONE_ACTION), nerve },
    },
  };
  const data = nerveEventData({
    ...nerve,
    commandId,
    encounterId: live.id,
    opposedBy: strongest.name,
    margin: roll.margin,
  });
  const finding = roll.success
    ? insights.map((i) => live.state.combatants[i.id]!.name + " · " + nerveTell(i)).join(". ")
    : "They gave nothing away";
  const summary = "Read their nerve · " + finding + ". " + contactVerdict(roll);
  return { saved, data, summary, roll, actor, target: strongest };
}

export function stageAppeal(
  live: LiveEncounter,
  voice: Voice,
  commandId: string,
  submittedAt: number,
) {
  const preview = appealPreview({ ...live, arena: battlefieldFor(live) }, voice);
  if (!live.origin || !preview?.strongest || preview.reason) throw new EncounterChangedError();
  const { actor, strongest, listeners, a } = preview;
  const roll = resolveOpposedCheck(
    a.roll,
    strongest.defense.roll,
    seededRng(parseInt(commandId.slice(0, 8), 16)),
    { now: () => new Date(submittedAt) },
  );
  const { round } = live.state;
  const player = live.data[actor.id]!;
  const saved: LiveEncounter = {
    ...live,
    data: {
      ...live.data,
      [actor.id]: {
        ...player,
        turn: spendTurn(player.turn, round, ONE_ACTION),
        appeal: { round, listeners: listeners.map((c) => c.id), success: roll.success },
      },
    },
  };
  const data = appealEventData({
    commandId,
    encounterId: live.id,
    round,
    opposedBy: strongest.name,
    listeners: listeners.map(({ id, name }) => ({ id, name })),
    success: roll.success,
    margin: roll.margin,
  });
  const summary =
    "Appeal to walk away · " +
    listeners.map((c) => c.name).join(", ") +
    (roll.success
      ? listeners.length === 1
        ? " · Will test Morale on their turn. "
        : " · Each tests Morale on their turn. "
      : " · They reject the offer. ") +
    contactVerdict(roll);
  return { saved, summary, data, roll, actor, target: strongest };
}

/** Only versioned origin scenes. One skill_check goes in the
 * save with the Action and guard state. Reuse the original seed/time on retry. */
export async function commitIntervention({
  bundle,
  choice,
  commandId,
  submittedAt,
}: {
  bundle: CombatBundle;
  choice: RulingChoice;
  commandId: string;
  submittedAt: number;
}) {
  const live = bundle.encounter;
  if (!live || snapshotFor(bundle).incapacitated) throw new EncounterChangedError();
  const observation = typeof choice === "object" && "kind" in choice;
  const { saved, summary, data, roll, actor, target } = observation
    ? stageObservation(live, choice, perceptionFor(bundle), commandId, submittedAt)
    : choice === "nerve"
      ? stageNerve(live, perceptionFor(bundle), commandId, submittedAt)
      : choice === "appeal"
        ? stageAppeal(live, voiceFor(bundle), commandId, submittedAt)
        : stageIntervention(live, choice, voiceFor(bundle), commandId, submittedAt);
  const campaignId = bundle.campaign.id,
    beatId = bundle.beat?.id ?? null;
  const event: CampaignEventInsert = {
    campaign_id: campaignId,
    beat_id: beatId,
    type: LEDGER_EVENTS.skillCheck,
    summary,
    data,
    roll: roll as unknown as Json,
  };
  const after = await saveLiveEncounter(saved, null, [event]);
  publishCombatFrames(campaignId, [
    {
      kind: "status",
      actorId: target.id,
      targetId: actor.id,
      live: after,
      text: summary,
      radio: !observation && choice !== "nerve",
      ...(!observation &&
        choice !== "nerve" && {
          beat: {
            kind: roll.success ? "listen" : "doubt",
            label: roll.success
              ? choice === "appeal"
                ? "Considering your offer"
                : choice.bargain
                  ? "Bargain struck"
                  : choice.standstill
                    ? "Agreed to pause"
                    : "Attention drawn"
              : "Not convinced",
            face: saved.data[actor.id]!.position,
            speech: roll.success
              ? choice === "appeal"
                ? "Hold on. Hear them out."
                : choice.bargain
                  ? "Give me space and I’ll step back."
                  : choice.standstill
                    ? "Fine. One moment."
                    : "Hey. You."
              : "Nice try.",
          },
        }),
    },
  ]);
  await finishCombatAction(bundle, after, beatId, [summary]);
}
