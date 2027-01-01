/** Two people share the real floor and furniture. Only the last step of
 * sitting can go through a seat. A wall or another person always wins. */
import { goodOf, planOf } from "./goods";
import { wallBetween, type HomeRoom, type Spot } from "./room";
import { doingOf, seats, upTo, wayTo, type Doing } from "./walk";

export type Seating = "floor" | "sofa" | "chair";
export type Pair = { you: Doing; guest?: Doing };
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
function face(from: Spot, to: Spot) {
  const d = gap(from, to) || 1;
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
}
export const facing = (stand: Spot, who: Spot, way: Spot[] = [stand]): Doing => ({
  item: -30,
  use: "listen",
  stand,
  way,
  at: { ...stand, z: 0 },
  face: face(stand, who),
});

/** Meet face to face. Keep a handoff in reach and out of the door. */
export function meetAtHome(
  home: HomeRoom,
  from: Spot,
  friend: Spot,
  taken: readonly Spot[],
  standOut: (p: Spot) => number,
) {
  const by = upTo(
    home,
    from,
    friend,
    taken,
    (p) => standOut(p) + 12 * Math.abs(gap(p, friend) - 0.95),
  );
  if (!by) return;
  return { you: facing(by.stand, friend, by.way), guest: facing(friend, by.stand) };
}

export function sitTogether(
  home: HomeRoom,
  from: Spot,
  friend: Spot | undefined,
  taken: readonly Spot[],
  options: { seat?: Seating; favourite?: number; standOut: (p: Spot, other: Spot) => number },
): Pair | undefined {
  const { seat, favourite, standOut } = options;
  const plan = planOf(home.plan);
  const chairs = home.items.filter((it) => {
    if (!goodOf(it.good)?.uses?.includes("sit") || seat === "floor") return false;
    const more = seats(it).length > 1;
    return seat === "sofa" ? more : seat === "chair" ? !more : true;
  });
  // A pair of places on a couch comes first. A favourite still has to be usable.
  const rank = (it: (typeof chairs)[number]) =>
    (it.id === favourite ? 20 : 0) + (seats(it).length > 1 ? 10 : 0) - gap(friend ?? from, it);
  chairs.sort((a, b) => rank(b) - rank(a));
  for (const first of chairs) {
    const sat = doingOf(home, friend ?? from, first.id, "sit", taken);
    if ("reason" in sat) continue;
    if (!friend) return { you: sat };
    const by = [
      first,
      ...chairs.filter((it) => it !== first).sort((a, b) => gap(first, a) - gap(first, b)),
    ];
    for (const next of by) {
      if (gap(first, next) > 3.2 || wallBetween(plan, first, next)) continue;
      const you = doingOf(home, from, next.id, "sit", [...taken, sat.at]);
      if ("reason" in you || gap(sat.at, you.at) < 0.5 || gap(sat.at, you.at) > 3.2) continue;
      return { you, guest: sat };
    }
  }
  // Two people on the floor even when there's only one chair. Try the
  // open middle first so feet don't disappear into the furniture.
  const mid = { x: plan.width * 0.5, y: plan.depth * 0.52 };
  for (const target of [mid, friend, from]) {
    if (!target) continue;
    const at = friend ? wayTo(home, friend, target)?.at(-1) : wayTo(home, from, target)?.at(-1);
    if (!at || taken.some((p) => gap(p, at) < 0.62)) continue;
    const sit = (d: Doing): Doing => ({ ...d, use: "sit" });
    if (!friend) {
      const way = wayTo(home, from, at, true);
      if (way) return { you: sit(facing(at, { x: at.x + 1, y: at.y - 1 }, way)) };
      continue;
    }
    const way = wayTo(home, friend, at, true);
    const other = upTo(
      home,
      from,
      at,
      taken,
      (p) => standOut(p, at) + 10 * Math.abs(gap(p, at) - 1.25),
    );
    if (!way || !other) continue;
    return {
      you: sit(facing(other.stand, at, other.way)),
      guest: sit(facing(at, other.stand, way)),
    };
  }
  return undefined;
}
