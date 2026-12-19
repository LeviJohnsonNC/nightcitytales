/**
 * Private venue profiles. Use hasEveningVenue in the browser and import
 * these types with import type. A person's knowledge stays with the server.
 */
import data from "@/data/atlas/evenings.json";
import { getPlace } from "./geography";
import { PLACE_ACTION_TEMPLATES } from "./placeActions";

export type EveningArea = {
  id: string;
  name: string;
  description: string;
  exits: string[];
  details: string[];
  private: boolean;
};

export type EveningPerson = {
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
};

export type EveningItem = {
  id: string;
  name: string;
  price: number;
  server: string;
  description: string;
};

export type EveningVenue = {
  location: string;
  name: string;
  opening: string;
  start: string;
  areas: EveningArea[];
  people: EveningPerson[];
  menu: EveningItem[];
};

type Profile = (typeof data.venues)[number];

/** Validate cross-references before a room, server or menu id can reach a save. */
export function readEveningVenue(profile: Profile): EveningVenue {
  const { location, start, areas, people, opening } = profile;
  const place = getPlace(location);
  if (place?.key !== location) throw new Error(`Unknown evening location ${location}`);

  const ids = new Set<string>();
  for (const { id } of [...areas, ...people, ...profile.menu]) {
    if (!/^[a-z][a-z0-9_]*$/.test(id) || ids.has(id)) {
      throw new Error(`${location} has an invalid or duplicate id ${id}`);
    }
    ids.add(id);
  }

  const rooms = new Map(areas.map((room) => [room.id, room]));
  const reached = new Set([start]);
  for (const id of reached) {
    const room = rooms.get(id);
    if (!room) throw new Error(`${location} has no room ${id}`);
    for (const next of room.exits) {
      if (next === id || !rooms.get(next)?.exits.includes(id)) {
        throw new Error(`${location} has an invalid exit from ${id} to ${next}`);
      }
      reached.add(next);
    }
  }
  if (reached.size !== rooms.size) throw new Error(`${location} has unreachable rooms`);
  for (const person of people) {
    if (!rooms.has(person.area)) throw new Error(`${location} has no room for ${person.id}`);
  }

  // Borrow a unit price only. Running the place action as well would charge
  // twice and advance the clock independently of the evening turn.
  const menu = profile.menu.map(({ priceFrom, ...item }) => {
    if (!people.some((p) => p.id === item.server && p.area === start)) {
      throw new Error(`${location} has no server at the counter for ${item.id}`);
    }
    const price = PLACE_ACTION_TEMPLATES.find((action) => action.key === priceFrom)?.cost;
    if (
      (priceFrom !== "drink" && priceFrom !== "eat_cheap") ||
      price == null ||
      !Number.isSafeInteger(price) ||
      price <= 0
    ) {
      throw new Error(`${location} has an invalid price source for ${item.id}`);
    }
    return { ...item, price };
  });
  return { location, name: place.name, opening, start, areas, people, menu };
}

const venues = new Map(data.venues.map((profile) => [profile.location, readEveningVenue(profile)]));

/** Only authored locations offer an evening, irrespective of their citywide tags. */
export function eveningVenue(location: string): EveningVenue | null {
  return venues.get(location) ?? null;
}
