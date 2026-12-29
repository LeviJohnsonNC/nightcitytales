/** One unlinked, unsaved performance at the Totentanz bar. A take supplies
 * the people and optionally a repeatable dice stream, never a result. */
import {
  seededRng,
  standoffAfter,
  standoffMoves,
  type LifeFight,
  type Standoff,
  type StandoffTry,
  type RNG,
} from "@/engine";
import { lifeFightMap } from "@/features/life/gm/gmFightOps";
import { standoffCheck, type StandoffView } from "@/features/life/gm/standoffOps";
import { previewPendingCheck, rollPendingCheck } from "@/features/play/rollCheck";
import { resume } from "../fightState";
import { lifeCast } from "../lifeCast";
import { reviewFight } from "../reviewFight";
import { CAST, type Casting } from "../skirmishCast";

const lead = "krail";
const second = "pin";
export const dispute: LifeFight = {
  wants: "beat",
  crowd: "few",
  against: [
    { id: lead, name: "Krail", kind: "chrome", by: "bar" },
    { id: second, name: "Pin", kind: "pistol" },
  ],
  others: [],
};
export const opening = () => standoffAfter(dispute, []);
const facing = (standoff: Standoff) => ({
  stage: "start" as const,
  at: "d4",
  where: "bar",
  id: "totentanz",
  room: null,
  fight: dispute,
  standoff,
});
const night = { events: [], npcs: [], day: 1, minute: 23 * 60 + 48 };
const gear =
  "model=ember&who=solo&chrome=cyberarm,superchrome_covering,cybereye,cyberaudio_suite,sandevistan&guns=heavy_pistol&body=light_armorjack&carry=&seed=5";

export function barFight(now: Standoff, veteran = CAST.deacon.look) {
  const { scene } = lifeFightMap(facing(now), night);
  const room = reviewFight(
    new URLSearchParams(gear),
    scene,
    now.edge === "first" || now.edge === "late" ? now.edge : undefined,
  );
  const regular = lifeCast(room.live, room.equipment);
  // Personal fittings stay on the two actors, including when only one remains.
  const cast: Casting = (f, role) => {
    const p = regular(f, role);
    const look = f.id === lead ? veteran : f.id === second ? CAST.saint.look : null;
    return look ? { ...p, look } : p;
  };
  return { ...room, cast, state: resume(room.live, room.saved) };
}
export type BarFight = ReturnType<typeof barFight>;

/** Same modifiers, opponents, dice and patience as the Life check. This
 * local pilot offers a short list of actions and doesn't talk to the GM. */
export function atTheRail(room: BarFight) {
  const { character, vitals, inventory, cyberware } = room.sheet;
  const bundle: StandoffView = {
    ...night,
    campaign: {
      location_key: "d4",
      day: night.day,
      minute: night.minute,
    } as StandoffView["campaign"],
    character: { ...character, character: { ...character.character, name: "Ember" } },
    vitals: { ...vitals, humanity_current: 50, wound_state: "none" },
    inventory,
    cyberware: cyberware as StandoffView["cyberware"],
    memories: [],
    dead: [],
    climb: { reputation: { level: 3 } },
  };
  return (now: Standoff) => {
    const legal = standoffMoves(dispute, now, 0);
    return (["stare", "talk", "strike", "run"] as const).flatMap((move) => {
      if (!legal.includes(move)) return [];
      const pending = standoffCheck(bundle, facing(now), move);
      if (!pending) return [];
      const input = { ...bundle, pending };
      const odds = previewPendingCheck(input);
      if (!odds) return [];
      return [
        {
          move,
          odds,
          skill: pending.skillName,
          roll(rng: RNG) {
            const roll = rollPendingCheck(input, rng);
            const { result } = roll;
            const tried: StandoffTry = {
              move,
              won: result.success === true,
              margin: result.margin,
              skillName: pending.skillName,
            };
            return { move, roll, now: standoffAfter(dispute, [...now.tries, tried]) };
          },
        },
      ];
    });
  };
}

export type Offer = ReturnType<ReturnType<typeof atTheRail>>[number];
export type Readout = ReturnType<Offer["roll"]>;
/** Repeatable examples for the screening controls. Run the same checks
 * in the same order someone pressing the move buttons would. */
export const takes = {
  win: { label: "Both walk", seed: 12, moves: ["stare"] },
  split: { label: "One stays", seed: 13, moves: ["stare"] },
  draw: { label: "They draw", seed: 5, moves: ["stare", "talk"] },
} as const;
export type Take = keyof typeof takes;
export const takeDice = (seed?: number) => (seed === undefined ? Math.random : seededRng(seed));
