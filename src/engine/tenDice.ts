/**
 * A character's ten STATs, by hand or by dice.
 *
 * By hand is the book's Complete Package: a pool of points, and it starts already spent in
 * the shape the character's work asks for, so nobody has to do sums to go on. By dice is the
 * book's Edgerunner method: a d10 for each STAT on the Role's own table, thrown one at a time
 * or all together. Two of them can be thrown again, and the new throw stands, better or worse.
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

/** Every face thrown for each STAT, in the order it was thrown. Empty until it has been. */
export type TenDice = Record<StatKey, number[]>;
export type StatThrow = { stat: StatKey; result: RollResult };

export const NOT_THROWN = Object.fromEntries(
  STAT_ORDER.map((stat) => [stat, []]),
) as unknown as TenDice;
/** The ones nobody has thrown yet. */
export const toThrow = (dice: TenDice): StatKey[] =>
  STAT_ORDER.filter((stat) => !dice[stat].length);

/** Throw one, or everything there is still to throw. Nothing already thrown is touched. */
export function throwTenDice(
  roleId: string,
  rng: RNG,
  before: TenDice = NOT_THROWN,
  only: StatKey | null = null,
): { dice: TenDice; rolls: StatThrow[] } {
  const dice = { ...before };
  const rolls = toThrow(before)
    .filter((stat) => !only || stat === only)
    .map((stat) => {
      const { row, roll } = rollEdgerunnerStat(roleId, stat, rng);
      dice[stat] = [row];
      return { stat, result: roll };
    });
  return { dice, rolls };
}

/** What a STAT came to: the last face thrown for it, on this Role's table. */
export const statThrown = (roleId: string, stat: StatKey, faces: readonly number[]): number =>
  getStatTemplateRow(roleId, faces.at(-1)!)[stat];

/** The ones that have been thrown, as the numbers they came to. */
export const statsThrown = (roleId: string, dice: TenDice): Partial<StatBlock> =>
  Object.fromEntries(
    STAT_ORDER.filter((stat) => dice[stat].length).map((stat) => [
      stat,
      statThrown(roleId, stat, dice[stat]),
    ]),
  );

/**
 * Dice from when the better of two throws was kept. A number somebody already has is theirs, so
 * the face it came from is put last, which is the one that is read now.
 */
export const asTheyStood = (roleId: string, dice: TenDice, stats: Partial<StatBlock>): TenDice =>
  Object.fromEntries(
    STAT_ORDER.map((stat) => {
      const faces = dice[stat];
      if (faces.length < 2 || statThrown(roleId, stat, faces) === stats[stat]) return [stat, faces];
      const at = faces.findIndex((face) => statThrown(roleId, stat, [face]) === stats[stat]);
      return [stat, at < 0 ? faces : [...faces.filter((_, i) => i !== at), faces[at]!]];
    }),
  ) as TenDice;

export const tenDiceLeft = (dice: TenDice): number =>
  Math.max(
    0,
    TEN_DICE_REROLLS - STAT_ORDER.reduce((n, s) => n + Math.max(0, dice[s].length - 1), 0),
  );

/** Throw one of them again, or null when it was never thrown or there are no rerolls left. */
export function throwAgain(
  roleId: string,
  dice: TenDice,
  stat: StatKey,
  rng: RNG,
): { dice: TenDice; roll: StatThrow } | null {
  if (tenDiceLeft(dice) === 0 || !dice[stat].length) return null;
  const { row, roll } = rollEdgerunnerStat(roleId, stat, rng);
  return { dice: { ...dice, [stat]: [...dice[stat], row] }, roll: { stat, result: roll } };
}

/** Saved dice, if they are dice anybody could have thrown. */
export function readTenDice(raw: unknown): TenDice | null {
  if (!raw || typeof raw !== "object") return null;
  const dice = { ...NOT_THROWN, ...(raw as Partial<TenDice>) };
  const real = STAT_ORDER.every(
    (stat) =>
      Array.isArray(dice[stat]) &&
      dice[stat].every((face) => Number.isInteger(face) && face >= 1 && face <= 10),
  );
  if (!real || toThrow(dice).length === STAT_ORDER.length) return null;
  const again = STAT_ORDER.reduce((n, stat) => n + Math.max(0, dice[stat].length - 1), 0);
  return again <= TEN_DICE_REROLLS ? dice : null;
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
