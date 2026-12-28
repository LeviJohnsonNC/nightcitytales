/**
 * Whole outfits, for a character being made.
 *
 * The book sells clothes by the piece. Creation offers each of its ten styles as one
 * outfit of four pieces, priced here from the catalog and never typed: whatever the
 * clothing budget covers is simply theirs, a Role whose work dresses them has theirs
 * paid for, and past that it comes out of the money for gear, or cannot be had yet.
 *
 * House rule (`outfits.json`). What an outfit does in play is not decided here.
 */
import data from "@/data/rules/outfits.json";
import { COMPLETE_PACKAGE_BUDGETS, FASHION_STYLES, fashionItemId, getFashion } from "./catalog";

export type Outfit = {
  /** A fashion style from the catalog. */
  id: string;
  name: string;
  /** Where it belongs, and where it draws a look. Words, for the player. */
  fits: string;
  out: string;
};

/** What wearing one costs a new character. */
export type OutfitTerms =
  | { kind: "yours" }
  | { kind: "paid" }
  | { kind: "purse"; costs: number }
  | { kind: "locked"; costs: number };

const NAMES = new Map(FASHION_STYLES.map((s) => [s.id, s.name]));
const BY_RIGHT = data.byRight as Record<string, string[]>;
const FIRST = data.first as Record<string, string>;

export const OUTFITS: Outfit[] = data.outfits.map((o) => ({ ...o, name: NAMES.get(o.id) ?? o.id }));

export const outfitOf = (id: string | null | undefined): Outfit | null =>
  OUTFITS.find((o) => o.id === id) ?? null;

/** The catalog pieces an outfit is made of. */
export const outfitPieces = (id: string): string[] =>
  data.pieces.map((slot) => fashionItemId(id, slot));

export const outfitPrice = (id: string): number =>
  outfitPieces(id).reduce((sum, piece) => sum + getFashion(piece).cost, 0);

export function outfitTerms(id: string, roleId: string | null): OutfitTerms {
  const costs = outfitPrice(id);
  if (costs <= COMPLETE_PACKAGE_BUDGETS.fashionEurobucks) return { kind: "yours" };
  if (roleId && BY_RIGHT[id]?.includes(roleId)) return { kind: "paid" };
  return costs <= COMPLETE_PACKAGE_BUDGETS.gearEurobucks
    ? { kind: "purse", costs }
    : { kind: "locked", costs };
}

/** What a Role has on when it stands up. Always something it can afford. */
export const firstOutfit = (roleId: string | null): string =>
  (roleId && FIRST[roleId]) || OUTFITS[0]!.id;
