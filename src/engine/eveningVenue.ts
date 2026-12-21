/**
 * Private venue profiles. Use hasEveningVenue in the browser and import
 * these types with import type. A person's knowledge stays with the server.
 */
import data from "@/data/atlas/evenings.json";
import { getPlace } from "./geography";
import { PLACE_ACTION_TEMPLATES } from "./placeActions";

export type EveningCue = {
  id: string;
  subject: string;
  sense: "sight" | "sound";
  evidence: string;
  // Optional narrow report, keyed to an event in this checked cue.
  // The reader sees the topic only. The excerpt must be in the evidence.
  report?: { topic: string; excerpt: string };
  person?: string;
  // A sightline or a sound carrying across rooms is independent of the exits.
  from?: string[];
  survey?: boolean;
};

export type EveningProp = {
  id: string;
  name: string;
  owner: string;
  kind: "paper" | "labels" | "token" | "instrument";
  available: "yes" | "no" | "possible";
  known?: string[];
  /** Visible on close inspection only. Never part of a speaker's menu. */
  closeUp?: string;
};

export type EveningArea = {
  containers?: { id: string; name: string; open: boolean }[];
  cues?: EveningCue[];
  props?: EveningProp[];
  id: string;
  name: string;
  description: string;
  exits: string[];
  details: string[];
  private: boolean;
};

export type EveningPerson = {
  joining?: string;
  canSee?: boolean;
  canHear?: boolean;
  hearsQuiet?: boolean;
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
  units?: number;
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

// JSON imports widen strings. Narrow the alternatives before any live use.
type RawCue = Omit<EveningCue, "sense"> & { sense: string };
type RawProp = Omit<EveningProp, "kind" | "available"> & { kind: string; available: string };
type RawArea = Omit<EveningArea, "cues" | "props"> & { cues?: RawCue[]; props?: RawProp[] };
type Profile = Omit<(typeof data.venues)[number], "areas" | "people" | "menu"> & {
  areas: RawArea[];
  people: EveningPerson[];
  menu: (Omit<EveningItem, "price"> & { priceFrom: string })[];
};

/** Validate cross-references before a room, server or menu id can reach a save. */
export function readEveningVenue(profile: Profile): EveningVenue {
  const { location, start, areas: raw, people, opening } = profile;
  const place = getPlace(location);
  if (place?.key !== location) throw new Error(`Unknown evening location ${location}`);

  const ids = new Set<string>();
  for (const { id } of [
    ...raw,
    ...people,
    ...profile.menu,
    ...raw.flatMap((a) => [...(a.cues ?? []), ...(a.props ?? []), ...(a.containers ?? [])]),
  ]) {
    if (!/^[a-z][a-z0-9_]*$/.test(id) || ids.has(id)) {
      throw new Error(`${location} has an invalid or duplicate id ${id}`);
    }
    ids.add(id);
  }

  const rooms = new Map(raw.map((room) => [room.id, room]));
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

  const areas = raw.map(({ cues = [], props = [], ...room }): EveningArea => {
    if (room.containers?.some((c) => !c.name.trim() || typeof c.open !== "boolean"))
      throw Error(`Invalid container in ${room.id}`);
    const inRoom = (id: string) => people.some((p) => p.id === id && p.area === room.id);
    return {
      ...room,
      cues: cues.map((cue): EveningCue => {
        const { sense, from = [] } = cue;
        if (
          (sense !== "sight" && sense !== "sound") ||
          (cue.survey && sense !== "sight") ||
          !cue.evidence.trim() ||
          !cue.subject.trim() ||
          (cue.report &&
            (cue.survey ||
              !cue.report.topic.trim() ||
              !cue.report.excerpt.trim() ||
              !cue.evidence.includes(cue.report.excerpt))) ||
          (cue.person !== undefined && !inRoom(cue.person)) ||
          from.some((id) => !rooms.has(id) || id === room.id)
        )
          throw Error(`${location} has an invalid cue ${cue.id}`);
        return { ...cue, sense };
      }),
      props: props.map((prop): EveningProp => {
        const { kind, available } = prop;
        if (
          (kind !== "paper" && kind !== "labels" && kind !== "token" && kind !== "instrument") ||
          (available !== "yes" && available !== "no" && available !== "possible") ||
          !inRoom(prop.owner) ||
          !prop.name.trim() ||
          (prop.closeUp !== undefined && !prop.closeUp.trim()) ||
          prop.known?.some((name) => !name.trim())
        )
          throw Error(`${location} has an invalid prop ${prop.id}`);
        return { ...prop, kind, available };
      }),
    };
  });

  // Borrow a unit price only. Running the place action as well would charge
  // twice and advance the clock independently of the evening turn.
  const menu = profile.menu.map(({ priceFrom, ...item }) => {
    if (item.units !== undefined && (!Number.isSafeInteger(item.units) || item.units < 1))
      throw Error(`Invalid pack size for ${item.id}`);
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
