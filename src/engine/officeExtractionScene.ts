import type { AuthoredScene } from "./authoredScene";
import { rectContains, type Point } from "./battlefield";
import { snapshotBattlefield } from "./battlefieldSnapshot";
import { shotObstacles } from "./cover";
import { centreOf, reachableTiles, samePoint, tileOf } from "./grid";
import { composeInterior } from "./interiorRecipes";
import type { Mission } from "./mission";
import { seedFromJobId } from "./missions/generator";
import { EXTRACTION_CONTACT, extractionAdjacent, type OfficeMeeting } from "./officeExtraction";

export type RendezvousOption = {
  meeting: OfficeMeeting;
  scene: AuthoredScene;
  approach: number;
  toService: number;
  exposed: boolean;
};

export function officeRendezvousOptions(mission: Mission, identity: string, locationKey: string) {
  const contact = mission.extraction?.contact;
  const guard = mission.force?.members[0];
  const seed = seedFromJobId(mission.id);
  if (!contact || !guard || seed === null || mission.offer?.placeKey !== locationKey)
    throw new Error("This office does not match the extraction offer.");

  const scene = composeInterior("office", seed, "office-rendezvous");
  const arena = scene.layout.arena;
  const environment = arena.environment!;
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
    if (to !== "outside") return [];
    const door = environment.zones.find(({ id }) => id === zoneId)!;
    return [
      {
        label: from === "reception" ? "Reception exit" : "Service exit",
        squares: open
          .filter(({ point }) => rectContains(door.rect, point))
          .map(({ point }) => point),
      },
    ];
  });
  const service = exits.find((exit) => exit.label === "Service exit");
  if (!service || exits.length !== 2 || exits.some((exit) => !exit.squares.length))
    throw new Error("The office needs two reachable exits.");

  arena.label = `${mission.offer.district} · ${mission.offer.placeName}`;
  arena.hostileSlots = [guardAt];
  const serviceRoutes = service.squares.flatMap((square) => field(square, [guardAt]));
  const toService = (at: Point) =>
    Math.min(...serviceRoutes.filter(({ point }) => samePoint(at, point)).map(({ cost }) => cost));
  const option = (meeting: OfficeMeeting, candidates: Point[]): RendezvousOption | null => {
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

      return {
        meeting,
        approach: Math.min(...beside.map((other) => other.cost)),
        toService: toService(point),
        exposed: shotObstacles(arena, point, guardAt, {}).length === 0,
        scene: {
          ...scene,
          locationKey,
          template: "adventure-composition",
          anchor: `adventure-v1:${identity}`,
          narration: `${contact} is waiting ${meeting === "work" ? "in the work area" : "inside the service entrance"}. Leave together through reception or the service exit.`,
          layout: snapshotBattlefield({
            ...arena,
            environment: { ...environment, extraction: { exits, meeting } },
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
  if (!work) throw new Error("The office needs a reachable work-area meeting.");
  const landing = environment.zones.find((zone) => zone.id === "service_landing")!;
  const nearby = open
    .map(({ point }) => point)
    .filter((point) => rectContains(landing.rect, point))
    .sort((a, b) => toService(a) - toService(b));
  const serviceMeeting = option("service", nearby);
  if (!serviceMeeting)
    throw new Error("The service entrance needs room for the contact and runner.");
  return { work, service: serviceMeeting };
}
