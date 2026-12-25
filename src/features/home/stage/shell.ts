/** The container itself: its floor, its walls with the holes in them, and what it is stacked
 * on. Walls between the camera and the room are cut down to look over. */
import {
  HOME_TALL,
  planOf,
  SIDES,
  wallLength,
  type Hex,
  type Plan,
  type Side,
} from "@/engine/homeRoom";
import { Builder, type Mesh, type Rect, type Skin } from "./build";
import type { V3 } from "./view";

export type ShellPart = { paint: "floor" | Side | null; mesh: Mesh };
/** How thick a wall is, and how much of one is left when it is cut down. */
const THICK = 0.1,
  STUB = 0.12;
const painted: Skin = { color: "#ffffff", pattern: "floor" };
const steel = (color: string): Skin => ({ color, gloss: 0.4, metal: 0.4, pattern: "rust" });
const ribbed = (color: string): Skin => ({ color, gloss: 0.36, pattern: "ribs" });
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
  const frame = steel("#4b3a34");
  for (const side of SIDES) {
    const long = wallLength(plan, side);
    const holes = [
      ...(plan.door.side === side ? [{ from: 0, to: 2.15, ...plan.door }] : []),
      ...plan.windows.filter((w) => w.side === side).map((w) => ({ from: 1, to: 2, ...w })),
    ];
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
      r = 0.008,
    ) => {
      const [p, q] = [onWall(plan, side, a, low, from), onWall(plan, side, c, high, to)];
      trim.box(
        (p[0] + q[0]) / 2,
        (p[1] + q[1]) / 2,
        low,
        Math.abs(q[0] - p[0]),
        Math.abs(q[1] - p[1]),
        high - low,
        skin,
        r,
      );
    };
    const top = up ? HOME_TALL : STUB;
    let at = -THICK;
    const cuts = up ? holes : holes.filter(isDoorAt);
    for (const h of cuts) {
      if (isDoorAt(h)) box(at, h.at, 0, up ? 0.001 : STUB, 0, THICK, frame);
      if (!up) at = h.at + h.wide;
    }
    if (up) box(-THICK, long + THICK, top, top + 0.1, -0.02, THICK, frame, 0.012);
    else box(at, long + THICK, 0, STUB, 0, THICK, frame);
    if (up)
      for (const h of holes) {
        const edge = steel("#6b5a50");
        const door = isDoorAt(h);
        for (const x of [h.at - 0.05, h.at + h.wide])
          box(x, x + 0.05, h.from, h.to, -0.025, THICK, edge);
        box(h.at - 0.05, h.at + h.wide + 0.05, h.to, h.to + 0.05, -0.025, THICK, edge);
        if (door) {
          // Shut, bolted, and with somebody else's stickers on it.
          box(h.at, h.at + h.wide, 0.01, h.to, 0.03, 0.08, steel("#7a3f32"), 0.01);
          for (const z of [0.25, 1.15])
            box(h.at + 0.1, h.at + h.wide - 0.1, z, z + 0.75, 0.018, 0.034, steel("#6b3529"), 0.01);
          for (const z of [0.95, 1.5])
            box(h.at + 0.07, h.at + 0.2, z, z + 0.05, -0.02, 0.03, {
              color: "#b8bec6",
              gloss: 0.8,
              metal: 1,
            });
          box(h.at + h.wide * 0.4, h.at + h.wide * 0.6, 1.62, 1.72, 0.0, 0.03, {
            color: "#5dff9b",
            glow: 1.8,
          });
        } else {
          box(h.at - 0.08, h.at + h.wide + 0.08, h.from - 0.05, h.from, -0.1, THICK, edge);
          box(h.at + h.wide / 2 - 0.02, h.at + h.wide / 2 + 0.02, h.from, h.to, 0.02, 0.06, edge);
          wallCard(
            trim,
            plan,
            side,
            h.at,
            h.at + h.wide,
            h.from,
            h.to,
            { color: "#ffffff", gloss: 0.1, glow: day ? 1.15 : 1.5, pattern: "picture" },
            city,
            THICK - 0.005,
          );
          wallCard(
            trim,
            plan,
            side,
            h.at,
            h.at + h.wide,
            h.from,
            h.to,
            { color: "#9fc0d8", gloss: 1, clear: 0.07 },
            undefined,
            0.04,
          );
        }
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
  // What it stands on: its own frame, and the next one down.
  const under = new Builder();
  under.box(W / 2, D / 2, -0.17, W + THICK * 2, D + THICK * 2, 0.165, frame, 0.02);
  const others: Hex[] = ["#2f5a5c", "#7a4a2a", "#3a4668"];
  under.box(W / 2, D / 2, -2.8, W + THICK, D + THICK, 2.6, ribbed(others[0]!), 0.02);
  for (const x of [-THICK, W + THICK])
    for (const y of [-THICK, D + THICK])
      under.box(x * 0.995, y * 0.99, -2.8, 0.16, 0.16, 2.64, steel("#3a3230"), 0.01);
  parts.push({ paint: null, mesh: under.done() });
  // The step outside the door, with a rail to hold on to.
  const { side, at: doorAt, wide } = plan.door;
  if (side === "front") {
    const mid = doorAt + wide / 2;
    const rail = steel("#c9a24a");
    trim.box(mid, -THICK - 0.5, -0.08, wide + 0.7, 1, 0.06, steel("#4a5058"), 0.01);
    for (let i = 0; i < 12; i++)
      trim.box(
        mid - wide / 2 - 0.26 + i * 0.138,
        -THICK - 0.5,
        -0.018,
        0.05,
        0.94,
        0.012,
        steel("#59616b"),
        0.003,
      );
    for (const x of [mid - wide / 2 - 0.32, mid + wide / 2 + 0.32]) {
      for (const y of [-THICK - 0.06, -THICK - 0.96])
        trim.box(x, y, -0.08, 0.035, 0.035, seen.has("front") ? 0.95 : 0.5, rail, 0.008);
      trim.box(x, -THICK - 0.51, seen.has("front") ? 0.85 : 0.4, 0.035, 0.94, 0.035, rail, 0.008);
    }
    // A bulkhead lamp over it, and a mat inside.
    trim.box(
      mid,
      0.38,
      0.002,
      0.72,
      0.42,
      0.014,
      { color: "#2a2d2f", gloss: 0.05, pattern: "cloth" },
      0.005,
    );
  }
  parts.push({ paint: null, mesh: trim.done() });
  return parts;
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
