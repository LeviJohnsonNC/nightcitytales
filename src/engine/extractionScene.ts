import type { AuthoredScene } from "./authoredScene";
import { rectContains, type Point } from "./battlefield";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { shotObstacles } from "./cover";
import { centreOf, reachableTiles, samePoint, tileOf } from "./grid";
import { composeInterior } from "./interiorRecipes";
import type { Mission } from "./mission";
import { seedFromJobId } from "./missions/generator";
import { EXTRACTION_CONTACT, extractionAdjacent, type ExtractionMeeting } from "./officeExtraction";

export type RendezvousOption = {
  meeting: ExtractionMeeting;
  scene: AuthoredScene;
  approach: number;
  exitDistances: { label: string; distance: number }[];
  exposed: boolean;
};

export const EXTRACTION_RENDEZVOUS = {
  office: {
    entry: "reception",
    work: "the work area",
    alternate: "the service entrance",
    alternatePosition: "inside the service entrance",
    exit: "Service exit",
  },
  warehouse: {
    entry: "receiving",
    work: "the rack hall",
    alternate: "the loading apron",
    alternatePosition: "on the loading apron",
    exit: "Loading exit",
  },
} as const;

export function extractionRendezvousOptions(
  mission: Mission,
  identity: string,
  locationKey: string,
) {
  const extraction = mission.extraction;
  const guard = mission.force?.members[0];
  const seed = seedFromJobId(mission.id);
  if (!extraction || !guard || seed === null || mission.offer?.placeKey !== locationKey)
    throw new Error("This site does not match the extraction offer.");

  const { contact, recipe } = extraction;
  const site = EXTRACTION_RENDEZVOUS[recipe];
  const warehouse = recipe === "warehouse";
  const scene = composeInterior(recipe, seed, warehouse ? undefined : "office-rendezvous");
  const arena = scene.layout.arena;
  const environment = arena.environment!;
  const securityDoorZone = warehouse
    ? undefined
    : environment.interior!.connections.find(
        ({ from, to }) => to !== "outside" && (from === "service" || to === "service"),
      )?.zoneId;
  const guardAt = scene.actors[0]!.position;
  const field = (from: Point, occupied: Point[]) =>
    [
      ...reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, from),
        allowance: Infinity,
        occupied,
      }).values(),
    ].map(({ tile, cost }) => ({ point: centreOf(tile), cost }));
  const open = field(arena.playerStart, [guardAt]);
  const exits = environment.interior!.connections.flatMap(({ from, to, zoneId }) => {
    if (to !== "outside" || (warehouse && from === "service")) return [];
    const door = environment.zones.find(({ id }) => id === zoneId)!;
    return [
      {
        label: from === "reception" ? (warehouse ? "Receiving exit" : "Reception exit") : site.exit,
        squares: open
          .filter(({ point }) => rectContains(door.rect, point))
          .map(({ point }) => point),
      },
    ];
  });
  if (exits.length !== 2 || exits.some((exit) => !exit.squares.length))
    throw new Error("The extraction site needs reachable exits.");

  arena.label = `${mission.offer.district} · ${mission.offer.placeName}`;
  arena.hostileSlots = [guardAt];
  const exitRoutes = exits.map(({ label, squares }) => ({
    label,
    routes: squares.flatMap((square) => field(square, [guardAt])),
  }));
  const distanceFrom = (at: Point, routes: ReturnType<typeof field>) =>
    Math.min(...routes.filter(({ point }) => samePoint(at, point)).map(({ cost }) => cost));
  const alternateRoutes = exitRoutes.find(({ label }) => label === site.exit)!.routes;
  const option = (
    meeting: ExtractionMeeting,
    candidates: Point[],
    accept: (approach: number, distance: number) => boolean = () => true,
  ): RendezvousOption | null => {
    for (const point of candidates) {
      if (
        samePoint(point, arena.playerStart) ||
        exits.some((exit) => exit.squares.some((square) => samePoint(point, square)))
      )
        continue;
      const around = field(arena.playerStart, [guardAt, point]);
      const beside = around.filter((other) => extractionAdjacent(point, other.point));
      if (
        !beside.length ||
        !exits.every((exit) =>
          exit.squares.some((square) => around.some((other) => samePoint(other.point, square))),
        )
      )
        continue;

      const approach = Math.min(...beside.map((other) => other.cost));
      const distance = distanceFrom(point, alternateRoutes);
      if (!accept(approach, distance)) continue;

      return {
        meeting,
        approach,
        exitDistances: exitRoutes.map(({ label, routes }) => ({
          label,
          distance: distanceFrom(point, routes),
        })),
        exposed: shotObstacles(arena, point, guardAt, {}).length === 0,
        scene: {
          ...scene,
          locationKey,
          template: "adventure-composition",
          anchor: `adventure-v1:${identity}`,
          narration: `${contact} is waiting ${meeting === "work" ? `in ${site.work}` : site.alternatePosition}. Leave together through ${warehouse ? "receiving or the loading exit" : "reception or the service exit"}.`,
          layout: snapshotBattlefield({
            ...arena,
            environment: {
              ...environment,
              extraction: { exits, meeting, ...(securityDoorZone ? { securityDoorZone } : {}) },
            },
          }),
          actors: [
            {
              id: EXTRACTION_CONTACT,
              name: contact,
              side: "neutral",
              position: point,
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
        },
      };
    }
    return null;
  };
  const workspace = environment.zones.find((zone) => zone.id === "work")!;
  const work = option(
    "work",
    open.map(({ point }) => point).filter((point) => rectContains(workspace.rect, point)),
  );
  if (!work) throw new Error("The contact needs a reachable meeting in the work area.");
  const alternateZone = warehouse ? "staging" : "service_landing";
  const landing = environment.zones.find((zone) => zone.id === alternateZone)!;
  const nearby = open
    .map(({ point }) => point)
    .filter((point) => rectContains(landing.rect, point))
    .sort((a, b) => distanceFrom(a, alternateRoutes) - distanceFrom(b, alternateRoutes));
  // Keep the persisted "service" key for the alternate meeting at either site.
  const workToAlternateExit = work.exitDistances.find(({ label }) => label === site.exit)!.distance;
  const serviceMeeting = warehouse
    ? option(
        "service",
        nearby,
        (approach, distance) => approach > work.approach && distance < workToAlternateExit,
      )
    : option("service", nearby);
  if (!serviceMeeting)
    throw new Error("The alternate meeting needs room for the contact and runner.");
  return { work, service: serviceMeeting };
}
