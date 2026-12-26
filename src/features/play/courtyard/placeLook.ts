/** What the inside of a named place is finished in: its walls, floors, furniture and
 * lamps. Presentation only, decided when the board is drawn from where the fight is.
 * The saved map keeps its rooms, cover and doors, and a place with no look of its own
 * is painted in the ordinary nightclub finish. */
import type { Arena } from "@/engine";
import { sceneRecipeForArena } from "@/engine/adventureScene";
import { arenaForPlace } from "@/engine/places";
import { PLAN_RECIPE, roomPlanForArena } from "@/engine/roomPlans";
import data from "@/data/atlas/place-looks.json";
import { madeUpLook } from "./madeUpLook";
import { WALL_HANGINGS } from "./wallHangings";

export const WALL_FINISHES = [
  "block",
  "brick",
  "concrete",
  "drape",
  "hull",
  "logs",
  "mirror",
  "panel",
  "plaster",
  "plates",
  "shoji",
  "smooth",
  "stone",
  "tile",
  "timber",
] as const;
export const WALL_DECOR = [
  ...WALL_HANGINGS,
  "arches",
  "backlit",
  "banners",
  "chains",
  "chalk",
  "cues",
  "gilt",
  "hooks",
  "horns",
  "mirrors",
  "moon",
  "murals",
  "neon",
  "notices",
  "pictures",
  "plants",
  "portholes",
  "posters",
  "prints",
  "screens",
  "shelf",
  "shields",
  "shutter",
  "tanks",
  "vents",
] as const;
export const FLOOR_FINISHES = [
  "boards",
  "carpet",
  "check",
  "concrete",
  "flags",
  "lit",
  "marble",
  "mosaic",
  "plate",
  "rink",
  "tatami",
  "tile",
] as const;
export const TABLE_FINISHES = [
  "brass",
  "cloth",
  "felt",
  "glass",
  "goldcloth",
  "lacquer",
  "parts",
  "redcloth",
  "steel",
  "stone",
  "wood",
] as const;
export const COUNTER_FINISHES = [
  "case",
  "glass",
  "painted",
  "plate",
  "steel",
  "stone",
  "tile",
  "timber",
] as const;
export const LAMPS = [
  "brasslamp",
  "bulb",
  "caged",
  "chandelier",
  "glasslamp",
  "lantern",
  "pendant",
  "ring",
  "strip",
  "tube",
] as const;
export const SIGNATURES = ["bear", "masks"] as const;
/** What is on the shelves, in the cases and on the rails. */
export const GOODS = [
  "books",
  "bottles",
  "boxes",
  "clothes",
  "files",
  "food",
  "guns",
  "medicine",
  "parts",
  "plants",
  "pledges",
] as const;
/** What stands on a plinth. */
export const EXHIBITS = ["chrome", "mannequin", "sculpture", "vase"] as const;

export type Hex = `#${string}`;
export type FloorFinish = {
  finish: (typeof FLOOR_FINISHES)[number];
  color: Hex;
  /** The other colour of a check, a border, a mosaic or a vein. */
  second?: Hex;
};
export type FloorPart = "main" | "lounge" | "back" | "dance" | "stage" | "work";
export type PlaceLook = {
  name: string;
  /** What in the place's description and painting this was read from. */
  why: string;
  walls: {
    finish: (typeof WALL_FINISHES)[number];
    color: Hex;
    lower: Hex;
    trim: Hex;
    decor: (typeof WALL_DECOR)[number][];
  };
  floor: { main: FloorFinish; lounge: FloorFinish } & Partial<Record<FloorPart, FloorFinish>>;
  /** Laid in the middle of the seating. */
  rug?: Hex;
  wood: Hex;
  metal: Hex;
  seat: Hex;
  table: (typeof TABLE_FINISHES)[number];
  counter: (typeof COUNTER_FINISHES)[number];
  stools: boolean;
  bottles: [Hex, Hex];
  lamp: (typeof LAMPS)[number];
  /** The colour of the room's lamps, of its doors' lamps, and of the night behind both. */
  light: Hex;
  /** The lamps of the rooms where the work is done, where they are not the front's. */
  workLight?: Hex;
  door: Hex;
  ambient: Hex;
  /** Light the counter gives off itself. */
  glow?: Hex;
  /** A club's two stage colours. */
  stage?: [Hex, Hex];
  /** What it sells, files or keeps on its shelves. */
  goods?: (typeof GOODS)[number];
  exhibit?: (typeof EXHIBITS)[number];
  /** Blankets, bedcovers and the cloth on an altar. */
  linen?: Hex;
  /** The thing this place is remembered for, painted for it alone. */
  signature?: (typeof SIGNATURES)[number];
};

const DATA = data as unknown as { houseRule: boolean; places: Record<string, PlaceLook> };
export const PLACE_LOOKS_ARE_HOUSE_RULE = DATA.houseRule;
export const PLACE_LOOKS: Readonly<Record<string, PlaceLook>> = DATA.places;

/** The two showcase rooms have their own surfaces, lighting and far walls. */
export function usesRoomFinish(look: PlaceLook | undefined): look is PlaceLook {
  return !!look && look !== PLACE_LOOKS["c2"] && look !== PLACE_LOOKS["d4"];
}

/** Where a saved fight is, as its own origin records it. */
export function fightPlace(origin: unknown): string | null {
  const key = (origin as { source?: { manifest?: { scene?: { locationKey?: unknown } } } } | null)
    ?.source?.manifest?.scene?.locationKey;
  return typeof key === "string" ? key : null;
}

/** The look of the room a fight is in. One the Game Master made up carries its own with the
 * map. A place's look is for the kind of building it is: a
 * job's office at a bar's address, or the street outside, keeps its own finish. */
export function lookFor(arena: Arena, origin: unknown): PlaceLook | undefined {
  const env = arena.environment;
  if (env?.indoors) return madeUpLook(env.indoors);
  const place = fightPlace(origin);
  if (!place || !env?.interior || !Object.hasOwn(PLACE_LOOKS, place)) return undefined;
  const ground = arenaForPlace(place);
  const plan = roomPlanForArena(ground);
  const recipe = plan ? PLAN_RECIPE[plan] : sceneRecipeForArena(ground);
  return recipe === env.recipe ? PLACE_LOOKS[place] : undefined;
}

type Rgb = [number, number, number];
export function rgbOf(color: string): Rgb {
  const n = Number.parseInt(color.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hexOf = (rgb: number[]): Hex =>
  `#${rgb
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
/** A colour as a light: how much of each channel it gives. */
export const lightOf = (color: string): Rgb => rgbOf(color).map((v) => v / 255) as Rgb;
/** How bright a colour looks, 0 to 1. */
export const brightness = (color: string) => {
  const [r, g, b] = lightOf(color);
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
};
/** How strong the lamps of a place are. A pale floor gives back more of the same lamp, so
 * a white room is lit less, or its floor burns out under everything drawn on it. */
export const lampStrength = (look: PlaceLook) =>
  Math.min(1, 0.3 / brightness(look.floor.main.color));
/** `share` of the way from one colour to another. */
export function mix(a: string, b: string, share: number): Hex {
  const to = rgbOf(b);
  return hexOf(rgbOf(a).map((v, i) => v + (to[i]! - v) * share));
}
export const shade = (color: string, by: number): Hex => hexOf(rgbOf(color).map((v) => v * by));
/** The three visible faces of a solid in one colour: front, side and top. */
export const tones = (color: string): [Hex, Hex, Hex] => [
  color as Hex,
  shade(color, 0.6),
  mix(shade(color, 1.28), "#fff4e0", 0.09),
];
/** The same colour, let through. `alpha` runs from 0 to 1. */
export const veil = (color: string, alpha: number) =>
  `${color.slice(0, 7)}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")}`;
