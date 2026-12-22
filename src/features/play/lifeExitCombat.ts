/** Leaving a fight that began in ordinary Life, through a door the scene set.
 * Reaching it is ordinary movement on the board. Going through it is free. */
import {
  battlefieldFor,
  confrontationExit,
  lifeFightExit,
  lifeFightId,
  playerCombatant,
} from "@/engine";
import {
  EncounterChangedError,
  saveLiveEncounter,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import { owesASave, snapshotFor, type CombatBundle } from "./combatOps";

export function lifeExit(live: LiveEncounter, canAct: boolean) {
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!player || !data) return null;
  const arena = battlefieldFor(live);
  const exit = lifeFightId(live.origin)
    ? lifeFightExit(arena, data.position)
    : confrontationExit(arena, live.sceneContext, live.origin, data.position);
  if (!exit) return null;
  const refusal =
    live.state.status !== "active"
      ? "The fight is over."
      : player.hp <= 0
        ? "You can’t walk out of this one."
        : !exit.reached
          ? `${exit.label} · ${exit.metres} m`
          : !canAct
            ? "Wait for your turn."
            : null;
  return { ...exit, refusal };
}

export async function commitLifeExit(bundle: CombatBundle) {
  const live = bundle.encounter;
  if (!live) throw new EncounterChangedError();
  const exit = lifeExit(live, snapshotFor(bundle).turn.isPlayerTurn === true && !owesASave(bundle));
  if (!exit) throw new Error("There is no way out here.");
  if (exit.refusal) throw new Error(exit.refusal);
  await saveLiveEncounter({ ...live, state: { ...live.state, status: "resolved" } });
}
