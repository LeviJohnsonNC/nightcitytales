/** Points, directions and the frames a figure is built in, shared by the tool that sculpts
 * the people and by whatever moves them. Metres: x to their right, y the way they face, z up. */
export type V = readonly [number, number, number];
export type Frame = { o: V; x: V; y: V; z: V };
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => mul(a, 1 / (len(a) || 1));
export const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), mul(b, t));
export const WORLD: Frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
export const at = (f: Frame, p: V): V =>
  add(f.o, add(mul(f.x, p[0]), add(mul(f.y, p[1]), mul(f.z, p[2]))));
export const rad = Math.PI / 180;

/** A frame turned in place: `yaw` left, `lean` forward, `roll` to its right, in degrees. */
export function turned(f: Frame, o: V, yaw: number, lean: number, roll = 0): Frame {
  const turn = (v: V, axis: V, a: number): V => {
    const c = Math.cos(a * rad),
      s = Math.sin(a * rad);
    return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
  };
  let { x, y, z } = f;
  [x, y] = [turn(x, z, yaw), turn(y, z, yaw)];
  [y, z] = [turn(y, x, -lean), turn(z, x, -lean)];
  [x, z] = [turn(x, y, roll), turn(z, y, roll)];
  return { o, x, y, z };
}
/** A frame whose y runs along `dir`, with `up` as near its z as it can be. */
export function along(o: V, dir: V, up: V = [0, 0, 1]): Frame {
  const y = unit(dir);
  let x = cross(y, up);
  if (len(x) < 0.05) x = cross(y, [1, 0, 0.2]);
  x = unit(x);
  return { o, x, y, z: cross(x, y) };
}

/** A frame turned `t` of the way to another, the short way round. */
export function between(a: Frame, b: Frame, t: number): Pick<Frame, "x" | "y" | "z"> {
  // What turns `a` into `b`, as an axis and an angle.
  const rows = [a.x, a.y, a.z] as const,
    to = [b.x, b.y, b.z] as const;
  const m = [0, 1, 2].map((i) =>
    [0, 1, 2].map((j) => to.reduce((sum, v, k) => sum + v[i]! * rows[k]![j]!, 0)),
  );
  const cos = Math.max(-1, Math.min(1, (m[0]![0]! + m[1]![1]! + m[2]![2]! - 1) / 2));
  const angle = Math.acos(cos) * t;
  if (Math.abs(angle) < 1e-5) return a;
  let axis: V = [m[2]![1]! - m[1]![2]!, m[0]![2]! - m[2]![0]!, m[1]![0]! - m[0]![1]!];
  if (Math.hypot(...axis) < 1e-4) {
    // Right round: about whichever way is least like the rest of it.
    const d = [0, 1, 2].map((i) => Math.sqrt(Math.max(0, (m[i]![i]! + 1) / 2)));
    const i = d.indexOf(Math.max(...d));
    axis = [0, 1, 2].map((j) => (i === j ? d[i]! : m[i]![j]! / (2 * d[i]!))) as unknown as V;
  }
  axis = unit(axis);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const turn = (v: V): V =>
    add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
  return { x: turn(a.x), y: turn(a.y), z: turn(a.z) };
}
