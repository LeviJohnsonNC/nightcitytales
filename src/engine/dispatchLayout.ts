import type { Arena, Point } from "./battlefield";
import { bindEvidence, type escapePath } from "./evidenceObjective";
import { centreOf, pathTo, reachableTiles, tileKey, tileOf } from "./grid";
import type { SceneContext } from "./sceneFacts";

/** Only the authored Dispatch office stages a witness who will wait by the
 * desk. An otherwise valid standing square can be the only approach to the
 * whole room. Reserve a path to both interactions as the cast is placed. */
export function dispatchAccess(arena: Arena, { facts, objects, entrances }: SceneContext) {
  if (
    arena.environment?.recipe !== "office" ||
    !facts.objects.some((o) => o.id === "desk" && o.kind === "workstation") ||
    !facts.entrances.some((e) => e.id === "staff" && e.kind === "service") ||
    !facts.relationships.some(
      (r) => r.entity === "dispatcher" && r.relation === "works_at" && r.target === "desk",
    )
  )
    return null;
  const { pickup, controls } = bindEvidence(arena, { objects, entrances });
  const from = tileOf(arena, arena.playerStart);
  return (occupied: Point[]) => {
    const field = reachableTiles({ arena, from, occupied, cover: {}, allowance: Infinity });
    const open = (p: Point) => field.has(tileKey(tileOf(arena, p)));
    return pickup.some(open) && controls.some(open);
  };
}

/** Old saves can post the dispatcher on the single tile connecting the
 * entrance to every other desk square. Leave a working station alone. If
 * this position alone cuts off the entire desk, take a legal Move along it
 * on the dispatcher's turn. Never alter the frozen layout or another actor. */
export function makeRoomAtDesk(input: Parameters<typeof escapePath>[0]) {
  const { arena, layout, cover, from } = input;
  const key = (p: Point) => tileKey(tileOf(arena, p));
  const canApproach = (at: Point) => {
    const field = reachableTiles({
      arena,
      cover,
      from: tileOf(arena, arena.playerStart),
      occupied: [at],
      allowance: Infinity,
    });
    return layout.pickup.some((p) => field.has(key(p)));
  };
  if (canApproach(from)) return null;
  const field = reachableTiles({ ...input, from: tileOf(arena, from) });
  const goal = layout.pickup
    .flatMap((p) => field.get(key(p)) ?? [])
    .filter((goal) => goal.cost > 0)
    .sort((a, b) => a.cost - b.cost)
    .find((goal) => canApproach(centreOf(goal.tile)));
  return goal ? (pathTo(field, goal.tile)?.map(centreOf) ?? null) : null;
}
