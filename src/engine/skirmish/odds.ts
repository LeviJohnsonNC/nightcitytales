/** What a shot is worth before it is taken. The same function shows the chance and rolls
 * it, so what the player is told is what the die is held to. */
import { metresBetween } from "../battlefield";
import { rollDie } from "../dice";
import { centreOf, type Tile } from "../grid";
import type { RNG } from "../types";
import { groundOf, sees, shieldFrom } from "./ground";
import { bladeOf, gunOf, SKIRMISH, type GunId } from "./rules";
import type { Fighter, Grade, Odds, Skirmish } from "./types";

const O = SKIRMISH.odds;
export const metresOf = (a: Tile, b: Tile) => metresBetween(centreOf(a), centreOf(b));
export const beside = (a: Tile, b: Tile) =>
  Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) === 1;
const settle = (tenths: number) => Math.max(O.least, Math.min(10, tenths));

/** The chance of hitting somebody with a gun, or null when it cannot be done from there. */
export function shotOdds(
  state: Pick<Skirmish, "arena" | "cover" | "shots">,
  shooter: Fighter,
  target: Fighter,
  as: { from?: Tile; gun?: GunId; reaction?: boolean; at?: Tile } = {},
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
  const shield = shieldFrom(ground, at, from);
  const parts = [{ label: "Your aim", tenths: O.base + shooter.skill - O.at }];
  const add = (label: string, tenths: number) => {
    if (tenths) parts.push({ label, tenths });
  };
  add(band[1] > 0 ? "Close" : "Long range for this gun", band[1]);
  if (shield.level === "none") add("Nothing in the way", O.open);
  else add(shield.level === "half" ? "Half cover" : "Full cover", -O[shield.level]);
  if (target.hunkered && shield.level !== "none") add("Head down", -O.hunkered);
  if (shooter.pinnedBy) add("Pinned down", -O.pinned);
  if (as.reaction) add("Snap shot", -O.reaction);
  if (shooter.side === "you" && state.shots > 0 && !as.reaction) add("Second shot", -O.again);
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

export function strikeOdds(striker: Fighter): Odds | null {
  if (!striker.blade) return null;
  const tenths = settle(
    bladeOf(striker.blade).tenths + striker.skill - O.at - (striker.pinnedBy ? O.pinned : 0),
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

export function gradeOf(roll: number, odds: Odds, hunkered: boolean): Grade {
  if (roll < odds.need) return roll >= odds.need - SKIRMISH.graze.short ? "graze" : "miss";
  const bites =
    odds.shield === "none" && !hunkered ? SKIRMISH.critical.openFrom : SKIRMISH.critical.from;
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

/** What a graded hit does, before and after armor. */
export function rollDamage(range: readonly [number, number], grade: Grade, rng: RNG) {
  if (grade === "miss") return 0;
  const rolled = range[0] + rollDie(range[1] - range[0] + 1, rng) - 1;
  const times =
    grade === "critical" ? SKIRMISH.critical.times : grade === "graze" ? SKIRMISH.graze.share : 1;
  return Math.max(1, Math.round(rolled * times));
}
