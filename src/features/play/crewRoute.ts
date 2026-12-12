import {
  battlefieldFor,
  crewStatus,
  playerCombatant,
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

/** Before a first call, favor the pickup that is reachable by more people.
 * Never silently redirect an explicit preview or a saved command. */
export function crewPreview(live: LiveEncounter | null | undefined, preview: Signal | null) {
  const layout = live?.sceneContext?.evacuation;
  if (!layout || !live)
    return { activeSignal: undefined, selectedSignal: "primary" as const, plans: [] };
  const crew = crewStatus(layout, Object.values(live.state.combatants), live.data);
  const player = playerCombatant(live.state);
  const activeSignal = player ? live.data[player.id]?.evacuationSignal : undefined;
  const selected = preview ?? activeSignal;
  const plan = (signal: Signal) => ({
    activeSignal,
    selectedSignal: signal,
    plans: crew.map((person) =>
      person.actorId ? crewRoute(live, person.actorId, layout, signal) : null,
    ),
  });
  const first = plan(selected ?? "primary");
  if (selected || first.plans.every(Boolean)) return first;
  const other = plan("secondary");
  return other.plans.filter(Boolean).length > first.plans.filter(Boolean).length ? other : first;
}
