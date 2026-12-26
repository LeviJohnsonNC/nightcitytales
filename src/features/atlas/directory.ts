import { DISTRICTS, getPlace, resolvePosition, type District } from "@/engine/geography";
import { CLINIC_PLACE } from "@/engine/neighborhood";
import { tagsOf } from "@/engine/places";
import { SILENCING_FLAGS, startingState, type PlaceState } from "@/engine/placeState";
import { shopsAt } from "@/engine/vendors";
import type { RouteStart } from "@/engine/mapTravel";
import type { PlaceSignal } from "@/engine/placeSignals";
import { atAddress, type Point } from "./scene/camera";
import { isHere, quoteAddress, type Picker } from "./itinerary";

export const needs = {
  ammo: "Ammo",
  armor: "Armor",
  repair: "Repairs",
  chrome: "Cyberware",
  fun: "Nightlife",
  lodging: "Lodging",
  food: "Food",
  medical: "Medical",
};
export type Need = keyof typeof needs;
const aliases: Record<Need, string> = {
  ammo: "ammo ammunition rounds bullets",
  armor: "armor armour armorer armoured",
  repair: "repairs repair fix workshop mechanic",
  chrome: "cyberware chrome implants ripperdoc",
  fun: "entertainment nightlife fun music",
  lodging: "accommodation accommodations lodging housing sleep room",
  food: "food eat dinner meal",
  medical: "medical health treatment",
};

export type DirectoryContext = {
  home?: string | undefined;
  practice?: string[] | undefined;
  knownPlaces?: string[] | undefined;
  signals?: PlaceSignal[] | undefined;
  clinicOpen?: boolean | undefined;
  states?: Record<string, PlaceState> | undefined;
};

export function isClosed(key: string, states: DirectoryContext["states"]) {
  const state = states?.[key] ?? startingState(key);
  return SILENCING_FLAGS.some((flag) => state.flags.includes(flag));
}

export function normalize(value: string) {
  return value
    .toLocaleLowerCase("en")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export type Entry = {
  key: string;
  name: string;
  district: District;
  isDistrict: boolean;
  point: Point;
  known: boolean;
  home: boolean;
  practice: boolean;
  clinic: boolean;
  closed: boolean;
  signal: PlaceSignal | undefined;
  services: Need[];
  keywords: string;
};

function servicesAt(key: string, practice: boolean, clinic: boolean, home: boolean) {
  const tags = tagsOf(key);
  const has = (...ids: string[]) => ids.some((t) => tags.includes(t));
  const deals = shopsAt(key).flatMap((v) => v.deals);
  const services: Need[] = [];
  if (deals.includes("ammunition")) services.push("ammo");
  if (deals.includes("armor")) services.push("armor");
  if (has("repair", "garage")) services.push("repair");
  if (practice || has("ripperdoc")) services.push("chrome");
  if (has("club", "bar", "stadium", "leisure")) services.push("fun");
  if (
    home ||
    has("housing", "container_housing", "corp_housing", "luxury_housing", "hotel", "flophouse")
  )
    services.push("lodging");
  if (has("food", "restaurant")) services.push("food");
  if (clinic || has("clinic", "hospital")) services.push("medical");
  return services;
}

/** Public facts and permitted signals only. Don't index every character's
 * current haunt or expose private ledger history as citywide search results. */
export function directory(context: DirectoryContext) {
  const known = new Set<string>();
  for (const raw of context.knownPlaces ?? []) {
    const at = resolvePosition(raw);
    if (at) {
      known.add(at.districtKey);
      if (at.placeKey) known.add(at.placeKey);
    }
  }
  const all = new Map<string, Entry>();
  for (const district of DISTRICTS) {
    for (const place of [district, ...district.locations]) {
      const { key, name, code } = place;
      const isDistrict = place === district;
      const home = key === context.home,
        practice = context.practice?.includes(key) ?? false;
      const clinic = key === CLINIC_PLACE && !!context.clinicOpen;
      const signal = context.signals?.find(
        (s) => s.placeKey === key || (isDistrict && s.districtKey === key),
      );
      const closed = !isDistrict && isClosed(key, context.states);
      const services = isDistrict
        ? home
          ? ["lodging" as const]
          : []
        : servicesAt(key, practice, clinic, home);
      const keywords = normalize(
        [
          name,
          code,
          district.name,
          home ? "my home apartment" : "",
          practice ? "my ripperdoc install" : "",
          clinic ? "Stackside Clinic" : "",
          ...services.map((s) => aliases[s]),
          ...(isDistrict ? [] : tagsOf(key)),
        ].join(" "),
      );
      all.set(key, {
        key,
        name,
        isDistrict,
        district,
        point: atAddress(key)!,
        known: known.has(key),
        home,
        practice,
        clinic,
        closed,
        signal,
        services,
        keywords,
      });
    }
  }
  return all;
}

export type Search = { query: string; need: Need | null; district?: string | undefined };
export function searchDirectory(
  entries: Entry[],
  search: Search,
  layerTerms?: ReadonlyMap<string, string>,
) {
  const words = normalize(search.query).split(" ").filter(Boolean);
  return entries.filter((entry) => {
    if (search.district && entry.district.key !== search.district) return false;
    if (search.need && (!entry.services.includes(search.need) || entry.closed)) return false;
    const extra = layerTerms?.get(entry.key);
    if (layerTerms && extra === undefined) return false;
    return words.every(
      (word) => entry.key === word || entry.keywords.includes(word) || extra?.includes(word),
    );
  });
}

export function directoryTimes(entries: Map<string, Entry>, start: RouteStart, picker: Picker) {
  const matches = [];
  for (const entry of entries.values()) {
    const quote = quoteAddress(start, picker, entry.key);
    const here = picker.insert === null && isHere(start.from, entry.key) && !picker.stops.length;
    if (picker.insert !== null && !quote) continue;
    if (start.by && (!quote ? !here : (quote.margin ?? 0) < 0)) continue;
    matches.push({ entry, minutes: quote?.minutes ?? (here ? 0 : null) });
  }
  return matches.sort(
    (a, b) =>
      (a.minutes ?? Infinity) - (b.minutes ?? Infinity) || a.entry.name.localeCompare(b.entry.name),
  );
}
export type Match = ReturnType<typeof directoryTimes>[number];

/** All prices, insertion rules and time limits came from directoryTimes.
 * Rotate through unseen addresses first. No hidden score or extra signals. */
export function discoveryOptions(matches: Match[], from: string, stops: Picker["stops"]) {
  const block = new Set(stops.map((s) => s.key));
  return matches.filter(
    ({ entry, minutes }) =>
      !entry.isDistrict &&
      !entry.closed &&
      !entry.home &&
      !isHere(from, entry.key) &&
      !block.has(entry.key) &&
      minutes !== null,
  );
}
export function suggest(
  matches: Match[],
  from: string,
  random: () => number = Math.random,
  seen: readonly string[] = [],
) {
  const eligible = discoveryOptions(matches, from, []);
  const fresh = eligible.filter((m) => !seen.includes(m.entry.key));
  // On wrap, do not give the same address twice in succession.
  const pool = fresh.length
    ? fresh
    : eligible.filter((m) => eligible.length === 1 || m.entry.key !== seen.at(-1));
  const unvisited = pool.filter((m) => !m.entry.known);
  const options = unvisited.length ? unvisited : pool;
  return options[Math.floor(random() * options.length)]?.entry;
}

export function stopName(key: string) {
  return getPlace(key)?.name ?? DISTRICTS.find((d) => d.key === key)?.name ?? key;
}
