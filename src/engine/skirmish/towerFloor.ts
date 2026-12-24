/** The ground floor of an office tower: open plan, lit like an operating theatre, and nobody
 * home but the people paid to be.
 *
 * Desks are all there is to hide behind down the middle, so it is quick and open. The glass
 * room and the server racks are the two long ways round. */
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
  "################",
  "#K..P#......#.h+",
  "#....#.MM.V.#..#",
  "#..............#",
  "#.P..###..###.f#",
  "#....D.d.D..g..#",
  "#CC........P.R.#",
  "+Y...D.d.D.s..n#",
  "+......f....g.R#",
  "#.P...P..P...R.#",
  "#LL.T.LL.T.K..n#",
  "################",
]);
const THINGS: Record<string, Thing> = {
  K: { prop: "office_storage", art: "cabinet", label: "Filing cabinet" },
  P: { prop: "planter", art: "planter", label: "Planter" },
  M: { prop: "meeting_table", art: "conference-table", label: "Meeting table" },
  V: { prop: "tv_stand", art: "tv", label: "Wall screen" },
  D: { prop: "office_desk", art: "desk", label: "Desk" },
  d: { prop: "office_desk", art: "desk-reverse", label: "Desk" },
  C: { prop: "reception_counter", art: "reception", label: "Front desk" },
  R: { prop: "server_rack", art: "server", label: "Server rack" },
  L: { prop: "lounge_seat", art: "seat", label: "Sofa" },
  T: { prop: "cafe_table", art: "lounge-table", label: "Low table" },
};
/** Between them these are every square there is to stand on, and no two of them share one: the
 * walls are what is left. */
const ZONES: ZoneRow[] = [
  ["office", "workspace", 1, 7, 4, 4],
  ["glass", "meeting", 6, 9, 6, 2],
  ["hall", "corridor", 5, 8, 8, 1],
  ["way", "corridor", 8, 7, 2, 1],
  ["core", "service", 13, 7, 2, 4],
  ["lobby", "reception", 1, 3, 3, 4],
  ["floor", "workspace", 4, 3, 7, 4],
  ["racks", "service", 11, 1, 4, 6],
  ["seating", "seating", 1, 1, 10, 2],
  ["door_lift", "doorway", 0, 3, 1, 2],
  ["door_back", "doorway", 15, 10, 1, 1],
];

export function towerFloor(): SkirmishFloor {
  const zones = zonesOf(ZONES);
  const { cover, props, clusters } = furnish(MAP, THINGS, zones);
  const start = MAP.found("Y")[0]!;
  const arena: Arena = {
    key: "skirmish:tower",
    label: "Ground floor",
    extent: MAP.extent,
    playerStart: centreOf(start),
    hostileSlots: [],
    cover,
    environment: {
      version: 1,
      recipe: "office",
      recipeVersion: 6,
      composition: compositionSelection("office", 1),
      seed: 1,
      entrances: [],
      zones,
      structures: walls(zones, MAP.extent),
      clusters,
      props,
      dressing: [],
      interior: {
        connections: [
          { zoneId: "door_lift", from: "lobby", to: "outside" },
          { zoneId: "door_back", from: "core", to: "outside" },
        ],
        access: floorWork(MAP, THINGS, zones),
      },
    },
  };
  return {
    arena,
    start,
    posts: postsOf(MAP, {
      shield: "s",
      gunner: "g",
      netrunner: "n",
      drone: "f",
      handler: "h",
    }),
    door: { col: 14, row: 10 },
  };
}
