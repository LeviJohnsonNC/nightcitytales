import {
  composeEvacuation,
  EMPTY_TURN_ECONOMY,
  LAST_CALL_SITES,
  lastCallId,
  weaponProfile,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { CombatBoard } from "@/features/play/CombatBoard";
import { targetCapabilities } from "@/features/play/capabilityModel";

// Static review snapshots normally have no Job origin. Attach one here so
// the board shows the real radio and crew instead of a generic review.
const site = LAST_CALL_SITES.find((s) => s.recipe === location.search.slice(1))!;
const live = sceneReviewEncounter(composeEvacuation("closing", "north_heywood", site));
live.origin = { version: 1, missionId: lastCallId(site) };
const weapon = weaponProfile("very_heavy_pistol");

const cleared = location.hash === "#clear";
const guarded = location.hash === "#guarded";
if (cleared || guarded) {
  for (const actor of Object.values(live.state.combatants)) {
    if (actor.isPlayer || (guarded && actor.side === "hostile")) continue;
    const data = live.data[actor.id]!;
    actor.defeated = true;
    data.exitReason = "withdrawn";
    if (actor.side === "neutral") {
      data.position = live.sceneContext!.evacuation!.exits[0]!.squares[0]!;
      data.safeRound = 1;
    }
  }
}

export function SceneReview() {
  return (
    <CombatBoard
      live={live}
      capability={{
        hp: 40,
        hpMax: 40,
        woundState: "none",
        incapacitated: false,
        eurobucks: 0,
        luck: 0,
        move: 6,
        weapons: [{ ...weapon, roundsLoaded: weapon.magazine, spareRounds: 0, broken: false }],
        items: [],
        cyberware: [],
        roleAbility: null,
        vehicle: null,
        targets: targetCapabilities(live),
        turn: { ...EMPTY_TURN_ECONOMY, inCombat: true, isPlayerTurn: true, move: 6 },
        failedAttempts: [],
      }}
      weaponId={weapon.itemId}
      onWeaponId={() => {}}
      onEvacuation={(command) => {
        location.hash = command;
      }}
      onMoveTo={() => {
        throw new Error("A preview must not commit");
      }}
      openingRecap={<p>One opponent acted before you in initiative.</p>}
      feedback="Opening turn complete."
      feedbackDetail="The opponent moved before your turn. Your Move and Action are both still available."
    />
  );
}
