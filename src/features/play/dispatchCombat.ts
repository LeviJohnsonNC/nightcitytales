import { battlefieldFor, playerCombatant } from "@/engine";
import { type DispatchSituation } from "@/engine/dispatch";
import { type LiveEncounter } from "@/features/campaign/encounterState";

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
