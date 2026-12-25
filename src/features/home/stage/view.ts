/** How the room is looked at: from a corner, a third of the way up, and turned a quarter at a
 * time. Straight lines stay parallel, so a metre is the same number of pixels everywhere.
 *
 * World metres are the engine's: x along the back wall, y towards it, z up. */
import type { Side } from "@/engine/homeRoom";

export type V3 = readonly [number, number, number];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => {
  const k = 1 / (Math.hypot(...a) || 1);
  return [a[0] * k, a[1] * k, a[2] * k];
};

/** Where somebody stands to look, as three directions. `to` points back at them. */
export type View = { yaw: number; to: V3; right: V3; up: V3 };
const RISE = 1 / Math.sqrt(3);
/** 0 looks at the back wall and the left one; each quarter goes round to the right. */
export function viewFrom(yaw: number): View {
  const flat = Math.sqrt(1 - RISE * RISE);
  const a = -Math.PI / 4 + yaw;
  const to: V3 = [Math.cos(a) * flat, Math.sin(a) * flat, RISE];
  const right: V3 = [-Math.sin(a), Math.cos(a), 0];
  return { yaw, to, right, up: cross(to, right) };
}
/** The walls whose insides can be seen from here. The others are cut down to look over. */
export function wallsSeen({ to }: View): Set<Side> {
  const seen = new Set<Side>();
  if (to[1] < -1e-3) seen.add("back");
  if (to[1] > 1e-3) seen.add("front");
  if (to[0] > 1e-3) seen.add("left");
  if (to[0] < -1e-3) seen.add("right");
  return seen;
}
/** Across and up the picture, in metres. */
export const flatten = (view: View, p: V3) => ({ x: dot(p, view.right), y: dot(p, view.up) });

/** What the screen is looking at: the middle of it, in the picture's own metres. */
export type Camera = { x: number; y: number; zoom: number };
export type Screen = { width: number; height: number };
export const onScreen = (view: View, cam: Camera, screen: Screen, p: V3) => {
  const { x, y } = flatten(view, p);
  return {
    x: screen.width / 2 + (x - cam.x) * cam.zoom,
    y: screen.height / 2 - (y - cam.y) * cam.zoom,
  };
};
/** The line of sight through a spot on the screen: a point on it, and the way it goes. */
export function sight(view: View, cam: Camera, screen: Screen, at: { x: number; y: number }) {
  const x = cam.x + (at.x - screen.width / 2) / cam.zoom,
    y = cam.y - (at.y - screen.height / 2) / cam.zoom;
  const { right, up, to } = view;
  const from: V3 = [
    right[0] * x + up[0] * y + to[0] * 40,
    right[1] * x + up[1] * y + to[1] * 40,
    right[2] * x + up[2] * y + to[2] * 40,
  ];
  return { from, way: [-to[0], -to[1], -to[2]] as V3 };
}
export type Sight = ReturnType<typeof sight>;
/** Where a line of sight meets something flat: the floor, a table top or a wall. */
export function meets({ from, way }: Sight, axis: 0 | 1 | 2, value: number): V3 | null {
  if (Math.abs(way[axis]) < 1e-6) return null;
  const t = (value - from[axis]) / way[axis];
  return t < 0 ? null : [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
}

/** Column-major, the way the card reads it: world metres to a picture `w` by `h` metres about
 * `mid`, with everything within `deep` metres of the middle of the room. */
export function matrixFor(
  view: View,
  mid: { x: number; y: number },
  w: number,
  h: number,
  near0: number,
  deep: number,
): Float32Array {
  const { right, up, to } = view;
  const [a, b, c] = [2 / w, 2 / h, -1 / deep];
  // prettier-ignore
  return new Float32Array([
    right[0] * a, up[0] * b, to[0] * c, 0,
    right[1] * a, up[1] * b, to[1] * c, 0,
    right[2] * a, up[2] * b, to[2] * c, 0,
    -mid.x * a, -mid.y * b, -near0 * c, 1,
  ]);
}
/** And back again. */
export function inverseFor(
  view: View,
  mid: { x: number; y: number },
  w: number,
  h: number,
  near0: number,
  deep: number,
): Float32Array {
  const { right, up, to } = view;
  const at = (i: 0 | 1 | 2) => right[i] * mid.x + up[i] * mid.y + to[i] * near0;
  const [a, b, c] = [w / 2, h / 2, -deep];
  // prettier-ignore
  return new Float32Array([
    right[0] * a, right[1] * a, right[2] * a, 0,
    up[0] * b, up[1] * b, up[2] * b, 0,
    to[0] * c, to[1] * c, to[2] * c, 0,
    at(0), at(1), at(2), 1,
  ]);
}
/** Set down in the room, turned about its own middle by `turn` radians. */
export function placed(x: number, y: number, z: number, turn = 0, size = 1): Float32Array {
  const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
  // prettier-ignore
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, size, 0, x, y, z, 1]);
}
export function times(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) out[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!;
  return out;
}
