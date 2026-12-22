/** The rooms, people and counters written by hand for a few atlas places.
 *
 * SERVER ONLY: what a person knows stays with the Game Master (`features/life/gm`).
 * Everywhere else makes do with the city's staff, prices and floor plans. */
import data from "@/data/atlas/venue-profiles.json";
import { getPlace } from "./geography";
import { PLACE_ACTION_TEMPLATES } from "./placeActions";
import { getSkill } from "./rulesData";

export type VenueArea = {
  id: string;
  name: string;
  description: string;
  details: string[];
  exits: string[];
};

export type VenuePerson = {
  id: string;
  name: string;
  role: string;
  area: string;
  appearance: string;
  voice: string;
  motive: string;
  knowledge: string[];
  likes: string[];
  dislikes: string[];
  /** STAT and Skill Level when somebody leans on them, by printed Skill. */
  resists: Record<string, [stat: number, level: number]>;
};

export type VenueItem = { id: string; name: string; price: number; server: string };

export type VenueProfile = {
  location: string;
  start: string;
  areas: VenueArea[];
  people: VenuePerson[];
  menu: VenueItem[];
};

type Raw = Omit<VenueProfile, "people" | "menu"> & {
  people: (Omit<VenuePerson, "resists"> & { resists: Partial<Record<string, number[]>> })[];
  menu: (Omit<VenueItem, "price"> & { priceFrom: string })[];
};

/** Validate cross-references before a room, server or menu id can reach a save. */
export function readVenueProfile(profile: Raw): VenueProfile {
  const { location, start, areas, people } = profile;
  if (getPlace(location)?.key !== location) throw new Error(`Unknown venue location ${location}`);

  const ids = new Set<string>();
  for (const { id } of [...areas, ...people, ...profile.menu]) {
    if (!/^[a-z][a-z0-9_]*$/.test(id) || ids.has(id))
      throw new Error(`${location} has an invalid or duplicate id ${id}`);
    ids.add(id);
  }

  const rooms = new Map(areas.map((room) => [room.id, room]));
  const reached = new Set([start]);
  for (const id of reached) {
    const room = rooms.get(id);
    if (!room) throw new Error(`${location} has no room ${id}`);
    for (const next of room.exits) {
      if (next === id || !rooms.get(next)?.exits.includes(id))
        throw new Error(`${location} has an invalid exit from ${id} to ${next}`);
      reached.add(next);
    }
  }
  if (reached.size !== rooms.size) throw new Error(`${location} has unreachable rooms`);

  return {
    location,
    start,
    areas,
    people: people.map((person) => {
      if (!rooms.has(person.area)) throw new Error(`${location} has no room for ${person.id}`);
      const resists: VenuePerson["resists"] = {};
      for (const [skill, pair] of Object.entries(person.resists)) {
        getSkill(skill);
        const [stat, level] = pair ?? [];
        if (![stat, level].every((n) => Number.isSafeInteger(n) && n! >= 0 && n! <= 10))
          throw new Error(`Bad ${skill} numbers for ${person.id} at ${location}`);
        resists[skill] = [stat!, level!];
      }
      return { ...person, resists };
    }),
    // Borrow a unit price only. Running the place action as well would charge twice.
    menu: profile.menu.map(({ priceFrom, ...item }) => {
      if (!people.some((p) => p.id === item.server && p.area === start))
        throw new Error(`${location} has no server at the counter for ${item.id}`);
      const price = PLACE_ACTION_TEMPLATES.find((action) => action.key === priceFrom)?.cost;
      if (!["drink", "eat_cheap"].includes(priceFrom) || !price || !Number.isSafeInteger(price))
        throw new Error(`${location} has an invalid price source for ${item.id}`);
      return { ...item, price };
    }),
  };
}

const venues = new Map(
  data.venues.map((profile) => [profile.location, readVenueProfile(profile as Raw)]),
);

export const venueProfile = (location: string): VenueProfile | null => venues.get(location) ?? null;
