/**
 * The walk-ons standing at the character's feet, asked of one function by both
 * halves of a Life turn: the context says who they are before the narrator
 * writes, and the apply step resolves the faces it tags against the same
 * answer. They share a seed (`campaign:location`) so they cannot disagree.
 */
import { shopsAt } from "@/engine";
import { deadHere, keeperOf, type Dead } from "@/features/campaign/theDead";
import {
  alsoHereLines,
  ambientPeople,
  ambientSubjectsAt,
  type AmbientPerson,
} from "@/features/cast/ambientPeople";

export type AlsoHere = {
  /** Also the seed `resolveWalkOns` is given, so a face is never re-picked on a later render. */
  seed: string;
  people: AmbientPerson[];
  subjects: string[];
  lines: string[];
};

export function alsoHereAt(
  campaignId: string,
  locationKey: string,
  /** Names the character has learned here (`knownWalkOnNames`), told to the narrator with each line. */
  known?: ReadonlyMap<string, string>,
  /** Whoever has died here. The keeper’s counter gets somebody else behind it. */
  dead: readonly Dead[] = [],
): AlsoHere {
  const seed = `${campaignId}:${locationKey}`;
  // A named keeper already staffs the counter; a second clerk would be invented.
  const hasKeeper = shopsAt(locationKey).some((shop) => keeperOf(shop, dead));
  const gone = new Set(deadHere(dead, locationKey).map((d) => d.id));
  const people = ambientPeople(locationKey, seed, hasKeeper).filter((p) => !gone.has(p.subject));
  return {
    seed,
    people,
    subjects: ambientSubjectsAt(locationKey, seed, hasKeeper).filter((s) => !gone.has(s)),
    lines: alsoHereLines(people, known),
  };
}
