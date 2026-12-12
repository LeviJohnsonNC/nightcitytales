import { playerCombatant, type Point } from "@/engine";
import { dispatchExitLabel } from "@/engine/dispatch";
import { pendingDispatchDiversion } from "@/engine/dispatchTurns";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { landmarkCenter } from "./combatBoard/landmarkModel";

export type DispatchFile = "original" | "sleeve" | "empty";
type Lure = { move: "bluff" | "noise" | "intercom"; at: Point; label: string };

/** Read the same audience and response flags as the guard's next turn.
 * A decoy at the exit never replaces the real file on its carrier. */
export function dispatchCues(live: LiveEncounter) {
  const context = live.sceneContext;
  const layout = context?.evidence;
  if (!layout) return null;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!player || !data) return null;
  const state = data.dispatch;
  const actors = Object.values(live.state.combatants);
  const dispatcher = actors.find(
    (a) => a.side === "neutral" && live.data[a.id]?.key === "dispatcher",
  );
  const carrier = state?.handoff?.success ? dispatcher : data.evidenceTakenRound ? player : null;
  const files = new Map<string, DispatchFile>();
  const diverted = new Map<string, Lure>();
  if (carrier && !state?.escaped)
    files.set(carrier.id, state?.conceal?.success ? "sleeve" : "original");
  for (const guard of actors) {
    if (guard.side !== "hostile" || guard.defeated) continue;
    const lure = pendingDispatchDiversion(state, guard.id, live.data[guard.id]?.dispatchResponded);
    if (!lure) continue;
    const exit = lure.exit && layout.exits.find((e) => e.label === dispatchExitLabel(lure.exit!));
    diverted.set(guard.id, {
      move: lure.move,
      at: exit ? exit.squares[0]! : lure.at,
      label: exit ? exit.label : "the noise",
    });
    if (lure.move === "bluff" && !files.has(player.id)) files.set(player.id, "empty");
  }
  const desk = context.objects.find((o) => o.id === "desk");
  const areas = live.layout?.arena.cover
    ?.filter((c) => desk?.coverIds.includes(c.id))
    .map((c) => c.rect);
  return {
    files,
    diverted,
    blackout: state?.blackout?.success === true,
    closed: data.officeSecurityDoorClosed === true,
    desk: areas?.length ? landmarkCenter({ areas }) : null,
    sleeved: !carrier && !!state?.conceal?.success,
    door: layout.securityDoorZone,
  };
}
