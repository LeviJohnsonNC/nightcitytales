/** Somebody the player knows, who comes along on one of the big jobs. `skirmish.json`'s `crew`
 * says who would, what they ask and what they are any good at. House rule. Pure. */
import climb from "@/data/rules/climb.json";
import data from "@/data/rules/skirmish.json";
import { SKIRMISH, type FriendRole } from "../skirmish/rules";
import type { FighterKind } from "../lifeFight";
import type { StoryMove } from "./storyMoves";

const C = data.crew;
export type Partner = { id: string; name: string };
/** Somebody who might be asked. `role` is what they are to the player: one of the six, or
 * "met" for anybody who came along since. */
export type Askable = Partner & { role: string; feels: number; good?: FriendRole | null };
export type Offer = Askable & { asks: number; as: FriendRole };

/** The same person is good at the same thing every time: what they were always good at, if the
 * player said, and otherwise what goes with who they are. */
export const hashed = (text: string) =>
  [...text].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export const goodAt = ({ id, role, good }: Pick<Askable, "id" | "role" | "good">): FriendRole =>
  good ??
  (((C.as as Record<string, string>)[role] ?? C.any[hashed(id) % C.any.length]) as FriendRole);
/** What that is on the card, and what they would be carrying. */
export const partnerDoes = (as: FriendRole): string => (C.does as Record<string, string>)[as] ?? "";
export const partnerKind = (as: FriendRole) => (C.kinds as Record<string, FighterKind>)[as]!;

/** Whoever would come, the ones who like the player best first. `band`: anybody with nothing
 * against them would, and for nothing (`with_the_band`). */
export function wouldCome(people: readonly Askable[], pays: number, band = false): Offer[] {
  return people
    .filter((p) => p.feels >= (band ? climb.cards.with_the_band.least : C.least))
    .map((p) => ({
      ...p,
      as: goodAt(p),
      asks: band || p.feels >= C.free ? 0 : Math.round((pays * C.share) / 10) * 10,
    }))
    .sort((a, b) => b.feels - a.feels || a.name.localeCompare(b.name))
    .slice(0, C.most);
}

/** Who is with them now, going by the job's own rows, or null. */
export function partnerIn(moves: readonly StoryMove[]): Partner | null {
  const last = moves.filter((m) => m.crew).at(-1)?.crew;
  return last && !last.gone ? { id: last.id, name: last.name } : null;
}
/** Whoever has been carried home from this one, and is not coming out again. */
export const spentOn = (moves: readonly StoryMove[]): string[] =>
  moves.flatMap((m) => (m.crew?.gone ? [m.crew.id] : []));
export const MATE_ACTIONS: number = SKIRMISH.mates.actions;
