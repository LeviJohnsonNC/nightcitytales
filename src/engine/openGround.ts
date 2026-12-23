/** Open ground: parks, markets, camps, container villages, docks, roofs and lots.
 *
 * An alley is what is left between buildings (`outdoorScene.ts`). These are places of their
 * own, so each has a plan: what the ground is, what closes it in on the two sides the board
 * can show, and the few things that make it that kind of place. Everything is worked out
 * from a seed, so the same dock is the same dock on every visit. */
import type { Point, Rect } from "./battlefield";
import type { OpenGround, OutdoorThing } from "./outdoors";
import type { SceneEnvironment, SceneStructure, SceneZone } from "./sceneEnvironment";

/** Something the plan itself puts down: a stall in its row, a car in its bay. */
export type Placed = { thing: OutdoorThing; x: number; y: number; rotation: 0 | 90; art?: string };
export type OpenPlan = {
  extent: { width: number; height: number };
  zones: SceneZone[];
  walls: SceneStructure[];
  /** Which zones things may be stood about on. */
  on: SceneZone["kind"][];
  entrances: NonNullable<SceneEnvironment["entrances"]>;
  start: Point;
  put: Placed[];
  lamps: Point[];
};
type Chance = (question: string) => number;

/** The map reaches this far past the ground anybody can walk on. */
const OUT = 20;
const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});
const zone = (id: string, kind: SceneZone["kind"], r: Rect, axis: "x" | "y" = "x"): SceneZone => ({
  id,
  kind,
  rect: r,
  axis,
});
const wall = (id: string, label: string, r: Rect, height: number): SceneStructure => ({
  id,
  label,
  rect: r,
  height,
  style: "warehouse",
  blocksMovement: true,
  blocksShots: true,
});
const from =
  (chance: Chance) =>
  <V>(question: string, list: readonly V[]): V =>
    list[Math.floor(chance(question) * list.length)]!;

/** Buildings along the two far sides, `near` metres back from the ground: the ones the board
 * looks at. Never on the near sides, where they would only be in the way. */
function skyline(
  chance: Chance,
  { width, height }: OpenPlan["extent"],
  near: number,
  tall: readonly [number, number],
  sides: readonly ("west" | "south")[] = ["west", "south"],
): SceneStructure[] {
  const walls: SceneStructure[] = [];
  const high = (id: string) => tall[0] + Math.round(chance(id) * (tall[1] - tall[0]) * 2) / 2;
  const depth = OUT - near;
  if (sides.includes("west"))
    for (let y = -OUT, i = 0; y < height + OUT; i++) {
      const long = Math.min(height + OUT - y, 10 + 2 * Math.floor(chance(`west${i}`) * 5));
      const id = `west_${i}`;
      walls.push(wall(id, "The building behind", rect(-OUT, y, depth, long), high(id)));
      y += long;
    }
  if (sides.includes("south")) {
    const back = sides.includes("west") ? -near : -OUT;
    for (let x = back, i = 0; x < width + OUT; i++) {
      const long = Math.min(width + OUT - x, 10 + 2 * Math.floor(chance(`south${i}`) * 5));
      const id = `south_${i}`;
      walls.push(wall(id, "The building behind", rect(x, height + near, long, depth), high(id)));
      x += long;
    }
  }
  return walls;
}

const everywhere = (e: OpenPlan["extent"]) =>
  rect(-OUT, -OUT, e.width + 2 * OUT, e.height + 2 * OUT);

function park(chance: Chance): OpenPlan {
  const pick = from(chance);
  const extent = { width: 32, height: 32 };
  const [cx, cy] = [pick("cx", [10, 12, 14]), pick("cy", [8, 10, 12])];
  const wide = 6;
  const all = everywhere(extent);
  const lawn = (id: string, x0: number, y0: number, x1: number, y1: number) =>
    zone(id, "garden", rect(x0, y0, x1 - x0, y1 - y0));
  const [far, end] = [all.x + all.width, all.y + all.height];
  // The square in the middle, a broad walk through it and a narrow one across.
  const zones = [
    zone("walk", "sidewalk", rect(all.x, cy + 2, all.width, wide), "x"),
    zone("path", "sidewalk", rect(cx + 4, all.y, 2, all.height), "y"),
    zone("square", "frontage", rect(cx, cy, 10, 10)),
    lawn("lawn_a", all.x, all.y, cx + 4, cy + 2),
    lawn("lawn_b", cx + 6, all.y, far, cy + 2),
    lawn("lawn_c", all.x, cy + 8, cx + 4, end),
    lawn("lawn_d", cx + 6, cy + 8, far, end),
  ];
  return {
    extent,
    zones,
    walls: skyline(chance, extent, 10, [8, 12]),
    on: ["garden"],
    entrances: [],
    start: { x: cx + 3, y: cy + 3 },
    put: [
      { thing: "fountain", x: cx + 4, y: cy + 4, rotation: 0 },
      { thing: "bench", x: cx, y: cy + 8, rotation: 0 },
      { thing: "bench", x: cx + 8, y: cy + 8, rotation: 0 },
      { thing: "bench", x: cx, y: cy, rotation: 90 },
    ],
    lamps: [
      { x: cx, y: cy + 1.5 },
      { x: cx + 10, y: cy + 8.5 },
      { x: cx - 9, y: cy + 8.5 },
      { x: cx + 4, y: cy + 19 },
    ],
  };
}

/** The goods on one stall and the next are never the same. */
const STALLS = ["stall-tech", "stall-greens", "stall-cloth"] as const;

function market(chance: Chance): OpenPlan {
  const pick = from(chance);
  const extent = { width: 32, height: 32 };
  const put: Placed[] = [];
  const row = pick("rows", [
    [6, 14, 22],
    [8, 16, 24],
    [8, 18, 26],
  ]);
  for (const [r, y] of row.entries())
    for (let x = pick(`from${r}`, [2, 4]), n = 0; x <= 28; n++) {
      const together = 1 + Math.floor(chance(`group${r}/${n}`) * 3);
      for (let i = 0; i < together && x <= 28; i++, x += 2) {
        const food = chance(`food${r}/${n}/${i}`) < 0.24;
        put.push({
          thing: food ? "stall" : "stand",
          x,
          y,
          rotation: 0,
          ...(!food && { art: STALLS[(r + n + i * 2) % 3]! }),
        });
      }
      x += pick(`gap${r}/${n}`, [2, 4, 4]);
    }
  return {
    extent,
    zones: [zone("yard", "sidewalk", everywhere(extent))],
    walls: skyline(chance, extent, 4, [5.5, 9]),
    on: ["sidewalk"],
    entrances: [],
    start: { x: 15, y: row[1]! - 3 },
    put,
    lamps: [
      { x: 1, y: row[1]! - 1 },
      { x: 31, y: row[2]! - 1 },
      { x: 16, y: 31 },
    ],
  };
}

function camp(chance: Chance): OpenPlan {
  const pick = from(chance);
  const extent = { width: 32, height: 32 };
  const walls: SceneStructure[] = [];
  // Whatever they arrived in, drawn up round the far side of it.
  for (let y = pick("west", [0, 2, 4]), i = 0; y < 32; i++) {
    const long = pick(`rig${i}`, [8, 10, 12]);
    const id = `rig_west_${i}`;
    walls.push(
      wall(id, "A rig parked up", rect(-4, y, 2, long), pick(`${id}/high`, [2.8, 3.2, 3.6])),
    );
    y += long + pick(`${id}/gap`, [2, 4]);
  }
  for (let x = pick("south", [0, 2, 4]), i = 0; x < 34; i++) {
    const long = pick(`rigs${i}`, [8, 10, 12]);
    const id = `rig_south_${i}`;
    walls.push(
      wall(id, "A rig parked up", rect(x, 34, long, 2), pick(`${id}/high`, [2.8, 3.2, 3.6])),
    );
    x += long + pick(`${id}/gap`, [2, 4]);
  }
  const [fx, fy] = [pick("fx", [12, 14, 16]), pick("fy", [14, 16])];
  return {
    extent,
    zones: [zone("yard", "loading", everywhere(extent))],
    walls,
    on: ["loading"],
    entrances: [],
    start: { x: fx + 3, y: fy - 1 },
    put: [
      { thing: "campfire", x: fx, y: fy, rotation: 0 },
      { thing: "camper", x: fx - 6, y: fy + 8, rotation: 0 },
      { thing: "tent", x: fx - 6, y: fy, rotation: 90 },
      { thing: "tent", x: fx + 4, y: fy + 6, rotation: 0 },
      { thing: "tent", x: fx + 8, y: fy + 4, rotation: 0 },
    ],
    lamps: [],
  };
}

/** One box is this high, and they are stacked in whole ones. */
export const CONTAINER_HEIGHT = 2.5;

function containers(chance: Chance): OpenPlan {
  const pick = from(chance);
  const extent = { width: 32, height: 32 };
  const walls: SceneStructure[] = [];
  const entrances: OpenPlan["entrances"] = [];
  const stack = (id: string, r: Rect, levels: number) => {
    walls.push(wall(id, "Stacked containers", r, levels * CONTAINER_HEIGHT));
  };
  const door = (id: string, x: number, y: number) => {
    if (x > 0 && y > 0 && x < 32 && y < 32)
      entrances.push({
        id: `door_${id}`,
        structureId: id,
        position: { x, y },
        label: "Somebody’s door",
      });
  };
  // A row along each far side, broken by a way through, and a taller lot behind them.
  for (let y = pick("west", [-8, -6, -4]), i = 0; y < 34; i++) {
    const long = pick(`west${i}`, [6, 6, 12]);
    const id = `box_west_${i}`;
    stack(id, rect(-4, y, 4, long), pick(`${id}/high`, [1, 2, 2, 3]));
    door(id, 1, y + (long === 12 ? 9 : 3));
    y += long + pick(`${id}/gap`, [0, 0, 2]);
  }
  for (let x = pick("south", [0, 2]), i = 0; x < 40; i++) {
    const long = pick(`south${i}`, [6, 6, 12]);
    const id = `box_south_${i}`;
    stack(id, rect(x, 32, long, 4), pick(`${id}/high`, [1, 2, 2, 3]));
    door(id, x + (long === 12 ? 9 : 3), 31);
    x += long + pick(`${id}/gap`, [0, 0, 2]);
  }
  stack("tower_west", rect(-14, -8, 6, 24), 4);
  stack("tower_west_far", rect(-14, 18, 6, 22), 3);
  stack("tower_south", rect(2, 40, 22, 6), 4);
  stack("tower_south_far", rect(24, 40, 24, 6), 3);
  // Two single ones out in the middle, which is what makes it lanes and not a yard.
  const a = rect(pick("ax", [6, 8]), pick("ay", [20, 22]), 6, 4);
  const b = rect(pick("bx", [22, 24]), pick("by", [6, 8, 10]), 4, 6);
  stack("box_a", a, 1);
  door("box_a", a.x + 3, a.y - 1);
  stack("box_b", b, 1);
  door("box_b", b.x + 5, b.y + 3);
  return {
    extent,
    zones: [zone("yard", "loading", everywhere(extent))],
    walls,
    on: ["loading"],
    entrances,
    start: { x: 15, y: 15 },
    put: [],
    lamps: [],
  };
}

function waterfront(chance: Chance): OpenPlan {
  const pick = from(chance);
  if (chance("pier") < 0.34) {
    // A pier: water on both sides, and the city across it.
    const extent = { width: 32, height: 16 };
    return {
      extent,
      zones: [zone("deck", "loading", rect(-OUT, 0, extent.width + OUT, extent.height))],
      walls: [],
      on: ["loading"],
      entrances: [],
      start: { x: 13, y: 7 },
      put: [],
      lamps: [
        { x: 4, y: 15 },
        { x: 18, y: 15 },
        { x: 30, y: 15 },
      ],
    };
  }
  const extent = { width: 32, height: 26 };
  const corner = chance("corner") < 0.5;
  return {
    extent,
    zones: [
      zone(
        "deck",
        "loading",
        rect(-OUT, 0, (corner ? extent.width : extent.width + OUT) + OUT, extent.height + OUT),
      ),
    ],
    walls: skyline(chance, extent, 6, [6, 9.5]),
    on: ["loading"],
    entrances: [],
    start: { x: pick("sx", [13, 15, 17]), y: 9 },
    put: [],
    lamps: [
      { x: 2, y: 2 },
      { x: 18, y: 2 },
      { x: 10, y: 25 },
      { x: 28, y: 25 },
    ],
  };
}

function rooftop(chance: Chance): OpenPlan {
  const pick = from(chance);
  const extent = { width: pick("w", [22, 24, 26]), height: pick("h", [20, 22, 24]) };
  const { width, height } = extent;
  // The next building up against this one, on one side or the other.
  const west = chance("side") < 0.5;
  const long = pick("long", [10, 12, 14]);
  const high = 4 + Math.round(chance("high") * 8) / 2;
  const hut = west ? rect(width - 6, height - 4, 4, 4) : rect(0, height - 8, 4, 4);
  const door = { x: hut.x + 1, y: hut.y - 1 };
  return {
    extent,
    zones: [zone("roof", "loading", rect(0, 0, width, height))],
    walls: [
      west
        ? wall("next", "The next building up", rect(-14, height - long, 14, long), high)
        : wall("next", "The next building up", rect(width - long, height, long, 14), high),
      wall("hut", "The stair head", hut, 3),
    ],
    on: ["loading"],
    entrances: [{ id: "stairs", structureId: "hut", position: door, label: "The stairs down" }],
    start: { x: 11, y: 9 },
    put: [],
    lamps: [],
  };
}

function lot(chance: Chance): OpenPlan {
  const pick = from(chance);
  const extent = { width: 32, height: 32 };
  const put: Placed[] = [];
  const bays = [
    { x: pick("a", [2, 4]), full: 0.62 },
    { x: pick("b", [22, 24]), full: 0.5 },
  ];
  for (const [i, { x, full }] of bays.entries())
    for (let y = 4; y <= 24; y += 4)
      if (chance(`bay${i}/${y}`) < full) put.push({ thing: "car", x, y, rotation: 0 });
  // The kiosk whoever minds it sits in.
  const booth = rect(pick("booth", [12, 14, 16]), 28, 4, 4);
  return {
    extent,
    zones: [zone("yard", "parking", everywhere(extent))],
    walls: [
      ...skyline(chance, extent, 8, [6, 10]),
      wall("booth", "The attendant’s kiosk", booth, 3),
    ],
    on: ["parking"],
    entrances: [
      {
        id: "booth_door",
        structureId: "booth",
        position: { x: booth.x + 3, y: 27 },
        label: "The kiosk",
      },
    ],
    start: { x: 15, y: 13 },
    put,
    lamps: [
      { x: 10, y: 3 },
      { x: 20, y: 21 },
      { x: 10, y: 31 },
    ],
  };
}

const PLANS: Record<OpenGround, (chance: Chance) => OpenPlan> = {
  park,
  market,
  camp,
  containers,
  waterfront,
  rooftop,
  lot,
};
export const openPlan = (ground: OpenGround, chance: Chance): OpenPlan => PLANS[ground](chance);

/** Where a lot's cars and a market's rows are, and how far a pier goes, is worked out along
 * x. Half of them run the other way: the same plan, seen from the other side, with the two
 * far sides still the far ones. */
export function turnedPlan(plan: OpenPlan): OpenPlan {
  const { width: W, height: H } = plan.extent;
  const point = (p: Point) => ({ x: H - p.y, y: W - p.x });
  const area = (r: Rect) => rect(H - r.y - r.height, W - r.x - r.width, r.height, r.width);
  return {
    ...plan,
    extent: { width: H, height: W },
    zones: plan.zones.map((z) => ({ ...z, rect: area(z.rect), axis: z.axis === "x" ? "y" : "x" })),
    walls: plan.walls.map((w) => ({ ...w, rect: area(w.rect) })),
    entrances: plan.entrances.map((e) => ({ ...e, position: point(e.position) })),
    start: point(plan.start),
    put: plan.put.map((p) => {
      const long = p.thing === "car" || p.thing === "camper" ? 4 : 2;
      const r = area(rect(p.x, p.y, p.rotation ? 2 : long, p.rotation ? long : 2));
      return { ...p, x: r.x, y: r.y, rotation: p.rotation ? 0 : 90 };
    }),
    lamps: plan.lamps.map(point),
  };
}
