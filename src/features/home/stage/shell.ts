/** The home itself: its floor, its walls with the holes in them, and what it is on top of.
 * Walls between the camera and the room are cut down to look over, and so is every wall inside. */
import {
  HOME_TALL,
  planOf,
  SIDES,
  wallBetween,
  wallLength,
  type Hex,
  type Plan,
  type Side,
} from "@/engine/homeRoom";
import { LOUVER_PITCH } from "./windowLight";
import { Builder, type Mesh, type Rect, type Skin } from "./build";
import type { V3 } from "./view";

export type ShellPart = { paint: "floor" | Side | null; mesh: Mesh };
/** How thick a wall is, and how much of one is left when it is cut down. */
const THICK = 0.1,
  STUB = 0.12;
/** The same for a wall inside. */
const INNER = 0.42,
  THIN = 0.04;
const painted: Skin = { color: "#ffffff", pattern: "floor" };
const steel = (color: string): Skin => ({ color, gloss: 0.4, metal: 0.4, pattern: "rust" });
const ribbed = (color: string): Skin => ({ color, gloss: 0.36, pattern: "ribs" });
/** What each kind of building is made of. */
const plaster = (color: string): Skin => ({ color, gloss: 0.1, pattern: "none" });
const metal = (color: string): Skin => ({ color, gloss: 0.62, metal: 0.55 });
const BUILT = {
  container: { frame: steel("#4b3a34"), edge: steel("#6b5a50") },
  block: { frame: plaster("#4d4742"), edge: plaster("#75695c") },
  tower: { frame: metal("#3a424d"), edge: metal("#69747f") },
} as const satisfies Record<Plan["shell"], object>;
/** Down to the floor, so it is a door and not a window. */
const isDoorAt = (o: { from: number }) => o.from === 0;

/** Along a wall and up it, as a spot in the room; `out` is how far behind its face. */
export function onWall(plan: Plan, side: Side, along: number, z: number, out = 0): V3 {
  switch (side) {
    case "back":
      return [along, plan.depth + out, z];
    case "front":
      return [along, -out, z];
    case "left":
      return [-out, along, z];
    case "right":
      return [plan.width + out, along, z];
  }
}
/** A flat piece of a wall facing into the room, whichever wall it is. */
export function wallCard(
  b: Builder,
  plan: Plan,
  side: Side,
  a: number,
  c: number,
  low: number,
  high: number,
  skin: Skin,
  uv?: Rect,
  out = 0,
) {
  const p = (along: number, z: number) => onWall(plan, side, along, z, out);
  // Seen from inside, the back and right walls run left to right and the others do not.
  const flip = side === "front" || side === "left";
  const [q, r] = flip ? [c, a] : [a, c];
  const corners: [V3, V3, V3, V3] = [p(q, low), p(r, low), p(r, high), p(q, high)];
  const rect = uv && (flip ? { u: uv.u + uv.w, v: uv.v, w: -uv.w, h: uv.h } : uv);
  b.card(corners, skin, rect);
}

/** A block on a wall: along it, up it, and from how far behind its face to how far. */
function onIt(
  b: Builder,
  plan: Plan,
  side: Side,
  [a, c]: readonly [number, number],
  [low, high]: readonly [number, number],
  [from, to]: readonly [number, number],
  skin: Skin,
  r = 0.008,
) {
  const [p, q] = [onWall(plan, side, a, low, from), onWall(plan, side, c, high, to)];
  b.box(
    (p[0] + q[0]) / 2,
    (p[1] + q[1]) / 2,
    low,
    Math.abs(q[0] - p[0]),
    Math.abs(q[1] - p[1]),
    high - low,
    skin,
    r,
  );
}
/** How many panes a window is in. The light through it has the same bars. */
export const panesOf = (wide: number) => Math.max(2, Math.round(wide / 1.2));

export function shellOf(
  home: { plan: string },
  seen: ReadonlySet<Side>,
  city: Rect,
  day: boolean,
): ShellPart[] {
  const plan = planOf(home.plan);
  const { width: W, depth: D } = plan;
  const parts: ShellPart[] = [];
  const floor = new Builder();
  floor.card(
    [
      [0, 0, 0],
      [W, 0, 0],
      [W, D, 0],
      [0, D, 0],
    ],
    painted,
    { u: 0, v: 0, w: 1, h: 1 },
  );
  parts.push({ paint: "floor", mesh: floor.done() });
  const trim = new Builder();
  const { frame, edge } = BUILT[plan.shell];
  for (const side of SIDES) {
    const long = wallLength(plan, side);
    const holes = [
      ...(plan.door.side === side ? [{ from: 0, to: 2.15, ...plan.door }] : []),
      ...plan.windows.filter((w) => w.side === side).map((w) => ({ from: 1, to: 2, ...w })),
    ].sort((a, b) => a.at - b.at);
    const up = seen.has(side);
    if (up) {
      const b = new Builder();
      const piece = (a: number, c: number, low: number, high: number) => {
        if (c - a < 1e-4 || high - low < 1e-4) return;
        wallCard(b, plan, side, a, c, low, high, painted, {
          u: a / long,
          v: 1 - high / HOME_TALL,
          w: (c - a) / long,
          h: (high - low) / HOME_TALL,
        });
      };
      let at = 0;
      for (const h of holes) {
        piece(at, h.at, 0, HOME_TALL);
        piece(h.at, h.at + h.wide, 0, h.from);
        piece(h.at, h.at + h.wide, h.to, HOME_TALL);
        at = h.at + h.wide;
      }
      piece(at, long, 0, HOME_TALL);
      parts.push({ paint: side, mesh: b.done() });
    }
    // The top of it, the skirting, and a frame round each hole.
    const box = (
      a: number,
      c: number,
      low: number,
      high: number,
      from: number,
      to: number,
      skin: Skin,
      r?: number,
    ) => onIt(trim, plan, side, [a, c], [low, high], [from, to], skin, r);
    if (up) box(-THICK, long + THICK, HOME_TALL, HOME_TALL + 0.1, -0.02, THICK, frame, 0.012);
    else {
      let at = -THICK;
      for (const h of holes.filter(isDoorAt)) {
        box(at, h.at, 0, STUB, 0, THICK, frame);
        at = h.at + h.wide;
      }
      box(at, long + THICK, 0, STUB, 0, THICK, frame);
      continue;
    }
    for (const h of holes) {
      const to = h.at + h.wide;
      for (const x of [h.at - 0.05, to]) box(x, x + 0.05, h.from, h.to, -0.025, THICK, edge);
      box(h.at - 0.05, to + 0.05, h.to, h.to + 0.05, -0.025, THICK, edge);
      if (isDoorAt(h)) {
        frontDoor(plan.shell, h, box);
        continue;
      }
      box(h.at - 0.08, to + 0.08, h.from - 0.05, h.from, -0.1, THICK, edge);
      const many = panesOf(h.wide);
      for (let i = 1; i < many; i++) {
        const x = h.at + (h.wide * i) / many;
        box(x - 0.02, x + 0.02, h.from, h.to, 0.02, 0.06, edge);
      }
      // Outside the masonry, room-side of the view. Thin aluminium
      // vanes leave the skyline readable and break up the light inside.
      const slats = metal(day ? "#7b8c9a" : "#355363");
      for (let z = h.from + LOUVER_PITCH; z < h.to - 0.06; z += LOUVER_PITCH)
        box(h.at, to, z - 0.012, z + 0.012, 0.014, 0.085, slats, 0);
      box(h.at - 0.02, to + 0.02, h.to - 0.055, h.to, -0.055, 0.06, frame);
      box(
        h.at - 0.025,
        to + 0.025,
        h.from - 0.023,
        h.from,
        -0.095,
        -0.083,
        { color: day ? "#4a575d" : "#25c2e5", glow: day ? 0 : 1.8 },
        0,
      );
      // As much of the city as there is window, and never the same bit of it twice.
      const share = Math.min(1, h.wide / 4);
      const tall = Math.min(1, ((h.to - h.from) / h.wide) * 1.88 * share);
      const off = (h.at * 0.37) % 1;
      wallCard(
        trim,
        plan,
        side,
        h.at,
        to,
        h.from,
        h.to,
        { color: "#ffffff", gloss: 0.34, glow: day ? 0.76 : 1.59, pattern: "window" },
        {
          u: city.u + city.w * off * (1 - share),
          v: city.v + city.h * (1 - tall) * 0.35,
          w: city.w * share,
          h: city.h * tall,
        },
        THICK - 0.005,
      );
    }
  }
  // Corner posts, where two whole walls meet or one ends.
  for (const [x, y, one, other] of [
    [0, D, "left", "back"],
    [W, D, "right", "back"],
    [0, 0, "left", "front"],
    [W, 0, "right", "front"],
  ] as const) {
    const tall = seen.has(one) && seen.has(other);
    const post = seen.has(one) || seen.has(other);
    const s = THICK;
    trim.box(
      x + (x ? s / 2 : -s / 2),
      y + (y ? s / 2 : -s / 2),
      0,
      s,
      s,
      (post ? HOME_TALL : STUB) + (tall ? 0.1 : 0.02),
      frame,
      0.01,
    );
  }
  parts.push(...wallsInside(plan, trim, frame));
  const under = new Builder();
  under.box(W / 2, D / 2, -0.17, W + THICK * 2, D + THICK * 2, 0.165, frame, 0.02);
  if (plan.shell === "container") stacked(under, plan);
  else floorsBelow(under, plan, day);
  parts.push({ paint: null, mesh: under.done() });
  landing(trim, plan, seen.has("front"));
  parts.push({ paint: null, mesh: trim.done() });
  return parts;
}

type OnWall = (
  a: number,
  c: number,
  low: number,
  high: number,
  from: number,
  to: number,
  skin: Skin,
  r?: number,
) => void;
/** Shut, and as good as whoever is paying for it. */
function frontDoor(shell: Plan["shell"], h: { at: number; wide: number; to: number }, box: OnWall) {
  const to = h.at + h.wide;
  const bright: Skin = { color: "#b8bec6", gloss: 0.8, metal: 1 };
  if (shell === "tower") {
    // One slab, no handle: it knows who is coming.
    box(h.at, to, 0.01, h.to, 0.03, 0.08, metal("#39424d"), 0.006);
    box(h.at + 0.14, h.at + 0.17, 0.25, h.to - 0.25, 0.02, 0.034, { color: "#6fe9ff", glow: 1.6 });
    box(to + 0.1, to + 0.22, 1.12, 1.32, -0.02, 0.02, metal("#12161c"), 0.01);
    box(to + 0.12, to + 0.2, 1.2, 1.29, -0.026, 0, { color: "#6fe9ff", glow: 1.8 }, 0.004);
    return;
  }
  // Bolted, and painted over more than once.
  const [body, panel] = shell === "container" ? ["#7a3f32", "#6b3529"] : ["#3d5a50", "#344e45"];
  const skin = shell === "container" ? steel : plaster;
  box(h.at, to, 0.01, h.to, 0.03, 0.08, skin(body!), 0.01);
  for (const z of [0.25, 1.15])
    box(h.at + 0.1, to - 0.1, z, z + 0.75, 0.018, 0.034, skin(panel!), 0.01);
  for (const z of [0.95, 1.5]) box(h.at + 0.07, h.at + 0.2, z, z + 0.05, -0.02, 0.03, bright);
  box(h.at + h.wide * 0.4, h.at + h.wide * 0.6, 1.62, 1.72, 0.0, 0.03, {
    color: shell === "container" ? "#5dff9b" : "#ffb35c",
    glow: 1.8,
  });
}
/** Whose paint a wall inside has on this side of it: the nearest outer wall of the same room. */
function paintOn(plan: Plan, x: number, y: number, nx: number, ny: number): Side {
  const { width: W, depth: D } = plan;
  const to = (dx: number, dy: number): readonly [Side, number, number] =>
    dx > 0 ? ["right", W, y] : dx < 0 ? ["left", 0, y] : dy > 0 ? ["back", x, D] : ["front", x, 0];
  const ways = [to(nx, ny), to(ny, nx), to(-ny, -nx)];
  return (ways.find(([, a, b]) => !wallBetween(plan, { x, y }, { x: a, y: b })) ?? ways[0]!)[0];
}
/** The walls inside, cut down to see over, each side in the colors of the room it is in. */
function wallsInside(plan: Plan, trim: Builder, frame: Skin): ShellPart[] {
  const made = new Map<Side, Builder>();
  const { width: W, depth: D } = plan;
  for (const [x0, y0, x1, y1] of plan.inner ?? []) {
    const up = x0 === x1;
    const [from, to, at] = up ? [y0, y1, x0] : [x0, x1, y0];
    const mid = (from + to) / 2;
    if (up) trim.box(at, mid, 0, THIN * 1.9, to - from, INNER, frame, 0.004);
    else trim.box(mid, at, 0, to - from, THIN * 1.9, INNER, frame, 0.004);
    for (const way of [-1, 1]) {
      // As if it were the outer wall that faces the same way, brought in to here.
      const like: Side = up ? (way < 0 ? "right" : "left") : way < 0 ? "back" : "front";
      const face = at + way * THIN;
      const out = way > 0 ? -face : face - (up ? W : D);
      const [x, y] = up ? [at + way * 0.1, mid] : [mid, at + way * 0.1];
      const side = paintOn(plan, x, y, up ? way : 0, up ? 0 : way);
      const long = wallLength(plan, side);
      let b = made.get(side);
      if (!b) made.set(side, (b = new Builder()));
      for (let a = from; a < to - 1e-4;) {
        const c = Math.min(to, Math.floor(a + 1e-4) + 1);
        const u = (a % long) / long;
        wallCard(
          b,
          plan,
          like,
          a,
          c,
          0,
          INNER,
          painted,
          { u, v: 1 - INNER / HOME_TALL, w: (c - a) / long, h: INNER / HOME_TALL },
          out,
        );
        a = c;
      }
    }
  }
  for (const [x0, y0, x1, y1] of plan.doors ?? [])
    for (const [x, y] of [
      [x0, y0],
      [x1, y1],
    ] as const)
      trim.box(x, y, 0, 0.13, 0.13, INNER + 0.03, frame, 0.01);
  return [...made].map(([paint, b]) => ({ paint, mesh: b.done() }));
}
/** The next box down. */
function stacked(under: Builder, { width: W, depth: D }: Plan) {
  under.box(W / 2, D / 2, -2.8, W + THICK, D + THICK, 2.6, ribbed("#2f5a5c"), 0.02);
  for (const x of [-THICK, W + THICK])
    for (const y of [-THICK, D + THICK])
      under.box(x * 0.995, y * 0.99, -2.8, 0.16, 0.16, 2.64, steel("#3a3230"), 0.01);
}
/** The neighbors underneath, some of them in. */
function floorsBelow(under: Builder, plan: Plan, day: boolean) {
  const { width: W, depth: D } = plan;
  const tower = plan.shell === "tower";
  const body = tower ? plaster("#333d49") : plaster("#5d534b");
  under.box(W / 2, D / 2, -2.8, W + THICK, D + THICK, 2.6, body, 0.02);
  const wide = tower ? 1.0 : 1.9;
  for (const side of SIDES) {
    const long = wallLength(plan, side);
    const many = Math.floor(long / wide);
    for (let i = 0; i < many; i++) {
      const mid = (long * (i + 0.5)) / many;
      const luck = Math.abs(Math.sin((i + 1) * 12.9898 + side.length * 78.233) * 43758.5453) % 1;
      const lit = !day && luck > (tower ? 0.55 : 0.5);
      const half = tower ? long / many / 2 - 0.04 : 0.48;
      const pane: Skin = lit
        ? { color: luck > 0.85 ? "#8fd8ff" : "#ffc67a", glow: tower ? 0.5 : 0.7 }
        : { color: day ? "#5f7688" : "#141a24", gloss: 0.85, metal: 0.3 };
      const at = [mid - half, mid + half] as const;
      onIt(under, plan, side, at, [-1.85, -0.6], [THICK / 2, THICK / 2 + 0.03], pane);
      if (tower) continue;
      const sill = plaster("#7d7064");
      onIt(under, plan, side, [at[0] - 0.08, at[1] + 0.08], [-1.94, -1.85], [0, 0.16], sill);
      onIt(under, plan, side, [mid - 0.02, mid + 0.02], [-1.85, -0.6], [0.05, 0.1], sill);
      // Somebody's air, hung out of the window.
      if (luck > 0.3 && luck < 0.5)
        onIt(
          under,
          plan,
          side,
          [mid - 0.3, mid + 0.3],
          [-1.84, -1.45],
          [0.06, 0.4],
          steel("#8a8f90"),
        );
    }
  }
}
/** The way in: a step to stand on, and a mat inside. */
function landing(trim: Builder, plan: Plan, tall: boolean) {
  const { side, at: doorAt, wide } = plan.door;
  if (side !== "front") return;
  const mid = doorAt + wide / 2;
  const y = -THICK - 0.5;
  if (plan.shell === "container") {
    const rail = steel("#c9a24a");
    trim.box(mid, y, -0.08, wide + 0.7, 1, 0.06, steel("#4a5058"), 0.01);
    for (let i = 0; i < 12; i++)
      trim.box(
        mid - wide / 2 - 0.26 + i * 0.138,
        y,
        -0.018,
        0.05,
        0.94,
        0.012,
        steel("#59616b"),
        0.003,
      );
    for (const x of [mid - wide / 2 - 0.32, mid + wide / 2 + 0.32]) {
      for (const at of [-THICK - 0.06, -THICK - 0.96])
        trim.box(x, at, -0.08, 0.035, 0.035, tall ? 0.95 : 0.5, rail, 0.008);
      trim.box(x, y - 0.01, tall ? 0.85 : 0.4, 0.035, 0.94, 0.035, rail, 0.008);
    }
  } else {
    // A bit of the hallway.
    const tower = plan.shell === "tower";
    trim.box(
      mid,
      y,
      -0.12,
      wide + 1.3,
      1,
      0.115,
      tower ? metal("#4a525c") : plaster("#6b6058"),
      0.01,
    );
    const runner: Skin = { color: tower ? "#2a3a4a" : "#5a3230", gloss: 0.04, pattern: "cloth" };
    trim.box(mid, y, -0.006, wide + 1.1, 0.7, 0.01, runner, 0.004);
  }
  const mat: Skin = { color: "#2a2d2f", gloss: 0.05, pattern: "cloth" };
  trim.box(mid, 0.38, 0.002, 0.72, 0.42, 0.014, mat, 0.005);
}

/** The four walls whole, for the light to be stopped by whichever way the camera looks. */
export function shadesOf(home: { plan: string }): Mesh {
  const { width: W, depth: D } = planOf(home.plan);
  const b = new Builder();
  const s: Skin = { color: "#000000" };
  const h = 1.9;
  b.box(W / 2, D + 0.05, 0, W + 0.2, 0.1, h, s, 0.001);
  b.box(W / 2, -0.05, 0, W + 0.2, 0.1, h, s, 0.001);
  b.box(-0.05, D / 2, 0, 0.1, D + 0.2, h, s, 0.001);
  b.box(W + 0.05, D / 2, 0, 0.1, D + 0.2, h, s, 0.001);
  return b.done();
}
/** The walls inside, whole, with a way through where there is a door: a lamp lights its own
 * room, and whatever it can see of the next. Null for a home that is all one room. */
export function innerShadesOf(home: { plan: string }): Mesh | null {
  const { inner, doors } = planOf(home.plan);
  if (!inner?.length) return null;
  const b = new Builder();
  const s: Skin = { color: "#000000" };
  const put = ([x0, y0, x1, y1]: readonly number[], low: number) =>
    b.box(
      (x0! + x1!) / 2,
      (y0! + y1!) / 2,
      low,
      Math.max(0.03, x1! - x0!),
      Math.max(0.03, y1! - y0!),
      HOME_TALL - low,
      s,
      0.001,
    );
  for (const w of inner) put(w, 0);
  for (const d of doors ?? []) put(d, 2.1);
  return b.done();
}
