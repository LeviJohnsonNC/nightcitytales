/** Initiative, what being hurt costs, and how far somebody can move (CP:R pg. 165-186). */
import { d10, defaultRng } from "./dice";
import type { RNG } from "./types";
import type { WoundStateCode } from "./campaign";
import { TILE_METRES } from "./grid";

// ===========================================================================
// Initiative — REF + 1d10, acting from highest to lowest (CP:R pg. 165).
// ===========================================================================

export type InitiativeRoll = { roll: number; ref: number; total: number };

export function rollInitiative(ref: number, rng: RNG = defaultRng): InitiativeRoll {
  const roll = d10(rng);
  return { roll, ref, total: ref + roll };
}

export type InitiativeEntry<T> = { combatant: T; initiative: InitiativeRoll };

/**
 * Order combatants high-to-low by initiative total, breaking ties by REF and
 * then by original order (a stable house-rule tiebreak for equal-REF ties).
 */
export function orderByInitiative<T>(entries: InitiativeEntry<T>[]): InitiativeEntry<T>[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        b.entry.initiative.total - a.entry.initiative.total ||
        b.entry.initiative.ref - a.entry.initiative.ref ||
        a.index - b.index,
    )
    .map(({ entry }) => entry);
}

/** What a Critical Injury adds, past armor (CP:R pg. 187). */
export const CRITICAL_INJURY_BONUS_DAMAGE = 5;

// ===========================================================================
// Wound-state penalties (CP:R pg. 186). Seriously Wounded −2 to all Actions;
// Mortally Wounded −4 to all Actions and −6 MOVE (minimum 1). Use woundStateFor
// (engine/campaign.ts) to derive the state from current HP.
// ===========================================================================

export function woundActionPenalty(state: WoundStateCode): number {
  switch (state) {
    case "serious":
      return -2;
    case "mortal":
      return -4;
    default:
      return 0;
  }
}

/** MOVE penalty for the wound state; the −6 has a floor of MOVE 1, applied by the caller. */
export function woundMovePenalty(state: WoundStateCode): number {
  return state === "mortal" ? -6 : 0;
}

/**
 * Squares a Move Action covers (CP:R pg. 168): "a number of squares (if playing
 * on a grid) equal to their MOVE". The Mortally Wounded −6 floors at MOVE 1,
 * and it is a penalty to the STAT, so it is applied before the metre
 * conversion rather than after it.
 */
export function combatMoveSquares(move: number, wound: WoundStateCode): number {
  return move <= 0 ? 0 : Math.max(1, move + woundMovePenalty(wound));
}

/**
 * The same allowance in metres: "MOVE x 2 m/yds" off the grid, one 2 m square
 * on it. The engine measures in metres, so everything that spends movement
 * spends these.
 */
export function combatMoveAllowance(move: number, wound: WoundStateCode): number {
  return combatMoveSquares(move, wound) * TILE_METRES;
}
