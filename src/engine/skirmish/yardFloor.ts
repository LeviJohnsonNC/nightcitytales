/** The container yard, at night, under floodlights.
 *
 * Boxes nothing here can shoot through make lanes of it. A lane is quick, and whoever is at
 * the far end of it can see all the way down. */
import type { Arena } from "../battlefield";
import { centreOf, type Tile } from "../grid";
import type { SceneStructure } from "../sceneEnvironment";
import { furnish, mapOf, postsOf, zonesOf, type SkirmishFloor, type Thing } from "./floorPlan";

const MAP = mapOf([
  "......d....BBB..",
  "..AAA.........h.",
  ".......N...c...s",
  "..c....N........",
  "Y......N..BBB..s",
  "....c........g..",
  "..p...d...p.....",
  "...AAA...N...f..",
  ".........N..c..s",
  "..c..p...N..g...",
  ".....BBB....r.f.",
  "...d.......d.AAA",
]);
const BOX = ["container-a", "container-b", "container-c"] as const;
const box = { prop: "shipping_container", art: BOX, label: "Container", solid: true };
const THINGS: Record<string, Thing> = {
  A: box,
  B: box,
  N: { ...box, turned: true },
  c: { prop: "freight_crate", art: "cargo", label: "Crates" },
  p: { prop: "freight_pallet", art: "pallet", label: "Pallets" },
  d: { prop: "fuel_drums", art: "drums", label: "Oil drums" },
};
/** What is stacked along the two far sides of it, and how many high. */
const STACKS: [id: string, x: number, y: number, width: number, height: number, high: number][] = [
  ["west_a", -4, -2, 4, 6, 2],
  ["west_b", -4, 4, 4, 6, 1],
  ["west_c", -4, 18, 4, 6, 3],
  ["south_a", 0, 24, 6, 4, 2],
  ["south_b", 6, 24, 12, 4, 1],
  ["south_c", 18, 24, 6, 4, 3],
  ["south_d", 26, 24, 6, 4, 2],
  ["tower_west", -14, -6, 6, 20, 4],
  ["tower_south", 4, 32, 20, 6, 4],
];
/** Where the floodlights stand. */
const LAMPS: Tile[] = [
  { col: 1, row: 10 },
  { col: 8, row: 5 },
  { col: 14, row: 10 },
  { col: 12, row: 1 },
];
const BOX_METRES = 2.5;

export function yardFloor(): SkirmishFloor {
  const { width, height } = MAP.extent;
  const zones = [
    { id: "yard", kind: "loading", rect: { x: 0, y: 0, width, height }, axis: "y" } as const,
  ];
  const { cover, props, clusters } = furnish(MAP, THINGS, zones);
  const start = MAP.found("Y")[0]!;
  const arena: Arena = {
    key: "skirmish:yard",
    label: "Container yard",
    extent: MAP.extent,
    playerStart: centreOf(start),
    hostileSlots: [],
    cover,
    environment: {
      version: 1,
      recipe: "alley",
      recipeVersion: 4,
      seed: 4,
      outdoors: {
        ground: "containers",
        light: "flood",
        walls: "metal",
        state: "worn",
        weather: "wet",
        hour: "night",
        floor: "asphalt",
      },
      entrances: [],
      zones,
      structures: STACKS.map(([id, x, y, w, h, high]): SceneStructure => ({
        id: `box_${id}`,
        label: "Stacked containers",
        rect: { x, y, width: w, height: h },
        height: high * BOX_METRES,
        style: "warehouse",
        blocksMovement: true,
        blocksShots: true,
      })),
      clusters: [
        ...clusters,
        { id: "lamps", kind: "lighting", zoneId: "yard", reason: "Floodlights" },
      ],
      props,
      dressing: LAMPS.map((at, i) => ({
        id: `lamp_${i}`,
        kind: "lamp",
        position: centreOf(at),
        clusterId: "lamps",
      })),
    },
  };
  return {
    arena,
    start,
    posts: postsOf(MAP, {
      sniper: "s",
      heavy: "g",
      burner: "g",
      flanker: "f",
      rusher: "r",
      medic: "h",
    }),
    door: { col: 15, row: 10 },
  };
}
