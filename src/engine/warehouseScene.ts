import type { AuthoredScene } from "./authoredScene";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { rectContains, type Point } from "./battlefield";
import { shotObstacles } from "./cover";
import {
  besideGridRect,
  samePoint,
  centreOf,
  reachableTiles,
  tileKey,
  tileOf,
  tilesFor,
} from "./grid";
import { compositionChoice } from "./sceneComposition";
import { composeInterior } from "./interiorRecipes";
import { threatFor } from "./threats";

// These programs have different door/rack relationships. Each names a section and
// a starting post inside its own generated floor plan.
const warehouseLayouts = [
  { seed: 1, rackId: "work_rack_0_near_bay_west", guard: { x: 13, y: 11 } },
  { seed: 4, rackId: "work_rack_0_near_bay_west", guard: { x: 13, y: 11 } },
  { seed: 2, rackId: "work_rack_0_far_bay_east", guard: { x: 11, y: 23 } },
  { seed: 5, rackId: "work_rack_0_far_bay_east", guard: { x: 11, y: 23 } },
  { seed: 3, rackId: "work_rack_0_far_bay_east", guard: { x: 7, y: 11 } },
  { seed: 7, rackId: "work_rack_0_far_bay_east", guard: { x: 7, y: 11 } },
];

export const WAREHOUSE_MANIFEST_SEEDS = warehouseLayouts.map(({ seed }) => seed);

export function composeWarehouseManifest(
  identity: string,
  locationKey: string,
  variant?: number,
): AuthoredScene {
  let hash = 2166136261;
  for (const character of identity) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  const index =
    variant ?? compositionChoice(hash >>> 0, "warehouse-manifest", warehouseLayouts.length);
  const choice = warehouseLayouts[index];
  if (!choice) throw new Error("Unknown warehouse plan.");
  const hasShutter = choice.seed === 3 || choice.seed === 7;
  const scene = composeInterior(
    "warehouse",
    choice.seed,
    hasShutter ? "warehouse-shutter" : undefined,
  );
  const { arena } = scene.layout;
  const env = arena.environment!;
  const rack = arena.cover!.find((piece) => piece.id === choice.rackId)!;
  const exitZone = env.interior!.connections.find(
    (connection) => connection.to === "outside",
  )!.zoneId;
  const exitDoor = env.zones.find((zone) => zone.id === exitZone)!.rect;
  const field = reachableTiles({
    arena,
    cover: {},
    from: tileOf(arena, arena.playerStart),
    allowance: 1000,
    occupied: [choice.guard],
  });
  const open = tilesFor(arena)
    .filter((tile) => field.has(tileKey(tile)))
    .map(centreOf);
  const pickup = open.filter((point) => besideGridRect(point, rack.rect));
  const exit = open.filter((point) => rectContains(exitDoor, point));
  if (
    !pickup.length ||
    !exit.length ||
    samePoint(arena.playerStart, choice.guard) ||
    shotObstacles(arena, arena.playerStart, choice.guard, {}).length === 0
  )
    throw new Error("The warehouse needs a reachable manifest and a screened entry.");
  env.manifest = {
    rackId: rack.id,
    pickup,
    exit,
    // The western lane stays open. Raising the shutter reopens the other three squares.
    ...(hasShutter
      ? { shutter: { rect: { x: 6, y: 18, width: 6, height: 2 }, panel: { x: 9, y: 11 } } }
      : {}),
  };
  rack.label = "Manifest rack";
  const guard = {
    id: "depot_guard",
    name: "Depot guard",
    side: "hostile" as const,
    position: choice.guard,
    profile: { ...threatFor("corp_security") },
  };
  arena.hostileSlots = [guard.position];
  return {
    ...scene,
    locationKey,
    template: "adventure-composition",
    anchor: `adventure-v1:${identity}`,
    narration:
      "The signed manifest is on a rack. A depot guard is on shift. The loading door is open.",
    layout: snapshotBattlefield(arena),
    actors: [guard],
  };
}
