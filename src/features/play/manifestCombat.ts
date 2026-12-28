import { battlefieldFor, manifestAction, playerCombatant, type ManifestCommand } from "@/engine";
import { type LiveEncounter } from "@/features/campaign/encounterState";

export function manifestActions(live: LiveEncounter, canAct: boolean, actionReady: boolean) {
  const layout = battlefieldFor(live).environment?.manifest;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !player || !data) return null;
  const taken = !!data.manifestTakenRound;
  const uncontested = !Object.values(live.state.combatants).some(
    (actor) => actor.side === "hostile" && !actor.defeated,
  );
  const input = {
    layout,
    at: data.position,
    taken,
    uncontested,
    actionReady,
    canAct: canAct && player.hp > 0,
  };
  return {
    ...input,
    player,
    data,
    refusal: (command: ManifestCommand) => manifestAction(input, command),
  };
}
