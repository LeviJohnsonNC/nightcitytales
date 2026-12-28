/**
 * Whole outfits, for a character being made.
 *
 * The book sells clothes by the piece. Creation offers each of its ten styles as one
 * outfit of four pieces, priced here from the catalog and never typed: whatever the
 * clothing budget covers is simply theirs, a Role whose work dresses them has theirs
 * paid for, and past that it comes out of the money for gear, or cannot be had yet.
 *
 * In play an outfit belongs in two or three kinds of place. Talking to people there, being
 * dressed for the room is worth something, by name. Anywhere else it is worth nothing, and
 * where it stands out somebody may well say so. House rule (`outfits.json`).
 */
import data from "@/data/rules/outfits.json";
import { COMPLETE_PACKAGE_BUDGETS, FASHION_STYLES, fashionItemId, getFashion } from "./catalog";
import { isCombatZone, resolvePosition } from "./geography";
import { tagsOf } from "./places";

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

/** Kinds of place in the player's words, and the tags each one means. */
type Kinds = Partial<Record<string, string[]>>;
const listed = (kinds: Kinds) => Object.keys(kinds).join(", ");

const NAMES = new Map(FASHION_STYLES.map((s) => [s.id, s.name]));
const BY_RIGHT = data.byRight as Record<string, string[]>;
const FIRST = data.first as Record<string, string>;

export const OUTFITS: Outfit[] = data.outfits.map(({ id, fits, out }) => ({
  id,
  name: NAMES.get(id) ?? id,
  fits: listed(fits),
  out: listed(out),
}));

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

/** How they look standing where they are: right for it, out of place, or neither. */
export function dressedAt(outfit: string | null, location: string): "fits" | "out" | null {
  const worn = data.outfits.find((o) => o.id === outfit);
  const at = resolvePosition(location);
  if (!worn || !at) return null;
  const here: string[] = at.placeKey ? tagsOf(at.placeKey) : [];
  if (isCombatZone(at.districtKey)) here.push("combat_zone");
  const among = (kinds: Kinds) =>
    Object.values(kinds).some((t) => t?.some((x) => here.includes(x)));
  return among(worn.fits) ? "fits" : among(worn.out) ? "out" : null;
}

/** What being dressed for the room adds to a check made by talking to somebody in it. */
export const dressedFor = (
  outfit: string | null,
  location: string,
  skillId: string,
): { label: string; value: number }[] =>
  data.room.skills.includes(skillId) && dressedAt(outfit, location) === "fits"
    ? [{ label: data.room.label, value: data.room.worth }]
    : [];
