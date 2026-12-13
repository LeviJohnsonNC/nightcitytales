import {
  battlefieldFor,
  clearEvacuationRoute,
  crewStatus,
  evacuationExit,
  playerCombatant,
  signalRefusal,
  type EvacuationCommand,
  type Signal,
} from "@/engine";
import {
  EncounterChangedError,
  saveLiveEncounter,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import { owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { crewOpposition, rescueOpponent } from "./crewRoute";
import { LAST_CALL_ENFORCER } from "@/engine/evacuationOpposition";
import { publishCombatFrames } from "./combatPlayback";
import { spendSceneAction } from "./evidenceCombat";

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

export async function commitEvacuation(
  bundle: CombatBundle,
  command: EvacuationCommand,
  commandId: string,
) {
  const live = bundle.encounter;
  if (!live) throw new EncounterChangedError();
  const { turn } = snapshotFor(bundle);
  const action = evacuationActions(
    live,
    turn.isPlayerTurn === true && !owesASave(bundle),
    !turn.actionUsed,
  );
  if (!action) throw new Error("There is no crew here.");
  if (command === "depart") {
    if (!action.canLeave) throw new Error("Reach a pickup on your turn first.");
    await saveLiveEncounter({ ...live, state: { ...live.state, status: "resolved" } });
    return;
  }
  if (command === "walk-out") {
    const { walkOut, player, data } = action;
    if (!walkOut) throw new Error("Get everyone clear and wait for the opposition to leave first.");
    // The same versioned closure as a manual departure, including the
    // actual final position and rescue receipt in the same transaction.
    const saved = await saveLiveEncounter({
      ...live,
      data: { ...live.data, [player.id]: { ...data, position: walkOut.stop } },
      state: { ...live.state, status: "resolved" },
    });
    publishCombatFrames(bundle.campaign.id, [
      {
        live: saved,
        kind: "move",
        actorId: player.id,
        path: walkOut.path,
        text: "Everyone’s clear. You walk out via " + walkOut.label + ".",
      },
    ]);
    return;
  }
  const refused = action.refusal(command);
  if (refused) throw new Error(refused);
  return spendSceneAction(bundle, live, command, commandId);
}
