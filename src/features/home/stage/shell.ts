/** The home itself: its floor, its walls with the holes in them, and what it is on top of.
 * Walls between the camera and the room are cut down to look over, and so is every wall inside. */
import {
  HOME_TALL,
  planOf,
  SIDES,
  wallBetween,
  wallLength,
  type Hex,
  type Opening,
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

/** One slice of the district per wall, in metres. A tower with a bank
 * of windows looks across one continuous skyline. Leave room between
 * views for the solid wall, even when the sills are at different heights.
 * At a single window favour a tighter crop for detail behind the blinds. */
export function windowView(plan: Plan, h: Opening) {
  const row = plan.windows.filter((w) => w.side === h.side);
  const left = Math.min(...row.map((w) => w.at));
  const right = Math.max(...row.map((w) => w.at + w.wide));
  const high = Math.max(...row.map((w) => w.to ?? 2));
  const low = Math.min(...row.map((w) => w.from ?? 1));
  const across = Math.max(4.8, (right - left) * 1.07, (high - low) * 2.12);
  const w = (right - left) / across;
  const tall = (2 * (high - low)) / across;
  const origin = { left: 0.07, right: 0.93, front: 0.33, back: 0.57 }[h.side];
  return {
    u: (1 - w) * origin + (h.at - left) / across,
    v: (1 - tall) * 0.43 + ((high - (h.to ?? 2)) * 2) / across,
    w: h.wide / across,
    h: (((h.to ?? 2) - (h.from ?? 1)) * 2) / across,
  };
}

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
    serviceRail(trim, plan, side, long, box, day);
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
      const view = windowView(plan, h);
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
          u: city.u + city.w * view.u,
          v: city.v + city.h * view.v,
          w: city.w * view.w,
          h: city.h * view.h,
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
  if (plan.shell === "container") stacked(under, plan, day);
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
/** Fixed building services sit above the transoms. They leave with the
 * cutaway so no cable crosses the player when the room turns. */
function serviceRail(b: Builder, plan: Plan, side: Side, long: number, box: OnWall, day: boolean) {
  const dark = metal("#2d323b"),
    top = HOME_TALL;
  if (plan.shell === "tower") {
    // Shadow gap, warm metal trim and a recessed line of light.
    box(0, long, top - 0.105, top, -0.066, 0.012, dark, 0);
    box(0, long, top - 0.106, top - 0.086, -0.071, 0.001, metal("#bc9964"), 0);
    const strip = { color: "#ffdea0", glow: day ? 0.18 : 1.04 };
    for (let a = 0.2; a < long - 0.5; a += 2.35)
      box(a, Math.min(long - 0.2, a + 1.91), top - 0.073, top - 0.056, -0.07, -0.064, strip, 0);
    return;
  }
  const cargo = plan.shell === "container";
  const copper = metal(cargo ? "#ba7141" : "#7c7a71");
  const jack = long * 0.28;
  const wire = (a: number, z: number, out = -0.052) => onWall(plan, side, a, z, out);
  b.tube([wire(0.001, top - 0.092), wire(long, top - 0.092)], cargo ? 0.036 : 0.022, dark);
  b.tube([wire(0.001, top - 0.168), wire(long, top - 0.168)], 0.019, copper, { sides: 6 });
  for (let a = 0.21; a < long; a += 1.29) {
    box(a - 0.029, a + 0.029, top - 0.213, top - 0.026, -0.089, 0.002, metal("#626570"), 0);
    box(a - 0.024, a + 0.024, top - 0.081, top - 0.053, -0.096, -0.082, copper, 0);
  }
  // Supply and isolator. The slack in the loop is well above the glass.
  if (side !== "back" && side !== "front") return;
  box(jack - 0.224, jack + 0.21, top - 0.342, top - 0.022, -0.111, 0.01, dark);
  box(
    jack - 0.185,
    jack + 0.169,
    top - 0.318,
    top - 0.052,
    -0.124,
    -0.108,
    cargo ? steel("#576469") : metal("#a09e99"),
    0,
  );
  box(jack - 0.137, jack - 0.001, top - 0.28, top - 0.112, -0.139, -0.117, dark, 0);
  for (let i = 0; i < 3; i++)
    box(
      jack - 0.124,
      jack - 0.017,
      top - 0.162 - i * 0.043,
      top - 0.149 - i * 0.043,
      -0.14,
      -0.135,
      metal("#737980"),
      0,
    );
  box(
    jack + 0.035,
    jack + 0.129,
    top - 0.151,
    top - 0.121,
    -0.132,
    -0.116,
    { color: cargo ? "#4be9cd" : "#ffa458", glow: 1.64 },
    0,
  );
  if (cargo) {
    const slack = Math.min(1.68, long * 0.43);
    for (const s of [0, 1]) {
      b.tube(
        Array.from({ length: 14 }, (_, i) =>
          wire(
            jack + 0.189 + (slack * i) / 13,
            top - 0.153 - 0.058 * s - (0.19 - 0.045 * s) * Math.sin((Math.PI * i) / 13),
            -0.06 - 0.027 * Math.sin((Math.PI * i) / 13),
          ),
        ),
        0.012,
        s ? copper : metal("#1c1f2c"),
        { sides: 5 },
      );
    }
  }
}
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
function stacked(under: Builder, plan: Plan, day: boolean) {
  const { width: W, depth: D } = plan;
  under.box(W / 2, D / 2, -2.8, W + THICK, D + THICK, 2.6, ribbed("#2f5a5c"), 0.02);
  for (const x of [-THICK, W + THICK])
    for (const y of [-THICK, D + THICK])
      under.box(x * 0.995, y * 0.99, -2.8, 0.16, 0.16, 2.64, steel("#3a3230"), 0.01);
  // The next tenant's service doors and the collars that hold the
  // containers together. One glow behind a narrow strip of louvres.
  const dark = metal("#282d37"),
    oxidized = steel("#827d70"),
    gold = metal("#b78649");
  for (const side of SIDES) {
    const length = wallLength(plan, side);
    const panel = (a: number, w: number, z: number, h: number, out: number, skin: Skin, d = 0.03) =>
      onIt(under, plan, side, [a - w / 2, a + w / 2], [z, z + h], [out, out + d], skin, 0);
    panel(length / 2, length, -0.38, 0.195, 0.05, dark, 0.087);
    panel(length / 2, length, -2.79, 0.151, 0.05, dark, 0.08);
    for (const end of [0.19, length - 0.19]) {
      panel(end, 0.41, -0.465, 0.262, 0.072, steel("#615348"), 0.137);
      panel(end, 0.19, -0.41, 0.12, 0.207, dark);
      panel(end, 0.103, -0.385, 0.068, 0.24, gold);
    }
    const mid = length * 0.5;
    if (side === "left" || side === "right") {
      panel(mid, 0.053, -2.68, 2.37, 0.05, dark, 0.078);
      for (const s of [-1, 1]) {
        const lock = mid + s * 0.39;
        panel(lock, 0.058, -2.55, 2.12, 0.065, oxidized, 0.065);
        for (const z of [-0.7, -1.78, -2.34]) panel(lock, 0.14, z, 0.085, 0.076, dark, 0.105);
        panel(lock + s * 0.13, 0.343, -1.799, 0.044, 0.183, gold, 0.027);
        for (const z of [-0.614, -1.62, -2.496])
          panel(mid + s * (mid - 0.214), 0.365, z, 0.124, 0.074, oxidized, 0.061);
      }
      panel(mid - 0.816, 0.374, -1.102, 0.255, 0.06, metal("#cdc2a0"));
      panel(mid - 0.816, 0.363, -1.1, 0.084, 0.092, metal("#ce4d30"));
    } else {
      const center = Math.min(mid, 1.98);
      panel(center, 1.59, -1.42, 0.826, 0.059, dark, 0.132);
      panel(center, 1.415, -1.33, 0.677, 0.193, {
        color: side === "front" ? "#ffb453" : "#4cd3e2",
        glow: day ? 0.21 : 0.91,
      });
      for (let i = 0; i < 6; i++)
        panel(center, 1.48, -1.3 + i * 0.11, 0.061, 0.221, metal("#384554"), 0.062);
      for (const end of [-1, 1])
        panel(center + end * 0.585, 0.043, -1.378, 0.768, 0.232, dark, 0.061);
      if (length > 5) {
        const vent = length - 2.54;
        panel(vent, 1.06, -1.93, 0.74, 0.046, steel("#777c73"), 0.38);
        panel(vent - 0.115, 0.692, -1.851, 0.59, 0.422, dark);
        for (let i = 0; i < 8; i++)
          panel(vent - 0.115, 0.672, -1.837 + i * 0.074, 0.023, 0.447, oxidized);
        panel(vent + 0.339, 0.174, -1.423, 0.057, 0.427, { color: "#ec553b", glow: 1.2 });
        for (const x of [vent + 0.17, vent + 0.241])
          under.tube(
            [
              onWall(plan, side, x, -1.31, 0.117),
              onWall(plan, side, x, -0.649, 0.117),
              onWall(plan, side, x + 0.137, -0.529, 0.117),
              onWall(plan, side, length, -0.529, 0.117),
            ],
            0.026,
            x === vent + 0.17 ? gold : dark,
            { sides: 6 },
          );
      }
    }
  }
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
    const fascia = metal(tower ? "#232d43" : "#3b4048");
    const strip = (a: number, c: number, z: number, h: number, skin: Skin, out = 0.119) =>
      onIt(under, plan, side, [a, c], [z, z + h], [out - 0.034, out], skin, 0);
    strip(0, long, -0.516, 0.345, fascia);
    strip(0, long, -2.496, 0.178, fascia);
    if (tower) {
      strip(0, long, -0.319, 0.025, metal("#d5ac7a"), 0.135);
      strip(0, long, -2.396, 0.022, { color: "#6bb5cc", glow: day ? 0.1 : 1.1 }, 0.131);
    } else {
      for (const z of [-0.289, -0.39])
        under.tube(
          [onWall(plan, side, 0, z, 0.123), onWall(plan, side, long, z, 0.123)],
          0.034,
          metal("#606679"),
          { sides: 7 },
        );
      for (let x = 0.25; x < long; x += 1.45)
        strip(x - 0.042, x + 0.042, -0.476, 0.278, metal("#82786b"), 0.167);
    }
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
      if (tower) {
        const joint = mid + half;
        strip(joint - 0.016, joint + 0.082, -2.45, 2.183, fascia);
        if (i % 3 === 0) strip(joint + 0.008, joint + 0.034, -2.22, 1.62, metal("#a48558"), 0.135);
        if (lit || luck < 0.21) {
          // Some shades are half drawn. Keep each storey out of sync.
          for (let j = 0; j < 2 + Math.floor((luck * 79) % 6); j++)
            strip(at[0], at[1], -0.69 - j * 0.091, 0.049, fascia, 0.113);
          strip(at[0], at[1], -1.846, 0.131, metal("#594843"));
        }
        continue;
      }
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
      trim.tube(
        [
          [x, -THICK, -0.926],
          [x, -THICK - 0.83, -0.068],
          [x, -THICK, -0.068],
        ],
        0.041,
        steel("#536476"),
        { sides: 6 },
      );
      trim.box(x, -THICK - 0.96, -0.071, 0.114, 0.104, 0.083, metal("#342d37"));
      trim.box(x, -THICK - 1.014, -0.05, 0.067, 0.013, 0.024, { color: "#ff7047", glow: 1.8 }, 0);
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
