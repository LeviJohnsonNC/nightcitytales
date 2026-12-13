import { rectContains, type Arena, type Point, type Rect } from "./battlefield";
import { rectInside } from "./sceneEnvironment";
import shutterRules from "@/data/rules/warehouse-shutter.json";
import type { CoverDamage } from "./cover";
import {
  besideGridRect,
  samePoint,
  blockedTiles,
  TILE_METRES,
  pathTo,
  reachableTiles,
  tileKey,
  tileOf,
  centreOf,
  type ReachField,
} from "./grid";
import { shotObstacles } from "./cover";

export type ManifestLayout = {
  /** The offer’s target for generated jobs. Older layouts carry the original manifest. */
  item?: string;
  rackId: string;
  pickup: Point[];
  exit: Point[];
  shutter?: { rect: Rect; panel: Point };
};

export const WAREHOUSE_SHUTTER_CHECK = { skillId: shutterRules.skillId, dv: shutterRules.dv };
export const WAREHOUSE_SHUTTER_ID = "warehouse_loading_shutter";
export const WAREHOUSE_SHUTTER_HEIGHT = 2.4;

export function warehouseShutterIntent(input: string): boolean {
  return /^(open|raise|unjam|try to open) (the )?(loading )?shutter[.!]*$/i.test(input.trim());
}

/** Derive live collision from the saved layout and the committed interaction. */
export function warehouseGround(arena: Arena, shutterOpen: boolean): Arena {
  const environment = arena.environment;
  const shutter = environment?.manifest?.shutter;
  if (!environment || !shutter || shutterOpen) return arena;
  return {
    ...arena,
    environment: {
      ...environment,
      structures: [
        ...environment.structures,
        {
          id: WAREHOUSE_SHUTTER_ID,
          label: "Loading shutter",
          rect: shutter.rect,
          height: WAREHOUSE_SHUTTER_HEIGHT,
          style: "interior-wall",
          blocksMovement: true,
          blocksShots: true,
        },
      ],
    },
  };
}

export function warehouseShutterInReach(at: Point, panel: Point): boolean {
  return Math.abs(at.x - panel.x) + Math.abs(at.y - panel.y) <= TILE_METRES;
}

/** Compare pickup squares and the exposure at this Move's stopping point. */
export function manifestRoutes(input: {
  arena: Arena;
  layout: Pick<ManifestLayout, "pickup" | "exit"> & { service?: Point[]; controls?: Point[] };
  cover: CoverDamage;
  from: Point;
  occupied: Point[];
  hostiles: Point[];
  moveField: ReachField;
}) {
  const { arena, layout, cover, hostiles, moveField } = input;
  const field = reachableTiles({
    arena,
    cover,
    from: tileOf(arena, input.from),
    occupied: input.occupied,
    allowance: Infinity,
  });
  const destinations = (points: Point[], visits = field) =>
    points
      .flatMap((point) => visits.get(tileKey(tileOf(arena, point))) ?? [])
      .sort((a, b) => a.cost - b.cost);
  const pickup = destinations(layout.pickup);
  const closest = pickup[0];
  const screened =
    hostiles.length > 0
      ? pickup.find(({ tile }) =>
          hostiles.every((at) => shotObstacles(arena, at, centreOf(tile), cover).length > 0),
        )
      : undefined;
  const approach = (goal: typeof closest) => {
    if (!goal) return null;
    const path = pathTo(field, goal.tile) ?? [];
    const later = path.findIndex((tile) => !moveField.has(tileKey(tile)));
    const stopIndex = later < 0 ? path.length - 1 : later - 1;
    const next = stopIndex > 0 ? path[stopIndex] : undefined;
    return {
      cost: goal.cost,
      next,
      stopExposed: next
        ? hostiles.some((at) => shotObstacles(arena, at, centreOf(next), cover).length === 0)
        : null,
      destination: centreOf(goal.tile),
      arrivesThisMove: moveField.has(tileKey(goal.tile)),
      continuation: later > 0 ? path.slice(stopIndex).map(centreOf) : [],
      remainingCost: goal.cost - (next ? moveField.get(tileKey(next))!.cost : 0),
    };
  };
  // An empty-room traversal diagnoses a disconnected route only. Never
  // return a destination or a command path from that hypothetical field.
  let empty: ReachField | undefined;
  const blocked: Partial<
    Record<ManifestRouteKind, { reason: "occupied" | "terrain"; path: Point[] }>
  > = {};
  function route(kind: ManifestRouteKind, points: Point[]) {
    const goal = destinations(points)[0];
    if (goal) return approach(goal);
    empty ??= reachableTiles({
      arena,
      cover,
      from: tileOf(arena, input.from),
      allowance: Infinity,
    });
    const clear = destinations(points, empty)[0];
    if (!clear) {
      blocked[kind] = { reason: "terrain", path: [] };
      return null;
    }
    // Stop at the last reachable square before the obstruction. Rebuild
    // the actual route there to respect occupied diagonal corners.
    let end = tileOf(arena, input.from);
    for (const tile of pathTo(empty, clear.tile) ?? []) {
      if (!moveField.has(tileKey(tile))) break;
      end = tile;
    }
    blocked[kind] = { reason: "occupied", path: (pathTo(moveField, end) ?? []).map(centreOf) };
    return null;
  }
  return {
    blocked,
    pickup: route("pickup", layout.pickup),
    screened: screened !== closest ? approach(screened) : null,
    exit: route("exit", layout.exit),
    service: layout.service ? route("service", layout.service) : null,
    door: layout.controls ? route("door", layout.controls) : null,
  };
}
export type ManifestRouteKind = "pickup" | "screened" | "exit" | "service" | "door";
export type ManifestOutcome = "delivered" | "withdrew" | "defeated";
export type ManifestCommand = "pickup" | "extract" | "withdraw" | "finish";

export function manifestOutcome(value: unknown): ManifestOutcome | null {
  return value === "delivered" || value === "withdrew" || value === "defeated" ? value : null;
}

export function manifestCommand(input: string): ManifestCommand | null {
  const words = input
    .trim()
    .toLowerCase()
    .replace(/[.!]+$/, "");
  if (/^(take|pick up|grab) (the )?(warehouse )?manifest$/.test(words)) return "pickup";
  if (/^(extract|leave with (the )?manifest)$/.test(words)) return "extract";
  if (/^(withdraw|leave empty-handed)$/.test(words)) return "withdraw";
  if (/^finish (the )?recovery$/.test(words)) return "finish";
  return null;
}

export function readManifestLayout(raw: unknown, arena: Arena): ManifestLayout {
  const value = raw as Partial<ManifestLayout> | null;
  const rack = arena.cover?.find((c) => c.id === value?.rackId);
  const openings = arena.environment?.interior?.connections
    .filter((c) => c.to === "outside")
    .map((c) => arena.environment!.zones.find((z) => z.id === c.zoneId)!.rect);
  const recipe = arena.environment?.recipe;
  if (
    (recipe !== "warehouse" && !(recipe === "office" && value?.item)) ||
    !rack ||
    !openings?.length
  )
    throw new Error("Invalid warehouse manifest anchors.");
  const field = reachableTiles({
    arena,
    cover: {},
    from: tileOf(arena, arena.playerStart),
    allowance: 1000,
  });
  const blocked = blockedTiles(arena, {});
  const read = (points: unknown, valid: (p: Point) => boolean) => {
    if (!Array.isArray(points) || !points.length || points.length > 16)
      throw new Error("Invalid warehouse manifest access.");
    const seen = new Set<string>();
    return points.map((point: Point | null) => {
      if (!point || !Number.isInteger(point.x) || !Number.isInteger(point.y))
        throw new Error("Invalid warehouse manifest position.");
      const { x, y } = point;
      const tile = tileOf(arena, point);
      const key = tileKey(tile);
      if (
        !samePoint(centreOf(tile), point) ||
        seen.has(key) ||
        blocked.has(key) ||
        !field.has(key) ||
        !valid(point)
      )
        throw new Error("Unreachable warehouse manifest position.");
      seen.add(key);
      return { x, y };
    });
  };
  if (
    value?.item !== undefined &&
    (typeof value.item !== "string" || !value.item.trim() || value.item.length > 120)
  )
    throw new Error("Invalid retrieval item.");
  const manifest: ManifestLayout = {
    ...(value?.item ? { item: value.item } : {}),
    rackId: rack.id,
    pickup: read(value?.pickup, (p) => besideGridRect(p, rack.rect)),
    exit: read(value?.exit, (p) =>
      openings.some((r) => p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height),
    ),
  };
  if (value?.shutter !== undefined) {
    const { rect, panel } = value.shutter ?? {};
    const env = arena.environment;
    const opening = env?.interior?.connections.find((c) => c.from === "staging" && c.to === "hall");
    const doorway = env?.zones.find((zone) => zone.id === opening?.zoneId);
    if (
      !rect ||
      !panel ||
      !doorway ||
      ![rect.x, rect.y, rect.width, rect.height].every(
        (n) => Number.isInteger(n) && n % TILE_METRES === 0,
      ) ||
      rect.width < TILE_METRES ||
      rect.height < TILE_METRES ||
      !rectInside(rect, doorway.rect) ||
      !samePoint(centreOf(tileOf(arena, panel)), panel) ||
      rectContains(rect, panel) ||
      blocked.has(tileKey(tileOf(arena, panel))) ||
      env?.structures.some((s) => s.id === WAREHOUSE_SHUTTER_ID) ||
      !manifest.pickup.some((p) => warehouseShutterInReach(p, panel))
    )
      throw new Error("Invalid warehouse shutter position.");
    manifest.shutter = {
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      panel: { x: panel.x, y: panel.y },
    };
    const closed = warehouseGround({ ...arena, environment: { ...env!, manifest } }, false);
    const reach = reachableTiles({
      arena: closed,
      cover: {},
      from: tileOf(closed, closed.playerStart),
      allowance: Infinity,
    });
    if (
      ![...manifest.pickup, ...manifest.exit, panel].every((p) =>
        reach.has(tileKey(tileOf(closed, p))),
      )
    )
      throw new Error("The closed shutter must leave an approach and an exit.");
  }
  return manifest;
}

export function manifestAction(
  input: {
    layout: ManifestLayout;
    at: Point;
    taken: boolean;
    actionReady: boolean;
    uncontested: boolean;
    canAct: boolean;
  },
  command: ManifestCommand,
): string | null {
  if (!input.canAct) return "Wait until you can act.";
  const item = input.layout.item ?? "the manifest";
  const exit = input.layout.item ? "an exit" : "the loading exit";
  if (command === "finish" && input.layout.item) return "Recover the item and reach an exit.";
  if (command === "finish") return input.uncontested ? null : "The guard is still here.";
  if (command === "extract" || command === "withdraw") {
    if (command === "extract" && !input.taken) return `Take ${item} before extracting.`;
    if (command === "withdraw" && input.taken) return `You have ${item}. Extract at ${exit}.`;
    return input.layout.exit.some((p) => samePoint(p, input.at)) ? null : `Move to ${exit} first.`;
  }
  if (input.taken) return `You already have ${item}.`;
  if (!input.layout.pickup.some((p) => samePoint(p, input.at)))
    return input.layout.item
      ? "Move beside the marked pickup point first."
      : "Move beside the manifest rack first.";
  return input.actionReady ? null : `Action spent. Picking up ${item} costs one Action.`;
}

/** Score legal destinations by sight and walking distance to the spot the guard is protecting. */
export function manifestGuardMove(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  toward: Point[];
  target: Point | null;
  /** Prefer a post off busy thresholds without making them impassable. */
  circulation?: Point[];
  occupied: Point[];
  allowance: number;
}) {
  const origin = tileOf(input.arena, input.from);
  const field = reachableTiles({ ...input, from: origin });
  const goalFields = input.toward.map((p) =>
    reachableTiles({ ...input, from: tileOf(input.arena, p), allowance: 1000, occupied: [] }),
  );
  const rank = (tile: ReturnType<typeof tileOf>, cost: number) => {
    const p = centreOf(tile);
    const key = tileKey(tile);
    const distance = Math.min(...goalFields.map((f) => f.get(key)?.cost ?? 1000));
    const seesGoal = input.toward.some(
      (g) => shotObstacles(input.arena, p, g, input.cover).length === 0,
    );
    const losesSight =
      input.target && shotObstacles(input.arena, p, input.target, input.cover).length > 0;
    // Stand near enough to keep the approach contested without sitting on the interaction tile.
    return (
      Math.abs(distance - 2) * 2 +
      (seesGoal ? 0 : 5) +
      (losesSight ? 1.5 : 0) +
      cost * 0.15 +
      (input.circulation?.some((at) => samePoint(at, p)) ? 12 : 0) +
      (distance === 0 ? 5 : 0)
    );
  };
  let best = origin;
  let score = rank(best, 0);
  for (const { tile, cost } of field.values()) {
    const next = rank(tile, cost);
    if (next < score) {
      score = next;
      best = tile;
    }
  }
  return (pathTo(field, best) ?? [origin]).map(centreOf);
}
