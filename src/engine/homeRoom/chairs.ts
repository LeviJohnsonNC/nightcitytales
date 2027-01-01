/** A party has one patch of floor. Try the existing furniture first.
 * A third person may sit at the foot of a couch, never on a second copy of
 * the same cushion. If there's no furniture, sit in a circle. */
import { goodOf, planOf } from "./goods";
import { FACES, wallBetween, type HomeRoom, type Spot } from "./room";
import { facing, sitTogether, type Seating } from "./together";
import { doingOf, groundOfHome, openAt, seats, wayTo, type Doing } from "./walk";
import { GUESTS_MOST } from "./guests";

const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const floor = (where: Spot, target: Spot, way: Spot[]): Doing => ({
  ...facing(where, target, way),
  use: "sit",
});
export function middleOf(points: readonly Spot[]): Spot {
  const sum = points.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

export function seatsFor(
  home: HomeRoom,
  starts: readonly Spot[],
  taken: readonly Spot[],
  options: {
    seat?: Seating;
    screen?: number;
    favourite?: number;
    standOut?: (a: Spot, b: Spot) => number;
  } = {},
): Doing[] | undefined {
  if (!starts.length || starts.length > GUESTS_MOST + 1) return;
  const plan = planOf(home.plan),
    ground = groundOfHome(home);
  const { seat, screen, favourite, standOut = () => 0 } = options;
  const tv =
    screen === undefined
      ? undefined
      : home.items.find((it) => it.id === screen && goodOf(it.good)?.uses?.includes("watch"));
  if (screen !== undefined && !tv) return;
  const open = (p: Spot) =>
    p.x > 0 && p.x < plan.width && p.y > 0 && p.y < plan.depth && openAt(ground, p);
  const free = (p: Spot) => taken.every((q) => distance(p, q) > 0.62);
  const sees = (p: Spot) =>
    !tv ||
    (!wallBetween(plan, tv, p) &&
      distance(p, tv) < 6 &&
      distance(p, tv) > 0.85 &&
      (p.x - tv.x) * FACES[tv.turn]!.x + (p.y - tv.y) * FACES[tv.turn]!.y > 0.65);
  if (starts.length < 3 && !tv) {
    const pair = sitTogether(home, starts[0]!, starts[1], taken, { ...options, standOut });
    if (pair) return pair.guest ? [pair.you, pair.guest] : [pair.you];
  }
  const chairs = home.items.filter(
    (it) =>
      seat !== "floor" &&
      seats(it).length &&
      (seat !== "sofa" || seats(it).length > 1) &&
      (seat !== "chair" || seats(it).length === 1),
  );
  const rank = (it: (typeof chairs)[number]) => (it.id === favourite ? 10 : 0) + seats(it).length;
  chairs.sort((a, b) => rank(b) - rank(a));
  for (const first of chairs) {
    const near = chairs
      .filter((it) => distance(it, first) < 3.2 && !wallBetween(plan, it, first))
      .sort((a, b) => distance(a, first) - distance(b, first));
    const places: Doing[] = [];
    for (const start of starts) {
      const spots = places.map((d) => d.at);
      for (const it of near) {
        const d = doingOf(home, start, it.id, "sit", [...taken, ...spots]);
        if (
          "reason" in d ||
          !sees(d.at) ||
          !free(d.at) ||
          spots.some((p) => distance(p, d.at) < 0.55 || wallBetween(plan, p, d.at))
        )
          continue;
        if (
          tv &&
          ((tv.x - d.at.x) * d.face.x + (tv.y - d.at.y) * d.face.y) / distance(d.at, tv) < 0.42
        )
          continue;
        places.push(tv ? { ...d, screen: tv.id } : d);
        break;
      }
      if (places.length === spots.length) break;
    }
    if (places.length === starts.length) return places;
    if (places.length < 2) continue;
    // The space in front of the couch, clear of the other people's legs.
    const mid = middleOf(places.map((p) => p.at)),
      face = FACES[first.turn]!;
    for (const start of starts.slice(places.length)) {
      const options = [0, -0.65, 0.65, -1.2, 1.2]
        .flatMap((side) =>
          [1.34, 1.65, 1.12].map((off) => ({
            x: mid.x + face.x * off + face.y * side,
            y: mid.y + face.y * off - face.x * side,
          })),
        )
        .filter(
          (p) =>
            open(p) &&
            free(p) &&
            sees(p) &&
            !wallBetween(plan, mid, p) &&
            places.every((d) => distance(d.at, p) > 0.9),
        );
      const penalty = (p: Spot) => places.reduce((s, d) => s + standOut(p, d.at), 0);
      options.sort((a, b) => penalty(a) - penalty(b));
      for (const p of options) {
        const way = wayTo(home, start, p, true);
        if (!way) continue;
        places.push(floor(p, tv ?? mid, way));
        break;
      }
    }
    if (places.length === starts.length) return places;
  }
  // Prefer a clear circle with sightlines and enough space for knees.
  // Only run the path finder on promising placements.
  const middle = tv
    ? { x: tv.x + FACES[tv.turn]!.x * 2, y: tv.y + FACES[tv.turn]!.y * 2 }
    : { x: plan.width / 2, y: plan.depth / 2 };
  const centers = [middle, ...starts];
  for (let x = 0.5; x < plan.width; x += 0.5)
    for (let y = 0.5; y < plan.depth; y += 0.5) {
      const p = { x, y };
      if (open(p)) centers.push(p);
    }
  centers.sort((a, b) => distance(a, middle) - distance(b, middle));
  const n = starts.length;
  for (const radius of n > 2 ? [0.93, 0.78, 0.66] : [0.63, 0.54]) {
    for (const center of centers) {
      if (!open(center) || !sees(center)) continue;
      const possible: { cost: number; spots: Spot[] }[] = [];
      for (let a = 0; a < 6; a++) {
        const spots = starts.map((_, i) => {
          const angle = ((i + a / 6) * Math.PI * 2) / n;
          return n === 1
            ? center
            : { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
        });
        if (
          !spots.every(
            (p) =>
              free(p) &&
              open(p) &&
              sees(p) &&
              !wallBetween(plan, center, p) &&
              open(middleOf([center, p])),
          )
        )
          continue;
        const cost = spots.reduce(
          (total, p, i) => total + spots.slice(i + 1).reduce((v, q) => v + standOut(p, q), 0),
          0,
        );
        possible.push({ cost, spots });
      }
      for (const { spots } of possible.sort((a, b) => a.cost - b.cost)) {
        const places: Doing[] = [];
        for (const [i, p] of spots.entries()) {
          const way = wayTo(home, starts[i]!, p, true);
          if (!way) break;
          places.push(floor(p, tv ?? center, way));
        }
        if (places.length === n) return places;
      }
    }
  }
  return;
}

/** Sit within an arm's reach on a real sofa or, failing that, on open
 * floor. The two routes end at separate, reachable spots. */
export function sideBySide(
  home: HomeRoom,
  you: Spot,
  guest: Spot,
  taken: readonly Spot[],
  standOut: (a: Spot, b: Spot) => number,
  tv?: number,
) {
  const pair = seatsFor(home, [you, guest], taken, {
    seat: "sofa",
    standOut,
    ...(tv !== undefined && { screen: tv }),
  });
  const [a, b] = pair ?? [];
  if (a && b && a.item === b.item && a.item >= 0 && distance(a.at, b.at) < 0.91) return [a, b];
  const screen = home.items.find((it) => it.id === tv);
  const around = seatsFor(home, [you, guest], taken, {
    seat: "floor",
    standOut,
    ...(screen && { screen: screen.id }),
  });
  if (!around) return;
  const mid = middleOf(around.map((d) => d.at));
  const ground = groundOfHome(home);
  const base = screen ? Math.atan2(screen.y - mid.y, screen.x - mid.x) : Math.PI * 1.23;
  const choices = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].slice(0, screen ? 3 : 12).map((k) => {
    const angle = base + (k * Math.PI) / 6;
    const face = { x: Math.cos(angle), y: Math.sin(angle) };
    const spots = [1, -1].map((s) => ({
      x: mid.x + s * face.y * 0.315,
      y: mid.y - s * face.x * 0.315,
    }));
    const [one, two] = spots as [Spot, Spot];
    return {
      spots,
      face,
      cost:
        standOut(one, two) + Math.abs(k) * 0.14 + 0.2 * (distance(you, one) + distance(guest, two)),
    };
  });
  for (const { spots, face } of choices.sort((a, b) => a.cost - b.cost)) {
    const places: Doing[] = [];
    for (const [i, p] of spots.entries()) {
      const target = { x: p.x + face.x * 0.48, y: p.y + face.y * 0.48 };
      if (
        !openAt(ground, p) ||
        !openAt(ground, target) ||
        wallBetween(planOf(home.plan), p, mid) ||
        taken.some((q) => distance(p, q) < 0.6)
      )
        break;
      const way = wayTo(home, i ? guest : you, p, true);
      if (!way) break;
      places.push(floor(p, target, way));
    }
    if (places.length === 2) return places;
  }
  return;
}
