/** Which drawing of somebody goes on the board right now. Pure. */
import type { Combatant } from "@/engine";
import type { BystanderMood } from "@/engine/bystanders";
import type { ActingBeat } from "../combatBeat";
import type { CharacterPose, Facing } from "../courtyard/characterAnimation";
import type { WeaponKind } from "./appearance";
import muzzles from "./muzzles.json";
import { PERSON_CELL, type PoseName } from "./peopleSheet";

const LONG: readonly WeaponKind[] = ["shotgun", "rifle", "launcher", "bow"];
const SWUNG: readonly WeaponKind[] = ["knife", "sword", "club"];
/** How a weapon is held: what decides which arms it is drawn with. */
export const holdOf = (weapon: WeaponKind | null): "long" | "pistol" | "melee" =>
  !weapon || SWUNG.includes(weapon) ? "melee" : LONG.includes(weapon) ? "long" : "pistol";

/** The drawings a figure needs, so that nobody is given a rifle's poses to hold a knife. */
export function posesFor(weapon: WeaponKind | null, fights: boolean): PoseName[] {
  const held = holdOf(weapon);
  const fighting: PoseName[] =
    held === "long"
      ? ["readyRifle", "aimRifle", "fireRifle"]
      : held === "pistol"
        ? ["readyPistol", "aimPistol", "firePistol"]
        : ["guard"];
  return [
    "idle",
    // Anybody can swing, whatever they are holding.
    ...(fights ? ([...fighting, "windup", "strike"] as const) : []),
    ...RUN,
    "hurt",
    "fall",
    "dead",
    "cower",
    "handsUp",
    "talk",
    "phone",
    "point",
    "offer",
  ];
}

const RUN: PoseName[] = ["run1", "run2", "run3", "run4", "run5", "run6"];
/** How far one whole cycle of the run carries somebody, in metres. */
export const STRIDE = 2.6;
/** The step they are on after going this far. Feet follow the ground, not the clock. */
export const runPose = (metres: number): PoseName =>
  RUN[Math.floor((Math.max(0, metres) / STRIDE) * RUN.length) % RUN.length]!;

const ACTED: Partial<Record<ActingBeat["kind"], PoseName>> = {
  contact: "offer",
  talk: "talk",
  listen: "talk",
  signal: "phone",
  divert: "point",
  doubt: "talk",
  handoff: "offer",
  recover: "offer",
  intercept: "point",
};

export function personPose(input: {
  pose: CharacterPose;
  actor: Pick<Combatant, "side" | "defeated" | "hp">;
  weapon: WeaponKind | null;
  /** They have a target picked out, or somebody in front of them to hit. */
  aiming: boolean;
  metres: number;
  acting?: ActingBeat["kind"] | undefined;
  /** What somebody with no part in it is doing about it. */
  mood?: BystanderMood | undefined;
  /** Held, or given up. */
  given?: boolean;
}): PoseName {
  const { pose, actor, weapon, mood } = input;
  if (pose === "dead") return "dead";
  if (pose === "fall") return "fall";
  if (pose === "hurt") return "hurt";
  if (pose === "walk") return runPose(input.metres);
  const acted = input.acting && ACTED[input.acting];
  if (acted) return acted;
  if (input.given) return "handsUp";
  // Down and breathing: on their knees, never laid out as if they had died.
  if (actor.defeated) return "cower";
  const held = holdOf(weapon);
  if (pose === "windup") return "windup";
  if (pose === "strike") return "strike";
  if (pose === "fire") return held === "long" ? "fireRifle" : "firePistol";
  if (actor.side === "neutral")
    return mood === "hide" ? "cower" : mood === "freeze" ? "handsUp" : "idle";
  if (held === "melee") return "guard";
  if (held === "long") return input.aiming ? "aimRifle" : "readyRifle";
  return input.aiming ? "aimPistol" : "readyPistol";
}

/** Seen from the front they face down the board, and from the back up it. Each is drawn
 * facing right, and turned over for the left. */
export const viewOf = (facing: Facing) => ({
  back: facing.startsWith("n"),
  flipX: facing.endsWith("w"),
});

/** Position of the barrel or the striking edge, from the feet, in pixels of the drawing. */
export function muzzleAt(
  weapon: WeaponKind | null,
  facing: Facing,
  swing = false,
): { x: number; y: number } {
  const pose = swing ? "strike" : holdOf(weapon) === "long" ? "fireRifle" : "firePistol";
  const tips = (muzzles as unknown as Record<string, Record<string, number[]>>)[weapon ?? "pistol"];
  // An empty fist has no weapon layer. These are the two projections
  // of the strike pose's grip in tools/art/people/figure.ts.
  const tip =
    tips?.[pose] ??
    (swing ? [143, 96, 138, 50] : [PERSON_CELL.width / 2, 60, PERSON_CELL.width / 2, 60]);
  const { back, flipX } = viewOf(facing);
  const x = tip[back ? 2 : 0]! - PERSON_CELL.width / 2;
  return { x: flipX ? -x : x, y: tip[back ? 3 : 1]! - PERSON_CELL.foot };
}
