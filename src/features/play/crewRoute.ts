import {
  battlefieldFor,
  combatMoveSquares,
  evacuationPath,
  type EvacuationLayout,
  type Signal,
} from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";

/** Re-evaluate occupancy at each initiative slot, including the player's stop. */
export function crewRoute(
  live: LiveEncounter,
  id: string,
  layout: EvacuationLayout,
  signal: Signal,
) {
  const actor = live.state.combatants[id];
  const person = live.data[id];
  if (!actor || !person || actor.defeated || actor.hp <= 0 || actor.side !== "neutral") return null;
  const others = Object.values(live.state.combatants).filter(
    (a) => a.id !== id && !a.defeated && live.data[a.id],
  );
  return evacuationPath({
    layout,
    signal,
    arena: battlefieldFor(live),
    from: person.position,
    cover: live.cover,
    allowance: combatMoveSquares(person.move, actor.woundState),
    occupied: others.map((a) => live.data[a.id]!.position),
    hostiles: others.filter((a) => a.side === "hostile").map((a) => live.data[a.id]!.position),
  });
}
