/**
 * A character's ten STATs, by hand or by dice.
 *
 * By hand is the book's Complete Package: a pool of points, and it starts already spent in
 * the shape the character's work asks for, so nobody has to do sums to go on. By dice is the
 * book's Edgerunner method: a d10 for each STAT on the Role's own table. Two of them can be
 * thrown again, and the better throw is kept, so nobody has to regret one.
 *
 * What is kept is the faces, not the results. A face means something else on another Role's
 * table, so a change of Role reads the same throw again and never gives a new one.
 *
 * Pure. The number of rerolls is a house rule (`chargen-house-rules.json`).
 */
import rules from "@/data/rules/chargen-house-rules.json";
import { CREATION_METHODS, findSkillByName, getStatTemplateRow, STAT_ORDER } from "./rulesData";
import { getStatTemplateRows } from "./rulesData";
import type { RollResult } from "./rollLog";
import { rollEdgerunnerStat } from "./statGeneration";
import type { RNG, StatBlock, StatKey } from "./types";

export const TEN_DICE_REROLLS: number = rules.tenDiceRerolls;
const { statPoints: POINTS, statMin: MIN, statMax: MAX } = CREATION_METHODS.completePackage;
export const STAT_POINTS: number = POINTS;

/** Every face thrown for each STAT, in the order it was thrown. */
export type TenDice = Record<StatKey, number[]>;
export type StatThrow = { stat: StatKey; result: RollResult };

export function throwTenDice(roleId: string, rng: RNG): { dice: TenDice; rolls: StatThrow[] } {
  const dice = {} as TenDice;
  const rolls = STAT_ORDER.map((stat) => {
    const { row, roll } = rollEdgerunnerStat(roleId, stat, rng);
    dice[stat] = [row];
    return { stat, result: roll };
  });
  return { dice, rolls };
}

/** What one STAT came to: the best of its throws, on this Role's table. */
export const statThrown = (roleId: string, stat: StatKey, faces: readonly number[]): number =>
  Math.max(...faces.map((face) => getStatTemplateRow(roleId, face)[stat]));

export const statsThrown = (roleId: string, dice: TenDice): StatBlock =>
  Object.fromEntries(
    STAT_ORDER.map((stat) => [stat, statThrown(roleId, stat, dice[stat])]),
  ) as StatBlock;

export const tenDiceLeft = (dice: TenDice): number =>
  Math.max(0, TEN_DICE_REROLLS - STAT_ORDER.reduce((n, s) => n + dice[s].length - 1, 0));

/** Throw one of them again, or null when there is nothing left to throw it with. */
export function throwAgain(
  roleId: string,
  dice: TenDice,
  stat: StatKey,
  rng: RNG,
): { dice: TenDice; roll: StatThrow } | null {
  if (tenDiceLeft(dice) === 0) return null;
  const { row, roll } = rollEdgerunnerStat(roleId, stat, rng);
  return { dice: { ...dice, [stat]: [...dice[stat], row] }, roll: { stat, result: roll } };
}

/** Saved dice, if they are dice anybody could have thrown. */
export function readTenDice(raw: unknown): TenDice | null {
  if (!raw || typeof raw !== "object") return null;
  const dice = raw as Partial<TenDice>;
  const thrown = STAT_ORDER.every(
    (stat) =>
      Array.isArray(dice[stat]) &&
      dice[stat].length > 0 &&
      dice[stat].every((face) => Number.isInteger(face) && face >= 1 && face <= 10),
  );
  const again = STAT_ORDER.reduce((n, stat) => n + (dice[stat]?.length ?? 1) - 1, 0);
  return thrown && again <= TEN_DICE_REROLLS ? (dice as TenDice) : null;
}

/**
 * The points, already handed out the way this kind of work asks for: the Role's own average,
 * leaning on whatever governs the Skills this way leads with, and spent to the last one.
 */
export function suggestedStats(roleId: string, focus: readonly string[]): StatBlock {
  const rows = Object.values(getStatTemplateRows(roleId));
  const held = (n: number) => Math.min(MAX, Math.max(MIN, n));
  const usual = Object.fromEntries(
    STAT_ORDER.map((stat) => [stat, rows.reduce((sum, row) => sum + row[stat]!, 0) / rows.length]),
  ) as StatBlock;
  const leans = [
    ...new Set(focus.map((name) => findSkillByName(name)?.stat).filter((s) => s !== undefined)),
  ] as StatKey[];
  const out = Object.fromEntries(
    STAT_ORDER.map((stat) => [
      stat,
      held(Math.round(usual[stat]) + (leans.includes(stat) ? 1 : 0)),
    ]),
  ) as StatBlock;
  const spent = () => STAT_ORDER.reduce((sum, stat) => sum + out[stat], 0);
  // Whatever is furthest over what the Role usually has gives first, and what it leans on last.
  const by = (score: (stat: StatKey) => number, can: (stat: StatKey) => boolean) =>
    STAT_ORDER.filter(can).reduce((a, b) => (score(b) > score(a) ? b : a));
  const lean = (stat: StatKey) => (leans.includes(stat) ? 1 : 0);
  while (spent() > POINTS)
    out[
      by(
        (s) => out[s] - usual[s] - 3 * lean(s),
        (s) => out[s] > MIN,
      )
    ] -= 1;
  while (spent() < POINTS)
    out[
      by(
        (s) => usual[s] - out[s] + 3 * lean(s),
        (s) => out[s] < MAX,
      )
    ] += 1;
  return out;
}
