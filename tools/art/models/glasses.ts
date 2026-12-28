import { add, type V } from "@/features/play/people/frames";
import { Sculpt, lerp, spow, TAU } from "./mesh";

/** The two shallow, curved lenses sit forward of the brow, with a separate
 * top bar, bevel, nose bridge and temples that hook behind the ears. */
export function shades(m: Sculpt) {
  m.part = "shades";
  m.cast = false;
  for (const side of [-1, 1]) {
    const point = (a: number, r: number): V => {
      const u = r * spow(Math.sin(a), 0.4);
      const v = r * spow(Math.cos(a), 0.39);
      const x = 38.7 + 29 * u + 2.4 * v;
      return [x * side, 103.1 - x * x * 0.0048 + v * 1.28, 1665 + v * 16.2 + 0.8 * u];
    };
    m.ring(
      "lens",
      48,
      8,
      (a, t) => {
        const p = point(a, 0.002 + t);
        return {
          p,
          normal: [0.0096 * p[0], 1, -0.079 + 0.0027 * (p[2] - 1665)],
          uv: [Math.sin(a) * t, Math.cos(a) * t],
        };
      },
      side > 0,
    );
    m.tube(
      "frame",
      10,
      96,
      (t) => point(t * TAU, 1),
      (t) => 1.29 + Math.cos(t * TAU) * 0.43,
    );
    m.tube("brass", 5, 64, (t) => add(point(t * TAU, 0.965), [0, 1.11, 0]), 0.34);
    m.tube(
      "frame",
      9,
      16,
      (t) => [
        side * (68.2 + 4 * Math.sin(2.64 * t)),
        lerp(83, -18, t),
        1676 - 0.44 * t - 7.9 * t ** 4,
      ],
      (t) => lerp(2.7, 1.39, t),
    );
    m.tube(
      "brass",
      5,
      10,
      (t) => [side * (70.82 + 4 * Math.sin(1.7 * t)), lerp(81, 33, t), 1676 - t],
      0.48,
    );
    m.stud("frame", [side * 68, 82.8, 1675.1], [3.2, 4.3, 3.6]);
    for (const h of [-1.36, 1.36])
      m.stud("brass", [side * 68.9, 86.5, 1675.1 + h], [0.72, 0.61, 0.61]);
    m.tube(
      "frame",
      9,
      8,
      (t) => [side * lerp(70, 66, t), lerp(-16, -34, t), lerp(1669, 1651, t)],
      1.5,
    );
  }
  m.tube(
    "frame",
    9,
    20,
    (t) => [
      lerp(-19, 19, t),
      102.9 + 0.34 * Math.sin(t * Math.PI),
      1681 + 0.25 * Math.cos(TAU * t),
    ],
    1.49,
  );
  m.tube(
    "brass",
    7,
    14,
    (t) => [
      lerp(-10.8, 10.8, t),
      103.6 + 1.2 * Math.sin(t * Math.PI),
      1668 + 3.5 * Math.sin(t * Math.PI),
    ],
    1.18,
  );
  m.cast = true;
}
