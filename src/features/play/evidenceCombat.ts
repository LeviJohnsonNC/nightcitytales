import { evidenceAction, playerCombatant, type EvidenceCommand } from "@/engine";
import { type LiveEncounter } from "@/features/campaign/encounterState";
import { dispatchOfficeState } from "./dispatchCombat";

export const evidenceRouteLabels = {
  pickup: "Transfer desk",
  screened: "Screened approach",
  exit: "Reception",
  service: "Staff entrance",
  door: "Door controls",
};

export function evidenceActions(live: LiveEncounter, canAct: boolean, actionReady: boolean) {
  const layout = live.sceneContext?.evidence;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !player || !data || !live.origin) return null;
  const handoff = data.dispatch?.handoff?.success === true;
  const taken = !!data.evidenceTakenRound || handoff;
  const office = dispatchOfficeState(live, canAct, actionReady);
  const dispatcher = Object.values(live.state.combatants).find(
    (a) => a.side === "neutral" && live.data[a.id]?.key === "dispatcher",
  );
  return {
    live,
    layout,
    player,
    data,
    taken,
    handoff,
    office,
    dispatcher,
    at: data.position,
    refusal: (command: EvidenceCommand) =>
      handoff && command === "secure"
        ? "The dispatcher has the original."
        : handoff && !data.dispatch?.escaped
          ? "Wait for the dispatcher to get out."
          : evidenceAction(
              layout,
              data.position,
              taken,
              canAct && live.state.status === "active" && player.hp > 0,
              actionReady,
              command,
            ),
  };
}
