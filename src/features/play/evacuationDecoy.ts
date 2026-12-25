import { ONE_ACTION, type RNG } from "@/engine";
import { decoyCheck, decoyRefusal, type DecoyPlan } from "@/engine/evacuationDecoy";
import { type Intercept } from "@/engine/evacuationOpposition";
import { EncounterChangedError } from "@/features/campaign/encounterState";
import { recordSceneInteraction } from "@/lib/backend";
import { describePendingCheck } from "./checkPrompt";
import { finishCombatAction, owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { publishCombatFrames } from "./combatPlayback";
import { spendTurn } from "./encounterModel";
import { evacuationActions } from "./evacuationCombat";
import { previewPendingCheck, rollPendingCheck } from "./rollCheck";

function broadcast(bundle: CombatBundle, plan: DecoyPlan, luckSpend: number) {
  const live = bundle.encounter;
  if (!live?.sceneContext?.evacuation) return null;
  const { turn } = snapshotFor(bundle);
  const ready = turn.isPlayerTurn === true && !owesASave(bundle);
  const action = evacuationActions(live, ready, !turn.actionUsed);
  if (!action) return null;
  const { player, data, layout, allSafe, enforcer } = action;
  const refusal = decoyRefusal({
    layout,
    position: data.position,
    canAct: ready && live.state.status === "active" && player.hp > 0 && !player.defeated,
    actionReady: !turn.actionUsed,
    enforcerPresent: !!enforcer,
    used: !!data.evacuationDecoy,
    allSafe,
  });
  const vitals = { ...bundle.vitals, wound_state: player.woundState };
  const pending = describePendingCheck(
    { id: live.id, beat_id: bundle.beat?.id ?? null, data: decoyCheck(layout, plan) },
    bundle.character,
    player.woundState,
    { vitals, inventory: bundle.inventory, cyberware: bundle.cyberware },
  );
  return {
    live,
    player,
    data,
    enforcer,
    refusal: refusal ?? (!pending ? "Check unavailable." : null),
    rollInput: pending ? { ...bundle, vitals, pending, luckSpend } : null,
  };
}

export function previewDecoy(bundle: CombatBundle, plan: DecoyPlan, luckSpend: number) {
  const action = broadcast(bundle, plan, luckSpend);
  if (!action) return null;
  const { rollInput, refusal } = action;
  return {
    refusal,
    check: rollInput && previewPendingCheck(rollInput),
    skill: rollInput?.pending.skillName,
    stat: rollInput?.pending.stat.toUpperCase(),
    statValue: rollInput?.pending.statValue,
    level: rollInput?.pending.skillLevel,
  };
}

// Freeze both the die and its snapshot before starting the mutation. Retrying a
// failed request must never buy a reroll, even if the response went missing.
export function rollDecoy(
  bundle: CombatBundle,
  version: number,
  plan: DecoyPlan,
  luck: number,
  rng?: RNG,
) {
  if (bundle.encounter?.version !== version) throw new EncounterChangedError();
  const action = broadcast(bundle, plan, luck);
  if (!action?.enforcer || !action.rollInput || action.refusal)
    throw new Error(action?.refusal ?? "No public channel here.");
  const { live, player, data, enforcer } = action;
  const roll = rollPendingCheck(action.rollInput, rng);
  if (roll.kind !== "dv" || roll.result.success === null)
    throw new Error("Broadcast requires a difficulty check.");
  return {
    bundle,
    live,
    playerId: player.id,
    enforcerId: enforcer.id,
    payload: {
      encounter_id: live.id,
      version,
      commandId: crypto.randomUUID(),
      command: "decoy" as const,
      turn: spendTurn(data.turn, live.state.round, ONE_ACTION),
      ...plan,
      roll: roll.result,
      luckSpent: roll.luckSpent,
      expectedLuck: bundle.vitals.luck_current,
    },
  };
}

export async function commitDecoy(request: ReturnType<typeof rollDecoy>) {
  const { bundle, live, playerId, enforcerId, payload } = request;
  const result = await recordSceneInteraction(payload);
  if (!result) throw new EncounterChangedError();
  if (!result.current) return result.receipt;
  const { target, turn, roll } = payload;
  const intercept: Intercept = { target, source: "decoy", phase: "warned" };
  const data = {
    ...live.data,
    [playerId]: {
      ...live.data[playerId]!,
      turn,
      evacuationDecoy: { target, success: roll.success === true },
    },
  };
  if (roll.success) data[enforcerId] = { ...live.data[enforcerId]!, intercept };
  const saved = { ...live, version: live.version + 1, data };
  publishCombatFrames(bundle.campaign.id, [
    { live: saved, kind: "status", radio: true, actorId: playerId, text: result.line },
  ]);
  await finishCombatAction(bundle, saved, bundle.beat?.id ?? null);
  return result.receipt;
}
