import { contactAt } from "../../play/people/lightReach";
import type { V3 } from "./view";

type Source = { to: V3; power: number };
type Projection = { x: number; y: number; opacity: number };
type Quad = readonly [V3, V3, V3, V3];

export type ShadowPlane = {
  lights: readonly Projection[];
  corners: Quad;
  /** Local ground coordinates into the shared red/green light mask. */
  view: Float32Array;
  /** Strength of each projection, then origin in normalized coordinates. */
  ink: readonly [number, number, number, number];
  span: readonly [number, number];
};

/** Each light gets one real silhouette. Keep the texture near the actor
 * and oriented along the floor, independent of camera yaw, zoom and DPI.
 * A low light may lengthen a shadow, but never across an entire room. */
export function shadowPlane(
  at: V3,
  on: number,
  sources: readonly Source[],
  size: number,
  lying: boolean,
): ShadowPlane | null {
  const total = sources.reduce((n, s) => n + s.power, 0.5);
  const lights: Projection[] = [];
  for (const { to, power } of [...sources].sort((a, b) => b.power - a.power).slice(0, 2)) {
    const opacity = Math.min(0.59, (power / total) * 0.76);
    if (opacity < 0.06) continue;
    const h = Math.max(0.7, to[2] - 0.6);
    const x = (at[0] - to[0]) / h,
      y = (at[1] - to[1]) / h;
    const scale = 1 / Math.max(1, Math.hypot(x, y) / 1.35);
    lights.push({ x: x * scale, y: y * scale, opacity });
  }
  if (!lights.length) return null;
  const pad = (lying ? 1.57 : 1.03) * size;
  let l = -pad,
    r = pad,
    b = -pad,
    t = pad;
  for (const light of lights) {
    const top = (lying ? 1.04 : 2.12) * size;
    l = Math.min(l, light.x * top - pad);
    r = Math.max(r, light.x * top + pad);
    b = Math.min(b, light.y * top - pad);
    t = Math.max(t, light.y * top + pad);
  }
  const w = r - l,
    h = t - b;
  const p = (x: number, y: number): V3 => [x + at[0], y + at[1], on];
  return {
    lights,
    span: [w, h],
    corners: [p(l, b), p(r, b), p(r, t), p(l, t)],
    view: new Float32Array([
      2 / w,
      0,
      0,
      0,
      0,
      2 / h,
      0,
      0,
      0,
      0,
      0,
      0,
      -(l + r) / w,
      -(b + t) / h,
      0,
      1,
    ]),
    ink: [lights[0]!.opacity, lights[1]?.opacity ?? 0, -l / w, -b / h],
  };
}

type Spot = { x: number; y: number; z: number };
/** A narrow contact along the sole, strongest at a planted foot. A
 * raised knee or a foot seen end-on cannot leave a long dark streak. */
export function soleContact(ankle: Spot, toe: Spot): { corners: Quad; opacity: number } | null {
  const { alpha, radius } = contactAt(ankle);
  if (alpha <= 0.001) return null;
  const dx = toe.x - ankle.x,
    dy = toe.y - ankle.y;
  const len = Math.hypot(dx, dy);
  const ux = len > 0.001 ? dx / len : 0,
    uy = len > 0.001 ? dy / len : 1;
  const width = radius * 0.69;
  const length = width + len * 0.61;
  const p = (side: number, end: number): V3 => [
    ankle.x + dx * 0.31 + ux * end * length - uy * side * width,
    ankle.y + dy * 0.31 + uy * end * length + ux * side * width,
    0.022,
  ];
  return {
    corners: [p(-1, -1), p(-1, 1), p(1, 1), p(1, -1)],
    opacity: Math.min(0.78, alpha * 1.15),
  };
}
