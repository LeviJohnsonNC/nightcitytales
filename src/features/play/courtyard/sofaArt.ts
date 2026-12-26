/** Upholstered seating: padded, piped and rounded at the corners, so a sofa reads as
 * something to sink into and not as a stack of boards. Same footprint, same height. */
import type { Point } from "@/engine";
import { venueFace } from "./venueSurfaces";
import type { FurnitureKit } from "./roomFurniture";
import { mix, shade, veil, type Hex } from "./placeLook";

type Part = {
  x: number;
  y: number;
  w: number;
  d: number;
  bottom: number;
  top: number;
  colors: readonly string[];
  /** How far its corners are rounded off, in canvas pixels. */
  soft: number;
  /** A seam across the middle of its face, and a button either side of it. */
  tufted?: boolean;
};

export function paintSofa(
  kit: FurnitureKit,
  { reverse, waiting }: { reverse: boolean; waiting: boolean },
  sheet?: HTMLImageElement,
) {
  const { ctx, point, rotation, seat, metal } = kit;
  const width = waiting ? 1.2 : 1.8;
  const [left, right] = [0.1, 0.1 + width];
  const arm = 0.19;
  const base = seat.map((c) => shade(c as Hex, 0.62));
  const parts: Part[] = [
    {
      x: left + 0.05,
      y: 0.3,
      w: width - 0.1,
      d: 1.32,
      bottom: 4,
      top: 11,
      colors: base.map((c) => shade(c, 0.5)),
      soft: 1,
    },
    { x: left, y: 0.24, w: width, d: 1.44, bottom: 10, top: 21, colors: base, soft: 4 },
    { x: left, y: 1.42, w: width, d: 0.3, bottom: 20, top: 58, colors: seat, soft: 7 },
    { x: left, y: 0.22, w: arm, d: 1.22, bottom: 20, top: 43, colors: seat, soft: 7 },
    { x: right - arm, y: 0.22, w: arm, d: 1.22, bottom: 20, top: 43, colors: seat, soft: 7 },
  ];
  const cushions = waiting ? 1 : 2;
  const each = (width - 2 * arm) / cushions;
  for (let i = 0; i < cushions; i++) {
    const x = left + arm + i * each;
    parts.push(
      {
        x: x + 0.012,
        y: 0.2,
        w: each - 0.024,
        d: 1.06,
        bottom: 20,
        top: 32,
        colors: seat,
        soft: 5,
      },
      {
        x: x + 0.02,
        y: 1.2,
        w: each - 0.04,
        d: 0.24,
        bottom: 31,
        top: 55,
        colors: seat,
        soft: 7,
        tufted: true,
      },
    );
  }
  const turned = parts.map((p) => (reverse ? { ...p, x: 2 - p.x - p.w, y: 2 - p.y - p.d } : p));
  // Furthest first: what stands behind, then further along, then underneath.
  const e = 1e-6;
  const before = (a: Part, b: Part) =>
    a.top <= b.bottom + 1 + e ||
    a.y >= b.y + b.d - 0.03 ||
    (rotation === 90 ? a.x >= b.x + b.w - e : a.x + a.w <= b.x + e);
  const waitingParts = [...turned];
  const legs = (x: number, y: number) => {
    const [a, b] = [point(x, y, 0), point(x, y, 6)];
    ctx.fillStyle = metal[1]!;
    ctx.fillRect(a.x - 3, b.y, 6, a.y - b.y + 1);
    ctx.fillStyle = metal[2]!;
    ctx.fillRect(a.x - 3, b.y, 1.6, a.y - b.y + 1);
  };
  for (const x of [left + 0.12, right - 0.12]) for (const y of [0.34, 1.58]) legs(x, y);
  while (waitingParts.length) {
    const i = waitingParts.findIndex((p) =>
      waitingParts.every((o) => o === p || before(p, o) || !before(o, p)),
    );
    padded(waitingParts.splice(Math.max(0, i), 1)[0]!);
  }

  function padded(p: Part) {
    const { x, y, w, d, bottom, top } = p;
    // The corner nearest the camera, and the two ends the board can see.
    const near = rotation === 90 ? x : x + w,
      far = rotation === 90 ? x + w : x;
    const front = [
      point(far, y, bottom),
      point(near, y, bottom),
      point(near, y, top),
      point(far, y, top),
    ];
    const end = [
      point(near, y, bottom),
      point(near, y + d, bottom),
      point(near, y + d, top),
      point(near, y, top),
    ];
    const lid = [
      point(far, y, top),
      point(near, y, top),
      point(near, y + d, top),
      point(far, y + d, top),
    ];
    const outline = [front[0]!, front[1]!, end[1]!, end[2]!, lid[3]!, front[3]!];
    // Which way each face looks on the board decides which one the light is on.
    const [frontTone, endTone] = rotation === 90 ? [1, 0] : [0, 1];
    const soft = Math.min(p.soft, (front[0]!.y - front[3]!.y) * 0.45);
    const inset = (points: Point[]) => {
      const c = {
        x: points.reduce((n, q) => n + q.x, 0) / points.length,
        y: points.reduce((n, q) => n + q.y, 0) / points.length,
      };
      return points.map((q) => {
        const l = Math.hypot(c.x - q.x, c.y - q.y) || 1;
        const k = Math.min(0.45, (soft * 0.62) / l);
        return { x: q.x + (c.x - q.x) * k, y: q.y + (c.y - q.y) * k };
      });
    };
    const shape = (points: Point[], color: string, round: number) => {
      ctx.beginPath();
      points.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineJoin = "round";
      ctx.lineWidth = round;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    const tone = (i: number) => p.colors[i] as Hex;
    const dark = shade(tone(1), 0.6);
    shape(inset(outline), dark, soft * 1.5);
    shape(inset(end), tone(endTone), soft * 0.9);
    shape(inset(front), tone(frontTone), soft * 0.9);
    shape(inset(lid), mix(tone(2), tone(0), 0.25), soft * 0.9);
    if (sheet && p.colors === seat) {
      if (w > 0.35) venueFace(ctx, sheet, "vinyl", front, 0.93);
      if (d > 0.35) venueFace(ctx, sheet, "vinyl", end, 0.6);
      if (w > 0.35 && d > 0.35) venueFace(ctx, sheet, "vinyl", lid, 0.75);
    }
    const wash = (points: Point[], from: Point, to: Point, stops: [number, string][]) => {
      const g = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
      for (const [t, c] of stops) g.addColorStop(t, c);
      ctx.beginPath();
      inset(points).forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    };
    const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    // Fuller in the middle, darker where it tucks under.
    for (const face of [front, end])
      wash(face, mid(face[3]!, face[2]!), mid(face[0]!, face[1]!), [
        [0, "#ffffff2e"],
        [0.3, "#ffffff08"],
        [0.7, "#00000012"],
        [1, "#00000052"],
      ]);
    wash(lid, lid[3]!, lid[1]!, [
      [0, "#0000001f"],
      [0.45, "#ffffff17"],
      [1, "#ffffff30"],
    ]);
    if (p.soft < 3) return;
    // The piped seam where the top is sewn to the front.
    const line = (a: Point, b: Point, color: string, wide: number) => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineCap = "round";
      ctx.lineWidth = wide;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    const [f, l] = [inset(front), inset(lid)];
    line(mid(f[3]!, l[0]!), mid(f[2]!, l[1]!), veil(mix(tone(2), "#fff6ea", 0.4), 0.6), 1.3);
    if (p.colors === seat && d > 0.9 && w > arm) {
      // Channels pulled through the seat. Leave a wide soft border, then
      // the narrow turned edge catching the strip light on the near corner.
      const pad = (u: number, v: number) => point(x + w * u, y + d * v, top);
      for (let i = 1; i < 6; i++) {
        const v = 0.108 + i * 0.13;
        line(pad(0.123, v), pad(0.877, v), veil(dark, 0.55), 2.2);
        line(pad(0.14, v + 0.023), pad(0.86, v + 0.023), "#fff1d82e", 1.2);
      }
      for (const u of [0.087, 0.913]) line(pad(u, 0.09), pad(u, 0.91), "#18112065", 1.4);
    } else if (p.colors === seat && d <= 0.31 && w > 1.1) {
      // Stitched seam and metal buckles on the exposed back.
      if (reverse) {
        const back = (u: number, z: number) => point(x + w * u, y, z);
        for (const u of [0.16, 0.84]) {
          line(back(u, 22), back(u, 55), "#141526a3", 7);
          line(back(u, 42), back(u, 46), "#d0b49c", 6);
          line(back(u, 42.8), back(u, 45.2), "#3c303e", 4);
        }
        line(back(0.05, 37), back(0.95, 37), "#0a0d1747", 1.7);
      }
    }
    if (!p.tufted || reverse) return;
    const at = (t: number, z: number) => point(x + w * t, y, bottom + (top - bottom) * z);
    line(at(0.1, 0.5), at(0.9, 0.5), veil(dark, 0.4), 1.2);
    for (const t of [0.3, 0.7]) {
      const q = at(t, 0.5);
      ctx.beginPath();
      ctx.arc(q.x, q.y, 2, 0, Math.PI * 2);
      ctx.fillStyle = veil(dark, 0.8);
      ctx.fill();
    }
  }
}
