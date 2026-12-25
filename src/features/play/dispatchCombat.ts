import { battlefieldFor, ONE_ACTION, playerCombatant, type RNG } from "@/engine";
import {
  dispatchAudience,
  dispatchCheck,
  dispatchRefusal,
  type DispatchPlan,
  type DispatchSituation,
  type DispatchAttempt,
} from "@/engine/dispatch";
import { EncounterChangedError, type LiveEncounter } from "@/features/campaign/encounterState";
import { recordSceneInteraction } from "@/lib/backend";
import { describePendingCheck } from "./checkPrompt";
import { finishCombatAction, owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { activeWatch } from "./heldAction";
import { pitchBeat } from "./combatBeat";
import { publishCombatFrames } from "./combatPlayback";
import { spendTurn } from "./encounterModel";
import { previewPendingCheck, rollPendingCheck } from "./rollCheck";

export function dispatchCast(live: LiveEncounter) {
  const actors = live.state.order.flatMap((id) => {
    const a = live.state.combatants[id];
    const person = live.data[id];
    return a && !a.defeated && a.hp > 0 && person
      ? [{ id, name: a.name, position: person.position, side: a.side, key: person.key }]
      : [];
  });
  return {
    guards: actors.filter((a) => a.side === "hostile"),
    witness: actors.find((a) => a.side === "neutral" && a.key === "dispatcher") ?? null,
  };
}

export function dispatchOfficeState(
  live: LiveEncounter,
  canAct: boolean,
  actionReady: boolean,
): DispatchSituation | null {
  const layout = live.sceneContext?.evidence;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !live.origin || !player || !data) return null;
  return {
    layout,
    round: live.state.round,
    arena: battlefieldFor(live),
    cover: live.cover,
    at: data.position,
    taken: !!data.evidenceTakenRound,
    state: data.dispatch ?? {},
    ...dispatchCast(live),
    canAct: canAct && live.state.status === "active" && !player.defeated && player.hp > 0,
    actionReady,
  };
}

function prepareDispatch(bundle: CombatBundle, plan: DispatchPlan, luckSpend: number) {
  const live = bundle.encounter;
  if (!live?.sceneContext?.evidence) return null;
  const { turn } = snapshotFor(bundle);
  const player = playerCombatant(live.state);
  const room = dispatchOfficeState(
    live,
    turn.isPlayerTurn === true && !owesASave(bundle),
    !turn.actionUsed && !turn.shotsThisRound,
  );
  if (!room || !player) return null;
  const check = dispatchCheck(plan.move);
  const vitals = { ...bundle.vitals, wound_state: player.woundState };
  const pending = describePendingCheck(
    { id: live.id, beat_id: bundle.beat?.id ?? null, data: check },
    bundle.character,
    player.woundState,
    { vitals, inventory: bundle.inventory, cyberware: bundle.cyberware },
  );
  if (!pending) return null;
  return {
    live,
    player,
    room,
    refusal: dispatchRefusal(room, plan),
    audience: dispatchAudience(room, plan.move, plan.guard),
    rollInput: { ...bundle, vitals, pending, luckSpend },
  };
}

export function previewDispatch(bundle: CombatBundle, plan: DispatchPlan, luck: number) {
  const prepared = prepareDispatch(bundle, plan, luck);
  if (!prepared) return null;
  const { room, refusal, audience, rollInput } = prepared;
  const { stat, statValue, skillName, skillLevel } = rollInput.pending;
  return {
    room,
    refusal,
    audience,
    stat: stat.toUpperCase(),
    statValue,
    skillName,
    skillLevel,
    check: previewPendingCheck(rollInput),
  };
}

/** A plan is only a suggestion. Recheck the current fight before rolling, then
 * freeze this single step, including the exact observers and die, for retries. */
export function rollDispatch(
  bundle: CombatBundle,
  version: number,
  plan: DispatchPlan,
  luck: number,
  rng?: RNG,
) {
  if (bundle.encounter?.version !== version) throw new EncounterChangedError();
  const action = prepareDispatch(bundle, plan, luck);
  if (!action || action.refusal) throw new Error(action?.refusal ?? "No active office.");
  const { live, player, audience, rollInput } = action;
  const roll = rollPendingCheck(rollInput, rng);
  if (roll.kind !== "dv" || roll.result.success === null)
    throw new Error("A difficulty check is required.");
  return {
    bundle,
    live,
    playerId: player.id,
    payload: {
      encounter_id: live.id,
      version,
      commandId: crypto.randomUUID(),
      command: "dispatch" as const,
      action: plan.move,
      ...(plan.exit ? { exit: plan.exit } : {}),
      observers: audience.map((g) => g.id),
      skillId: rollInput.pending.skillId,
      turn: spendTurn(live.data[player.id]!.turn, live.state.round, ONE_ACTION),
      roll: roll.result,
      luckSpent: roll.luckSpent,
      expectedLuck: bundle.vitals.luck_current,
    },
  };
}

export async function commitDispatch(request: ReturnType<typeof rollDispatch>) {
  const { live, payload, playerId, bundle } = request;
  const result = await recordSceneInteraction(payload);
  if (!result) throw new EncounterChangedError();
  if (!result.current) return result.receipt;
  const player = live.data[playerId]!;
  const attempt: DispatchAttempt = {
    at: player.position,
    round: live.state.round,
    success: payload.roll.success === true,
    observers: payload.observers,
    ...(payload.exit ? { exit: payload.exit } : {}),
  };
  const dispatch = { ...player.dispatch, [payload.action]: attempt };
  const saved = {
    ...live,
    version: live.version + 1,
    data: {
      ...live.data,
      [playerId]: {
        ...player,
        turn: payload.turn,
        dispatch,
        ...((payload.action === "pocket" || payload.action === "sign") && attempt.success
          ? { evidenceTakenRound: live.state.round }
          : {}),
      },
    },
  };
  const watch = activeWatch(live);
  const broken =
    watch && !activeWatch(saved)
      ? " " + watch.actor.name + " drops the watch on " + watch.label + "."
      : "";
  publishCombatFrames(bundle.campaign.id, [
    {
      live: saved,
      kind: "status",
      actorId: playerId,
      radio: payload.action === "intercom",
      beat: pitchBeat(saved, payload.action, attempt.success),
      text: result.line + broken,
    },
  ]);
  await finishCombatAction(bundle, saved, bundle.beat?.id ?? null);
  return result.receipt;
}
