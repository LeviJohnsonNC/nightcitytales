import rules from "@/data/rules/garage-holdout.json";
import { rectContains, type Arena, type Point } from "./battlefield";
import type { EncounterState } from "./encounter";
import type { CoverDamage } from "./cover";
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
export const GARAGE_REPAIR_ROUNDS = rules.repairRounds;

export type GarageHoldoutLayout = {
  cabinId: string;
  mechanic: Point;
  bay: Point[];
  board: Point[];
  retreat: Point[];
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
  return { cabinId: cabin.id, mechanic, bay, board, retreat };
}
