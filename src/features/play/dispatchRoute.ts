import { battlefieldFor, combatMoveSquares, playerCombatant, type Point } from "@/engine";
import { dispatcherStep } from "@/engine/dispatchTurns";
import type { LiveEncounter } from "@/features/campaign/encounterState";

/** Everybody except this one, so nobody walks onto an occupied square. */
export function othersStanding(live: LiveEncounter, selfId: string): Point[] {
  return Object.values(live.state.combatants)
    .filter((c) => c.id !== selfId && !c.defeated)
    .flatMap((c) => {
      const at = live.data[c.id];
      return at ? [at.position] : [];
    });
}

/** Predict exactly the Move the dispatcher would make if their turn started
 * now. Occupancy can change again before their actual initiative slot. */
export function dispatcherTurn(live: LiveEncounter, id: string) {
  const layout = live.sceneContext?.evidence;
  const player = playerCombatant(live.state);
  const runner = player && live.data[player.id];
  const actor = live.state.combatants[id];
  const witness = live.data[id];
  if (!layout || !runner || !actor || actor.defeated || !witness) return null;
  return dispatcherStep({
    arena: battlefieldFor(live),
    cover: live.cover,
    layout,
    from: witness.position,
    round: live.state.round,
    runner: runner.position,
    carrying: !!runner.evidenceTakenRound,
    dispatch: runner.dispatch,
    occupied: othersStanding(live, id),
    allowance: combatMoveSquares(witness.move, actor.woundState),
  });
}
