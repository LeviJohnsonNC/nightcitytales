/** Getting about in a home: the way round the furniture, and where to stand to use it. */
import { goodOf, planOf, type Good, type Use } from "./goods";
import {
  FACES,
  itemBox,
  turned,
  wallBetween,
  type Box,
  type HomeRoom,
  type Item,
  type Spot,
} from "./room";

/** How close to things somebody walks, and how fine a way round them is looked for. */
const ROOM = 0.2,
  CELL = 0.125;

type Ground = { cols: number; rows: number; shut: Uint8Array };
const grounds = new WeakMap<HomeRoom, Ground>();
/** Where there is floor to stand on. A room is never changed, only replaced, so it is worked out
 * once for each. */
export function groundOfHome(home: HomeRoom): Ground {
  let ground = grounds.get(home);
  if (!ground) grounds.set(home, (ground = groundIn(home)));
  return ground;
}
function groundIn(home: HomeRoom): Ground {
  const plan = planOf(home.plan);
  const cols = Math.round(plan.width / CELL),
    rows = Math.round(plan.depth / CELL);
  const shut = new Uint8Array(cols * rows);
  const boxes = home.items
    .filter((it) => {
      const { on } = goodOf(it.good)!;
      return on === "floor" || (on === "top" && it.under === undefined);
    })
    .map(itemBox)
    .concat(
      (plan.inner ?? []).map(([x0, y0, x1, y1]): Box => ({ x: x0, y: y0, w: x1 - x0, d: y1 - y0 })),
    );
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [x, y] = [(c + 0.5) * CELL, (r + 0.5) * CELL];
      const wall = x < ROOM || y < ROOM || x > plan.width - ROOM || y > plan.depth - ROOM;
      if (
        wall ||
        boxes.some(
          (b) =>
            Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.d)) <
            ROOM,
        )
      )
        shut[r * cols + c] = 1;
    }
  return { cols, rows, shut };
}
const cellOf = (g: Ground, p: Spot) =>
  Math.max(0, Math.min(g.rows - 1, Math.floor(p.y / CELL))) * g.cols +
  Math.max(0, Math.min(g.cols - 1, Math.floor(p.x / CELL)));
const middle = (g: Ground, i: number): Spot => ({
  x: ((i % g.cols) + 0.5) * CELL,
  y: (Math.floor(i / g.cols) + 0.5) * CELL,
});
export const openAt = (g: Ground, p: Spot) => !g.shut[cellOf(g, p)];
const clear = (g: Ground, a: Spot, b: Spot) => {
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.ceil(far / (CELL / 2));
  for (let i = 1; i < n; i++)
    if (!openAt(g, { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }))
      return false;
  return true;
};
/** The way from here to there, or to the nearest that can be got to; `strict` wants all of it.
 * Nothing where there is no way at all. */
export function wayTo(home: HomeRoom, from: Spot, to: Spot, strict = false): Spot[] | null {
  const g = groundOfHome(home);
  const start = cellOf(g, from),
    goal = cellOf(g, to);
  const far = (i: number) => {
    const p = middle(g, i);
    return Math.hypot(p.x - to.x, p.y - to.y);
  };
  const cost = new Float64Array(g.shut.length).fill(Infinity);
  const back = new Int32Array(g.shut.length).fill(-1);
  const heap: [number, number][] = [];
  const push = (rank: number, i: number) => {
    heap.push([rank, i]);
    for (let at = heap.length - 1; at > 0;) {
      const up = (at - 1) >> 1;
      if (heap[up]![0] <= heap[at]![0]) break;
      [heap[up], heap[at]] = [heap[at]!, heap[up]!];
      at = up;
    }
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let at = 0; ;) {
        let low = at;
        for (const k of [at * 2 + 1, at * 2 + 2])
          if (k < heap.length && heap[k]![0] < heap[low]![0]) low = k;
        if (low === at) break;
        [heap[low], heap[at]] = [heap[at]!, heap[low]!];
        at = low;
      }
    }
    return top;
  };
  cost[start] = 0;
  push(far(start), start);
  let best = start;
  while (heap.length) {
    const [rank, i] = pop();
    if (rank > cost[i]! + far(i) + 1e-9) continue;
    if (i === goal || far(i) < far(best)) best = i;
    if (i === goal) break;
    const [c, r] = [i % g.cols, Math.floor(i / g.cols)];
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const [nc, nr] = [c + dc, r + dr];
        if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
        const n = nr * g.cols + nc;
        // Out of somewhere shut is always allowed, or a chair could keep somebody for good.
        if (g.shut[n] && !g.shut[i]) continue;
        if (!g.shut[i] && dr && dc && (g.shut[r * g.cols + nc] || g.shut[nr * g.cols + c]))
          continue;
        const next = cost[i]! + Math.hypot(dr, dc) * CELL * (g.shut[n] ? 3 : 1);
        if (next >= cost[n]! - 1e-9) continue;
        cost[n] = next;
        back[n] = i;
        push(next + far(n), n);
      }
  }
  if (g.shut[best]) return null;
  if (best !== goal && strict) return null;
  const cells: Spot[] = [];
  for (let i = best; i !== -1; i = back[i]!) cells.unshift(middle(g, i));
  cells[0] = { x: from.x, y: from.y };
  if (best === goal) cells[cells.length - 1] = { x: to.x, y: to.y };
  // Straight wherever it can be.
  const out: Spot[] = [cells[0]!];
  for (let i = 0; i < cells.length - 1;) {
    let j = cells.length - 1;
    while (j > i + 1 && !clear(g, cells[i]!, cells[j]!)) j--;
    out.push(cells[j]!);
    i = j;
  }
  return out;
}

export type Doing = {
  item: number;
  use: Use;
  /** Where to walk to first. */
  stand: Spot;
  way: Spot[];
  /** Where they end up, on or in it, and how high. */
  at: Spot & { z: number };
  /** Which way they face while they do it. */
  face: Spot;
  /** What they are looking at from a seat. */
  screen?: number;
};
const spotOnItem = (item: Item, [a, d, z = 0]: readonly number[]) => {
  const p = turned([a!, d!], item.turn);
  return { x: item.x + p.x, y: item.y + p.y, z: item.z + z };
};
/** What can be got at from any side of it. */
const ROUND_IT = new Set<Use>([
  "sleep",
  "sit",
  "punch",
  "look",
  "soak",
  "ride",
  "keys",
  "jack",
  "fill",
  "tease",
]);
/** Where somebody could stand to get at a thing: in front of it first, then either end. */
function besides(item: Item, good: Good, cushions: number[] = []): Spot[] {
  const [w, d] = good.size;
  const gap = 0.34;
  const front: [number, number][] = [
    ...cushions.map((x): [number, number] => [x, -d / 2 - gap]),
    [0, -d / 2 - gap],
    [w * 0.3, -d / 2 - gap],
    [-w * 0.3, -d / 2 - gap],
    [0, -d / 2 - gap - 0.25],
  ];
  const ends: [number, number][] = [
    [-w / 2 - gap, 0],
    [w / 2 + gap, 0],
    [-w / 2 - gap, -d * 0.3],
    [w / 2 + gap, -d * 0.3],
    [-w / 2 - gap, d * 0.3],
    [w / 2 + gap, d * 0.3],
    [0, d / 2 + gap],
  ];
  const all = good.uses?.some((u) => ROUND_IT.has(u));
  // What hangs over a sink is looked at across the sink.
  const over: [number, number][] =
    good.on === "wall"
      ? [
          [0, -d / 2 - 1.1],
          [0, -d / 2 - 1.45],
        ]
      : [];
  return [...front, ...over, ...(all ? ends : [])].map((p) => spotOnItem(item, p));
}
/** Where something can be seen from: as far back as the room allows, up to three metres. */
function before(item: Item, good: Good): Spot[] {
  return [1.9, 1.5, 2.4, 1.1, 0.8].flatMap((far) =>
    [0, 0.4, -0.4].map((side) => spotOnItem(item, [side, -good.size[1] / 2 - far])),
  );
}
export function seats(item: Item): (Spot & { z: number })[] {
  return (goodOf(item.good)!.sit ?? []).map((s) => spotOnItem(item, s));
}
/** What is on in front of somebody sitting there. */
function seenFrom(home: HomeRoom, at: Spot, face: Spot): Item | undefined {
  return home.items.find((it) => {
    const good = goodOf(it.good)!;
    if (!good.uses?.includes("watch") || !it.on) return false;
    const to = { x: it.x - at.x, y: it.y - at.y };
    const far = Math.hypot(to.x, to.y);
    const theirs = FACES[it.turn]!;
    return (
      far < 6 &&
      (to.x * face.x + to.y * face.y) / far > 0.6 &&
      (to.x * theirs.x + to.y * theirs.y) / far < -0.3 &&
      !wallBetween(planOf(home.plan), at, it)
    );
  });
}
/** What doing this with that would mean, or why it cannot be done. */
export function doingOf(
  home: HomeRoom,
  from: Spot,
  id: number,
  use: Use,
  /** Where anybody else already is. */
  taken: readonly Spot[] = [],
  /** A preference among reachable, unoccupied places to stand. */
  cost?: (at: Spot) => number,
): Doing | { reason: string } {
  const item = home.items.find((it) => it.id === id);
  const good = item && goodOf(item.good);
  if (!item || !good?.uses?.includes(use)) return { reason: "Not with that." };
  const free = (p: Spot, room: number) =>
    taken.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > room);
  const g = groundOfHome(home);
  const face = FACES[item.turn]!;
  const holder = home.items.find((it) => it.id === item.under) ?? item;
  // A screen is best watched sitting down.
  if (use === "watch") {
    for (const it of home.items) {
      if (!goodOf(it.good)!.uses?.includes("sit")) continue;
      const looks = FACES[it.turn]!;
      if (seenFrom({ ...home, items: [{ ...item, on: true }] }, it, looks)) {
        const sat = doingOf(
          { ...home, items: home.items.map((o) => (o.id === id ? { ...o, on: true } : o)) },
          from,
          it.id,
          "sit",
          taken,
        );
        if (!("reason" in sat)) return { ...sat, screen: id };
      }
    }
  }
  // Walk up to the free cushion nearest the walker. Two people aiming
  // at the same sofa shouldn't both stop in front of its middle.
  const distance = (p: Spot) => Math.hypot(p.x - from.x, p.y - from.y);
  const cushions =
    use === "sit" && good.sit && good.sit.length > 1
      ? good.sit
          .filter((p) => free(spotOnItem(item, p), 0.3))
          .sort((a, b) => distance(spotOnItem(item, a)) - distance(spotOnItem(item, b)))
          .map(([x]) => x)
      : [];
  const stands =
    use === "watch" || use === "dance"
      ? before(holder, goodOf(holder.good)!)
      : besides(holder, goodOf(holder.good)!, cushions);
  let best: { stand: Spot; way: Spot[]; far: number } | null = null;
  for (const [i, stand] of stands.entries()) {
    if (!openAt(g, stand) || wallBetween(planOf(home.plan), item, stand)) continue;
    if ((cost || use === "dance" || use === "watch") && !free(stand, 0.6)) continue;
    const way = wayTo(home, from, stand, true);
    if (!way) continue;
    const far =
      way.slice(1).reduce((n, p, k) => n + Math.hypot(p.x - way[k]!.x, p.y - way[k]!.y), 0) +
      i * 0.6 +
      (cost?.(stand) ?? 0);
    if (!best || far < best.far) best = { stand, way, far };
  }
  if (!best) return { reason: `You can't get to the ${good.name.toLowerCase()}.` };
  const { stand, way } = best;
  if (use === "sit" || use === "ride" || use === "keys" || use === "jack") {
    const left = seats(item).filter((s) => free(s, 0.3));
    if (!left.length) return { reason: `Somebody is on the ${good.name.toLowerCase()}.` };
    const seat = left.reduce((a, b) =>
      Math.hypot(b.x - stand.x, b.y - stand.y) < Math.hypot(a.x - stand.x, a.y - stand.y) ? b : a,
    );
    const screen = seenFrom(home, seat, face);
    return { item: id, use, stand, way, at: seat, face, ...(screen ? { screen: screen.id } : {}) };
  }
  // Lying down, the head is at the back.
  if (use === "sleep" || use === "soak")
    return { item: id, use, stand, way, at: spotOnItem(item, good.lie!), face };
  if (use === "shower")
    return { item: id, use, stand, way, at: spotOnItem(item, [0, 0, 0.06]), face };
  const to = { x: item.x - stand.x, y: item.y - stand.y };
  const far = Math.hypot(to.x, to.y) || 1;
  return {
    item: id,
    use,
    stand,
    way,
    at: { ...stand, z: 0 },
    face: use === "dance" ? { x: 0.6, y: -0.8 } : { x: to.x / far, y: to.y / far },
  };
}
/** Over to something to have a look at it, whatever it is. Nothing where nobody can get to it. */
export function lookAt(
  home: HomeRoom,
  from: Spot,
  id: number,
  taken: readonly Spot[] = [],
): Doing | null {
  const item = home.items.find((it) => it.id === id);
  if (!item) return null;
  const holder = home.items.find((it) => it.id === item.under) ?? item;
  const good = goodOf(holder.good)!;
  const g = groundOfHome(home);
  const plan = planOf(home.plan);
  const spots = [
    ...before(holder, good)
      .filter((_, i) => i >= 9)
      .reverse(),
    ...besides(holder, good),
    ...before(holder, good),
  ];
  for (const stand of spots) {
    if (!openAt(g, stand) || wallBetween(plan, item, stand)) continue;
    if (taken.some((t) => Math.hypot(t.x - stand.x, t.y - stand.y) < 0.5)) continue;
    const way = wayTo(home, from, stand, true);
    if (!way) continue;
    const to = { x: item.x - stand.x, y: item.y - stand.y };
    const far = Math.hypot(to.x, to.y) || 1;
    const face = { x: to.x / far, y: to.y / far };
    return { item: id, use: "look", stand, way, at: { ...stand, z: 0 }, face };
  }
  return null;
}
/** Up to somebody, near enough to talk. */
export function upTo(
  home: HomeRoom,
  from: Spot,
  who: Spot,
  taken: readonly Spot[] = [],
  /** How much further somebody would walk not to stand there. */
  rather: (at: Spot) => number = () => 0,
) {
  const g = groundOfHome(home);
  const plan = planOf(home.plan);
  let best: { stand: Spot; way: Spot[]; far: number } | null = null;
  const now = Math.atan2(from.y - who.y, from.x - who.x);
  for (const off of [0.95, 1.25, 0.75])
    for (let i = 0; i < 12; i++) {
      const a = now + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6;
      const stand = { x: who.x + Math.cos(a) * off, y: who.y + Math.sin(a) * off };
      if (!openAt(g, stand) || wallBetween(plan, who, stand)) continue;
      if (taken.some((t) => Math.hypot(t.x - stand.x, t.y - stand.y) < 0.55)) continue;
      const way = wayTo(home, from, stand, true);
      if (!way) continue;
      const far = way
        .slice(1)
        .reduce(
          (n, p, k) => n + Math.hypot(p.x - way[k]!.x, p.y - way[k]!.y),
          i * 0.1 + rather(stand),
        );
      if (!best || far < best.far) best = { stand, way, far };
    }
  if (!best) return null;
  const to = { x: who.x - best.stand.x, y: who.y - best.stand.y };
  const far = Math.hypot(to.x, to.y) || 1;
  return { ...best, face: { x: to.x / far, y: to.y / far } };
}
