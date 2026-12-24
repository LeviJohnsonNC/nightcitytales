/** The way somebody runs: round corners instead of at them, getting up to speed, and either
 * pulling up or going the last of it on one hip. */
import type { Point } from "@/engine";

/** How far a slide goes, and how far it takes just to stop. */
export const SLID = 1.04;
const START = 0.45,
  STOP = 0.55,
  CORNER = 0.75;

/** Corners taken off, as a row of points a few centimetres apart. */
export function rounded(way: readonly Point[]): Point[] {
  const out: Point[] = [way[0]!];
  const walk = (to: Point) => {
    const from = out.at(-1)!;
    const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.12);
    for (let i = 1; i <= n; i++)
      out.push({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n });
  };
  for (let i = 1; i < way.length - 1; i++) {
    const [a, b, c] = [way[i - 1]!, way[i]!, way[i + 1]!];
    const [ab, bc] = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y)];
    const r = Math.min(CORNER, ab / 2, bc / 2);
    if (r < 0.05) continue;
    const from = { x: b.x + ((a.x - b.x) / ab) * r, y: b.y + ((a.y - b.y) / ab) * r };
    const to = { x: b.x + ((c.x - b.x) / bc) * r, y: b.y + ((c.y - b.y) / bc) * r };
    walk(from);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8,
        u = 1 - t;
      out.push({
        x: u * u * from.x + 2 * u * t * b.x + t * t * to.x,
        y: u * u * from.y + 2 * u * t * b.y + t * t * to.y,
      });
    }
  }
  walk(way.at(-1)!);
  return out;
}

export type Route = {
  /** Metres, and milliseconds. */
  total: number;
  ms: number;
  /** Where they are so long after starting, which way that is, and how fast. */
  at: (ms: number) => { point: Point; heading: number | null; speed: number; left: number };
};
export function routeOf(way: readonly Point[], speed: number, slides: boolean): Route {
  const points = rounded(way);
  const far = [0];
  for (let i = 1; i < points.length; i++)
    far.push(
      far[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y),
    );
  const total = far.at(-1)!;
  let [start, stop] = [START, slides ? SLID : STOP];
  const k = Math.min(1, total / (start + stop));
  start *= k;
  stop *= k;
  const flat = Math.max(0, total - start - stop);
  // At an even push, so much ground takes twice as long as it would flat out.
  const [t1, t2, t3] = [(2 * start) / speed, flat / speed, (2 * stop) / speed];
  return {
    total,
    ms: (t1 + t2 + t3) * 1000,
    at: (ms) => {
      const t = Math.max(0, ms / 1000);
      const [gone, now] =
        t < t1
          ? [start * (t / t1) ** 2, speed * (t / t1)]
          : t < t1 + t2
            ? [start + (t - t1) * speed, speed]
            : (() => {
                const u = Math.min(1, (t - t1 - t2) / t3);
                return [start + flat + stop * (1 - (1 - u) ** 2), speed * (1 - u)] as const;
              })();
      let i = 1;
      while (i < far.length - 1 && far[i]! < gone) i++;
      const [a, b] = [points[i - 1] ?? points[0]!, points[i] ?? points[0]!];
      const long = (far[i] ?? 0) - (far[i - 1] ?? 0);
      const by = long ? Math.max(0, Math.min(1, (gone - far[i - 1]!) / long)) : 1;
      return {
        point: { x: a.x + (b.x - a.x) * by, y: a.y + (b.y - a.y) * by },
        heading: long > 1e-4 ? Math.atan2(b.y - a.y, b.x - a.x) : null,
        speed: now,
        left: total - gone,
      };
    },
  };
}
