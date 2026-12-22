/** A room the Game Master made up: somebody's flat, a cellar with a card game in it.
 *
 * No map has it. The Game Master names it and says which words off these closed lists come
 * nearest to what it described. The game remembers them, and if a fight starts there builds
 * the map from them (`indoorScene.ts`), which the board paints. The words are
 * life-rooms.json, a house rule. Pure, and the ledger reads it, so it may not import a map. */
import data from "@/data/rules/life-rooms.json";
import { listed } from "./lifeFight";

const keysOf = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as [K, ...K[]];

export type RoomKind = keyof typeof data.kinds;
export const ROOM_KINDS = keysOf<RoomKind>(data.kinds);
export type RoomLight = keyof typeof data.light;
export const ROOM_LIGHTS = keysOf<RoomLight>(data.light);
export type RoomWalls = keyof typeof data.walls;
export const ROOM_WALLS = keysOf<RoomWalls>(data.walls);
export type RoomColor = keyof typeof data.color;
export const ROOM_COLORS = keysOf<RoomColor>(data.color);
export type RoomState = keyof typeof data.state;
export const ROOM_STATES = keysOf<RoomState>(data.state);
export type RoomThing = keyof typeof data.things;
export const ROOM_THINGS = keysOf<RoomThing>(data.things);
export const ROOMS_ARE_HOUSE_RULE: boolean = data.houseRule;
export const ROOM_THINGS_MOST: number = data.mostThings;
const NAME_MOST = 60;

/** The lists in words, for the prompt: "flat: a flat with a hallway, a living room…". */
export const roomMeanings = (list: "light" | "walls" | "color" | "state"): string =>
  Object.entries(data[list])
    .map(([key, means]) => (key === means ? key : `${key}: ${means}`))
    .join(list === "color" ? ", " : ". ");
export const roomKindMeanings = (): string =>
  Object.entries(data.kinds)
    .map(([key, { means }]) => `${key}: ${means}`)
    .join(". ");
export const roomThingMeanings = (): string =>
  Object.entries(data.things)
    .map(([key, { means }]) => `${key} (${means})`)
    .join(", ");

/** Everything a made-up room could be, for the city's usual prices to be read off. */
export const ROOM_PRICE_TAGS: readonly string[] = [
  ...new Set(Object.values(data.kinds).flatMap((kind) => kind.prices)),
];
/** The floor plan a kind of room is played on, and whose everyday prices are paid there. */
export const roomKindSpec = (kind: RoomKind): { plan: string; main: string; prices: string[] } =>
  data.kinds[kind];
/** What it is made of on the map, and what a plan may already have that does for it. */
export const roomThingSpec = (
  thing: RoomThing,
): { label: string; cluster: string; same: string[] } => data.things[thing];

/** One room, as the Game Master has it. What it did not say is left out. */
export type MadeUpRoom = {
  name: string;
  kind: RoomKind;
  light?: RoomLight;
  walls?: RoomWalls;
  color?: RoomColor;
  state?: RoomState;
  things: RoomThing[];
};

/** How an indoor map is painted, saved with the map. */
export type RoomLook = {
  kind: RoomKind;
  light: RoomLight;
  walls: RoomWalls;
  color: RoomColor;
  state: RoomState;
};

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.find((k) => k === value);

/** What somebody said about a room, holding on to only what the lists know. */
export function readRoom(value: unknown): MadeUpRoom | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const d = value as Record<string, unknown>;
  const name = typeof d["name"] === "string" ? d["name"].trim().slice(0, NAME_MOST) : "";
  const kind = oneOf(ROOM_KINDS, d["kind"]);
  if (!roomKey(name) || !kind) return null;
  const light = oneOf(ROOM_LIGHTS, d["light"]);
  const walls = oneOf(ROOM_WALLS, d["walls"]);
  const color = oneOf(ROOM_COLORS, d["color"]);
  const state = oneOf(ROOM_STATES, d["state"]);
  const things = Array.isArray(d["things"])
    ? [...new Set(d["things"].flatMap((t) => oneOf(ROOM_THINGS, t) ?? []))]
    : [];
  return {
    name,
    kind,
    ...(light && { light }),
    ...(walls && { walls }),
    ...(color && { color }),
    ...(state && { state }),
    things: things.slice(0, ROOM_THINGS_MOST),
  };
}

const words = (text: string): string[] =>
  (
    text
      .toLowerCase()
      .replace(/[’']s?\b/g, "")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).filter((w) => !["the", "a", "an"].includes(w));
/** Which room a name means: "The noodle counter" is "noodle counter". */
export const roomKey = (name: string): string => words(name).join(" ");

/** Whether somebody saying where they are has named this room. */
export function isRoomNamed(name: string, where: string): boolean {
  const said = words(where);
  const parts = words(name);
  return parts.length > 0 && parts.every((w) => said.includes(w));
}

/** A room they have been in before, as it was, under whatever light there is now. What has
 * turned up since goes in beside what was there. */
export function sameRoom(now: MadeUpRoom, before: MadeUpRoom | null | undefined): MadeUpRoom {
  if (!before) return now;
  const { name, kind, walls = now.walls, color = now.color, state = now.state } = before;
  const light = now.light ?? before.light;
  const things = [...new Set([...before.things, ...now.things])].slice(0, ROOM_THINGS_MOST);
  return {
    name,
    kind,
    ...(light && { light }),
    ...(walls && { walls }),
    ...(color && { color }),
    ...(state && { state }),
    things,
  };
}

/** What a room was like, for somebody describing it again. */
export function roomLine({ name, kind, light, walls, color, state, things }: MadeUpRoom): string {
  const looks = [
    walls && `${color ? `${color} ` : ""}${data.walls[walls]}`,
    !walls && color && `mostly ${color}`,
    light && data.light[light],
    state && data.state[state],
  ].filter(Boolean);
  const has = things.map((t) => data.things[t].label);
  return `${name}: ${[data.kinds[kind].means, ...looks, ...(has.length ? [`with ${listed(has)}`] : [])].join("; ")}`;
}

/** The whole look of a room, with whatever nobody said filled in. */
export function roomLook(said: Omit<MadeUpRoom, "name" | "things">, seed: number): RoomLook {
  const { usual } = data;
  const pick = <T>(list: readonly T[], turn: number): T => list[Math.floor(turn) % list.length]!;
  const usually: Partial<Record<RoomKind | "otherwise", string[]>> = usual.walls;
  const walls =
    said.walls ?? (pick(usually[said.kind] ?? usual.walls.otherwise, seed % 9973) as RoomWalls);
  return {
    kind: said.kind,
    light: said.light ?? (usual.light as RoomLight),
    walls,
    color: said.color ?? (pick(usual.color[walls], (seed >>> 8) % 9973) as RoomColor),
    state: said.state ?? (usual.state as RoomState),
  };
}

/** A saved look, or an error: a map is never repaired by guessing. */
export function readRoomLook(value: unknown): RoomLook {
  const d = (value ?? {}) as Record<string, unknown>;
  const need = <T extends string>(list: readonly T[], key: string): T => {
    const found = oneOf(list, d[key]);
    if (!found) throw new Error("Invalid saved scene composition.");
    return found;
  };
  return {
    kind: need(ROOM_KINDS, "kind"),
    light: need(ROOM_LIGHTS, "light"),
    walls: need(ROOM_WALLS, "walls"),
    color: need(ROOM_COLORS, "color"),
    state: need(ROOM_STATES, "state"),
  };
}
