import type { V } from "@/features/play/people/frames";
import { bell, lerp, smooth, spow, TAU, type Sculpt } from "./mesh";

// In the hip frame, with the two ends turned under inside the waist.
// The underside stays closed when the wearer bends or twists.
export function belt(m: Sculpt) {
  m.joint = "pelvis";
  const height = 56;
  const centre = 1043;
  const seat = (a: number, v: number, lift: number): V => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const back = smooth(0.06, -0.8, c);
    const h = centre + 6 * back - 2.3 * Math.sin(2 * a);
    return [s * (171 + lift), spow(c, 0.77) * (128 + lift) - 4, h + height * (0.5 - v)];
  };
  m.ring("waistband", 84, 16, (a, t) => {
    const edge = Math.min(t, 1 - t);
    const round = smooth(0, 0.093, edge);
    const curl = bell(edge - 0.089, 0.051);
    const roll = 1.5 * curl + 1.4 * Math.sin(Math.PI * t);
    return {
      p: seat(a, t, roll - 16 * (1 - round)),
      uv: [a * 169, t * height, height, 3, 0.15 + 0.3 * curl],
      occlusion: 0.54 + 0.46 * round - 0.24 * bell(a, 0.26),
    };
  });

  const old = m.cast;
  m.cast = false;
  // Loops wrap both lips of the strap. The tang side of the buckle
  // gets a wider doubled keeper with a spun rivet at either end.
  for (const a of [-2.44, -1.28, -0.73, -0.285, 0.36, 1.1, 2.44]) {
    const wide = a === -0.285;
    const width = wide ? 25 : 15;
    const tab = (u: number, t: number, lift = 0): V => {
      const wrap = smooth(0, 0.19, Math.min(t, 1 - t));
      const edge = smooth(0, 0.18, Math.min(u, 1 - u));
      return seat(
        a + ((u - 0.5) * width) / 164,
        lerp(-0.096, 1.096, t),
        lift + 4.2 * wrap + 2.1 * edge + 2.4 * Number(wide) - 18 * (1 - wrap),
      );
    };
    m.patch("belting", 7, 11, (u, t) => ({
      p: tab(u, t),
      uv: [t * 66, u * width, width, wide ? 1 : 14, 0.36],
      occlusion: 0.67 + 0.33 * smooth(0, 0.2, Math.min(u, 1 - u)),
    }));
    if (wide)
      for (const v of [0.26, 0.74]) {
        m.stud("frame", tab(0.5, v), [3.6, 2.25, 3.65], {}, 8);
        m.stud("brushed", tab(0.5, v, 1.5), [2.5, 1.64, 2.5], { uv: [0, 0, 0, 0, 0.6] }, 7);
      }
  }
  // Cast corners, a polished outer lip and a dark inner edge. Keep the
  // crossbar close enough to meet the keeper when viewed from the side.
  const profile = (t: number, b: number): V => {
    const a = t * TAU;
    const x = spow(Math.sin(a), 0.224) * (31 + b);
    const z = spow(Math.cos(a), 0.224) * (24.7 + b);
    return [x, 131 - 0.0035 * x * x, centre + z];
  };
  const sections = [
    [-4.3, -9, 0.12],
    [-4.3, 2.2, 0.34],
    [-3.4, 3.9, 0.81],
    [2.75, 4.4, 0.53],
    [4.5, 2.9, 0.93],
    [4.5, -9, 0.23],
  ] as const;
  // The board mesh samples the same six sections.
  const n = m.room ? 13 : 5;
  m.patch(
    "brushed",
    64,
    n,
    (u, t) => {
      const [b, h, wear] = sections[Math.round(t * 5)]!;
      const p = profile(u, b);
      return { p: [p[0], p[1] + h, p[2]], uv: [u * 227, t * 14, 0, 0, wear] };
    },
    true,
    true,
  );
  for (const z of [-11, 11]) {
    m.tube(
      "brushed",
      8,
      9,
      (t) => [-31, 131.7, centre + z + 8 * (t - 0.5)],
      5.3,
      (t) => ({ uv: [t * 8, 0, 0, 0, 0.42] }),
    );
    m.tube(
      "brushed",
      8,
      13,
      (t) => [lerp(-32, 1, t), 133.4 - 12.4 * t * t * t, centre + z + 0.78 * Math.sin(t * Math.PI)],
      (t) => 2.71 - 0.65 * t,
      (t, a) => ({ uv: [33 * t, a * 2, 0, 0, 0.69] }),
    );
  }
  m.cast = old;
}
