import rules from "@/data/rules/garage-holdout.json";
import { rangeMetres, rectContains, type Arena, type Point } from "./battlefield";
import type { EncounterState } from "./encounter";
import { shotObstacles, type CoverDamage } from "./cover";
import { singleShotDV, type WeaponRangeType } from "./combatTables";
import { mentalityRow } from "./morale";
import {
  besideGridRect,
  samePoint,
  centreOf,
  pathTo,
  reachableTiles,
  tileKey,
  tileOf,
} from "./grid";

export const GARAGE_MECHANIC = "garage_mechanic";
export const GARAGE_RAIDER = "garage_raider";
export const GARAGE_LOOKOUT = "garage_shooter";
export const GARAGE_LOOKOUT_MORALE = {
  mentality: mentalityRow(rules.lookoutMorale.mentality).key,
  fromRound: rules.lookoutMorale.fromRound,
};
export const GARAGE_REPAIR_ROUNDS = rules.repairRounds;

export type GarageHoldoutLayout = {
  cabinId: string;
  mechanic: Point;
  bay: Point[];
  board: Point[];
  retreat: Point[];
  /** Frozen for new scenes. Older encounters retain the original lookout behavior. */
  lookout?: { post: Point; connector: Point; boardingPost: Point };
};

export type GarageOutcome = "escaped" | "withdrew" | "defeated";
export type GarageCommand = Exclude<GarageOutcome, "defeated">;

export function garageOutcome(value: unknown): GarageOutcome | null {
  return value === "escaped" || value === "withdrew" || value === "defeated" ? value : null;
}

export function inRepairBay(mechanic: Point, at: Point) {
  return Math.abs(mechanic.x - at.x) + Math.abs(mechanic.y - at.y) <= rules.contestRadiusMetres;
}

export function garageHoldoutStatus(
  layout: GarageHoldoutLayout,
  rounds: number,
  hostiles: Point[],
) {
  return {
    ready: rounds >= GARAGE_REPAIR_ROUNDS,
    contested: hostiles.some((at) => layout.bay.some((point) => samePoint(point, at))),
    rounds,
  };
}

export function standingGarageHostiles(
  state: EncounterState,
  data: Record<string, { position: Point }>,
) {
  return Object.values(state.combatants).flatMap((actor) =>
    actor.side === "hostile" && !actor.defeated && data[actor.id] ? [data[actor.id]!.position] : [],
  );
}

export function advanceGarageRepair(
  layout: GarageHoldoutLayout,
  rounds: number,
  hostiles: Point[],
) {
  const status = garageHoldoutStatus(layout, rounds, hostiles);
  return status.ready || status.contested
    ? status
    : garageHoldoutStatus(layout, rounds + 1, hostiles);
}

export function garageHoldoutRefusal(
  input: {
    layout: GarageHoldoutLayout;
    position: Point;
    ready: boolean;
    canAct: boolean;
  },
  command: GarageCommand,
): string | null {
  if (!input.canAct) return "Wait until you can act.";
  if (command === "escaped" && !input.ready) return "The mechanic is still working on the car.";
  const destinations = command === "escaped" ? input.layout.board : input.layout.retreat;
  if (destinations.some((point) => samePoint(input.position, point))) return null;
  return command === "escaped"
    ? "Move to a boarding square beside the car."
    : "Move to the street exit first.";
}

/** A raider heads for a reachable bay square, even when the route starts away from the car. */
export function garageRaiderPath(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  occupied: Point[];
  allowance: number;
  bay: Point[];
}) {
  const field = reachableTiles({
    ...input,
    from: tileOf(input.arena, input.from),
    allowance: Infinity,
  });
  const goal = input.bay
    .flatMap((point) => field.get(tileKey(tileOf(input.arena, point))) ?? [])
    .sort((a, b) => a.cost - b.cost)[0];
  const path = goal && pathTo(field, goal.tile);
  return (path ?? [])
    .filter((tile) => field.get(tileKey(tile))!.cost <= input.allowance)
    .map(centreOf);
}

export type GarageEnemyIntent = {
  label: string;
  movement: string;
  path: Point[];
  /** Shots into the watched lane from the projected stopping point. */
  lane: Point[];
};

export function garageEnemyIntent(input: {
  arena: Arena;
  cover: CoverDamage;
  layout: GarageHoldoutLayout;
  ready: boolean;
  key: string;
  from: Point;
  rangeType: WeaponRangeType | null;
  occupied: Point[];
  allowance: number;
}): GarageEnemyIntent | null {
  const { layout, key, from, ready, rangeType, arena, cover } = input;
  if (key === GARAGE_RAIDER) {
    const inBay = layout.bay.some((point) => samePoint(point, from));
    return {
      label: inBay ? "Holding the repair bay" : "Pushing the repair bay",
      movement: "pushes toward the repair bay",
      path: garageRaiderPath({ ...input, bay: layout.bay }),
      lane: [],
    };
  }
  if (key !== GARAGE_LOOKOUT || !layout.lookout) return null;
  const post = ready ? layout.lookout.boardingPost : layout.lookout.post;
  const path = garageRaiderPath({ ...input, bay: [post] });
  const projected = path.at(-1) ?? from;
  const zone = ready ? layout.board : [layout.lookout.connector];
  const lane = rangeType
    ? zone.filter(
        (at) =>
          singleShotDV(rangeType, rangeMetres(projected, at)) !== null &&
          shotObstacles(arena, projected, at, cover).length === 0,
      )
    : [];
  return {
    label: ready
      ? samePoint(from, post)
        ? "Covering the boarding squares"
        : path.length > 1
          ? "Shifting to cover the car"
          : "Holding position"
      : "Watching the connector",
    movement: ready ? "moves to cover the boarding squares" : "moves to watch the connector",
    path,
    lane,
  };
}

/** Validate saved anchors against the resolved garage floor and vehicle. */
export function readGarageHoldoutLayout(raw: unknown, arena: Arena): GarageHoldoutLayout {
  const value = raw as Partial<GarageHoldoutLayout> | null;
  const cabin = arena.cover?.find((piece) => piece.id === value?.cabinId);
  const environment = arena.environment;
  if (environment?.recipe !== "garage" || !cabin || !environment.interior || environment.manifest)
    throw new Error("Invalid garage holdout anchors.");
  const field = reachableTiles({
    arena,
    cover: {},
    from: tileOf(arena, arena.playerStart),
    allowance: Infinity,
  });
  const read = (point: unknown) => {
    const at = point as Partial<Point> | null;
    if (
      !at ||
      typeof at.x !== "number" ||
      typeof at.y !== "number" ||
      !Number.isInteger(at.x) ||
      !Number.isInteger(at.y)
    )
      throw new Error("Invalid garage holdout position.");
    const p = { x: at.x, y: at.y };
    const tile = tileOf(arena, p);
    if (!samePoint(p, centreOf(tile)) || !field.has(tileKey(tile)))
      throw new Error("Unreachable garage holdout position.");
    return p;
  };
  const readList = (points: unknown) => {
    if (!Array.isArray(points) || !points.length || points.length > 24)
      throw new Error("Invalid garage holdout positions.");
    const list = points.map(read);
    if (new Set(list.map((point) => tileKey(tileOf(arena, point)))).size !== list.length)
      throw new Error("Duplicate garage holdout position.");
    return list;
  };
  const mechanic = read(value?.mechanic);
  const bay = readList(value?.bay);
  const board = readList(value?.board);
  const retreat = readList(value?.retreat);
  const exits = environment.interior.connections
    .filter((connection) => connection.to === "outside")
    .flatMap((connection) => environment.zones.find((zone) => zone.id === connection.zoneId) ?? []);
  if (
    !bay.some((point) => samePoint(point, mechanic)) ||
    bay.some((point) => !inRepairBay(mechanic, point)) ||
    board.length < 2 ||
    board.some((point) => samePoint(point, mechanic) || !besideGridRect(point, cabin.rect)) ||
    retreat.some((point) => !exits.some(({ rect }) => rectContains(rect, point)))
  )
    throw new Error("Invalid garage holdout geometry.");
  const lookout = value?.lookout;
  if (lookout === undefined) return { cabinId: cabin.id, mechanic, bay, board, retreat };
  if (!lookout || typeof lookout !== "object") throw new Error("Invalid garage lookout anchors.");
  const post = read(lookout.post);
  const connector = read(lookout.connector);
  const boardingPost = read(lookout.boardingPost);
  const connectorZones = environment.interior.connections
    .filter((connection) => connection.to !== "outside")
    .flatMap((connection) => environment.zones.find((zone) => zone.id === connection.zoneId) ?? []);
  if (
    bay.some((point) => samePoint(point, post)) ||
    board.some((point) => samePoint(point, boardingPost)) ||
    samePoint(mechanic, boardingPost) ||
    samePoint(post, boardingPost) ||
    !connectorZones.some(({ rect }) => rectContains(rect, connector))
  )
    throw new Error("Invalid garage lookout geometry.");
  return {
    cabinId: cabin.id,
    mechanic,
    bay,
    board,
    retreat,
    lookout: { post, connector, boardingPost },
  };
}
