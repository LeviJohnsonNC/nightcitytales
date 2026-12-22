/** Somewhere outside, built from what the Game Master said it was like.
 *
 * The words are its own; the ground is the game's. An alley is worked out from the place it
 * runs behind, so it is the same alley on every visit, and what somebody said is standing
 * in it goes against the walls with a way through. */
import type { AuthoredScene } from "./authoredScene";
import type { Arena, Point, Rect } from "./battlefield";
import { battlefieldProp, placeProp } from "./battlefieldProps";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { blockedTiles, reachableTiles, tileOf, TILE_METRES } from "./grid";
import {
  COVER_USUAL,
  outdoorLook,
  PLAIN_THINGS,
  thingSpec,
  type FightGround,
  type OutdoorHour,
  type OutdoorLook,
  type OutdoorThing,
} from "./outdoors";
import { composeScene } from "./sceneComposer";
import {
  rectInside,
  rectsOverlap,
  type EnvironmentArt,
  type SceneEnvironment,
  type SceneStructure,
  type SceneZone,
} from "./sceneEnvironment";

const SIZE = 32;
/** The map reaches this far past the ground anybody can walk on. */
const OUT = 20;
const T = TILE_METRES;
const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});
/** One number between 0 and 1 for a seed and a question, always the same one. */
export function chance(seed: number, question: string): number {
  let n = seed ^ 2166136261;
  for (const c of question) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
const pick = <V>(seed: number, question: string, from: readonly V[]): V =>
  from[Math.floor(chance(seed, question) * from.length)]!;

/** The four ways an alley runs. All of them open onto a street and are closed in by the
 * walls the board can show, which are the ones on the far side of it. */
const SHAPES = ["dead-end", "through", "turn", "yard"] as const;
type Plan = { zones: SceneZone[]; walls: SceneStructure[]; door: Point; host: string };

function alleyPlan(seed: number): Plan {
  const shape = pick(seed, "shape", SHAPES);
  const yard = shape === "yard";
  const width = yard ? 12 : pick(seed, "width", [6, 8, 8]);
  const left = pick(seed, "left", yard ? [8, 10] : [12, 14]);
  const right = left + width;
  const mouth = 8;
  const end = shape === "through" ? SIZE + 8 : pick(seed, "end", [26, 28, 30]);
  // The wall steps in part of the way down, which leaves a corner to stand in.
  const step = yard ? 0 : pick(seed, "step", [2, 4, 4]);
  const bend = pick(seed, "bend", [14, 16]);
  const turn = shape === "turn" ? end - 8 : 0;

  const zone = (id: string, kind: SceneZone["kind"], r: Rect, axis: "x" | "y"): SceneZone => ({
    id,
    kind,
    rect: r,
    axis,
  });
  const zones = [
    zone("road", "road", rect(-OUT, -OUT, SIZE + 2 * OUT, OUT + mouth - 4), "x"),
    zone("pavement", "sidewalk", rect(-OUT, mouth - 4, SIZE + 2 * OUT, 4), "x"),
    ...(step
      ? [
          zone("yard", "alley", rect(left - step, mouth, width + step, bend - mouth), "y"),
          zone("lane", "alley", rect(left, bend, width, end - bend), "y"),
        ]
      : [zone("lane", yard ? "loading" : "alley", rect(left, mouth, width, end - mouth), "y")]),
    ...(turn
      ? [zone("side", "alley", rect(right, turn, SIZE + OUT - right, end - turn), "x")]
      : []),
  ];

  const tall = (name: string) => 7 + Math.floor(chance(seed, name) * 9) / 2;
  const wall = (id: string, label: string, r: Rect, height = tall(id)): SceneStructure => ({
    id,
    label,
    rect: r,
    height,
    style: "warehouse",
    blocksMovement: true,
    blocksShots: true,
  });
  const middle = step ? bend : pick(seed, "seam", [16, 18]);
  const stop = Math.min(end, SIZE + OUT);
  const walls = [
    wall("near", "The back of the building", rect(-OUT, mouth, OUT + left - step, middle - mouth)),
    wall("far", "The back of the next one", rect(-OUT, middle, OUT + left, stop - middle)),
    wall("end", "The wall at the end", rect(-OUT, stop, SIZE + 2 * OUT, SIZE + OUT - stop)),
    ...(turn
      ? [
          wall(
            "other",
            "The building opposite",
            rect(right, mouth, SIZE + OUT - right, turn - mouth),
          ),
        ]
      : [
          wall("other", "The building opposite", rect(right, mouth, SIZE + OUT - right, 10)),
          wall(
            "other_far",
            "The next building opposite",
            rect(right, mouth + 10, SIZE + OUT - right, stop - mouth - 10),
          ),
        ]),
  ];
  // Its back door, on a wall the board can show.
  const doors: { at: Point; host: string }[] = [
    { at: { x: left - step + 1, y: mouth + 5 }, host: "near" },
    { at: { x: left + 1, y: middle + 3 }, host: "far" },
    ...(step >= 4 ? [{ at: { x: left - step + 1, y: bend - 1 }, host: "far" }] : []),
  ];
  const door = pick(seed, "door", doors);
  return { zones, walls, door: door.at, host: door.host };
}

/** The same alley seen from the other side: down the board instead of up it. The walls the
 * board can show stay the ones it shows. */
function turned(plan: Plan): Plan {
  const point = (p: Point) => ({ x: SIZE - p.y, y: SIZE - p.x });
  const area = (r: Rect) => rect(SIZE - r.y - r.height, SIZE - r.x - r.width, r.height, r.width);
  return {
    ...plan,
    zones: plan.zones.map((z) => ({ ...z, rect: area(z.rect), axis: z.axis === "x" ? "y" : "x" })),
    walls: plan.walls.map((w) => ({ ...w, rect: area(w.rect) })),
    door: point(plan.door),
  };
}

type Side = "west" | "south" | "east" | "north";
/** Which way along a wall a thing lies, by the side the wall is on. */
const ALONG = { south: 0, north: 0, west: 90, east: 90 } as const;

/** Stand things about the ground, against a wall wherever they can be, and never where they
 * would shut anybody in. What does not fit is left out. */
function standAbout(
  arena: Arena,
  things: readonly OutdoorThing[],
  seed: number,
  kinds: readonly SceneZone["kind"][],
  /** Tells one lot of things from the next. */
  lot: string,
  enough = () => false,
  /** A pavement has room in the open, clear of its walls: an alley does not. */
  pavement = false,
) {
  const env = arena.environment!;
  const ground = env.zones.filter((z) => kinds.includes(z.kind));
  const board = rect(0, 0, SIZE, SIZE);
  const solid = env.structures.filter((s) => s.blocksMovement).map((s) => s.rect);
  const closed = env.zones.filter((z) => ["aisle", "crosswalk", "intersection"].includes(z.kind));
  const keep = [
    ...(env.entrances ?? []).map((e) => rect(e.position.x - 1, e.position.y - 1, T, T)),
    ...closed.map((z) => z.rect),
  ];
  const sideOf = (r: Rect): Side | null => {
    const against: [Side, Rect][] = [
      ["west", rect(r.x - T, r.y, T, r.height)],
      ["south", rect(r.x, r.y + r.height, r.width, T)],
      ["east", rect(r.x + r.width, r.y, T, r.height)],
      ["north", rect(r.x, r.y - T, r.width, T)],
    ];
    return against.find(([, strip]) => solid.some((s) => rectInside(strip, s)))?.[0] ?? null;
  };
  const roomToWalk = (pieces: NonNullable<Arena["cover"]>) => {
    const next = { ...arena, cover: [...arena.cover!, ...pieces] };
    const free = (SIZE / T) ** 2 - blockedTiles(next, {}).size;
    return (
      reachableTiles({
        arena: next,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: 1000,
      }).size === free
    );
  };

  for (const [i, thing] of things.entries()) {
    if (enough()) break;
    const spec = thingSpec(thing);
    const id = `${thing}_${lot}${i}`;
    const prop = spec.prop ? battlefieldProp(spec.prop) : null;
    const long = (prop?.sections.length ?? 1) * T;
    type Spot = { r: Rect; side: Side | null; zone: SceneZone; worth: number };
    const spots: Spot[] = [];
    for (const zone of ground)
      for (const rotation of [0, 90] as const) {
        const [w, h] = rotation ? [T, long] : [long, T];
        for (let x = Math.max(0, zone.rect.x); x + w <= zone.rect.x + zone.rect.width; x += T)
          for (let y = Math.max(0, zone.rect.y); y + h <= zone.rect.y + zone.rect.height; y += T) {
            const r = rect(x, y, w, h);
            const side = sideOf(r);
            if (!rectInside(r, board)) continue;
            if (side ? ALONG[side] !== rotation : !pavement) continue;
            // Its front has to be the side the board shows.
            const shown = side === "west" || side === "south";
            if (spec.faces && side && !shown) continue;
            const others = arena.cover!.map((c) => c.rect);
            if ([...solid, ...keep, ...others].some((o) => rectsOverlap(o, r))) continue;
            const apart = Math.min(
              ...others.map((o) => Math.hypot(o.x + 1 - x - w / 2, o.y + 1 - y - h / 2)),
              12,
            );
            // Spread out, and rather near the middle of things than off in a corner.
            const from = Math.hypot(
              x + w / 2 - arena.playerStart.x,
              y + h / 2 - arena.playerStart.y,
            );
            // Straight behind whoever starts here is where nobody would see it either.
            const across = Math.abs(
              x + w / 2 + y + h / 2 - arena.playerStart.x - arena.playerStart.y,
            );
            const behind = x + w / 2 - y - h / 2 - (arena.playerStart.x - arena.playerStart.y);
            const hidden = across < 2 && behind < 0 && behind > -10;
            // A building between it and the board: it shows, but only over that wall cut down.
            const walled =
              pavement &&
              [1.5, 2.5, 3.5].some((d) =>
                solid.some((o) =>
                  rectInside(rect(x + w / 2 + d - 0.1, y + h / 2 - d - 0.1, 0.2, 0.2), o),
                ),
              );
            spots.push({
              r,
              side,
              zone,
              worth:
                Math.min(apart, 7) -
                Math.max(0, from - 8) * (pavement ? 1.2 : 0.5) +
                // In front of a building rather than behind it, where nobody would see it.
                (shown ? (lot === "said" ? 4 : 1) : side ? 0 : 2.5) -
                (hidden ? 9 : 0) -
                (walled ? 2 : 0) +
                chance(seed, `${id}/${x}/${y}`) * 4,
            });
          }
      }
    spots.sort((a, b) => b.worth - a.worth);
    for (const { r, side, zone } of spots) {
      const cluster = {
        id: `thing_${id}`,
        kind: thing,
        zoneId: zone.id,
        reason: `The Game Master's picture of the place has ${spec.label}`,
      };
      if (!prop) {
        // Only something to look at: pushed up to the wall, off the walking line.
        const at = {
          x: r.x + (side === "west" ? 0.5 : side === "east" ? 1.5 : 1),
          y: r.y + (side === "south" ? 1.5 : side === "north" ? 0.5 : 1),
        };
        env.clusters.push(cluster);
        env.dressing.push({ id, kind: "bags", position: at, clusterId: cluster.id });
        break;
      }
      const rotation = side ? ALONG[side] : r.width >= r.height ? 0 : 90;
      const pieces = placeProp(prop, { x: r.x, y: r.y }, id, rotation);
      if (!roomToWalk(pieces)) continue;
      env.clusters.push(cluster);
      arena.cover!.push(...pieces);
      env.props.push(
        ...pieces.map((piece, n) => ({
          coverId: piece.id,
          art: (spec.art![n] ?? spec.art![0]) as EnvironmentArt,
          rotation,
          clusterId: cluster.id,
        })),
      );
      break;
    }
  }
}

function composeAlley(seed: number, look: OutdoorLook, said: readonly OutdoorThing[]) {
  const base = alleyPlan(seed);
  const plan = chance(seed, "turned") < 0.5 ? turned(base) : base;
  const lane = plan.zones.find((z) => z.id === "lane")!;
  const environment: SceneEnvironment = {
    version: 1,
    recipe: "alley",
    // Read as an older kind of map: this one has no job's programme to remember.
    recipeVersion: 4,
    seed,
    outdoors: look,
    zones: plan.zones,
    structures: plan.walls,
    entrances: [
      { id: "back_door", structureId: plan.host, position: plan.door, label: "Back door" },
    ],
    clusters: [
      { id: "ground", kind: "drainage", zoneId: "lane", reason: "Drains down the middle" },
      { id: "kerb", kind: "drainage", zoneId: "pavement", reason: "The street end of it" },
    ],
    props: [],
    dressing: [],
  };
  const arena: Arena = {
    key: `scene:outside-alley:v1:${seed}`,
    label: "Alley",
    extent: { width: SIZE, height: SIZE },
    playerStart: { ...plan.door },
    hostileSlots: [],
    cover: [],
    environment,
  };
  const { x, y, width, height } = lane.rect;
  const down = lane.axis === "y";
  for (const [i, along] of [0.25, 0.6].entries())
    environment.dressing.push({
      id: `drain_${i}`,
      kind: "drain",
      clusterId: "ground",
      position: down
        ? { x: x + width / 2, y: y + Math.min(height, SIZE - y) * along }
        : { x: Math.max(0, x) + (x + width - Math.max(0, x)) * along, y: y + height / 2 },
    });
  const mess = { kept: 0, worn: 3, filthy: 9, ruined: 7 }[look.state];
  for (let i = 0; i < mess; i++) {
    const inLane = rect(Math.max(0, x), Math.max(0, y), 0, 0);
    inLane.width = Math.min(SIZE, x + width) - inLane.x;
    inLane.height = Math.min(SIZE, y + height) - inLane.y;
    environment.dressing.push({
      id: `litter_${i}`,
      kind: "litter",
      clusterId: "ground",
      position: {
        x: inLane.x + 0.4 + chance(seed, `litter-x${i}`) * (inLane.width - 1.4),
        y: inLane.y + 0.4 + chance(seed, `litter-y${i}`) * (inLane.height - 1.4),
      },
    });
  }
  // What was said comes first, then more of the same, then what any alley has.
  const plain = [...PLAIN_THINGS].sort((a, b) => chance(seed, a) - chance(seed, b));
  const usual = look.state === "kept" ? COVER_USUAL - 1 : COVER_USUAL;
  const more = [...said.filter((t) => plain.includes(t)), ...plain, ...plain];
  standAbout(arena, said, seed, ["alley", "loading"], "said");
  standAbout(
    arena,
    more,
    seed + 1,
    ["alley", "loading"],
    "usual",
    () => arena.cover!.length >= usual,
  );
  if (look.state === "filthy" || look.state === "ruined")
    standAbout(arena, ["bags", "bags"], seed + 2, ["alley", "loading"], "mess");
  return arena;
}

/** A street already has its cars, its stall and its kerb: what else was said goes on the
 * pavement if there is room for it there. */
function composeStreet(seed: number, look: OutdoorLook, said: readonly OutdoorThing[]) {
  const { arena } = composeScene("intersection", seed).layout;
  const environment = arena.environment!;
  environment.outdoors = look;
  // Out on the pavement by a door, rather than in the middle of the road.
  const door = environment.entrances?.find((e) => e.label.startsWith("Corner shop"));
  if (door) arena.playerStart = { ...door.position };
  arena.hostileSlots = [];
  const there = new Set(environment.props.map((p) => p.art));
  const more = said.filter((t) => !thingSpec(t).art?.some((a) => there.has(a as EnvironmentArt)));
  standAbout(arena, more, seed, ["sidewalk", "frontage", "loading"], "said", () => false, true);
  return arena;
}

/** The map of an alley or a street: the ground worked out from `seed`, and everything else
 * from what was said about it. */
export function composeOutdoors(
  ground: OutdoorLook["ground"],
  seed: number,
  said: Pick<FightGround, "things"> & Partial<FightGround> = { things: [] },
  hour: OutdoorHour = "night",
): AuthoredScene {
  const look = outdoorLook(ground, said, hour, seed);
  const arena = (ground === "alley" ? composeAlley : composeStreet)(seed, look, said.things);
  return {
    locationKey: "outside",
    template: `outside-${ground}`,
    templateVersion: 1,
    anchor: `outside-${ground}-${seed}`,
    narration: ground === "alley" ? "An alley." : "A street.",
    layout: snapshotBattlefield(arena),
    actors: [],
  };
}
