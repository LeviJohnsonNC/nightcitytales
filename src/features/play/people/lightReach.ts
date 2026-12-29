/** Light on a moving figure. A metre-high crate can shadow the boots but
 * leave the face in the light. This is only a lighting calculation. */
export type ShadeBox = { x: number; y: number; w: number; d: number; height: number };
type Point = { x: number; y: number };
type Emitter = Point & { z: number };

/** Project the upper edge of each solid onto the vertical line at the
 * receiver. The farther face wins for a high lamp, the near one for a
 * low source. Ignore a lamp's own housing and the seat under the sitter. */
export function shadowHeight(boxes: readonly ShadeBox[], from: Emitter, to: Point) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const ix = dx === 0 ? 0 : 1 / dx,
    iy = dy === 0 ? 0 : 1 / dy;
  let height = -1;
  for (const b of boxes) {
    if (b.height <= 0) continue;
    const x = b.x - from.x,
      y = b.y - from.y;
    if (
      Math.max(dx, 0) <= x ||
      Math.min(dx, 0) >= x + b.w ||
      Math.max(dy, 0) <= y ||
      Math.min(dy, 0) >= y + b.d
    )
      continue;
    const start = Math.max(
      dx === 0 ? -1 : (dx > 0 ? x : x + b.w) * ix,
      dy === 0 ? -1 : (dy > 0 ? y : y + b.d) * iy,
    );
    const end = Math.min(
      dx === 0 ? 2 : (dx > 0 ? x + b.w : x) * ix,
      dy === 0 ? 2 : (dy > 0 ? y + b.d : y) * iy,
    );
    if (start <= 0 || end >= 1 || end <= start) continue;
    height = Math.max(height, from.z + (b.height - from.z) / (from.z > b.height ? end : start));
  }
  return Math.min(4, height);
}

/** Keep a little bounced light in the umbra. */
export function reaches(height: number, z: number) {
  const t = Math.max(0, Math.min(1, 0.5 + (z - height) / 0.36));
  return 0.16 + 0.84 * t * t * (3 - 2 * t);
}

/** Sample the sole at both pivots. As a boot rolls, the dark part
 * moves to the end still bearing weight. Leave a softer patch in the
 * air, then release it entirely. Radii and coordinates are in metres. */
export function contactAt(heel: Emitter, ball: Emitter) {
  const dx = ball.x - heel.x,
    dy = ball.y - heel.y;
  const span = Math.hypot(dx, dy);
  const lift = Math.max(0, Math.min(heel.z, ball.z) - 0.015);
  const roll = Math.max(-1, Math.min(1, (heel.z - ball.z) / 0.105));
  const pressure = 0.6 + (roll > 0 ? 0.38 : 0.5) * roll;
  const flat = 1 - Math.abs(roll);
  const radius = 0.15 + lift * 0.39;
  return {
    x: heel.x + pressure * dx,
    y: heel.y + pressure * dy,
    ux: span > 0.001 ? dx / span : 0,
    uy: span > 0.001 ? dy / span : 1,
    radius,
    length: radius + span * (0.12 + 0.51 * flat),
    alpha: (0.73 + 0.14 * flat) * Math.max(0, 1 - lift / 0.3) ** 2,
  };
}
export type SoleContact = ReturnType<typeof contactAt>;
