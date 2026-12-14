import type { Arena, Point } from "./battlefield";
import { rectContains } from "./battlefield";
import { manifestGuardMove } from "./warehouseManifest";
import { shotObstacles, type CoverDamage } from "./cover";
import {
  besideGridRect,
  blockedTiles,
  centreOf,
  pathTo,
  reachableTiles,
  samePoint,
  tileKey,
  tileOf,
  tilesFor,
} from "./grid";
import type { SceneContext } from "./sceneFacts";

export type EvidenceCommand = "secure" | "escape";
export type EvidenceLayout = ReturnType<typeof bindEvidence>;

/** Bind the original file to a saved group of desk sections, never to an NPC's
 * starting square. The envelope can be recovered beside the wreckage too. */
export function bindEvidence(arena: Arena, context: Pick<SceneContext, "objects" | "entrances">) {
  const env = arena.environment;
  const desk = context.objects.find((o) => o.id === "desk");
  const staff = context.entrances.find((e) => e.id === "staff");
  const sections = arena.cover?.filter((c) => desk?.coverIds.includes(c.id));
  const doors = env?.interior?.connections;
  const service = doors?.find(
    (c) => c.to !== "outside" && (c.from === "service" || c.to === "service"),
  );
  const door = env?.zones.find((z) => z.id === service?.zoneId);
  if (env?.recipe !== "office" || !sections?.length || !door || !doors || !staff)
    throw new Error("Missing dispatch office bindings.");
  const blocked = blockedTiles(arena, {});
  const floor = tilesFor(arena)
    .filter((tile) => !blocked.has(tileKey(tile)))
    .map(centreOf);
  const pickup = floor.filter((p) => sections.some((c) => besideGridRect(p, c.rect)));
  const controls = floor.filter((p) => besideGridRect(p, door.rect));
  const threshold = floor.filter((p) => rectContains(door.rect, p));
  const exits = ["reception", "service"].map((room) => {
    const opening = doors.find((c) => c.from === room && c.to === "outside");
    const zone = env.zones.find((z) => z.id === opening?.zoneId);
    if (!zone || (room === "service" && zone.id !== staff.targetId))
      throw new Error("Missing dispatch exit.");
    return {
      label: room === "service" ? "Staff entrance" : "Reception",
      squares: floor.filter((p) => rectContains(zone.rect, p)),
    };
  });
  if (
    [pickup, controls, threshold, ...exits.map((e) => e.squares)].some((points) => !points.length)
  )
    throw new Error("Unusable dispatch office.");
  return { securityDoorZone: door.id, pickup, controls, threshold, exits };
}

/** Saved access squares also guard the transactional write. Never trust a
 * changed square, a stale doorway, or a desk rebound to a different cluster. */
export function readEvidence(
  value: unknown,
  arena: Arena,
  context: Pick<SceneContext, "objects" | "entrances">,
) {
  const bound = bindEvidence(arena, context);
  const saved = value as Partial<EvidenceLayout> | null;
  const match = (a: Point[], b: unknown) =>
    Array.isArray(b) && a.length === b.length && a.every((p, i) => b[i] && samePoint(p, b[i]));
  if (
    saved?.securityDoorZone !== bound.securityDoorZone ||
    !match(bound.pickup, saved.pickup) ||
    !match(bound.controls, saved.controls) ||
    !match(bound.threshold, saved.threshold) ||
    !Array.isArray(saved.exits) ||
    saved.exits.length !== bound.exits.length ||
    bound.exits.some(
      ({ label, squares }, i) =>
        saved.exits?.[i]?.label !== label || !match(squares, saved.exits[i]?.squares),
    )
  )
    throw new Error("Invalid saved evidence access.");
  return bound;
}

export function evidenceIntent(input: string): EvidenceCommand | null {
  const command = input
    .trim()
    .replace(/^I\s+/i, "")
    .replace(/[.!]+$/, "");
  if (/^(secure|take|grab|pick up) (the )?(evidence|signed file|transfer order)$/i.test(command))
    return "secure";
  if (
    /^(leave|escape|extract) with (the )?(file|evidence|signed file|transfer order)$/i.test(command)
  )
    return "escape";
  return null;
}

/** A single service-door alert. Entering the threshold counts, starting
 * there or leaving it does not. The first guard's saved response disarms it. */
export function chimePath(layout: EvidenceLayout, path: Point[], armed: boolean) {
  if (!armed) return;
  const inside = (p: Point) => layout.threshold.some((t) => samePoint(t, p));
  const step = path.findIndex((p, i) => i > 0 && inside(p) && !inside(path[i - 1]!));
  return step > 0 ? path.slice(0, step + 1) : undefined;
}

export function evidencePosition(layout: EvidenceLayout, at: Point) {
  return {
    atDesk: layout.pickup.some((p) => samePoint(p, at)),
    exit: layout.exits.find((e) => e.squares.some((p) => samePoint(p, at)))?.label,
    atDoor: layout.controls.some((p) => samePoint(p, at)),
  };
}

export function evidenceAction(
  layout: EvidenceLayout,
  at: Point,
  taken: boolean,
  canAct: boolean,
  actionReady: boolean,
  command: EvidenceCommand,
) {
  if (!canAct) return "Wait until you can act.";
  const spot = evidencePosition(layout, at);
  if (command === "escape") {
    if (!taken) return "Secure the evidence first.";
    return spot.exit ? null : "Reach reception or the staff entrance with the file.";
  }
  if (taken) return "You already have the signed file.";
  if (!spot.atDesk) return "Move beside the transfer desk.";
  return actionReady ? null : "Action spent. Secure the evidence next round.";
}

/** A witness heads for the nearest reachable way out, using only their own Move. */
export function escapePath(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  occupied: Point[];
  allowance: number;
  layout: EvidenceLayout;
}) {
  const { arena, from, layout, allowance } = input;
  const field = reachableTiles({ ...input, from: tileOf(arena, from), allowance: Infinity });
  const goal = layout.exits
    .flatMap((e) => e.squares)
    .flatMap((p) => field.get(tileKey(tileOf(arena, p))) ?? [])
    .sort((a, b) => a.cost - b.cost)[0];
  if (!goal) return [from];
  return (pathTo(field, goal.tile) ?? [tileOf(arena, from)])
    .filter((tile) => field.get(tileKey(tile))!.cost <= allowance)
    .map(centreOf);
}

/** A sighting changes only the guard who saw the carrier. Split the crew
 * across the two ways out in their saved roster order. */
export function evidenceGuardPlan(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  occupied: Point[];
  allowance: number;
  layout: EvidenceLayout;
  roster: SceneContext["facts"]["entities"];
  key: string;
  runner: Point;
  carrying: boolean;
  seen: boolean;
  chimeArmed?: boolean;
}) {
  const { arena, cover, from, runner, carrying, seen, layout, roster, key } = input;
  const visible = (p: Point) => shotObstacles(arena, p, runner, cover).length === 0;
  const seesRunner = visible(from);
  const spotted = seen || (carrying && seesRunner);
  const index = roster.filter((e) => e.role === "guard").findIndex((e) => e.id === key);
  const exit = layout.exits[Math.max(0, index) % layout.exits.length]!;
  const circulation = [
    ...layout.controls,
    ...(arena.environment?.interior?.connections ?? []).flatMap(({ zoneId }) => {
      const door = arena.environment!.zones.find((z) => z.id === zoneId);
      return door
        ? tilesFor(arena)
            .map(centreOf)
            .filter((p) => rectContains(door.rect, p))
        : [];
    }),
  ];
  const path = manifestGuardMove({
    arena,
    cover,
    from,
    occupied: input.occupied,
    allowance: input.allowance,
    circulation,
    target: seesRunner ? runner : null,
    toward: spotted ? exit.squares : layout.pickup,
  });
  const position = (chimePath(layout, path, input.chimeArmed === true) ?? path).at(-1)!;
  const spotsFile = !seen && carrying && (seesRunner || visible(position));
  return {
    path,
    position,
    spotsFile,
    post: spotted ? exit.label : "the transfer desk",
    exit: exit.label,
  };
}
