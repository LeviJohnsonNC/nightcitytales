import {
  battlefieldFor,
  confrontationExit,
  GARAGE_REPAIR_ROUNDS,
  playerCombatant,
  remainingCombatTurn,
  samePoint,
  spendCost,
  type CapabilitySnapshot,
  type MovementPreview,
  type Point,
} from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";

/** Leave is free even if reaching the door used the last square. Ask the
 * same question at the previewed destination and at the saved position. */
export function hasFreeExit(live: LiveEncounter, destination?: Point): boolean {
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!data) return false;
  const at = destination ?? data.position;
  const here = (point: Point) => samePoint(point, at);
  const arena = battlefieldFor(live);
  if (confrontationExit(arena, live.sceneContext, live.origin, at)?.reached) return true;
  const { manifest, garageHoldout, extraction } = arena.environment ?? {};
  const { evacuation, evidence } = live.sceneContext ?? {};
  if (
    evidence &&
    (data.evidenceTakenRound || data.dispatch?.escaped) &&
    evidence.exits.some((exit) => exit.squares.some(here))
  )
    return true;
  if (
    evacuation?.exits.some((exit) => exit.squares.some(here)) ||
    manifest?.exit.some(here) ||
    extraction?.exits.some((exit) => exit.squares.some(here))
  )
    return true;
  if (!garageHoldout) return false;
  const ready = (data.garageRepairRounds ?? 0) >= GARAGE_REPAIR_ROUNDS;
  return garageHoldout.retreat.some(here) || (ready && garageHoldout.board.some(here));
}

/** Use targets measured at the stop and the whole kit. A second attack
 * might be legal there even when the selected weapon has none left. */
export function moveEndsTurn(
  live: LiveEncounter,
  there: CapabilitySnapshot,
  route: Extract<MovementPreview, { ok: true }>,
) {
  if (route.left || !there.turn.actionUsed) return false;
  const turn = { ...there.turn, ...spendCost(there.turn, route.cost) };
  return remainingCombatTurn({ ...there, turn }).exhausted && !hasFreeExit(live, route.position);
}
