import type { Arena, Point } from "./battlefield";
import { shotObstacles, type CoverDamage } from "./cover";
import { evacuationExit, evacuationPath, type EvacuationLayout, type Signal } from "./evacuation";
import { centreOf, pathTo, reachableTiles, tileOf } from "./grid";
import { mentalityRow } from "./morale";
import rules from "../data/rules/evacuation-opposition.json";

// Scene keys are stable across all four venues and older saves, unlike display names.
export const LAST_CALL_ENFORCER = "raider_one";
export const LAST_CALL_LOOKOUT = "raider_two";
export const ENFORCER_MENTALITY = mentalityRow(rules.enforcerMentality).key;
export type Pickup = Exclude<Signal, "split">;
export type Intercept = {
  target: Pickup;
  phase: "queued" | "warned" | "contesting" | "spent";
  source: "lookout" | "decoy";
  revised?: true;
  waits?: number;
};
export type EvacuationDecoy = { target: Pickup; success: boolean };

export function isPickup(value: unknown): value is Pickup {
  return value === "primary" || value === "secondary";
}

export function readIntercept(value: unknown): Intercept | null {
  if (!value || typeof value !== "object") return null;
  const { target, source, phase, revised, waits } = value as Partial<Intercept>;
  if (!isPickup(target) || (source !== "decoy" && source !== "lookout")) return null;
  if (
    phase !== "warned" &&
    phase !== "spent" &&
    !(source === "lookout" && (phase === "queued" || phase === "contesting"))
  )
    return null;
  return {
    target,
    source,
    phase,
    ...(source === "lookout" && revised === true ? { revised } : {}),
    ...(phase === "contesting" && typeof waits === "number" && Number.isInteger(waits) && waits > 0
      ? { waits: Math.min(waits, rules.holdTurns) }
      : {}),
  };
}

// Information moves on initiative. A private radio signal is never evidence.
// Once a pickup is guarded, a new sighting can buy ONE more warning, never
// an immediate pivot or a way to undo a decoy or a broken intercept.
export function canReport(order?: Intercept | null) {
  return !order || (order.source === "lookout" && order.phase === "contesting" && !order.revised);
}

export function reportSighting(
  order: Intercept | null | undefined,
  heading: Pickup | null | undefined,
): Intercept | null {
  if (!heading || !canReport(order) || order?.target === heading) return null;
  return {
    target: heading,
    source: "lookout",
    phase: "queued",
    ...(order ? { revised: true } : {}),
  };
}

export function pickupAt(layout: EvacuationLayout, target: Pickup) {
  return layout.exits[target === "primary" ? 0 : 1]!;
}

/** Next initiative slots, even when one falls on the far side of a round.
 * A race is a warning. A forecast never reserves an exit for either side. */
export function pickupRace(
  state: { order: string[]; activeIndex: number },
  enforcerId: string,
  runnerId: string,
  arrives: boolean,
) {
  const { order, activeIndex } = state;
  const next = [...order.slice(activeIndex + 1), ...order.slice(0, activeIndex + 1)];
  if (next.indexOf(enforcerId) < next.indexOf(runnerId)) return "enforcer first";
  return arrives ? "can beat them" : "at risk";
}

/** Guess from the latest uninterrupted stretch the lookout could see.
 * Two glimpses separated by a wall never make a heading. Corners and split
 * routes can fool the lookout even after it sees enough of a Move. */
export function observeCrewMove(input: {
  arena: Arena;
  cover: CoverDamage;
  layout: EvacuationLayout;
  lookout: Point;
  path: Point[];
}): Pickup | null {
  const { arena, cover, layout, lookout, path } = input;
  let start = 0;
  let first: Point | undefined;
  let last: Point | undefined;
  for (const [i, p] of path.entries()) {
    if (shotObstacles(arena, lookout, p, cover).length) {
      start = i + 1;
    } else if (i - start >= rules.visibleSteps) {
      first = path[start];
      last = p;
    }
  }
  if (!first || !last) return null;
  const distance = (at: Point, exit: Pickup) =>
    Math.min(...pickupAt(layout, exit).squares.map((p) => Math.hypot(at.x - p.x, at.y - p.y)));
  const a = distance(last, "primary");
  const b = distance(last, "secondary");
  const towardA = distance(first, "primary") - a;
  const towardB = distance(first, "secondary") - b;
  if (a > 0 && b > 0 && towardA !== towardB) return towardA > towardB ? "primary" : "secondary";
  return a === b ? null : a < b ? "primary" : "secondary";
}

/** The enforcer gives up attacks to pursue and briefly guard a pickup
 * while the crew has another way out.
 * A false report costs a single search and never holds. */
export function interceptStep(input: {
  arena: Arena;
  cover: CoverDamage;
  layout: EvacuationLayout;
  from: Point;
  occupied: Point[];
  allowance: number;
  order: Intercept;
  crewRemaining: boolean;
  otherOpen: boolean;
  crewPositions?: Point[];
}) {
  const { arena, cover, layout, from, occupied, allowance, order, crewRemaining } = input;
  if (order.phase === "queued" || order.phase === "spent") return null;
  const result = (path: Point[], phase: Intercept["phase"]) => ({
    path,
    order: { ...order, phase },
  });
  if (order.phase === "contesting") {
    const watched = input.crewPositions?.some(
      (at) => shotObstacles(arena, from, at, cover).length === 0,
    );
    if (crewRemaining && input.otherOpen && watched)
      return { path: [from], order: { ...order, waits: 0 } };
    const waits = order.waits ?? 0;
    if (crewRemaining && input.otherOpen && waits < rules.holdTurns)
      return { path: [from], order: { ...order, waits: waits + 1 } };
    // Fall back a full Move where possible to clear narrow approaches. Even boxed in,
    // the enforcer relinquishes the hold and other pickup squares reopen.
    const field = reachableTiles({ arena, cover, from: tileOf(arena, from), occupied, allowance });
    const clear = [...field.values()]
      .filter(({ tile }) => !evacuationExit(layout, centreOf(tile)))
      .sort((a, b) => b.cost - a.cost)[0];
    const path = clear && pathTo(field, clear.tile);
    return result(path?.map(centreOf) ?? [from], "spent");
  }
  if (!crewRemaining && order.source === "lookout") return result([from], "spent");
  const toward = (position: Point) =>
    evacuationPath({
      arena,
      cover,
      layout,
      from: position,
      occupied,
      allowance,
      signal: order.target,
      hostiles: [],
    });
  const first = toward(from);
  if (!first) return result([from], "spent");
  // RED's Run Action grants an additional Move. Re-plan from the legal
  // stop so a diagonal cannot borrow half a square from the second Move.
  const run = !first.arrives && first.path.length > 1 ? toward(first.stop) : null;
  const path = run ? [...first.path, ...run.path.slice(1)] : first.path;
  if (order.source === "decoy") return result(path, "spent");
  if (first.arrives || run?.arrives) return result(path, "contesting");
  return result(path, path.length > 1 ? "warned" : "spent");
}
