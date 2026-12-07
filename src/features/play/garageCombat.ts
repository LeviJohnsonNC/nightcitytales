import {
  battlefieldFor,
  garageHoldoutRefusal,
  garageHoldoutStatus,
  playerCombatant,
  standingGarageHostiles,
  type GarageCommand,
} from "@/engine";
import { saveLiveEncounter, type LiveEncounter } from "@/features/campaign/encounterState";
import { owesASave, snapshotFor, type CombatBundle } from "./combatOps";

export function garageActions(live: LiveEncounter, canAct: boolean) {
  const layout = battlefieldFor(live).environment?.garageHoldout;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !player || !data) return null;
  const status = garageHoldoutStatus(
    layout,
    data.garageRepairRounds ?? 0,
    standingGarageHostiles(live.state, live.data),
  );
  return {
    ...status,
    layout,
    player,
    data,
    refusal: (command: GarageCommand) =>
      garageHoldoutRefusal(
        {
          layout,
          position: data.position,
          ready: status.ready,
          canAct: canAct && player.hp > 0,
        },
        command,
      ),
  };
}

export async function commitGarageExit(bundle: CombatBundle, command: GarageCommand) {
  const live = bundle.encounter;
  if (!live?.origin || live.state.status !== "active")
    throw new Error("The garage fight has ended.");
  const actions = garageActions(
    live,
    snapshotFor(bundle).turn.isPlayerTurn === true && !owesASave(bundle),
  );
  if (!actions) throw new Error("There is no garage exit here.");
  const refusal = actions.refusal(command);
  if (refusal) throw new Error(refusal);
  await saveLiveEncounter({
    ...live,
    state: { ...live.state, status: "resolved" },
    ...(command === "escaped"
      ? {
          data: { ...live.data, [actions.player.id]: { ...actions.data, garageEscaped: true } },
        }
      : {}),
  });
}
