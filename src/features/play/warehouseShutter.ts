import {
  manifestRoutes,
  ONE_ACTION,
  playerCombatant,
  warehouseGround,
  warehouseShutterInReach,
  WAREHOUSE_SHUTTER_CHECK,
  type RNG,
} from "@/engine";
import { EncounterChangedError, saveLiveEncounter } from "@/features/campaign/encounterState";
import { readSkillCheckIntent, skillCheckEvent } from "@/features/campaign/skillCheckLog";
import { describePendingCheck, rollHistory } from "./checkPrompt";
import { owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { spendTurn } from "./encounterModel";
import { previewPendingCheck, rollPendingCheck } from "./rollCheck";

const INTENT = "Open the loading shutter";

function shutterAction(bundle: CombatBundle) {
  const live = bundle.encounter;
  const frozen = live?.layout?.arena;
  const layout = frozen?.environment?.manifest;
  const shutter = layout?.shutter;
  if (!live?.origin || !frozen || !layout || !shutter) return null;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!player || !data) return null;

  const { turn } = snapshotFor(bundle);
  const vitals = { ...bundle.vitals, wound_state: player.woundState };
  const pending = describePendingCheck(
    {
      id: live.id,
      beat_id: bundle.beat?.id ?? null,
      data: { ...WAREHOUSE_SHUTTER_CHECK, intent: INTENT },
    },
    bundle.character,
    player.woundState,
    { vitals, inventory: bundle.inventory, cyberware: bundle.cyberware },
  );
  const refusal = (() => {
    if (data.warehouseShutterOpen) return "The shutter is already open.";
    if (live.state.status !== "active" || !turn.isPlayerTurn || player.hp <= 0 || owesASave(bundle))
      return "Wait until you can act.";
    if (!warehouseShutterInReach(data.position, shutter.panel))
      return "Get within 2 m of the shutter control by the rack.";
    if (turn.actionUsed) return "Action spent. Opening the shutter costs one Action.";
    if (!pending) return "The character’s Basic Tech check is unavailable.";
    return null;
  })();
  return {
    live,
    frozen,
    layout,
    shutter,
    player,
    data,
    refusal,
    rollInput: pending ? { ...bundle, vitals, pending } : null,
  };
}

export function warehouseShutterPreview(bundle: CombatBundle) {
  const action = shutterAction(bundle);
  if (!action) return null;
  const { live, data, frozen, layout, shutter, refusal, rollInput } = action;
  const open = data.warehouseShutterOpen === true;
  const occupied = Object.values(live.state.combatants).flatMap((actor) =>
    actor.isPlayer || actor.defeated || !live.data[actor.id] ? [] : [live.data[actor.id]!.position],
  );
  const exitDistance = (shutterOpen: boolean) =>
    manifestRoutes({
      arena: warehouseGround(frozen, shutterOpen),
      layout,
      from: data.position,
      cover: live.cover,
      occupied,
      hostiles: [],
      moveField: new Map(),
    }).exit?.cost;
  return {
    open,
    refusal,
    check: rollInput && previewPendingCheck(rollInput),
    exitDistances:
      !open && warehouseShutterInReach(data.position, shutter.panel)
        ? { closed: exitDistance(false), open: exitDistance(true) }
        : null,
    skillName: rollInput?.pending.skillName ?? "Basic Tech",
  };
}

export function warehouseShutterResult(bundle: CombatBundle) {
  const id = bundle.encounter?.id;
  if (!id) return;
  return rollHistory(
    bundle.events.filter((event) => readSkillCheckIntent(event, id, INTENT)),
    1,
  )[0];
}

export async function commitWarehouseShutter(bundle: CombatBundle, version: number, rng?: RNG) {
  if (bundle.encounter?.version !== version) throw new EncounterChangedError();
  const action = shutterAction(bundle);
  if (!action) throw new Error("There is no shutter control here.");
  const { live, player, data, refusal, rollInput } = action;
  if (refusal || !rollInput) throw new Error(refusal ?? "The shutter check is unavailable.");
  const roll = rollPendingCheck(rollInput, rng);
  if (roll.kind !== "dv") throw new Error("The shutter requires a difficulty check.");

  const receipt = skillCheckEvent(bundle.campaign.id, roll.result, {
    skillId: WAREHOUSE_SHUTTER_CHECK.skillId,
    skillName: rollInput.pending.skillName,
    beatId: bundle.beat?.id ?? null,
    intent: INTENT,
    encounterId: live.id,
  });
  // The versioned save commits the trace, Action and geometry together.
  return saveLiveEncounter(
    {
      ...live,
      data: {
        ...live.data,
        [player.id]: {
          ...data,
          turn: spendTurn(data.turn, live.state.round, ONE_ACTION),
          ...(roll.result.success ? { warehouseShutterOpen: true } : {}),
        },
      },
    },
    null,
    [receipt],
  );
}

export function warehouseShutterPresent(bundle: CombatBundle | undefined) {
  return !!bundle?.encounter?.layout?.arena.environment?.manifest?.shutter;
}
