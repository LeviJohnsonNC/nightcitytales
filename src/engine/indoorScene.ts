/** The map of a room the Game Master made up.
 *
 * It is one of the floor plans the game already has, chosen by the kind of room it was
 * said to be, with what was said to be in it put in first. The same room is the same map
 * every time: `seed` comes from where it is and what it is called. */
import type { AuthoredScene } from "./authoredScene";
import { roomKindSpec, roomLook, roomThingSpec, type MadeUpRoom } from "./indoors";
import { isRoomPlan } from "./roomPlans";
import { CompositionFitError } from "./sceneClusters";
import { composeRoomPlan } from "./sceneComposer";
import { rectInside, type SceneEnvironment } from "./sceneEnvironment";
import { chance } from "./outdoorScene";

/** How much is lying about on the floor. */
const LITTER = { kept: 0, worn: 0, filthy: 9, ruined: 12 };

export function composeIndoors(seed: number, room: MadeUpRoom): AuthoredScene {
  const { plan, main } = roomKindSpec(room.kind);
  if (!isRoomPlan(plan)) throw new Error(`No floor plan for ${room.kind}`);
  const bare = composeRoomPlan(plan, seed);
  const has = new Set(bare.layout.arena.environment!.clusters.map((c) => c.kind));
  // A flat with a bed in its bedroom does not get a second one beside the sofa.
  const wanted = room.things
    .map(roomThingSpec)
    .filter(({ cluster, same }) => ![cluster, ...same].some((kind) => has.has(kind)))
    .map((thing) => thing.cluster);
  const scene = wanted.length ? withThings(plan, seed, main, wanted) : bare;
  const environment = scene.layout.arena.environment!;
  environment.indoors = roomLook(room, seed);
  scene.layout.arena.label = room.name.replace(/^./u, (c) => c.toUpperCase());
  strew(environment, seed);
  return scene;
}

/** As many of them as there is room for, and never no map at all. */
function withThings(
  plan: Parameters<typeof composeRoomPlan>[0],
  seed: number,
  room: string,
  clusters: string[],
): AuthoredScene {
  for (let n = clusters.length; n; n--)
    try {
      return composeRoomPlan(plan, seed, { room, clusters: clusters.slice(0, n) });
    } catch (error) {
      if (!(error instanceof CompositionFitError)) throw error;
    }
  return composeRoomPlan(plan, seed);
}

function strew(environment: SceneEnvironment, seed: number) {
  const { clusters, zones, structures, dressing } = environment;
  // Whatever is on the floor belongs to something in the same room.
  const near = clusters.map((c) => ({ c, rect: zones.find((z) => z.id === c.zoneId)!.rect }));
  for (let i = 0; i < LITTER[environment.indoors!.state] && near.length; i++) {
    const { c, rect } = near[Math.floor(chance(seed, `litter${i}`) * near.length)]!;
    const position = {
      x: rect.x + 0.9 + chance(seed, `litter-x${i}`) * (rect.width - 1.8),
      y: rect.y + 0.9 + chance(seed, `litter-y${i}`) * (rect.height - 1.8),
    };
    // Not through the bars of a cell.
    if (!structures.some((s) => rectInside({ ...position, width: 0, height: 0 }, s.rect)))
      dressing.push({ id: `litter_${i}`, kind: "litter", clusterId: c.id, position });
  }
}
