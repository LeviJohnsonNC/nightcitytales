/** The inside of a place.
 *
 * Every location has one floor plan, worked out from its own key. The same place is
 * the same building on every visit, in every campaign and in a fight, and nothing is
 * stored. `placeRooms` puts that plan in words for the Game Master, read back off the
 * finished map, so it can only name what is really standing there. */
import data from "@/data/atlas/place-layouts.json";
import type { AuthoredScene } from "./authoredScene";
import { sceneRecipeForArena } from "./adventureScene";
import { composeIndoors } from "./indoorScene";
import { roomKey, roomKindSpec, type MadeUpRoom } from "./indoors";
import { composeOutdoors } from "./outdoorScene";
import {
  outdoorLook,
  readOwnGround,
  type FightGround,
  type GroundAt,
  type OutdoorHour,
  type OwnGround,
} from "./outdoors";
import { arenaForPlace } from "./places";
import { composeRoomPlan, composeScene } from "./sceneComposer";
import type { SceneZone } from "./sceneEnvironment";
import { roomPlanForArena } from "./roomPlans";

const DATA = data as {
  houseRule: boolean;
  note: string;
  ground: Record<string, string>;
  outside: Record<string, unknown>;
  told: string[];
  rooms: Record<string, Record<string, string>>;
  things: Record<string, string>;
};
export const PLACE_LAYOUTS_ARE_HOUSE_RULE: boolean = DATA.houseRule;
/** Places whose description their floor plan really agrees with. */
export const PLACES_WITH_ROOMS: readonly string[] = DATA.told;

export type PlaceRoom = { name: string; description: string };

/** FNV-1a. One number per place, for good. */
function seedOf(key: string): number {
  let n = 2166136261;
  for (const c of `place/${key}`) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}

const plans = new Map<string, AuthoredScene>();

/** What kind of building or ground a place is, off the map's own list. Outdoors with no
 * map of its own is the nearest street. */
const recipeOf = (key: string) => sceneRecipeForArena(arenaForPlace(key)) ?? "intersection";

const outside: Record<string, OwnGround> = Object.fromEntries(
  Object.entries(DATA.outside).map(([key, said]) => [key, readOwnGround(said)]),
);

/** The map's explicit outdoor setting, including any permanent shelter from daylight. */
export const placeOpenGround = (key: string): Readonly<OwnGround> | undefined => outside[key];

/** What a place itself is when it has no roof on it, or null when it is somewhere inside. */
export function ownGround(key: string): OwnGround["at"] | null {
  const own = outside[key];
  if (own) return own.at;
  if (roomPlanForArena(arenaForPlace(key))) return null;
  const recipe = recipeOf(key);
  return recipe === "alley"
    ? "alley"
    : recipe === "intersection" || recipe === "residential"
      ? "street"
      : null;
}

/** Which map a spot is on. The street outside a place that is a street is that place. */
export const spotOf = (key: string, at: GroundAt): GroundAt =>
  at === ownGround(key) ? "here" : at;

/** The map of a spot in or by a place: its rooms, or somewhere outside made to what was
 * said about it. The same spot is always the same ground. */
export function groundScene(
  key: string,
  said: FightGround = { at: "here", things: [] },
  hour: OutdoorHour = "night",
): AuthoredScene {
  const own = ownGround(key);
  const at = spotOf(key, said.at);
  if (at !== "here") return composeOutdoors(at, seedOf(`${key}/${at}`), said, hour);
  if (!own) return placeScene(key);
  const seed = seedOf(key);
  const as = outside[key];
  if (as) {
    // What its description says is there is always there. The night goes on top of that.
    const things = [...new Set([...as.things, ...said.things])];
    return composeOutdoors(own, seed, { ...as, ...said, things }, as.hour ?? hour, as.floor);
  }
  if (recipeOf(key) !== "residential") return composeOutdoors(own, seed, said, hour);
  const scene = composeScene("residential", seed);
  scene.layout.arena.environment!.outdoors = outdoorLook("street", said, hour, seed);
  return scene;
}

/** The map of a room the Game Master made up by a place. It belongs to that place and to its
 * own name, so it is the same room whenever they come back to it. */
export const madeUpScene = (key: string, room: MadeUpRoom): AuthoredScene =>
  composeIndoors(seedOf(`${key}/${roomKey(room.name)}`), room);

/** The map of a place, unpeopled. */
export function placeScene(key: string): AuthoredScene {
  const saved = plans.get(key);
  if (saved) return structuredClone(saved);
  const plan = roomPlanForArena(arenaForPlace(key));
  const scene = plan
    ? composeRoomPlan(plan, seedOf(key))
    : ownGround(key)
      ? groundScene(key)
      : composeScene(recipeOf(key), seedOf(key));
  plans.set(key, scene);
  return structuredClone(scene);
}

type RoomNames = Record<string, string>;
/** What the rooms of a kind of building are called, by the id the plan gives them. */
export const roomNames = (key: string): RoomNames => DATA.rooms[arenaForPlace(key)] ?? {};
/** The same, for a room no map has. */
export const madeUpNames = ({ kind }: Pick<MadeUpRoom, "kind">): RoomNames =>
  DATA.rooms[`${roomKindSpec(kind).plan}_interior`] ?? {};

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);

/** The rooms of a place, for whoever is describing it. Null where the plan is only the
 * nearest one we have, because then the written description knows better. */
export const placeRooms = (key: string): PlaceRoom[] | null =>
  DATA.told.includes(key) ? plannedRooms(key) : null;

/** The same whatever its description says, for somebody who has come to look the building over. */
export const plannedRooms = (key: string): PlaceRoom[] =>
  planInWords(placeScene(key), roomNames(key));

/** The same for a room the Game Master made up, which has no other description to disagree. */
export const madeUpRooms = (key: string, room: MadeUpRoom): PlaceRoom[] =>
  planInWords(madeUpScene(key, room), madeUpNames(room));

function planInWords(scene: AuthoredScene, names: RoomNames): PlaceRoom[] {
  const environment = scene.layout.arena.environment!;
  const rooms = environment.zones.filter((z: SceneZone) => names[z.id]);
  const doors = environment.interior?.connections ?? [];
  return [...new Set(rooms.map((z) => names[z.id]!))].map((name) => {
    const ids = rooms.filter((z) => names[z.id] === name).map((z) => z.id);
    const things = environment.clusters
      .filter((c) => ids.includes(c.zoneId))
      .map((c) => DATA.things[c.kind])
      .filter((thing): thing is string => !!thing);
    const ways = doors
      .filter((d) => ids.includes(d.from) !== ids.includes(d.to))
      .map((d) => (ids.includes(d.from) ? d.to : d.from));
    const beyond = [...new Set(ways.filter((to) => to !== "outside").map((to) => names[to]!))];
    // A bay's own doors are the ones an engine leaves by.
    const bay = rooms.some((z) => ids.includes(z.id) && z.kind === "workbay");
    const street = ways.includes("outside")
      ? ids.includes("reception")
        ? // A flat up the stairs has a door, and the street is not behind it.
          ` The ${environment.indoors ? "front" : "street"} door is here.`
        : bay
          ? " Its big doors open onto the street."
          : " There is a back door to the outside."
      : "";
    return {
      name,
      description: `${things.length ? capital(list([...new Set(things)])) : "Open floor"}. Opens onto ${list(beyond)}.${street}`,
    };
  });
}

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Which part of the plan somebody said they were in, by its id. Null when they named
 * nothing the plan has. */
export const roomAt = (key: string, where: string): string | null =>
  partAt(placeScene(key).layout.arena.environment!.zones, roomNames(key), where);

export function partAt(
  zones: readonly SceneZone[],
  names: RoomNames,
  where: string,
): string | null {
  const said = words(where);
  const known = Object.entries(names).map(([id, name]) => ({
    id,
    // "The bar" is said as "at the bar", "by the bar" and "the far end of the bar".
    parts: words(name).filter((w) => w !== "the"),
  }));
  const present = new Set(zones.map((z) => z.id));
  const named = known
    .filter(({ id, parts }) => present.has(id) && parts.every((w) => said.includes(w)))
    // The room they said first is the one they are in: "the bar, near the back room".
    .sort((a, b) => said.indexOf(a.parts[0]!) - said.indexOf(b.parts[0]!));
  return named[0]?.id ?? null;
}
