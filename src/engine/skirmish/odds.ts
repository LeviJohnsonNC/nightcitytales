/** What a shot is worth before it is taken. The same function shows the chance and rolls
 * it, so what the player is told is what the die is held to. */
import { metresBetween } from "../battlefield";
import { rollDie } from "../dice";
import { centreOf, type Tile } from "../grid";
import type { RNG } from "../types";
import { groundOf, sees, shieldFrom } from "./ground";
import { bladeOf, gunOf, SKIRMISH, wayOf, type GunId, type Way } from "./rules";
import type { Fighter, Grade, Odds, Skirmish } from "./types";

const O = SKIRMISH.odds;
export const metresOf = (a: Tile, b: Tile) => metresBetween(centreOf(a), centreOf(b));
export const beside = (a: Tile, b: Tile) =>
  Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) === 1;
const settle = (tenths: number) => Math.max(O.least, Math.min(10, tenths));

/** The chance of hitting somebody with a gun, or null when it cannot be done from there. */
export function shotOdds(
  state: Pick<Skirmish, "arena" | "cover" | "shots" | "lit" | "moved" | "injury">,
  shooter: Fighter,
  target: Fighter,
  as: {
    from?: Tile;
    gun?: GunId;
    reaction?: boolean;
    at?: Tile;
    how?: Way;
    /** One of several at once. */
    volley?: boolean;
  } = {},
): Odds | null {
  const gun = as.gun ?? shooter.guns[shooter.gun];
  if (!gun) return null;
  const ground = groundOf(state.arena, state.cover);
  const from = as.from ?? shooter.tile;
  const at = as.at ?? target.tile;
  if (!sees(ground, from, at)) return null;
  const metres = metresOf(from, at);
  const band = gunOf(gun).bands.find(([far]) => metres <= far);
  if (!band) return null;
  const you = shooter.id === "you";
  const lit = state.lit > 0 && shooter.side === "you" && target.side === "them";
  const shield = lit
    ? ({ level: "none", coverId: null } as const)
    : shieldFrom(ground, at, from);
  const parts = [
    { label: you ? "Your aim" : "Their aim", tenths: O.base + shooter.skill - O.at },
  ];
  const add = (label: string, tenths: number) => {
    if (tenths) parts.push({ label, tenths });
  };
  add(band[1] > 0 ? "Close" : "Long range for this gun", band[1]);
  if (shield.level === "none") add(lit ? "Lit up from above" : "Nothing in the way", O.open);
  else add(shield.level === "half" ? "Half cover" : "Full cover", -O[shield.level]);
  if (target.hunkered && shield.level !== "none") add("Head down", -O.hunkered);
  if (target.dodging) add("Moving like that", -O.dodging);
  if (shooter.pinnedBy) add("Pinned down", -O.pinned);
  if (shooter.dazed) add(shooter.dazed === "blind" ? "Blind" : "Ears ringing", -O[shooter.dazed]);
  if (as.reaction) add("Snap shot", -O.reaction);
  if (as.volley) add("All of them at once", -SKIRMISH.roleMoves.solo.tenths);
  if (as.how) add(AIMED[as.how], -wayOf(as.how).tenths);
  if (you) {
    if (state.shots > 0 && !as.reaction && !as.volley) add("Second shot", -O.again);
    if (state.moved && gunOf(gun).steady) add("Not settled", -O.unsteady);
    const { arm, eye } = SKIRMISH.injury;
    const pistol = gunOf(gun).kind === "pistol" || gunOf(gun).kind === "heavyPistol";
    if (state.injury === "arm" && !pistol) add("Ruined arm", -arm.tenths);
    if (state.injury === "eye") add("One eye", -(metres > eye.past ? eye.far : eye.tenths));
  }
  const tenths = settle(parts.reduce((sum, p) => sum + p.tenths, 0));
  return {
    tenths,
    need: 11 - tenths,
    shield: shield.level,
    coverId: shield.coverId,
    metres: Math.round(metres),
    parts,
  };
}

const AIMED: Record<Way, string> = {
  body: "",
  head: "Going for the head",
  arm: "Going for the arm",
  leg: "Going for the leg",
  burst: "Trigger held down",
  pin: "Keeping their head down",
};

export function strikeOdds(striker: Fighter, target: Fighter): Odds | null {
  if (!striker.blade) return null;
  const tenths = settle(
    bladeOf(striker.blade).tenths +
      striker.skill -
      O.at -
      (striker.pinnedBy ? O.pinned : 0) -
      (striker.dazed ? O[striker.dazed] : 0) -
      (target.dodging ? O.dodging : 0),
  );
  return {
    tenths,
    need: 11 - tenths,
    shield: "none",
    coverId: null,
    metres: 2,
    parts: [{ label: "Blade", tenths }],
  };
}

/** `hard` is somebody making themselves hard to hurt: head down, or never quite there. */
export function gradeOf(roll: number, odds: Odds, hard: boolean): Grade {
  if (roll < odds.need) return roll >= odds.need - SKIRMISH.graze.short ? "graze" : "miss";
  const bites =
    odds.shield === "none" && !hard ? SKIRMISH.critical.openFrom : SKIRMISH.critical.from;
  return roll >= bites ? "critical" : "hit";
}

/** The least and most a gun does to somebody on an ordinary hit, armor taken off. */
export function damageRange(
  range: readonly [number, number],
  armor: number,
): readonly [number, number] {
  return [soak(range[0], armor), soak(range[1], armor)];
}
export const soak = (damage: number, armor: number) =>
  Math.max(1, damage - Math.min(armor, Math.floor(damage * SKIRMISH.armor.most)));

/** What a graded hit does, before armor. */
export function rollDamage(range: readonly [number, number], grade: Grade, rng: RNG) {
  if (grade === "miss") return 0;
  const rolled = range[0] + rollDie(range[1] - range[0] + 1, rng) - 1;
  const times =
    grade === "critical" ? SKIRMISH.critical.times : grade === "graze" ? SKIRMISH.graze.share : 1;
  return Math.max(1, Math.round(rolled * times));
}
