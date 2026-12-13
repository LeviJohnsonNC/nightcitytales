import rules from "../data/rules/dispatch.json";
import { rectContains, type Arena, type Point } from "./battlefield";
import { shotObstacles } from "./cover";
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

/** Stage long offices further along the public approach. Follow the same
 * legal route as the board, with the entire cast in place. Prefer a screened
 * start and leave a real decision about the last Move. Only for new scenes. */
export function dispatchStart(
  arena: Arena,
  context: SceneContext,
  occupied: Point[],
  guards: Point[],
) {
  const { pickup, controls } = bindEvidence(arena, context);
  const field = reachableTiles({
    arena,
    from: tileOf(arena, arena.playerStart),
    occupied,
    cover: {},
    allowance: Infinity,
  });
  const goal = pickup
    .flatMap((p) => field.get(tileKey(tileOf(arena, p))) ?? [])
    .sort((a, b) => a.cost - b.cost)[0];
  if (!goal || goal.cost <= rules.approachSquares) return arena.playerStart;
  const path = pathTo(field, goal.tile) ?? [];
  const options = path
    .filter((tile) => {
      const remaining = goal.cost - field.get(tileKey(tile))!.cost;
      if (remaining > rules.approachSquares || remaining < rules.approachSquares / 2) return false;
      const p = centreOf(tile);
      return (
        !arena.environment!.zones.some((z) => z.kind === "doorway" && rectContains(z.rect, p)) &&
        !controls.some((c) => c.x === p.x && c.y === p.y)
      );
    })
    .map(centreOf);
  return (
    options.find((p) => guards.every((g) => shotObstacles(arena, g, p, {}).length > 0)) ??
    options[0] ??
    arena.playerStart
  );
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
