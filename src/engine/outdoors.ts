/** What the spot a fight broke out in was like, when it broke out outside.
 *
 * The Game Master describes an alley or a street the way it likes, and says which words
 * off these closed lists come nearest. The game builds the map from them
 * (`outdoorScene.ts`), and the board paints it. The words are life-outdoors.json, a house
 * rule. Pure, and the ledger reads it, so it may not import a map. */
import data from "@/data/rules/life-outdoors.json";
import { partOfDay } from "./clock";

const keysOf = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as [K, ...K[]];

export type GroundAt = keyof typeof data.ground;
export const GROUNDS = keysOf<GroundAt>(data.ground);
/** Somewhere outside with a plan of its own (`openGround.ts`). */
export type OpenGround = Exclude<GroundAt, "here" | "alley" | "street">;
export type OutdoorFloor = (typeof OUTDOOR_FLOORS)[number];
export const OUTDOOR_FLOORS = ["grass", "dirt", "concrete", "paving", "planks", "asphalt"] as const;
export type OutdoorLight = keyof typeof data.light;
export const OUTDOOR_LIGHTS = keysOf<OutdoorLight>(data.light);
export type OutdoorWalls = keyof typeof data.walls;
export const OUTDOOR_WALLS = keysOf<OutdoorWalls>(data.walls);
export type OutdoorState = keyof typeof data.state;
export const OUTDOOR_STATES = keysOf<OutdoorState>(data.state);
export type OutdoorWeather = keyof typeof data.weather;
export const OUTDOOR_WEATHERS = keysOf<OutdoorWeather>(data.weather);
export type OutdoorHour = keyof typeof data.hour;
export const OUTDOOR_HOURS = keysOf<OutdoorHour>(data.hour);
export type OutdoorThing = keyof typeof data.things;
export const OUTDOOR_THINGS = keysOf<OutdoorThing>(data.things);
export const OUTDOORS_ARE_HOUSE_RULE: boolean = data.houseRule;
export const THINGS_MOST: number = data.mostThings;
export const COVER_USUAL: number = data.usual.cover;
export const PLAIN_THINGS = data.usual.plain as OutdoorThing[];
/** What each kind of open ground is topped up with, and to how many pieces of cover. */
export const USUAL_GROUNDS = data.usual.grounds as unknown as Record<
  OpenGround,
  { cover: number; plain: OutdoorThing[] }
>;

/** The lists in words, for the prompt: "alley: the alley, yard or loading dock…". */
export const outdoorMeanings = (list: "ground" | "light" | "walls" | "state" | "weather"): string =>
  Object.entries(data[list])
    .map(([key, means]) => `${key}: ${means}`)
    .join(". ");
export const thingMeanings = (): string =>
  Object.entries(data.things)
    .map(([key, { means }]) => `${key} (${means})`)
    .join(", ");

/** What it is made of on the map. A heap of bags is only something to look at. */
export const thingSpec = (
  thing: OutdoorThing,
): { label: string; prop?: string; art?: string[]; faces?: boolean } => data.things[thing];

/** The things a few words name: "crouched at the open cabinet". */
export const thingsIn = (words: string): OutdoorThing[] => {
  const said = words.toLowerCase().match(/[a-z]+/g) ?? [];
  return OUTDOOR_THINGS.filter((id) =>
    data.things[id].called.some((name) => said.some((w) => w === name || w === `${name}s`)),
  );
};

const listed = (names: readonly string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Whether there is daylight at this minute of the day. */
export const hourAt = (minute: number): OutdoorHour =>
  ["morning", "afternoon"].includes(partOfDay(minute)) ? "day" : "night";

/** What the board calls it: the Game Master's own few words for a spot outside, because
 * "the alley, three blocks from Air" is not the alley by Air. "The alley" is, and so is
 * anywhere that does not sound like the open air: a fight that spilled out of a kitchen. */
const OPEN_AIR =
  /\b(alley|street|road|lane|yard|lot|dock|docks|pier|quay|wharf|waterfront|corner|block|blocks|outside|behind|pavement|sidewalk|curb|kerb|crossing|gutter|steps|back door|loading bay|underpass|bridge|park|garden|gardens|plaza|cemetery|market|stalls|camp|tents|containers|roof|rooftop|junkyard)\b/i;
/** What to call a kind of ground by a place, when nobody called it anything. */
const BY: Record<Exclude<GroundAt, "here">, string> = {
  alley: "Alley by",
  street: "Street outside",
  park: "Park by",
  market: "Market by",
  camp: "Camp by",
  containers: "Container homes by",
  waterfront: "Waterfront by",
  rooftop: "Roof of",
  lot: "Lot by",
};
export function groundName(place: string, at: GroundAt, where = ""): string {
  if (at === "here") return place;
  const said = where.trim().replace(/[.\s]+$/, "");
  if (said.length <= 60 && said.split(/\s+/).length > 3 && OPEN_AIR.test(said))
    return said.replace(/^./u, (c) => c.toUpperCase());
  return `${BY[at]} ${place}`;
}

/** Where a fight is, and what the Game Master said it was like there. Anything it did not
 * say is left out, and the game decides. */
export type FightGround = {
  at: GroundAt;
  light?: OutdoorLight;
  walls?: OutdoorWalls;
  state?: OutdoorState;
  weather?: OutdoorWeather;
  things: OutdoorThing[];
};

/** How an outdoor map is painted, saved with the map. */
export type OutdoorLook = {
  ground: Exclude<GroundAt, "here">;
  light: OutdoorLight;
  walls: OutdoorWalls;
  state: OutdoorState;
  weather: OutdoorWeather;
  hour: OutdoorHour;
  /** What it is laid with, when that is not what such ground usually is. */
  floor?: OutdoorFloor;
};

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.find((k) => k === value);

/** What somebody said about a spot, holding on to only what the lists know. */
export function readGround(value: unknown): FightGround | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const d = value as Record<string, unknown>;
  const at = oneOf(GROUNDS, d["at"]);
  if (!at) return null;
  const light = oneOf(OUTDOOR_LIGHTS, d["light"]);
  const walls = oneOf(OUTDOOR_WALLS, d["walls"]);
  const state = oneOf(OUTDOOR_STATES, d["state"]);
  const weather = oneOf(OUTDOOR_WEATHERS, d["weather"]);
  const things = Array.isArray(d["things"])
    ? [...new Set(d["things"].flatMap((t) => oneOf(OUTDOOR_THINGS, t) ?? []))]
    : [];
  return {
    at,
    ...(light && { light }),
    ...(walls && { walls }),
    ...(state && { state }),
    ...(weather && { weather }),
    things: things.slice(0, THINGS_MOST),
  };
}

/** What a place with no roof on it is like, by its own description. */
export type OwnGround = FightGround & {
  at: Exclude<GroundAt, "here">;
  floor?: OutdoorFloor;
  /** For somewhere the sun never gets to. */
  hour?: OutdoorHour;
};
export function readOwnGround(value: unknown): OwnGround {
  const ground = readGround(value);
  if (!ground || ground.at === "here") throw new Error("A place outside needs a kind of ground.");
  const d = value as Record<string, unknown>;
  const floor = oneOf(OUTDOOR_FLOORS, d["floor"]);
  const hour = oneOf(OUTDOOR_HOURS, d["hour"]);
  return { ...ground, at: ground.at, ...(floor && { floor }), ...(hour && { hour }) };
}

/** What a spot was like, for somebody describing it again. "" when nothing was ever said. */
export function groundLine({ at, walls, state, things }: FightGround): string {
  const looks = [walls && data.walls[walls], state && data.state[state]].filter(Boolean);
  const has = things.map((t) => data.things[t].label);
  if (!looks.length && !has.length) return "";
  return `${data.ground[at]}: ${[...looks, ...(has.length ? [`with ${listed(has)}`] : [])].join(", ")}`;
}

/** Somewhere they have fought before, as it was, under whatever light and weather there is
 * now. What has turned up since goes in beside what was there. */
export function sameSpot(now: FightGround, before: FightGround | null): FightGround {
  if (!before) return now;
  const things = [...new Set([...before.things, ...now.things])].slice(0, THINGS_MOST);
  const { walls = now.walls, state = now.state } = before;
  return { ...now, ...(walls && { walls }), ...(state && { state }), things };
}

const OUTSIDE = GROUNDS.filter((g): g is OutdoorLook["ground"] => g !== "here");
/** A saved look, or an error: a map is never repaired by guessing. */
export function readOutdoorLook(value: unknown): OutdoorLook {
  const d = (value ?? {}) as Record<string, unknown>;
  const need = <T extends string>(list: readonly T[], key: string): T => {
    const found = oneOf(list, d[key]);
    if (!found) throw new Error("Invalid saved scene composition.");
    return found;
  };
  const floor = d["floor"] === undefined ? undefined : need(OUTDOOR_FLOORS, "floor");
  return {
    ground: need(OUTSIDE, "ground"),
    light: need(OUTDOOR_LIGHTS, "light"),
    walls: need(OUTDOOR_WALLS, "walls"),
    state: need(OUTDOOR_STATES, "state"),
    weather: need(OUTDOOR_WEATHERS, "weather"),
    hour: need(OUTDOOR_HOURS, "hour"),
    ...(floor && { floor }),
  };
}

/** The whole look of a spot, with whatever nobody said filled in. */
export function outdoorLook(
  ground: OutdoorLook["ground"],
  said: Partial<FightGround>,
  hour: OutdoorHour,
  seed: number,
  floor?: OutdoorFloor,
): OutdoorLook {
  const { usual } = data;
  // Smooth corporate panels are for somebody who said so.
  const plain = OUTDOOR_WALLS.filter((w) => w !== "panel");
  return {
    ground,
    light: said.light ?? (usual.light as OutdoorLight),
    walls: said.walls ?? plain[seed % plain.length]!,
    state: said.state ?? (usual.state as OutdoorState),
    weather: said.weather ?? (usual.weather as OutdoorWeather),
    hour,
    ...(floor && { floor }),
  };
}

/** Where a spot is, after "smashed" or "standing": what comes before the full stop. */
export const OUT_THERE: Readonly<Record<GroundAt, string>> = {
  here: "",
  alley: "out in the alley",
  street: "out in the street",
  park: "out in the park",
  market: "out among the stalls",
  camp: "out in the camp",
  containers: "out among the containers",
  waterfront: "down at the water",
  rooftop: "up on the roof",
  lot: "out in the lot",
};

const ALLEY =
  /\b(?:alley(?:way)?|back lot|loading (?:dock|bay)|(?:out|round|around) (?:the )?back)\b/i;
const STREET =
  /\b(?:(?:on|in|into|across|out on) the (?:street|pavement|sidewalk|road|kerb|curb)|parking lot|car park)\b|^(?:just |right )?outside\b/i;

const OPEN: [OpenGround, RegExp][] = [
  [
    "rooftop",
    /\b(?:up |out )?on (?:the |a |its )?(?:roof|rooftop)\b(?! (?:garden|bar|terrace))|^(?:the |a )?(?:roof|rooftop)(?=$|[,.]| (?:by|near|above|over|of)\b)/i,
  ],
  ["waterfront", /\b(?:on|at|down at|along) the (?:docks?|pier|quay|wharf|waterfront|jetty)\b/i],
  ["park", /\bin the (?:park|gardens?|plaza|cemetery|graveyard)\b/i],
  ["market", /\b(?:in|among|between) the (?:open[- ]air market|street market|market stalls)\b/i],
  ["containers", /\b(?:among|between) the containers\b/i],
  ["lot", /\b(?:junkyard|scrapyard|parking lot|car park)\b/i],
];
/** Where somebody's own words put them, when those words are plain about being outside.
 * Only a second opinion on "here": "behind the bar" and "by the street door" are indoors. */
export const groundIn = (where: string): GroundAt =>
  OPEN.find(([, said]) => said.test(where))?.[0] ??
  (ALLEY.test(where) ? "alley" : STREET.test(where) ? "street" : "here");
