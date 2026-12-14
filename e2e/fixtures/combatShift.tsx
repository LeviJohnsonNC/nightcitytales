import {
  composeEvacuation,
  EMPTY_TURN_ECONOMY,
  LAST_CALL_SITES,
  lastCallId,
  weaponProfile,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { declareWatch } from "@/features/play/heldAction";
import { CombatBoard } from "@/features/play/CombatBoard";
import { targetCapabilities } from "@/features/play/capabilityModel";

// Static review snapshots normally have no Job origin. Attach one here so
// the board shows the real radio and crew instead of a generic review.
const site = LAST_CALL_SITES.find((s) => s.recipe === location.search.slice(1))!;
const split = location.hash === "#split";
const overlap = location.hash === "#overlap" || split;
const live = sceneReviewEncounter(
  composeEvacuation(overlap ? "choice3" : "closing", "north_heywood", site),
);
live.origin = { version: 1, missionId: lastCallId(site) };
const weapon = weaponProfile("very_heavy_pistol");

const protect = location.hash === "#protect";
const grip = location.hash === "#grip";
if (protect) live.data["player"]!.evacuationSignal = "primary";
if (grip) {
  live.state.round = 2;
  live.data["player"]!.turn = {
    round: 1,
    actionUsed: true,
    shotsThisRound: 0,
    shotWeaponId: null,
    metresMoved: 0,
  };
  live.data["raider_one"]!.grip = { round: 1, dex: 6, skill: 5, metres: 0, tested: true };
}
if (location.hash === "#contact" || protect || grip) {
  live.data["player"]!.position = { x: 11, y: 13 };
  live.data["raider_one"]!.position = { x: 13, y: 13 };
  live.data["raider_two"]!.position = { x: 17, y: 13 };
  live.state.order = ["player", ...live.state.order.filter((id) => id !== "player")];
  live.state.activeIndex = 0;
}
if (location.hash === "#watch") {
  live.data["player"]!.position = { x: 11, y: 13 };
  live.state.order = ["raider_two", ...live.state.order.filter((id) => id !== "raider_two")];
  live.state.combatants["raider_two"]!.initiative = 22;
  const watch = declareWatch(live);
  if (!watch) throw new Error("Expected a live watch across the shop floor.");
  live.data["raider_two"]!.watch = watch;
  live.state.activeIndex = 1;
}
const cleared = location.hash === "#clear";
const guarded = location.hash === "#guarded";
if (overlap) {
  // Both exits share one last reachable square. The enforcer projects
  // directly over it, in front of the player in the same garage.
  live.data["player"]!.position = { x: 21, y: 21 };
  live.data["raider_one"]!.position = { x: 19, y: 19 };
  live.data["raider_two"]!.position = { x: 17, y: 23 };
}
if (cleared || guarded || overlap) {
  for (const actor of Object.values(live.state.combatants)) {
    if (actor.isPlayer || ((guarded || overlap) && actor.side === "hostile")) continue;
    const data = live.data[actor.id]!;
    actor.defeated = true;
    data.exitReason = "withdrawn";
    if (actor.side === "neutral") {
      data.position = live.sceneContext!.evacuation!.exits[overlap ? 1 : 0]!.squares[0]!;
      data.safeRound = 1;
    }
  }
}

// Saved after moving two squares and taking an Action. The original
// destination in the overlap fixture is now the previous stop.
if (split) live.version = 2;
export function SceneReview() {
  return (
    <CombatBoard
      live={live}
      moveHistory={
        split
          ? [
              {
                type: "move",
                data: {
                  encounterId: live.id,
                  finalVersion: 1,
                  round: live.state.round,
                  path: [
                    { x: 17, y: 21 },
                    { x: 19, y: 21 },
                    { x: 21, y: 21 },
                  ],
                },
              },
            ]
          : []
      }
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
        turn: {
          ...EMPTY_TURN_ECONOMY,
          inCombat: true,
          isPlayerTurn: true,
          move: 6,
          ...(split ? { metresMoved: 4, actionUsed: true } : {}),
        },
        failedAttempts: [],
      }}
      weaponId={weapon.itemId}
      onWeaponId={() => {}}
      protection={
        protect
          ? {
              voice: { cool: 6, persuasion: 5, acting: 3 },
              idea: undefined,
              close: () => {},
              commit: ({ personId, targetId, method }) => {
                location.hash = [personId, targetId, method].join("-");
              },
            }
          : undefined
      }
      contact={{
        profile: { dex: 6, brawling: 5, cool: 5, persuasion: 3 },
        idea: undefined,
        close: () => {},
        commit: (choice) => {
          location.hash =
            "contact-" +
            choice.kind +
            "-" +
            choice.targetId +
            "-" +
            choice.to?.x +
            "-" +
            choice.to?.y;
        },
      }}
      onHold={(choice) => {
        location.hash += "-hold-" + choice.targetId + "-" + choice.trigger;
      }}
      onEvacuation={(command) => {
        location.hash = command;
      }}
      {...(overlap
        ? {
            onAttack: () => {
              location.hash += "-attack";
            },
          }
        : {})}
      onMoveTo={(to) => {
        if (overlap) {
          location.hash += "-move-" + to.x + "-" + to.y;
          return;
        }
        throw new Error("A preview must not commit");
      }}
      openingRecap={<p>One opponent acted before you in initiative.</p>}
      feedback="Opening turn complete."
      feedbackDetail={
        split
          ? "You moved 4 m."
          : "The opponent moved before your turn. Your Move and Action are both still available."
      }
    />
  );
}
