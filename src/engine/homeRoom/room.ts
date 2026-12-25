/** A home as it stands: what is in it, what it is painted, and what is still on the floor.
 *
 * Plain objects, and every change makes a new one, so whoever holds the last one can put it
 * back. Metres, x along the back wall and y towards it. */
import {
  finishKnown,
  goodOf,
  HOME_PLANS,
  HOME_STEP,
  HOME_TALL,
  planOf,
  type Good,
  type Opening,
  type Plan,
  type Side,
} from "./goods";

/** Quarter turns: 0 has its back to the back wall, then on round to the left. */
export type Turn = 0 | 1 | 2 | 3;
export type Item = {
  id: number;
  good: string;
  /** The middle of it. */
  x: number;
  y: number;
  turn: Turn;
  /** How high it stands: on a table, or the middle of it on a wall. */
  z: number;
  /** Which of its colors: what it is, what else it is, and what it shines. */
  color: number;
  second: number;
  glow: number;
  /** Switched on. */
  on: boolean;
  /** What it stands on. */
  under?: number;
};
export type Mess = { id: number; x: number; y: number; kind: number };
export type HomeRoom = {
  v: 1;
  plan: string;
  eurobucks: number;
  /** One for each square metre, along and then back. */
  floors: string[];
  /** One for each metre of each wall. */
  walls: Record<Side, string[]>;
  items: Item[];
  mess: Mess[];
  next: number;
};
export type Spot = { x: number; y: number };
export type Box = { x: number; y: number; w: number; d: number };
export type Outcome = { ok: true; home: HomeRoom; id?: number } | { ok: false; reason: string };

export const SIDES: readonly Side[] = ["back", "left", "front", "right"];
export const wallLength = (plan: Plan, side: Side) =>
  side === "back" || side === "front" ? plan.width : plan.depth;
/** How a thing is turned with its back to each wall. */
export const TURN_FOR: Record<Side, Turn> = { back: 0, left: 1, front: 2, right: 3 };
export const sideFor = (turn: Turn): Side => SIDES[turn]!;
/** The way a thing faces. */
export const FACES: readonly Spot[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
/** A spot on a thing, across it and deep, as it lies in the room. */
export function turned([across, deep]: readonly [number, number, ...number[]], turn: Turn): Spot {
  switch (turn) {
    case 0:
      return { x: across, y: deep };
    case 1:
      return { x: -deep, y: across };
    case 2:
      return { x: -across, y: -deep };
    case 3:
      return { x: deep, y: -across };
  }
}
export function boxOf(good: Good, at: Spot, turn: Turn): Box {
  const [w, d] = turn % 2 ? [good.size[1], good.size[0]] : [good.size[0], good.size[1]];
  return { x: at.x - w / 2, y: at.y - d / 2, w, d };
}
export const itemBox = (item: Item) => boxOf(goodOf(item.good)!, item, item.turn);
const E = 1e-6;
export const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w - E && b.x < a.x + a.w - E && a.y < b.y + b.d - E && b.y < a.y + a.d - E;
export const holds = (box: Box, p: Spot, room = 0) =>
  p.x > box.x - room &&
  p.x < box.x + box.w + room &&
  p.y > box.y - room &&
  p.y < box.y + box.d + room;
const inside = (outer: Box, b: Box) =>
  b.x > outer.x - E &&
  b.y > outer.y - E &&
  b.x + b.w < outer.x + outer.w + E &&
  b.y + b.d < outer.y + outer.d + E;
/** Just inside the door, where nothing may stand. */
export function doormat(plan: Plan): Box {
  const { side, at, wide } = plan.door;
  const deep = 0.75;
  if (side === "front") return { x: at, y: 0, w: wide, d: deep };
  if (side === "back") return { x: at, y: plan.depth - deep, w: wide, d: deep };
  if (side === "left") return { x: 0, y: at, w: deep, d: wide };
  return { x: plan.width - deep, y: at, w: deep, d: wide };
}

export function moveIn(id = "container"): HomeRoom {
  const plan = planOf(id);
  const items = plan.items.map((it, i): Item => ({
    id: i + 1,
    good: it.good,
    x: it.x,
    y: it.y,
    turn: it.turn as Turn,
    z: it.z ?? 0,
    color: 0,
    second: 0,
    glow: 0,
    on: true,
  }));
  return {
    v: 1,
    plan: id,
    eurobucks: plan.eurobucks,
    floors: Array.from({ length: plan.width * plan.depth }, () => plan.floor),
    walls: Object.fromEntries(
      SIDES.map((side) => [side, Array.from({ length: wallLength(plan, side) }, () => plan.wall)]),
    ) as Record<Side, string[]>,
    items,
    mess: plan.mess.map(([x, y, kind], i) => ({ id: items.length + 1 + i, x, y, kind })),
    next: items.length + plan.mess.length + 1,
  };
}

/** What is put on the wall is held by the wall, not by the floor. */
export function wallSpan(item: Pick<Item, "x" | "y" | "turn">, good: Good) {
  const side = sideFor(item.turn);
  const along = side === "back" || side === "front" ? item.x : item.y;
  return { side, from: along - good.size[0] / 2, to: along + good.size[0] / 2 };
}
const openings = (plan: Plan): Opening[] => [{ from: 0, to: 2.15, ...plan.door }, ...plan.windows];

export type Wish = { good: string; x: number; y: number; turn: Turn; z?: number };
export type Fit = { ok: true; x: number; y: number; z: number; under?: number };
/** Where a thing would go if it were let go of here, or why it would not. */
export function fitOf(
  home: HomeRoom,
  wish: Wish,
  but?: number,
): Fit | { ok: false; reason: string } {
  const plan = planOf(home.plan);
  const good = goodOf(wish.good);
  if (!good) return { ok: false, reason: "Nobody sells that." };
  const others = home.items.filter((it) => it.id !== but && it.under !== (but ?? -1));
  const box = boxOf(good, wish, wish.turn);
  const room: Box = { x: 0, y: 0, w: plan.width, d: plan.depth };
  if (good.on === "wall") {
    const z = wish.z || good.z || 1.5;
    const { side, from, to } = wallSpan(wish, good);
    if (from < -E || to > wallLength(plan, side) + E)
      return { ok: false, reason: "It would stick out past the end of the wall." };
    const [low, high] = [z - good.size[2] / 2, z + good.size[2] / 2];
    if (low < 0.1 || high > HOME_TALL - 0.02)
      return { ok: false, reason: "The wall isn't that tall." };
    for (const [n, o] of openings(plan).entries())
      if (
        o.side === side &&
        from < o.at + o.wide - E &&
        to > o.at + E &&
        low < o.to! - E &&
        high > o.from! + E
      )
        return {
          ok: false,
          reason: n === 0 ? "That's the door." : "There's a hole in the wall there: the window.",
        };
    for (const it of others) {
      const g = goodOf(it.good)!;
      if (g.on !== "wall") continue;
      const s = wallSpan(it, g);
      if (
        s.side === side &&
        from < s.to - E &&
        to > s.from + E &&
        low < it.z + g.size[2] / 2 - E &&
        high > it.z - g.size[2] / 2 + E
      )
        return { ok: false, reason: `The ${g.name.toLowerCase()} is there.` };
    }
    return { ok: true, x: wish.x, y: wish.y, z };
  }
  if (!inside(room, box)) return { ok: false, reason: "It would go through the wall." };
  if (good.on === "ceiling") {
    for (const it of others) {
      const g = goodOf(it.good)!;
      const tall = g.on === "ceiling" || (g.on === "floor" && g.size[2] > HOME_TALL - 0.4);
      if (tall && overlap(box, itemBox(it)))
        return { ok: false, reason: `The ${g.name.toLowerCase()} is in the way.` };
    }
    return { ok: true, x: wish.x, y: wish.y, z: 0 };
  }
  if (good.on === "rug") return { ok: true, x: wish.x, y: wish.y, z: 0 };
  // On top of whatever is there to stand it on, or else on the floor.
  if (good.on === "top") {
    const under = others.find((it) => {
      const top = goodOf(it.good)!.holds;
      return top !== undefined && it.z === 0 && holds(itemBox(it), wish, -0.02);
    });
    if (under) {
      const table = itemBox(under);
      if (!inside(table, box)) return { ok: false, reason: "It would hang over the edge." };
      const crowd = others.find((it) => it.under === under.id && overlap(box, itemBox(it)));
      if (crowd)
        return { ok: false, reason: `The ${goodOf(crowd.good)!.name.toLowerCase()} is there.` };
      return { ok: true, x: wish.x, y: wish.y, z: goodOf(under.good)!.holds!, under: under.id };
    }
  }
  if (overlap(box, doormat(plan))) return { ok: false, reason: "You'd never get the door open." };
  for (const it of others) {
    const g = goodOf(it.good)!;
    if (
      (g.on === "floor" || (g.on === "top" && it.under === undefined)) &&
      overlap(box, itemBox(it))
    )
      return { ok: false, reason: `The ${g.name.toLowerCase()} is there.` };
    if (g.on === "ceiling" && good.size[2] > HOME_TALL - 0.4 && overlap(box, itemBox(it)))
      return { ok: false, reason: `The ${g.name.toLowerCase()} is in the way.` };
  }
  return { ok: true, x: wish.x, y: wish.y, z: 0 };
}

const snap = (v: number) => Math.round(v / HOME_STEP) * HOME_STEP;
/** The nearest place a thing would sit square, for a hand that is only roughly there: its
 * edges on the grid, and pushed up against a wall it is nearly touching. */
export function squareUp(home: HomeRoom, wish: Wish): Wish {
  const plan = planOf(home.plan);
  const good = goodOf(wish.good)!;
  const turn = wish.turn;
  if (good.on === "wall") {
    const side = sideFor(turn);
    const long = wallLength(plan, side);
    const half = good.size[0] / 2;
    const along = side === "back" || side === "front" ? wish.x : wish.y;
    const at = Math.max(half, Math.min(long - half, snap(along * 2) / 2));
    const off = good.size[1] / 2;
    const z = wish.z === undefined ? good.z : Math.round(wish.z / 0.05) * 0.05;
    const fine = Math.max(
      0.15 + good.size[2] / 2,
      Math.min(HOME_TALL - 0.1 - good.size[2] / 2, z ?? 1.5),
    );
    return {
      ...wish,
      z: fine,
      x: side === "left" ? off : side === "right" ? plan.width - off : at,
      y: side === "front" ? off : side === "back" ? plan.depth - off : at,
    };
  }
  const { w, d } = boxOf(good, wish, turn);
  // Little things go anywhere on a table; big ones line up with each other.
  const by = good.on === "top" || good.on === "ceiling" ? HOME_STEP / 2 : HOME_STEP;
  const line = (v: number, size: number, most: number) => {
    const from = Math.round((v - size / 2) / by) * by;
    return Math.max(0, Math.min(most - size, from)) + size / 2;
  };
  return { ...wish, x: line(wish.x, w, plan.width), y: line(wish.y, d, plan.depth) };
}
/** Which way round somebody would put it here: its back to the nearest wall. */
export function turnHere(home: HomeRoom, at: Spot, turn: Turn, near = 0.9): Turn {
  const plan = planOf(home.plan);
  const far: [Side, number][] = [
    ["back", plan.depth - at.y],
    ["left", at.x],
    ["front", at.y],
    ["right", plan.width - at.x],
  ];
  const [side, metres] = far.reduce((a, b) => (b[1] < a[1] - E ? b : a));
  return metres <= near ? TURN_FOR[side] : turn;
}

/** A home somebody kept, if it is still one that could be lived in. What nobody sells any
 * more is left out of it, so that a change to the catalogue never costs anybody the rest. */
export function readHome(raw: unknown): HomeRoom | null {
  const home = raw as HomeRoom | null;
  if (!home || typeof home !== "object" || home.v !== 1) return null;
  if (typeof home.plan !== "string" || !Object.hasOwn(HOME_PLANS, home.plan)) return null;
  const fresh = moveIn(home.plan);
  const number = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  if (!number(home.eurobucks) || home.eurobucks < 0 || !number(home.next)) return null;
  const paint = (what: "wall" | "floor", list: unknown, like: string[]) =>
    Array.isArray(list) && list.length === like.length
      ? list.map((f, i) => (typeof f === "string" && finishKnown(what, f) ? f : like[i]!))
      : null;
  const floors = paint("floor", home.floors, fresh.floors);
  const walls = SIDES.map((s) => [s, paint("wall", home.walls?.[s], fresh.walls[s])] as const);
  if (!floors || walls.some(([, list]) => !list)) return null;
  if (!Array.isArray(home.items) || !Array.isArray(home.mess)) return null;
  const seen = new Set<number>();
  const items = home.items.filter((it) => {
    const good = it && goodOf(it.good);
    if (!good || ![0, 1, 2, 3].includes(it.turn) || seen.has(it.id)) return false;
    if (![it.id, it.x, it.y, it.z, it.second, it.glow].every(number)) return false;
    if (it.id >= home.next || !(it.color in good.colors)) return false;
    seen.add(it.id);
    return true;
  });
  return {
    ...home,
    floors,
    walls: Object.fromEntries(walls) as Record<Side, string[]>,
    // Nothing stands on what is not there.
    items: items.filter((it) => it.under === undefined || seen.has(it.under)),
    mess: home.mess.filter((m) => m && [m.id, m.x, m.y, m.kind].every(number)),
  };
}
