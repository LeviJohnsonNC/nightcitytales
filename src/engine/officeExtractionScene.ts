import type { AuthoredScene } from "./authoredScene";
import { rectContains } from "./battlefield";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { centreOf, reachableTiles, samePoint, tileOf } from "./grid";
import { composeInterior } from "./interiorRecipes";
import type { Mission } from "./mission";
import { seedFromJobId } from "./missions/generator";
import { EXTRACTION_CONTACT, extractionAdjacent } from "./officeExtraction";

export function composeOfficeExtraction(
  mission: Mission,
  identity: string,
  locationKey: string,
): AuthoredScene {
  const contact = mission.extraction?.contact;
  const guard = mission.force?.members[0];
  const seed = seedFromJobId(mission.id);
  if (!contact || !guard || seed === null || mission.offer?.placeKey !== locationKey)
    throw new Error("This office does not match the extraction offer.");

  const scene = composeInterior("office", seed);
  const arena = scene.layout.arena;
  const environment = arena.environment!;
  const guardAt = scene.actors[0]!.position;
  const field = (occupied: typeof arena.hostileSlots) =>
    [
      ...reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: Infinity,
        occupied,
      }).values(),
    ].map(({ tile }) => centreOf(tile));
  const open = field([guardAt]);
  const workspace = environment.zones.find(({ id }) => id === "work")!;
  const exits = environment.interior!.connections.flatMap(({ from, to, zoneId }) => {
    if (to !== "outside") return [];
    const door = environment.zones.find(({ id }) => id === zoneId)!;
    return [
      {
        label: from === "reception" ? "Reception exit" : "Service exit",
        squares: open.filter((point) => rectContains(door.rect, point)),
      },
    ];
  });
  const contactAt = open.find((point) => {
    if (!rectContains(workspace.rect, point)) return false;
    const around = field([guardAt, point]);
    return (
      exits.every(({ squares }) =>
        squares.some((square) => around.some((p) => samePoint(p, square))),
      ) && around.some((other) => extractionAdjacent(point, other))
    );
  });
  if (!contactAt || exits.length !== 2 || exits.some(({ squares }) => !squares.length))
    throw new Error("The office needs a reachable contact and two exits.");

  environment.extraction = { exits };
  arena.label = `${mission.offer.district} · ${mission.offer.placeName}`;
  arena.hostileSlots = [guardAt];
  return {
    ...scene,
    locationKey,
    template: "adventure-composition",
    anchor: `adventure-v1:${identity}`,
    narration: `${contact} is waiting in the work area. Get them out alive.`,
    layout: snapshotBattlefield(arena),
    actors: [
      {
        id: EXTRACTION_CONTACT,
        name: contact,
        side: "neutral",
        position: contactAt,
        profile: null,
      },
      {
        id: guard.key,
        name: guard.name,
        side: "hostile",
        position: guardAt,
        profile: guard.profile,
      },
    ],
  };
}
