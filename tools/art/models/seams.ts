import type { Finish, Sculpt, Vertex } from "./mesh";
type Trace = (t: number) => Vertex;
export type Panel = (u: number, t: number, h: number) => Vertex;

// Run every edge, ferrule and stitch on the surface's own two-bone
// weights. Continuous piping stays on the material all the way to a crouch.
export function pipe(m: Sculpt, path: Trace, material: Finish, radius: number, rows = 18) {
  m.tube(
    material,
    7,
    rows,
    (t) => path(t).p,
    radius,
    (t) => ({ joint: path(t).joint }),
  );
}
export function inset(m: Sculpt, p: Vertex, mat: Finish, r: number) {
  m.stud(mat, p.p, [r, r * 0.89, r], { joint: p.joint }, 9);
}
export function bind(m: Sculpt, panel: Panel, mat: Finish, r: number) {
  for (const side of [0, 1]) {
    pipe(m, (t) => panel(t, side, 0), mat, r);
    pipe(m, (t) => panel(side, t, 0), mat, r);
  }
}

/** A compact sliding lock with a recessed bar. Take the mount from the
 * receiving surface so the lock shares its cut, folds and skin weights. */
export function clasp(m: Sculpt, seat: Panel, reverse: boolean, edge: Finish, insert: Finish) {
  m.patch("frame", 9, 6, (u, t) => seat(u, t, 2.8), false, reverse);
  for (const y of [0.06, 0.94]) pipe(m, (u) => seat(u, y, 4.6), "rubber", 3.16, 10);
  for (const x of [0.137, 0.863]) {
    pipe(m, (t) => seat(x, t, 6.5), "nickel", 3.62, 6);
    if (!m.room) {
      for (const y of [0.15, 0.85]) inset(m, seat(x, y, 10.36), "ink", 1.62);
    }
  }
  pipe(m, (u) => seat(0.25 + 0.5 * u, 0.49, 5.83), edge, 7.1, 9);
  pipe(m, (u) => seat(0.33 + 0.34 * u, 0.49, 12.14), insert, 2.39, 8);
}
