/** What a shot is worth before it is taken. The same function shows the chance and rolls
 * it, so what the player is told is what the die is held to. */
import { metresBetween } from "../battlefield";
import { rollDie } from "../dice";
import { centreOf, type Tile } from "../grid";
import type { RNG } from "../types";
import { smoked } from "./clouds";
import { groundOf, sees, shieldFrom, type Ground } from "./ground";
import {
  bladeOf,
  gunOf,
  oneHanded,
  roundOf,
  SKIRMISH,
  wayOf,
  waysOf,
  type GunId,
  type Way,
} from "./rules";
import { inGun } from "./rounds";
import type { Fighter, Grade, Odds, ShieldLevel, Skirmish } from "./types";
import { flies, kindOfFoe } from "./who";

const O = SKIRMISH.odds;
export const metresOf = (a: Tile, b: Tile) => metresBetween(centreOf(a), centreOf(b));
export const beside = (a: Tile, b: Tile) =>
  Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) === 1;
/** Whether a gun has any business being fired that far. */
export const hitsAt = (gun: GunId, from: Tile, to: Tile) =>
  gunOf(gun).bands.some(([far]) => metresOf(from, to) <= far);
const settle = (tenths: number) => Math.max(O.least, Math.min(10, tenths));

const HELD = Math.cos((SKIRMISH.tricks.shield.degrees * Math.PI) / 180);
/** Whether somebody has a shield up between them and there. Not while they are reeling, or
 * short of an arm to hold it with. */
export function behindShield(who: Fighter, from: Tile, at: Tile = who.tile): boolean {
  if (!who.facing || who.staggered || who.trouble === "dropped") return false;
  return !kindOfFoe(who)?.tank && turnedTo(who, from, at) >= HELD;
}
/** How nearly somebody is facing somewhere: 1 is straight at it, -1 has their back to it. */
function turnedTo({ facing }: Fighter, from: Tile, at: Tile): number {
  const to = { col: from.col - at.col, row: from.row - at.row };
  const long = Math.hypot(to.col, to.row) * Math.hypot(facing!.col, facing!.row);
  return long ? (to.col * facing!.col + to.row * facing!.row) / long : 1;
}
const ROUND = Math.cos((SKIRMISH.tricks.tank.degrees * Math.PI) / 180);
/** Whether what somebody has on their back is showing from there. */
export const tankShows = (who: Fighter, from: Tile) =>
  !!who.facing && !!kindOfFoe(who)?.tank && turnedTo(who, from, who.tile) <= ROUND;
/** The ways a gun can be used on somebody: a machine has no head to go for, and a shield
 * leaves nothing showing but the legs. */
export const waysAt = (gun: GunId, target: Fighter, from: Tile): readonly Way[] =>
  [
    ...waysOf(gun),
    ...(tankShows(target, from) && !gunOf(gun).does ? (["tank"] as const) : []),
  ].filter((how) =>
    flies(target)
      ? how !== "head" && how !== "arm" && how !== "leg"
      : how === "leg" || !behindShield(target, from),
  );
/** Nothing on the floor hides anything in the air, and what is in the air sees over it. */
function shieldOf(
  ground: Ground,
  [target, at]: readonly [Fighter, Tile],
  [shooter, from]: readonly [Fighter, Tile],
): { level: ShieldLevel; coverId: string | null } {
  if (flies(target)) return { level: "none", coverId: null };
  const shield = shieldFrom(ground, at, from);
  if (!flies(shooter) || shield.level === "none") return shield;
  return shield.level === "full" ? { ...shield, level: "half" } : { level: "none", coverId: null };
}

/** The chance of hitting somebody with a gun, or null when it cannot be done from there. */
export function shotOdds(
  state: Pick<
    Skirmish,
    "arena" | "cover" | "clouds" | "shots" | "lit" | "moved" | "injury" | "numb"
  >,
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
  const skill = shooter.aims?.[shooter.guns.indexOf(gun)] ?? shooter.skill;
  const ground = groundOf(state.arena, state.cover);
  const from = as.from ?? shooter.tile;
  const at = as.at ?? target.tile;
  if (!sees(ground, from, at)) return null;
  const metres = metresOf(from, at);
  const band = gunOf(gun).bands.find(([far]) => metres <= far);
  if (!band) return null;
  const { rails, stream, fast } = gunOf(gun);
  if (stream) return sure("Nobody ducks fire", metres);
  if (as.how === "tank" && !tankShows(target, from)) return null;
  const blocked = !rails && behindShield(target, from, at);
  if (blocked && as.how !== "leg") return null;
  const you = shooter.id === "you";
  const lit = state.lit > 0 && shooter.side === "you" && target.side === "them";
  const shield =
    lit || rails
      ? ({ level: "none", coverId: null } as const)
      : shieldOf(ground, [target, at], [shooter, from]);
  const parts = [{ label: you ? "Your aim" : "Their aim", tenths: O.base + skill - O.at }];
  /** What a round that can turn a corner would get back. */
  let dodged = 0;
  const add = (label: string, tenths: number, findable = false) => {
    if (tenths) parts.push({ label, tenths });
    if (findable) dodged -= tenths;
  };
  add(band[1] > 0 ? "Close" : "Long range for this gun", band[1]);
  if (shooter.marks === target.id) add("Lined up", O.marked);
  if (flies(target)) add("Small and quick", -O.small, true);
  if (shield.level !== "none")
    add(shield.level === "half" ? "Half cover" : "Full cover", -O[shield.level], true);
  else if (!rails) add(lit ? "Lit up from above" : "Nothing in the way", O.open);
  if (smoked(state, from, at)) add("Smoke", -SKIRMISH.grenades.smoke, true);
  if (target.hunkered && shield.level !== "none") add("Head down", -O.hunkered, true);
  if (target.dodging) add("Moving like that", -O.dodging, true);
  const index = shooter.guns.indexOf(gun);
  const { finds = 0 } = index < 0 ? {} : roundOf(inGun(shooter, index));
  add("Finds its own way", Math.min(finds, dodged));
  if (shooter.pinnedBy) add("Pinned down", -O.pinned);
  if (shooter.dazed) add(shooter.dazed === "blind" ? "Blind" : "Ears ringing", -O[shooter.dazed]);
  if (as.reaction) add("Snap shot", -O.reaction);
  if (as.volley) add("All of them at once", -SKIRMISH.roleMoves.solo.tenths);
  if (as.how) add(AIMED[as.how], -wayOf(as.how).tenths);
  if (blocked) add("Under the shield", -O.under);
  if (you) {
    if (state.shots > 0 && !fast && !as.reaction && !as.volley) add("Second shot", -O.again);
    if (state.moved && gunOf(gun).steady) add("Not settled", -O.unsteady);
    const { arm, eye } = SKIRMISH.injury;
    if (state.injury === "arm" && !oneHanded(gun) && !state.numb) add("Ruined arm", -arm.tenths);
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

const sure = (label: string, metres: number): Odds => ({
  tenths: 10,
  need: 1,
  shield: "none",
  coverId: null,
  metres: Math.round(metres),
  parts: [{ label, tenths: 10 }],
});

const AIMED: Record<Way, string> = {
  body: "",
  head: "Going for the head",
  arm: "Going for the arm",
  leg: "Going for the leg",
  burst: "Trigger held down",
  pin: "Keeping their head down",
  tank: "Going for the tank",
};

export function strikeOdds(striker: Fighter, target: Fighter): Odds | null {
  if (!striker.blade) return null;
  const tenths = settle(
    bladeOf(striker.blade).tenths +
      (striker.hand ?? striker.skill) -
      O.at -
      (target.hunkered ? O.hunkered : 0) -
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
