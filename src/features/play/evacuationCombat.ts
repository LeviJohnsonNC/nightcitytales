import {
  battlefieldFor,
  clearEvacuationRoute,
  crewStatus,
  evacuationExit,
  playerCombatant,
  signalRefusal,
  type Signal,
} from "@/engine";
import { type LiveEncounter } from "@/features/campaign/encounterState";
import { crewOpposition, rescueOpponent } from "./crewRoute";
import { LAST_CALL_ENFORCER } from "@/engine/evacuationOpposition";

export function evacuationActions(live: LiveEncounter, canAct: boolean, actionReady: boolean) {
  const layout = live.sceneContext?.evacuation;
  if (!layout || !live.origin) return null;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!player || !data) return null;
  const crew = crewStatus(layout, Object.values(live.state.combatants), live.data);
  const ready = canAct && live.state.status === "active" && player.hp > 0 && !player.defeated;
  const allSafe = crew.every((person) => person.safe);
  const active = data.evacuationSignal;
  const at = data.position;
  const exit = evacuationExit(layout, at);
  return {
    layout,
    order: crewOpposition(live),
    enforcer: rescueOpponent(live, LAST_CALL_ENFORCER),
    player,
    data,
    at,
    crew,
    active,
    allSafe,
    exit,
    canLeave: !!exit && ready,
    walkOut:
      ready && allSafe && !exit
        ? clearEvacuationRoute(layout, battlefieldFor(live), live.cover, live.state, live.data)
        : null,
    refusal: (next: Signal) =>
      allSafe ? "Everyone is safe." : signalRefusal(layout, at, active, next, ready, actionReady),
  };
}
