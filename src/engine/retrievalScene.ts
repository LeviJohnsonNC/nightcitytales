import type { AuthoredScene } from "./authoredScene";
import { rectContains } from "./battlefield";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { besideGridRect, centreOf, reachableTiles, tileOf } from "./grid";
import { composeInterior } from "./interiorRecipes";
import type { Mission } from "./mission";
import { seedFromJobId } from "./missions/generator";
import { composeWarehouseManifest } from "./warehouseScene";

export function composeRetrievalScene(
  mission: Mission,
  identity: string,
  locationKey: string,
): AuthoredScene {
  const retrieval = mission.retrieval;
  const guard = mission.force?.members[0];
  const seed = seedFromJobId(mission.id);
  if (!retrieval || !guard || seed === null || mission.offer?.placeKey !== locationKey)
    throw new Error("This retrieval site does not match the fixer’s offer.");

  const scene =
    retrieval.recipe === "warehouse"
      ? composeWarehouseManifest(identity, locationKey)
      : composeInterior("office", seed);
  const arena = scene.layout.arena;
  const environment = arena.environment!;
  const position = scene.actors[0]!.position;
  if (retrieval.recipe === "office") {
    const field = reachableTiles({
      arena,
      cover: {},
      from: tileOf(arena, arena.playerStart),
      allowance: Infinity,
      occupied: [position],
    });
    const open = [...field.values()].map(({ tile }) => centreOf(tile));
    const work = environment.zones.find(({ id }) => id === "work")!;
    const anchors = (arena.cover ?? []).filter(({ rect }) =>
      rectContains(work.rect, {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      }),
    );
    const target = anchors
      .map((anchor) => ({
        rackId: anchor.id,
        pickup: open.filter((point) => besideGridRect(point, anchor.rect)),
      }))
      .find(({ pickup }) => pickup.length > 0);
    const exits = environment
      .interior!.connections.filter(({ to }) => to === "outside")
      .map(({ zoneId }) => environment.zones.find(({ id }) => id === zoneId)!.rect);
    const routes = exits.map((door) => open.filter((point) => rectContains(door, point)));
    if (!target || routes.length < 2 || routes.some((route) => route.length === 0))
      throw new Error("The office needs a reachable item and two exits.");
    environment.manifest = { ...target, exit: routes.flat() };
  }
  const layout = environment.manifest!;
  layout.item = retrieval.item;
  if (retrieval.recipe === "warehouse")
    arena.cover!.find(({ id }) => id === layout.rackId)!.label = "Storage rack";
  arena.hostileSlots = [position];
  arena.label = `${mission.offer.district} · ${mission.offer.placeName ?? retrieval.recipe}`;
  return {
    ...scene,
    locationKey,
    template: "adventure-composition",
    anchor: `adventure-v1:${identity}`,
    narration: `${guard.name} is on watch. Recover ${retrieval.item} and get it outside.`,
    layout: snapshotBattlefield(arena),
    actors: [
      { id: guard.key, name: guard.name, side: "hostile", position, profile: guard.profile },
    ],
  };
}
