import { battlefieldFor, combatMoveSquares } from "@/engine";
import { interceptStep } from "@/engine/evacuationOpposition";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { othersStanding } from "./dispatchRoute";
import { crewOpposition } from "./crewRoute";

// Predict only the next pursuit, using current occupancy and the same Run
// calculation as combatFlow. Never extrapolate beyond the next activation.
export function pickupForecast(live: LiveEncounter | undefined | null) {
  const order = crewOpposition(live);
  const layout = live?.sceneContext?.evacuation;
  if (!live || !layout || !order || order.phase !== "warned" || order.source !== "lookout")
    return null;
  const { enforcerId } = order;
  const actor = live.state.combatants[enforcerId]!;
  const stats = live.data[enforcerId]!;
  const step = interceptStep({
    arena: battlefieldFor(live),
    cover: live.cover,
    layout,
    order,
    from: stats.position,
    occupied: othersStanding(live, enforcerId),
    allowance: combatMoveSquares(stats.move, actor.woundState),
    crewRemaining: Object.values(live.state.combatants).some(
      (a) => a.side === "neutral" && !a.defeated && a.hp > 0,
    ),
    otherOpen: false,
  });
  if (step?.order.phase === "contesting") return "In reach next turn";
  if (step?.order.phase === "warned") return "More than one turn away";
  return "Route blocked now";
}
