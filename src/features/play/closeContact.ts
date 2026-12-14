import { battlefieldFor, currentCombatant, ONE_ACTION, seededRng, samePoint } from "@/engine";
import {
  resolveContact,
  contactNames,
  type ContactChoice,
  type ContactProfile,
} from "@/engine/closeContact";
import { contactEventData, LEDGER_EVENTS } from "@/engine/ledger";
import {
  EncounterChangedError,
  encounterSavePayload,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import { recordCombatContact, type Json, type CampaignEventInsert } from "@/lib/backend";
import { effectiveStatsRecord } from "./playModel";
import { finishCombatAction, snapshotFor, type CombatBundle } from "./combatOps";
import { spendTurn } from "./encounterModel";
import { publishCombatFrames, type CombatFrame } from "./combatPlayback";
import { contactRoute } from "./crewRoute";
import { activeWatch } from "./heldAction";

export function contactProfile(bundle: CombatBundle): ContactProfile {
  const stats = effectiveStatsRecord(bundle.character, {
    vitals: bundle.vitals,
    inventory: bundle.inventory,
  });
  const skill = (id: string) => bundle.character.skills.find((s) => s.skill_id === id)?.level ?? 0;
  return {
    dex: stats["dex"] ?? 0,
    cool: stats["cool"] ?? 0,
    brawling: skill("brawling"),
    persuasion: skill("persuasion"),
  };
}
export function stageContact(
  live: LiveEncounter,
  choice: ContactChoice,
  profile: ContactProfile,
  commandId: string,
  submittedAt: number,
) {
  const actor = currentCombatant(live.state);
  if (!actor?.isPlayer) throw new EncounterChangedError();
  const targetId = choice.targetId;
  const result = resolveContact(
    { ...live, arena: battlefieldFor(live) },
    profile,
    choice,
    seededRng(parseInt(commandId.slice(0, 8), 16)),
    () => new Date(submittedAt),
  );
  const runner = live.data[actor.id]!,
    target = { ...live.data[targetId]!, position: result.position };
  delete target.grip;
  if (result.grip) target.grip = result.grip;
  if (result.outcome) target.contactOutcome = result.outcome;
  const watcher = activeWatch(live);
  const watchBroken = result.success && watcher?.actor.id === targetId;
  if (watchBroken && target.watch) target.watch = { ...target.watch, spent: true };
  const route = result.success ? contactRoute(live, choice) : undefined;
  if (route?.stop && target.intercept) target.intercept = { ...target.intercept, phase: "spent" };
  const summary =
    result.summary +
    (watchBroken ? " Watch broken at " + watcher.label + "." : "") +
    (route ? " " + route.text : "");
  const saved: LiveEncounter = {
    ...live,
    state: result.state,
    data: {
      ...live.data,
      [actor.id]: { ...runner, turn: spendTurn(runner.turn, live.state.round, ONE_ACTION) },
      [targetId]: target,
    },
  };
  const data = contactEventData({
    kind: choice.kind,
    targetId,
    target: live.state.combatants[targetId]!.name,
    success: result.success,
    round: live.state.round,
    from: result.from,
    to: result.position,
    watchBroken,
  });
  return { saved, summary, data, result };
}

export async function commitContact({
  bundle,
  choice,
  commandId,
  submittedAt,
}: {
  bundle: CombatBundle;
  choice: ContactChoice;
  commandId: string;
  submittedAt: number;
}) {
  const live = bundle.encounter;
  if (!live || snapshotFor(bundle).incapacitated) throw new EncounterChangedError();
  const { saved, summary, data, result } = stageContact(
    live,
    choice,
    contactProfile(bundle),
    commandId,
    submittedAt,
  );
  const beatId = bundle.beat?.id ?? null;
  const event: CampaignEventInsert = {
    campaign_id: bundle.campaign.id,
    beat_id: beatId,
    type: LEDGER_EVENTS.combatContact,
    summary,
    data,
    ...(result.contest ? { roll: result.contest as unknown as Json } : {}),
  };
  const outcome = await recordCombatContact({
    ...encounterSavePayload(saved),
    contact: { commandId, event },
  });
  if (!outcome) throw new EncounterChangedError();
  if (!outcome.current) return outcome.receipt;
  const after = { ...saved, version: live.version + 1 };
  const frames: CombatFrame[] = [
    {
      kind: "status",
      actorId: currentCombatant(live.state)!.id,
      targetId: choice.targetId,
      live: samePoint(result.from, result.position) ? after : { ...live, version: after.version },
      text: summary,
      beat: {
        kind: "contact",
        label: contactNames[choice.kind] + " · " + (result.success ? "Success" : "Resisted"),
        face: result.from,
      },
    },
  ];
  if (!samePoint(result.from, result.position))
    frames.push({
      kind: "move",
      actorId: choice.targetId,
      path: [result.from, result.position],
      text: summary,
      live: after,
      beat: {
        kind: "contact",
        label: choice.kind === "assist" ? "Pulled clear" : "Driven back",
        face: result.from,
      },
    });
  publishCombatFrames(bundle.campaign.id, frames);
  await finishCombatAction(bundle, after, beatId, [summary]);
  return outcome.receipt;
}
