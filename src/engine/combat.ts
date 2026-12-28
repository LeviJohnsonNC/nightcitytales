/** Initiative, and what being hurt costs (CP:R pg. 165-186). */
import { d10, defaultRng } from "./dice";
import type { RNG } from "./types";
import type { WoundStateCode } from "./campaign";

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
