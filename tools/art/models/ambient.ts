import type { V } from "@/features/play/people/frames";

const directions = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
] as const;
const steps = [1, 2, 3, 5, 8, 12, 17];

/** Cosine-weighted fraction of sky visible to the skin. Search the
 * surface for the horizon in each direction, in bind millimetres.
 * Only a change in slope above the local tangent can occlude the
 * point. A turn away from the light is handled later by the lamp. */
export function visibility(p: (x: number, y: number) => V, x: number, y: number, n: V) {
  const origin = p(x, y);
  let blocked = 0;
  for (const [dx, dy] of directions) {
    let highest = 0;
    for (const s of steps) {
      const q = p(x + s * dx, y + s * dy);
      const a = q[0] - origin[0],
        b = q[1] - origin[1],
        c = q[2] - origin[2];
      const d2 = a * a + b * b + c * c;
      if (d2 > 1600) break;
      // Ignore the closed loops between the lips.
      if (d2 < 0.04) continue;
      const h = (a * n[0] + b * n[1] + c * n[2]) / Math.sqrt(d2) - 0.035;
      highest = Math.max(highest, h * (1 - d2 / 1600));
    }
    blocked += highest * highest;
  }
  return 1 - Math.min(0.52, (1.9 * blocked) / directions.length);
}
