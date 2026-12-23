/**
 * The walk-ons standing at the character's feet, asked of one function by both
 * halves of a Life turn: the context says who they are before the narrator
 * writes, and the apply step resolves the faces it tags against the same
 * answer. They share a seed (`campaign:location`) so they cannot disagree.
 */
import { shopsAt } from "@/engine";
import { acquaintanceOf } from "@/features/campaign/people";
import { deadHere, keeperOf, type Dead } from "@/features/campaign/theDead";
import {
  alsoHereLines,
  ambientPeople,
  ambientSubjectsAt,
  type AmbientPerson,
} from "@/features/cast/ambientPeople";
import { flavorArt } from "@/features/cast/flavorArt";
import type { CampaignNpc } from "@/lib/backend";

export type AlsoHere = {
  /** Also the seed `resolveWalkOns` is given, so a face is never re-picked on a later render. */
  seed: string;
  people: AmbientPerson[];
  subjects: string[];
  lines: string[];
};

/** The face a contact had when the player met them, if they were one of the walk-ons there. */
export function faceOfContact(campaignId: string, npc: CampaignNpc): string | undefined {
  const was = acquaintanceOf(npc)?.was;
  const one = was && alsoHereAt(campaignId, was.at).people.find((p) => p.subject === was.who);
  return one && flavorArt(one.subject, one.gender, one.face)?.faceSrc;
}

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
