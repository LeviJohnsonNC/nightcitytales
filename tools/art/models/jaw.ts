import { add, type V } from "@/features/play/people/frames";
import { type Sculpt, lerp, bell, smooth } from "./mesh";
import { scalp } from "./head";
import { spline } from "./weft";

/** Replacement jaw for the street chrome heads. A strip of dark backing
 * shows between the separate overlapping plates. The pivots sit just in
 * front of the ears and the intake vanes slide under the cheek shells. */
export function jaw(m: Sculpt) {
  m.joint = "head";
  m.part = "jaw";
  const point = (a: number, t: number, h = 0): V => {
    const s = Math.abs(a),
      outer = smooth(0.32, 1.45, s);
    const top = 559 - 104 * outer + 12 * bell(s - 0.42, 0.11);
    const low = 748 - 92 * outer;
    const y = lerp(top, low, t);
    const p = scalp(a, y);
    const lift = 5.2 + 8.4 * bell(t - 0.46, 0.42) + h;
    return add(p, [Math.sin(a) * lift, Math.cos(a) * (lift + 1.4), -3.5 * t]);
  };
  m.patch("frame", 53, 13, (u, t) => ({ p: point((2 * u - 1) * 1.46, t) }));
  // Wrap the cut edges back under the jawbone. Without the returns
  // the side plates float clear of the face in a rear three-quarter view.
  for (const y of [0, 1]) {
    m.patch(
      "rubber",
      48,
      5,
      (u, v) => {
        const [x, b, z] = point((u * 2 - 1) * 1.46, y);
        return { p: [x * (1 - 0.37 * v), b * (1 - 0.48 * v), z + v * (y ? 27 : 6)] };
      },
      false,
      y === 0,
    );
  }
  for (const side of [1, -1]) {
    m.patch(
      "frame",
      12,
      5,
      (u, v) => {
        const [x, b, z] = point(1.46 * side, u);
        return { p: [x * (1 - 0.35 * v), b - v * 10, z + 5 * v] };
      },
      false,
      side < 0,
    );
    m.tube("frame", 8, 18, (t) => point(side * 1.451 * t, 0.036, 0.4), 2.06);
    const surface = (u: number, t: number, d = 0) =>
      point(
        side * (0.48 + u * 0.965),
        0.045 + t * (0.92 - 0.085 * u),
        d + 1 + 4 * Math.sin(Math.PI * t),
      );
    m.patch(
      "ceramic",
      23,
      10,
      (u, t) => ({ p: surface(u, t), uv: [1024 + u * 228, 605 + 95 * t - 92 * u] }),
      false,
      side < 0,
    );
    m.tube("frame", 7, 18, (t) => surface(t, 0.832, 1.7), 3.42);
    m.tube("nickel", 7, 18, (t) => surface(t, 0.098, 1.8), 1.58);
    // Hydraulic linkage and exposed short conduits.
    m.tube("nickel", 8, 15, (t) => surface(0.067 + t * 0.701, 0.758 - 0.11 * t, 3.6), 3.16);
    m.tube("frame", 8, 15, (t) => surface(0.438 + t * 0.365, 0.7 - 0.05 * t, 3.6), 4.62);
    for (let i = 0; i < 3; i++) {
      const u = 0.079 + 0.141 * i;
      m.tube("frame", 6, 8, (t) => surface(u + t * 0.091, 0.24 + t * 0.262, 1), 2.96);
      m.tube(
        i === 1 ? "led" : "nickel",
        5,
        7,
        (t) => surface(u + t * 0.087, 0.243 + t * 0.249, 3.6),
        0.94,
      );
    }
    const mount = surface(0.811, 0.456, 1);
    m.stud("frame", mount, [11, 18, 18]);
    m.stud("nickel", add(mount, [side * 8, 3, 0]), [6, 13, 13]);
    m.stud("frame", add(mount, [side * 12, 4, 0]), [4, 9, 9]);
    m.stud("led", add(mount, [side * 15, 5, 0]), [2.4, 2.7, 6.2]);
    m.tube(
      "frame",
      7,
      13,
      spline(
        mount,
        point(1.363 * side, 0.84, -2),
        point(1.299 * side, 0.967, -5),
        point(0.932 * side, 1, -14),
      ),
      5.28,
    );
    m.tube(
      "frame",
      8,
      18,
      spline(
        surface(0.08, 0.82),
        point(0.37 * side, 0.919, 2),
        point(0.144 * side, 0.991, 3),
        point(0, 0.974, 0),
      ),
      4.8,
    );
    m.tube("frame", 8, 19, (t) => point(side * (0.03 + 0.498 * t), 0.144 - 0.09 * t, 2.6), 3.91);
    for (let i = 0; i < 4; i++) {
      const left = 0.02 + i * 0.109;
      const fin = (u: number, t: number): V =>
        point(
          side * (left + 0.093 * u + 0.021 * t),
          0.255 + t * (0.532 + (0.099 * i) / 4),
          2.23 + 2.19 * Math.sin(Math.PI * u),
        );
      m.patch("nickel", 5, 7, (u, t) => ({ p: fin(u, t) }), false, side < 0);
      m.tube("frame", 6, 6, (t) => fin(t, 0.4), 1.68);
      if (i === 2) m.tube("led", 5, 6, (t) => fin(0.34, 0.55 + 0.32 * t), 1.07);
    }
  }
}
