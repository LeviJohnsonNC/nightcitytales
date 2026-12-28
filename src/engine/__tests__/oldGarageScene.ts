/**
 * Test only. Nothing offers these jobs any more, but the old board can still finish a fight that
 * was saved on one, so its tests build that fight here.
 */
import type { AuthoredScene } from "../authoredScene";
import { rectContains } from "../battlefield";
import { snapshotBattlefield } from "../battlefieldSnapshot";
import { besideGridRect, samePoint, blockedTiles, centreOf, tileKey, tilesFor } from "../grid";
import { GARAGE_LOOKOUT, GARAGE_MECHANIC, GARAGE_RAIDER, inRepairBay } from "../garageHoldout";
import { composeInterior } from "../interiorRecipes";
import { threatFor } from "../threats";

export const GARAGE_LAYOUTS = [
  {
    seed: 1,
    label: "Workshop and shared vehicle bay",
    cabinId: "west_bay_vehicle_cabin",
    mechanic: { x: 17, y: 9 },
    raider: { x: 11, y: 19 },
    lookout: { post: { x: 13, y: 7 }, connector: { x: 11, y: 7 }, boardingPost: { x: 19, y: 11 } },
  },
  {
    seed: 2,
    label: "Two vehicle halls",
    cabinId: "main_bay_vehicle_cabin",
    mechanic: { x: 9, y: 11 },
    raider: { x: 21, y: 7 },
    lookout: { post: { x: 13, y: 9 }, connector: { x: 15, y: 11 }, boardingPost: { x: 11, y: 15 } },
  },
] as const;

export function composeGarageHoldout(
  identity: string,
  locationKey: string,
  seed?: number,
): AuthoredScene {
  const hash = [...identity].reduce(
    (sum, char) => Math.imul(sum ^ char.charCodeAt(0), 16777619),
    2166136261,
  );
  const plan =
    GARAGE_LAYOUTS.find((layout) => layout.seed === seed) ??
    GARAGE_LAYOUTS[(hash >>> 0) % GARAGE_LAYOUTS.length]!;
  const scene = composeInterior("garage", plan.seed);
  const arena = scene.layout.arena;
  const env = arena.environment!;
  const cabin = arena.cover!.find((piece) => piece.id === plan.cabinId)!;
  const doorId = env.interior!.connections.find(
    (door) => door.from === "reception" && door.to === "outside",
  )!.zoneId;
  const streetDoor = env.zones.find((zone) => zone.id === doorId)!;
  const blocked = blockedTiles(arena, {});
  const open = tilesFor(arena)
    .filter((tile) => !blocked.has(tileKey(tile)))
    .map(centreOf);
  env.garageHoldout = {
    cabinId: cabin.id,
    mechanic: plan.mechanic,
    board: open.filter(
      (point) => besideGridRect(point, cabin.rect) && !samePoint(point, plan.mechanic),
    ),
    bay: open.filter((point) => inRepairBay(plan.mechanic, point)),
    retreat: open.filter((point) => rectContains(streetDoor.rect, point)),
    lookout: plan.lookout,
  };
  const profile = { ...threatFor("street_thug") };
  arena.hostileSlots = [plan.raider, plan.lookout.post];
  return {
    ...scene,
    locationKey,
    template: "adventure-composition",
    anchor: `adventure-v1:${identity}`,
    narration:
      "Inez works on the engine in the marked bay. One raider is coming for her. A lookout watches a connector between rooms.",
    layout: snapshotBattlefield(arena),
    actors: [
      {
        id: GARAGE_MECHANIC,
        name: "Inez Calder",
        side: "neutral",
        position: plan.mechanic,
        profile: null,
      },
      { id: GARAGE_RAIDER, name: "Bay raider", side: "hostile", position: plan.raider, profile },
      {
        id: GARAGE_LOOKOUT,
        name: "Raider lookout",
        side: "hostile",
        position: plan.lookout.post,
        profile,
      },
    ],
  };
}
