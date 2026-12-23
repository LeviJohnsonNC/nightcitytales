import type { ExtractionLayout } from "./officeExtraction";
import type { GarageHoldoutLayout } from "./garageHoldout";
import type { ManifestLayout } from "./warehouseManifest";
import { readRoomLook, type RoomLook } from "./indoors";
import { readOutdoorLook, type OutdoorLook } from "./outdoors";
import { readCompositionSelection, type CompositionSelection } from "./sceneComposition";
/** Resolved, saved composition. Rendering and mechanics read these same footprints. */
import type { Arena, Point, Rect } from "./battlefield";

export const ZONE_KINDS = [
  "road",
  "parking",
  "intersection",
  "sidewalk",
  "frontage",
  "alley",
  "loading",
  "crosswalk",
  "reception",
  "workspace",
  "meeting",
  "seating",
  "service",
  "corridor",
  "doorway",
  "dance",
  "performance",
  "aisle",
  "storage",
  "workbay",
  "staging",
  "garden",
  "driveway",
] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];
export const ENVIRONMENT_ART = [
  "sedan-engine",
  "sedan-cabin",
  "food-cart",
  "cargo",
  "pallet",
  "dumpster",
  "generator",
  "barrier",
  "desk",
  "desk-reverse",
  "seat-reverse",
  "waiting-seat",
  "waiting-seat-reverse",
  "cabinet",
  "stock",
  "speaker",
  "reception",
  "meeting-table",
  "conference-table",
  "seat",
  "bar",
  "backbar",
  "lounge-table",
  "server",
  "shelf",
  "dj",
  "partition",
  "workbench",
  "planter",
  "mailboxes",
  "shop-display",
  "bed",
  "dining-table",
  "surgery-chair",
  "display-case",
  "drums",
  "fire-drum",
  "vending",
  "shelter",
  "motorcycle",
  "junction-box",
  // What stands about in parks, markets, camps, on docks, roofs and lots (`openGround.ts`).
  "tree",
  "park-bench",
  "fountain",
  "garden-bed",
  "graves",
  "tent",
  "camper-a",
  "camper-b",
  "campfire",
  "water-tank",
  "stall-tech",
  "stall-greens",
  "stall-cloth",
  "container-a",
  "container-b",
  "container-c",
  "scrap",
  "boat-a",
  "boat-b",
  "fuel-pump",
  "skylight",
  // What public buildings, shops and homes are furnished with (`roomClusters.ts`).
  "bunk",
  "locker",
  "bench",
  "ward-bed",
  "lab-bench",
  "engine-cab",
  "engine-pump",
  "engine-body",
  "engine-rear",
  "ambulance-cab",
  "ambulance-body",
  "ambulance-rear",
  "gear-rack",
  "wardrobe",
  "bookcase",
  "stove",
  "tv",
  "capsule",
  "tub",
  "pew",
  "altar",
  "coffin",
  "furnace",
  "rail",
  "plinth",
  "camera",
  "console",
  "arcade",
  "dais",
  "cage",
  "teller",
  "cooler",
] as const;
export type EnvironmentArt = (typeof ENVIRONMENT_ART)[number];
export const DRESSING_KINDS = [
  "lamp",
  "sign",
  "litter",
  "stools",
  "supplies",
  "drain",
  "bollards",
  "bags",
] as const;
export const FLOOR_USES = [
  "customer",
  "forecourt",
  "handling",
  "entry",
  "staff",
  "visitor",
] as const;
export type SceneZone = {
  id: string;
  kind: ZoneKind;
  rect: Rect;
  axis: "x" | "y";
  floorUse?: (typeof FLOOR_USES)[number];
};
/** Facade-relative, nonblocking architecture; never an independent ground prop. */
export type SceneAttachment = {
  id: string;
  kind: "awning" | "entry-surround" | "retail-fascia" | "service-surround";
  edge: "north" | "east" | "south" | "west";
  offset: number;
  span: number;
  projection: number;
  height: number;
};
export function attachmentPoint(
  s: SceneStructure,
  a: SceneAttachment,
  along: number,
  out = 0,
): Point {
  const r = s.rect,
    t = a.offset + along;
  if (a.edge === "north") return { x: r.x + t, y: r.y - out };
  if (a.edge === "south") return { x: r.x + t, y: r.y + r.height + out };
  if (a.edge === "west") return { x: r.x - out, y: r.y + t };
  return { x: r.x + r.width + out, y: r.y + t };
}
export type SceneStructure = {
  id: string;
  label: string;
  rect: Rect;
  height: number;
  style: "shop" | "workshop" | "warehouse" | "interior-wall" | "residential" | "mesh-fence";
  blocksMovement: boolean;
  blocksShots: boolean;
  attachments?: SceneAttachment[];
};
export type SceneEnvironment = {
  version: 1;
  recipe:
    "intersection" | "alley" | "office" | "nightclub" | "warehouse" | "garage" | "residential";
  recipeVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;
  composition?: CompositionSelection;
  /** What an outdoor spot in Life was like, in the Game Master's words (`outdoors.ts`). Paint only. */
  outdoors?: OutdoorLook;
  /** What a room the Game Master made up was like (`indoors.ts`). Paint only. */
  indoors?: RoomLook;
  manifest?: ManifestLayout;
  garageHoldout?: GarageHoldoutLayout;
  extraction?: ExtractionLayout;
  /** Room connections are openings, not interactive doors or a second navigation system. */
  interior?: {
    connections: { zoneId: string; from: string; to: string }[];
    access: { id: string; zoneId: string; position: Point; label: string }[];
  };
  /** Exterior approach tiles; doors remain closed, with no implied interior. */
  entrances?: { id: string; structureId: string; position: Point; label: string }[];
  seed: number;
  zones: SceneZone[];
  structures: SceneStructure[];
  clusters: { id: string; kind: string; zoneId: string; reason: string }[];
  /** References canonical cover IDs rather than keeping a second prop position. */
  props: { coverId: string; art: EnvironmentArt; rotation: 0 | 90; clusterId: string }[];
  /** Nonblocking dressing only. Substantial objects must be props or structures. */
  dressing: {
    id: string;
    kind: (typeof DRESSING_KINDS)[number];
    position: Point;
    clusterId: string;
  }[];
};
export function rectInside(inner: Rect, outer: Rect) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}
export function rectsOverlap(a: Rect, b: Rect) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
const fail = (): never => {
  throw new Error("Invalid saved scene composition.");
};
function obj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return fail();
  return v as Record<string, unknown>;
}
function str(v: unknown): string {
  return typeof v === "string" && v.length > 0 && v.length <= 160 ? v : fail();
}
function num(v: unknown, min: number, max: number): number {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : fail();
}
function list(v: unknown, max: number): unknown[] {
  return Array.isArray(v) && v.length <= max ? v : fail();
}
function choice<T extends string>(v: unknown, values: readonly T[]): T {
  return values.includes(v as T) ? (v as T) : fail();
}
function bool(v: unknown): boolean {
  return typeof v === "boolean" ? v : fail();
}
function rectangle(v: unknown, thin = false): Rect {
  const r = obj(v);
  const out = {
    x: num(r["x"], -20, 120),
    y: num(r["y"], -20, 120),
    width: num(r["width"], thin ? 0.5 : 2, 120),
    height: num(r["height"], thin ? 0.5 : 2, 120),
  };
  if (Object.values(out).some((n) => n % (thin ? 0.25 : 2))) fail();
  return out;
}
/** Closed vocabulary, bounded geometry, referential integrity; no catalog regeneration. */
export function readSceneEnvironment(value: unknown, arena: Arena): SceneEnvironment {
  const r = obj(value);
  if (
    r["version"] !== 1 ||
    ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(r["recipeVersion"] as number)
  )
    fail();
  const ids = new Set<string>();
  const id = (v: unknown) => {
    const key = str(v);
    if (ids.has(key)) fail();
    ids.add(key);
    return key;
  };
  const zones = list(r["zones"], 64).map((v) => {
    const z = obj(v);
    if (z["floorUse"] !== undefined && z["kind"] !== "aisle") fail();
    return {
      id: id(z["id"]),
      kind: choice(z["kind"], ZONE_KINDS),
      ...(z["floorUse"] === undefined ? {} : { floorUse: choice(z["floorUse"], FLOOR_USES) }),
      rect: rectangle(z["rect"]),
      axis: choice(z["axis"], ["x", "y"] as const),
    };
  });
  const structures = list(r["structures"], 128).map((v) => {
    const s = obj(v);
    return {
      id: id(s["id"]),
      label: str(s["label"]),
      rect: rectangle(
        s["rect"],
        s["style"] === "mesh-fence" ||
          ((r["recipeVersion"] as number) >= 4 && s["style"] === "interior-wall"),
      ),
      height: num(s["height"], 1, 12),
      style: choice(s["style"], [
        "shop",
        "workshop",
        "warehouse",
        "interior-wall",
        "mesh-fence",
        "residential",
      ] as const),
      ...(s["attachments"] === undefined
        ? {}
        : {
            attachments: list(s["attachments"], 8).map((v): SceneAttachment => {
              const a = obj(v);
              return {
                id: id(a["id"]),
                kind: choice(a["kind"], [
                  "awning",
                  "entry-surround",
                  "retail-fascia",
                  "service-surround",
                ] as const),
                edge: choice(a["edge"], ["north", "east", "south", "west"] as const),
                offset: num(a["offset"], 0, 120),
                span: num(a["span"], 1, 8),
                projection: num(a["projection"], 0.1, 2),
                height: num(a["height"], 2.2, 6),
              };
            }),
          }),
      blocksMovement: bool(s["blocksMovement"]),
      blocksShots: bool(s["blocksShots"]),
    };
  });
  for (const s of structures)
    if (s.style === "mesh-fence") {
      // Fence collision must cross tile centres; a thin strip between them would be walk-through.
      const r = s.rect,
        vertical = r.width === 0.5;
      if (
        !s.blocksMovement ||
        s.blocksShots ||
        s.attachments?.length ||
        s.height !== 2 ||
        (vertical
          ? r.height < 2 || r.height % 2 || r.y % 2 || (r.x + 0.25) % 2 !== 1
          : r.height !== 0.5 || r.width < 2 || r.width % 2 || r.x % 2 || (r.y + 0.25) % 2 !== 1) ||
        zones.some(
          (z) =>
            ["aisle", "crosswalk", "doorway", "corridor"].includes(z.kind) &&
            rectsOverlap(z.rect, r),
        )
      )
        fail();
    }
  for (const s of structures)
    for (const a of s.attachments ?? []) {
      const length = ["north", "south"].includes(a.edge) ? s.rect.width : s.rect.height;
      if (s.style === "interior-wall" || a.offset + a.span > length || a.height + 0.25 > s.height)
        fail();
      const start = attachmentPoint(s, a, 0),
        end = attachmentPoint(s, a, a.span, a.projection);
      const footprint = {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(start.x - end.x),
        height: Math.abs(start.y - end.y),
      };
      if (structures.some((other) => other.id !== s.id && rectsOverlap(footprint, other.rect)))
        fail();
    }
  const entrances =
    r["entrances"] === undefined && r["recipeVersion"] === 1
      ? undefined
      : list(r["entrances"], 32).map((v) => {
          const e = obj(v),
            p = obj(e["position"]);
          const position = {
            x: num(p["x"], 1, arena.extent.width - 1),
            y: num(p["y"], 1, arena.extent.height - 1),
          };
          const structureId = str(e["structureId"]);
          const structure = structures.find((s) => s.id === structureId);
          if (!structure || position.x % 2 !== 1 || position.y % 2 !== 1) fail();
          const b = structure!.rect;
          const besideX =
            (position.x === b.x - 1 || position.x === b.x + b.width + 1) &&
            position.y > b.y &&
            position.y < b.y + b.height;
          const besideY =
            (position.y === b.y - 1 || position.y === b.y + b.height + 1) &&
            position.x > b.x &&
            position.x < b.x + b.width;
          const tile = { x: position.x - 1, y: position.y - 1, width: 2, height: 2 };
          if (
            (!besideX && !besideY) ||
            structures.some((s) => rectsOverlap(s.rect, tile)) ||
            arena.cover?.some((c) => rectsOverlap(c.rect, tile))
          )
            fail();
          return { id: id(e["id"]), structureId, position, label: str(e["label"]) };
        });
  if (
    entrances &&
    new Set(entrances.map((e) => `${e.position.x},${e.position.y}`)).size !== entrances.length
  )
    fail();
  const clusters = list(r["clusters"], 64).map((v) => {
    const c = obj(v);
    const zoneId = str(c["zoneId"]);
    if (!zones.some((z) => z.id === zoneId)) fail();
    return { id: id(c["id"]), kind: str(c["kind"]), zoneId, reason: str(c["reason"]) };
  });
  const cluster = (v: unknown) => {
    const key = str(v);
    if (!clusters.some((c) => c.id === key)) fail();
    return key;
  };
  const bindings = new Set<string>();
  const props = list(r["props"], 256).map((v) => {
    const p = obj(v);
    const coverId = str(p["coverId"]);
    const piece = arena.cover?.find((c) => c.id === coverId);
    if (!piece || bindings.has(coverId) || (p["rotation"] !== 0 && p["rotation"] !== 90)) fail();
    bindings.add(coverId);
    const clusterId = cluster(p["clusterId"]);
    const zone = zones.find((z) => z.id === clusters.find((c) => c.id === clusterId)!.zoneId)!;
    if (
      !rectInside(piece!.rect, zone.rect) ||
      structures.some((s) => rectsOverlap(s.rect, piece!.rect)) ||
      zones.some(
        (z) =>
          ["crosswalk", "intersection", "corridor", "doorway", "dance", "aisle"].includes(z.kind) &&
          rectsOverlap(z.rect, piece!.rect),
      )
    )
      fail();
    return {
      coverId,
      art: choice(p["art"], ENVIRONMENT_ART),
      rotation: p["rotation"] as 0 | 90,
      clusterId,
    };
  });
  if (bindings.size !== (arena.cover?.length ?? 0)) fail();
  const dressing = list(r["dressing"], 128).map((v) => {
    const d = obj(v),
      p = obj(d["position"]);
    const position = { x: num(p["x"], -20, 120), y: num(p["y"], -20, 120) };
    const clusterId = cluster(d["clusterId"]);
    const zone = zones.find((z) => z.id === clusters.find((c) => c.id === clusterId)!.zoneId)!;
    if (
      !rectInside({ ...position, width: 0, height: 0 }, zone.rect) ||
      structures.some(
        (s) =>
          position.x > s.rect.x &&
          position.x < s.rect.x + s.rect.width &&
          position.y > s.rect.y &&
          position.y < s.rect.y + s.rect.height,
      )
    )
      fail();
    return { id: id(d["id"]), kind: choice(d["kind"], DRESSING_KINDS), position, clusterId };
  });
  const worldBounds = {
    x: -20,
    y: -20,
    width: arena.extent.width + 40,
    height: arena.extent.height + 40,
  };
  if ([...zones, ...structures].some((item) => !rectInside(item.rect, worldBounds))) fail();
  const seed = num(r["seed"], 0, 4294967295);
  if (!Number.isInteger(seed)) fail();
  for (let i = 0; i < structures.length; i++) {
    if (structures.slice(i + 1).some((s) => rectsOverlap(structures[i]!.rect, s.rect))) fail();
    if (arena.cover?.some((p) => p.id === structures[i]!.id)) fail();
  }
  const interior = readInterior(
    r["interior"],
    zones,
    structures,
    arena,
    (r["recipeVersion"] as number) >= 4,
  );
  const interiorRecipe = ["office", "nightclub", "warehouse", "garage"].includes(
    r["recipe"] as string,
  );
  if (
    interiorRecipe !== Boolean(interior) ||
    (interiorRecipe && ![3, 4, 5, 6].includes(r["recipeVersion"] as number))
  )
    fail();
  return {
    version: 1,
    ...(interior ? { interior } : {}),
    recipe: choice(r["recipe"], [
      "intersection",
      "alley",
      "office",
      "nightclub",
      "warehouse",
      "garage",
      "residential",
    ] as const),
    recipeVersion: r["recipeVersion"] as
      1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15,
    ...((r["recipeVersion"] as number) >= 5
      ? { composition: readCompositionSelection(r["composition"], r["recipe"]) }
      : {}),
    ...(r["outdoors"] === undefined || interiorRecipe
      ? {}
      : { outdoors: readOutdoorLook(r["outdoors"]) }),
    ...(r["indoors"] === undefined || !interiorRecipe
      ? {}
      : { indoors: readRoomLook(r["indoors"]) }),
    ...(entrances ? { entrances } : {}),
    seed,
    zones,
    structures,
    clusters,
    props,
    dressing,
  };
}

/** Opening and both approach points, derived from the saved room boundaries. */
export function doorwayApproaches(door: Rect, a: Rect, b: Rect): Point[] {
  const horizontal =
    (a.x + a.width === door.x && door.x + door.width === b.x) ||
    (b.x + b.width === door.x && door.x + door.width === a.x);
  const vertical =
    (a.y + a.height === door.y && door.y + door.height === b.y) ||
    (b.y + b.height === door.y && door.y + door.height === a.y);
  if (
    horizontal &&
    door.width === 2 &&
    [a, b].every((r) => door.y >= r.y && door.y + door.height <= r.y + r.height)
  )
    return Array.from({ length: door.height / 2 }, (_, i) => [
      { x: door.x - 1, y: door.y + 1 + i * 2 },
      { x: door.x + 1, y: door.y + 1 + i * 2 },
      { x: door.x + 3, y: door.y + 1 + i * 2 },
    ]).flat();
  if (
    vertical &&
    door.height === 2 &&
    [a, b].every((r) => door.x >= r.x && door.x + door.width <= r.x + r.width)
  )
    return Array.from({ length: door.width / 2 }, (_, i) => [
      { x: door.x + 1 + i * 2, y: door.y - 1 },
      { x: door.x + 1 + i * 2, y: door.y + 1 },
      { x: door.x + 1 + i * 2, y: door.y + 3 },
    ]).flat();
  return fail();
}
/** Exterior openings reserve only the in-bounds approach; they add no travel action. */
export function exteriorDoorwayApproaches(
  door: Rect,
  room: Rect,
  extent: Arena["extent"],
): Point[] {
  let outside: Rect;
  if (door.x === 0) outside = { x: -2, y: door.y, width: 2, height: door.height };
  else if (door.x + door.width === extent.width)
    outside = { x: extent.width, y: door.y, width: 2, height: door.height };
  else if (door.y === 0) outside = { x: door.x, y: -2, width: door.width, height: 2 };
  else if (door.y + door.height === extent.height)
    outside = { x: door.x, y: extent.height, width: door.width, height: 2 };
  else return fail();
  return doorwayApproaches(door, room, outside).filter(
    (p) => p.x > 0 && p.y > 0 && p.x < extent.width && p.y < extent.height,
  );
}
function readInterior(
  value: unknown,
  zones: SceneZone[],
  structures: SceneStructure[],
  arena: Arena,
  thin: boolean,
): SceneEnvironment["interior"] {
  if (value === undefined) return undefined;
  const r = obj(value),
    bounds = { x: 0, y: 0, ...arena.extent };
  const spaces = zones.filter((z) => !["aisle", "doorway"].includes(z.kind));
  const doors = zones.filter((z) => z.kind === "doorway");
  if (!spaces.length || zones.some((z) => !rectInside(z.rect, bounds))) fail();
  for (const [i, space] of spaces.entries()) {
    if (
      spaces.slice(i + 1).some((z) => rectsOverlap(space.rect, z.rect)) ||
      // Bars stand inside a room. They divide it and are never one of its walls.
      structures.some((w) => w.style !== "mesh-fence" && rectsOverlap(w.rect, space.rect))
    )
      fail();
  }
  const used = new Set<string>();
  const open = (p: Point) => {
    const tile = { x: p.x - 1, y: p.y - 1, width: 2, height: 2 };
    if (
      !rectInside(tile, bounds) ||
      p.x % 2 !== 1 ||
      p.y % 2 !== 1 ||
      structures.some((w) => rectsOverlap(w.rect, tile)) ||
      arena.cover?.some((c) => rectsOverlap(c.rect, tile))
    )
      fail();
  };
  const connections = list(r["connections"], 32).map((v) => {
    const c = obj(v),
      zoneId = str(c["zoneId"]),
      from = str(c["from"]),
      to = str(c["to"]);
    const door = doors.find((z) => z.id === zoneId),
      a = spaces.find((z) => z.id === from),
      b = spaces.find((z) => z.id === to);
    if (!door || !a || (!b && to !== "outside") || a === b || used.has(zoneId)) fail();
    used.add(zoneId);
    (b
      ? doorwayApproaches(door!.rect, a!.rect, b.rect)
      : exteriorDoorwayApproaches(door!.rect, a!.rect, arena.extent)
    ).forEach(open);
    return { zoneId, from, to };
  });
  if (used.size !== doors.length) fail();
  for (const [i, door] of doors.entries())
    if ([...spaces, ...doors.slice(i + 1)].some((z) => rectsOverlap(z.rect, door.rect))) fail();
  const accessIds = new Set<string>();
  const access = list(r["access"], 64).map((v) => {
    const a = obj(v),
      p = obj(a["position"]),
      zoneId = str(a["zoneId"]),
      key = str(a["id"]);
    const position = {
      x: num(p["x"], 1, arena.extent.width - 1),
      y: num(p["y"], 1, arena.extent.height - 1),
    };
    const zone = spaces.find((z) => z.id === zoneId);
    if (
      !zone ||
      accessIds.has(key) ||
      !rectInside({ x: position.x - 1, y: position.y - 1, width: 2, height: 2 }, zone.rect)
    )
      fail();
    accessIds.add(key);
    open(position);
    return { id: key, zoneId, position, label: str(a["label"]) };
  });
  if (spaces.some((z) => !access.some((a) => a.zoneId === z.id))) fail();
  // A saved interior cannot erase a wall or invent unseen solid space.
  for (let x = 0; x < arena.extent.width; x += 2)
    for (let y = 0; y < arena.extent.height; y += 2) {
      const tile = { x, y, width: 2, height: 2 };
      const floor = [...spaces, ...doors].some((z) => rectInside(tile, z.rect));
      const wall = structures.some(
        (w) =>
          (thin
            ? rectInside({ x: x + 0.875, y: y + 0.875, width: 0.25, height: 0.25 }, w.rect)
            : rectInside(tile, w.rect)) &&
          w.blocksMovement &&
          w.blocksShots,
      );
      if (floor === wall) fail();
      // Adjacent blocked cells must have continuous wall between their centres.
      if (thin && wall)
        for (const [dx, dy] of [
          [2, 0],
          [0, 2],
        ]) {
          const neighbor = { x: x + dx!, y: y + dy!, width: 2, height: 2 };
          if (
            rectInside(neighbor, bounds) &&
            ![...spaces, ...doors].some((z) => rectInside(neighbor, z.rect))
          ) {
            const bridge = {
              x: x + 0.875 + dx! / 2,
              y: y + 0.875 + dy! / 2,
              width: 0.25,
              height: 0.25,
            };
            if (
              !structures.some(
                (w) => w.blocksMovement && w.blocksShots && rectInside(bridge, w.rect),
              )
            )
              fail();
          }
        }
    }
  return { connections, access };
}

/** Add facade-bound thresholds at saved exterior approaches before orientation transforms. */
export function addEntranceSurrounds(
  environment: SceneEnvironment,
  kind: "entry-surround" | "service-surround",
): void {
  for (const entrance of environment.entrances ?? []) {
    const host = environment.structures.find((s) => s.id === entrance.structureId)!;
    const r = host.rect,
      p = entrance.position;
    const edge =
      p.x === r.x - 1
        ? "west"
        : p.x === r.x + r.width + 1
          ? "east"
          : p.y === r.y - 1
            ? "north"
            : "south";
    const offset = edge === "west" || edge === "east" ? p.y - r.y - 1 : p.x - r.x - 1;
    host.attachments = [
      ...(host.attachments ?? []),
      {
        id: `${entrance.id}_surround`,
        kind,
        edge,
        offset,
        span: 2,
        projection: 0.2,
        height: 2.5,
      },
    ];
  }
}
