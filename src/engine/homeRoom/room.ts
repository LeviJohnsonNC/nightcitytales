import { readPanel, type Salvage } from "../panelSalvage";
import { readAlbum, putAway, type Photo } from "./album";
import { readWardrobe, type Wardrobe } from "./wardrobe";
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
/** What is on the plate of something given, and what makes this one not like another. */
export type Mark = {
  panel?: Salvage;
  says: string;
  /** Written on the thing itself. */
  words?: string;
  /** Which of its shapes: how many of something, or how far a Role has got. */
  kind?: number;
};
export type PurchaseOrigin = {
  vendorId: string;
  seller: string;
  day: number;
  price: number;
};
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
  /** Whose it was. The house's stays with the house, and nobody pays for either. */
  of?: "house" | "you";
  mark?: Mark;
  origin?: PurchaseOrigin;
};
/** Something of theirs that has not been unpacked. It keeps its number. */
export type Boxed = Pick<
  Item,
  "id" | "good" | "color" | "second" | "glow" | "of" | "mark" | "origin"
>;
export type Mess = { id: number; x: number; y: number; kind: number };
export type HomeRoom = {
  wardrobe?: Wardrobe;
  album?: Photo[];
  v: 1;
  plan: string;
  eurobucks: number;
  /** One for each square metre, along and then back. */
  floors: string[];
  /** One for each metre of each wall. */
  walls: Record<Side, string[]>;
  items: Item[];
  /** Still in boxes, outside the door. */
  boxes: Boxed[];
  mess: Mess[];
  /** Which of its looks the landlord left it in. */
  look: number;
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
const between = (v: number, a: number, b: number) =>
  v > Math.min(a, b) + E && v < Math.max(a, b) - E;
/** Whether a wall inside the home runs through this. */
export const throughWall = (plan: Plan, b: Box) =>
  !!plan.inner?.some(([x0, y0, x1, y1]) =>
    x0 === x1
      ? between(x0, b.x, b.x + b.w) &&
        Math.min(y0, y1) < b.y + b.d - E &&
        Math.max(y0, y1) > b.y + E
      : between(y0, b.y, b.y + b.d) &&
        Math.min(x0, x1) < b.x + b.w - E &&
        Math.max(x0, x1) > b.x + E,
  );
/** Whether there is a wall between two spots. */
export const wallBetween = (plan: Plan, a: Spot, b: Spot) =>
  !!plan.inner?.some(([x0, y0, x1, y1]) => {
    const [p, q, from, to, at] = x0 === x1 ? [a.x, b.x, a.y, b.y, x0] : [a.y, b.y, a.x, b.x, y0];
    if (p > at === q > at) return false;
    const cross = from + ((to - from) * (at - p)) / (q - p);
    return x0 === x1 ? between(cross, y0, y1) : between(cross, x0, x1);
  });
/** Either side of a way through a wall, where nothing may stand either. */
const ways = (plan: Plan): Box[] =>
  (plan.doors ?? []).map(([x0, y0, x1, y1]) =>
    x0 === x1 ? { x: x0 - 0.5, y: y0, w: 1, d: y1 - y0 } : { x: x0, y: y0 - 0.5, w: x1 - x0, d: 1 },
  );
/** The floor and walls the landlord left. */
export const leftAs = (home: Pick<HomeRoom, "plan" | "look">) => {
  const { looks } = planOf(home.plan);
  const [floor, wall] = looks[home.look % looks.length]!;
  return { floor, wall };
};
/** Just inside the door, where nothing may stand. */
export function doormat(plan: Plan): Box {
  const { side, at, wide } = plan.door;
  const deep = 0.75;
  if (side === "front") return { x: at, y: 0, w: wide, d: deep };
  if (side === "back") return { x: at, y: plan.depth - deep, w: wide, d: deep };
  if (side === "left") return { x: 0, y: at, w: deep, d: wide };
  return { x: plan.width - deep, y: at, w: deep, d: wide };
}

export type Arrival = {
  /** Which address it is: anything that is always the same for the same one. */
  address?: string;
  /** Which of its looks it was left in, when that is known. */
  look?: number;
  /** What they have with them. */
  boxes?: readonly Boxed[];
  eurobucks?: number;
};
/** A home as it is on the first night: what the landlord left, and whatever they brought. */
export function moveIn(id = "container", now: Arrival = {}): HomeRoom {
  const plan = planOf(id);
  const { address = "", boxes = [] } = now;
  let look = now.look ?? 0;
  if (now.look === undefined) for (const c of address) look = (look * 31 + c.charCodeAt(0)) >>> 0;
  look %= plan.looks.length;
  const { floor, wall } = leftAs({ plan: id, look });
  const first = 1 + Math.max(0, ...boxes.map((b) => b.id));
  const items = plan.items.map((it, i): Item => ({
    id: first + i,
    good: it.good,
    x: it.x,
    y: it.y,
    turn: it.turn as Turn,
    z: it.z ?? 0,
    color: it.color ?? 0,
    second: 0,
    glow: 0,
    on: true,
    of: "house",
  }));
  for (const it of items) {
    if (!it.z || goodOf(it.good)!.on !== "top") continue;
    const table = items.find((t) => !t.z && goodOf(t.good)!.holds && holds(itemBox(t), it));
    if (table) it.under = table.id;
  }
  const rest = first + items.length;
  return {
    v: 1,
    plan: id,
    eurobucks: now.eurobucks ?? plan.eurobucks,
    floors: Array.from({ length: plan.width * plan.depth }, () => floor),
    walls: Object.fromEntries(
      SIDES.map((side) => [side, Array.from({ length: wallLength(plan, side) }, () => wall)]),
    ) as Record<Side, string[]>,
    items,
    boxes: [...boxes],
    mess: plan.mess.map(([x, y, kind], i) => ({ id: rest + i, x, y, kind })),
    look,
    next: rest + plan.mess.length,
  };
}
const boxed = ({ id, good, color, second, glow, of, mark, origin }: Item | Boxed): Boxed => ({
  id,
  good,
  color,
  second,
  glow,
  ...(of ? { of } : {}),
  ...(mark ? { mark } : {}),
  ...(origin ? { origin } : {}),
});
/** The same things somewhere else: all of theirs in boxes, and nothing on the walls of theirs. */
export function rehouse(home: HomeRoom, id: string, address: string): HomeRoom {
  const boxes = [...home.boxes, ...home.items.filter((it) => it.of !== "house").map(boxed)];
  const next = moveIn(id, { address, boxes, eurobucks: home.eurobucks });
  return {
    ...next,
    ...(home.wardrobe && { wardrobe: home.wardrobe }),
    ...(home.album && { album: putAway(home.album) }),
  };
}
/** The first home of a game, with what they came with. */
export function firstHome(id: string, address: string, keepsakes: readonly string[]): HomeRoom {
  const boxes = keepsakes
    .filter((good) => goodOf(good))
    .map((good, i): Boxed => ({ id: i + 1, good, color: 0, second: 0, glow: 0, of: "you" }));
  return moveIn(id, { address, boxes });
}
/** Off the floor and into a box. */
export function pack(home: HomeRoom, id: number): Outcome {
  const item = home.items.find((it) => it.id === id);
  if (!item) return { ok: false, reason: "It isn't here any more." };
  const top = home.items.find((it) => it.under === id);
  if (top)
    return {
      ok: false,
      reason: `Clear it first: the ${goodOf(top.good)!.name.toLowerCase()} is on it.`,
    };
  return {
    ok: true,
    home: {
      ...home,
      items: home.items.filter((it) => it.id !== id),
      boxes: [...home.boxes, boxed(item)],
    },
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
  if (!inside(room, box) || throughWall(plan, box))
    return { ok: false, reason: "It would go through the wall." };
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
  if (ways(plan).some((way) => overlap(box, way)))
    return { ok: false, reason: "You'd never get through the door." };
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
  for (const [x0, y0, x1, y1] of plan.inner ?? []) {
    if (x0 === x1) {
      if (at.y >= y0 && at.y <= y1) far.push([at.x > x0 ? "left" : "right", Math.abs(at.x - x0)]);
    } else if (at.x >= x0 && at.x <= x1)
      far.push([at.y > y0 ? "front" : "back", Math.abs(at.y - y0)]);
  }
  const [side, metres] = far.reduce((a, b) => (b[1] < a[1] - E ? b : a));
  return metres <= near ? TURN_FOR[side] : turn;
}

/** Only keep purchase details we can still read. Older rooms have none. */
function readOrigin(origin: PurchaseOrigin | undefined): PurchaseOrigin | null {
  if (
    !origin ||
    typeof origin.vendorId !== "string" ||
    !origin.vendorId ||
    typeof origin.seller !== "string" ||
    !origin.seller.trim() ||
    !Number.isSafeInteger(origin.day) ||
    origin.day < 1 ||
    !Number.isSafeInteger(origin.price) ||
    origin.price < 0
  )
    return null;
  return { vendorId: origin.vendorId, seller: origin.seller, day: origin.day, price: origin.price };
}

/** Read the marks and purchase history stored with a particular object. */
function readItemHistory(item: Item): Item;
function readItemHistory(item: Boxed): Boxed;
function readItemHistory({ mark, origin, ...rest }: Item | Boxed): Item | Boxed {
  const saved = readOrigin(origin);
  const item = saved ? { ...rest, origin: saved } : rest;
  if (!mark || typeof mark.says !== "string") return item;
  const { says, words, kind } = mark;
  const panel = readPanel(mark.panel);
  return {
    ...item,
    mark: {
      says,
      ...(panel && { panel }),
      ...(typeof words === "string" ? { words } : {}),
      ...(Number.isSafeInteger(kind) && kind! >= 0 ? { kind: kind! } : {}),
    },
  };
}
/** A saved room, with removed catalogue pieces left out. */
export function readHome(raw: unknown): HomeRoom | null {
  const home = raw as HomeRoom | null;
  if (!home || typeof home !== "object" || home.v !== 1) return null;
  if (typeof home.plan !== "string" || !Object.hasOwn(HOME_PLANS, home.plan)) return null;
  const look = Number.isSafeInteger(home.look) && home.look >= 0 ? home.look : 0;
  const { floor, wall } = leftAs({ plan: home.plan, look });
  const plan = planOf(home.plan);
  const number = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  if (!number(home.eurobucks) || home.eurobucks < 0 || !number(home.next)) return null;
  const paint = (what: "wall" | "floor", list: unknown, long: number, like: string) =>
    Array.isArray(list) && list.length === long
      ? list.map((f) => (typeof f === "string" && finishKnown(what, f) ? f : like))
      : null;
  const floors = paint("floor", home.floors, plan.width * plan.depth, floor);
  const walls = SIDES.map(
    (s) => [s, paint("wall", home.walls?.[s], wallLength(plan, s), wall)] as const,
  );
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
  const boxes = (Array.isArray(home.boxes) ? home.boxes : []).filter((b) => {
    if (!b || !goodOf(b.good) || seen.has(b.id)) return false;
    if (![b.id, b.color, b.second, b.glow].every(number) || b.id >= home.next) return false;
    seen.add(b.id);
    return true;
  });
  const { wardrobe: choice, album: prints, ...room } = home;
  const album = readAlbum(prints);
  const wardrobe = readWardrobe(choice);
  return {
    ...room,
    ...(wardrobe && { wardrobe }),
    ...(album && { album }),
    look,
    boxes: boxes.map((b) => readItemHistory(b)),
    floors,
    walls: Object.fromEntries(walls) as Record<Side, string[]>,
    // Nothing stands on what is not there.
    items: items
      .filter((it) => it.under === undefined || seen.has(it.under))
      .map((it) => readItemHistory(it)),
    mess: home.mess.filter((m) => m && [m.id, m.x, m.y, m.kind].every(number)),
  };
}
