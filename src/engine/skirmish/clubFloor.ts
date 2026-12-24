/** The club: a gang's own, and nobody in it is a stranger to them.
 *
 * One room and three ways across it: behind the bar, over the dance floor, and along the
 * booths. Every way has something to hide behind and somewhere it can be got round. */
import type { Arena } from "../battlefield";
import { centreOf } from "../grid";
import { walls } from "../interiorRecipes";
import { compositionSelection } from "../sceneComposition";
import { floorWork } from "./floorWork";
import {
  furnish,
  mapOf,
  postsOf,
  zonesOf,
  type SkirmishFloor,
  type Thing,
  type ZoneRow,
} from "./floorPlan";

const MAP = mapOf([
  "###############",
  "#A..BBBB...R..#",
  "#............h+",
  "#...CCCC...S.f#",
  "#........g....#",
  "#..P....P..J.g#",
  "#.....r....J.m#",
  "+Y..S....P.S..#",
  "+.........r..m#",
  "#..t.T..t.T.f.#",
  "#..t.T..t.T.V.#",
  "###############",
]);
const THINGS: Record<string, Thing> = {
  A: { prop: "arcade_cabinet", art: "arcade", label: "Arcade machine" },
  B: { prop: "office_storage", art: "backbar", label: "Back bar" },
  C: { prop: "bar_counter", art: "bar", label: "The bar" },
  P: { prop: "planter", art: "planter", label: "Planter" },
  R: { prop: "server_rack", art: "server", label: "Lighting rack" },
  // Whatever looks across the room is turned to face it.
  S: { prop: "audio_stack", art: "speaker", label: "Speaker stack", turned: true },
  J: { prop: "dj_console", art: "dj", label: "DJ booth", turned: true },
  T: { prop: "lounge_seat", art: "seat-reverse", label: "Booth" },
  t: { prop: "lounge_seat", art: "seat", label: "Booth" },
  V: { prop: "arcade_cabinet", art: "arcade", label: "Arcade machine" },
};
const ZONES: ZoneRow[] = [
  ["bar", "service", 1, 8, 9, 3],
  ["performance", "performance", 10, 3, 4, 8],
  ["reception", "reception", 1, 3, 4, 5],
  // Nothing stands on the dance floor itself: what is left there is people.
  ["dance", "dance", 5, 3, 3, 5],
  ["rail", "performance", 8, 3, 2, 5],
  ["seating", "seating", 1, 1, 13, 2],
  ["door_street", "doorway", 0, 3, 1, 2],
  ["door_back", "doorway", 14, 9, 1, 1],
];

export function clubFloor(): SkirmishFloor {
  const zones = zonesOf(ZONES);
  const { cover, props, clusters } = furnish(MAP, THINGS, zones);
  const start = MAP.found("Y")[0]!;
  const arena: Arena = {
    key: "skirmish:club",
    label: "Totentanz",
    extent: MAP.extent,
    playerStart: centreOf(start),
    hostileSlots: [],
    cover,
    environment: {
      version: 1,
      recipe: "nightclub",
      recipeVersion: 6,
      composition: compositionSelection("nightclub", 1),
      seed: 1,
      entrances: [],
      zones,
      structures: walls(zones, MAP.extent),
      clusters,
      props,
      dressing: [],
      interior: {
        connections: [
          { zoneId: "door_street", from: "reception", to: "outside" },
          { zoneId: "door_back", from: "performance", to: "outside" },
        ],
        access: floorWork(MAP, THINGS, zones),
      },
    },
  };
  return {
    arena,
    start,
    posts: postsOf(MAP, {
      rusher: "r",
      gunner: "g",
      flanker: "f",
      handler: "h",
      medic: "m",
    }),
    door: { col: 13, row: 9 },
  };
}
