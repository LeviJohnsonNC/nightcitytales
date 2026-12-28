import { add, type V } from "@/features/play/people/frames";
import { bell, lerp, smooth, spow, TAU, type Sculpt, type Vertex } from "./mesh";

/** Turned-down points and a Windsor knot. Carry the shirt white on the
 * inside band and the dark cloth around its back, clear of the neck jack. */
export function pressed(m: Sculpt) {
  m.joint = "chest";
  const white = (u: number, t: number): Vertex["uv"] => [389 + 13 * u, 47 + t * 18];
  const band = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const r = 66 + 19 * t + 2 * bell(t - 0.07, 0.06);
    const front = smooth(-0.03, 0.57, c);
    return {
      p: [s * r, c * (r + 6) - 16, lerp(1552 - 12 * front, 1487 - 17 * front, t)],
      uv: white(Math.abs(s), t)!,
      occlusion: 0.88 - 0.34 * bell(t, 0.06) - 0.37 * t,
    };
  };
  m.ring("sleeve", 47, 10, (a, t) => band(a, t));
  m.ring(
    "ink",
    38,
    4,
    (a, t) => {
      const [x, y, z] = band(a, 0).p;
      return { p: [x * (1 - 0.22 * t), y * (1 - 0.22 * t), z - 10 * t] };
    },
    true,
  );
  m.patch("sleeve", 39, 12, (u, t) => {
    const tilt = 1.06 - 0.47 * t;
    const a = lerp(tilt, TAU - tilt, u);
    const r = 75 + 30 * t + 4.3 * bell(t - 0.066, 0.094);
    const c = Math.cos(a),
      s = Math.sin(a);
    const high = 1554 - 19 * Math.max(0, c);
    return {
      p: [s * r, c * r - 16, lerp(high, 1466 - 51 * Math.max(0, c), t)],
      uv: [1333 + 98 * s, 91 + t * 112],
      occlusion: 0.79 - 0.21 * t,
    };
  });
  for (const s of [-1, 1]) {
    const tip = (u: number, t: number): Vertex => {
      const a = lerp(0.13, 1.39, u);
      const x = lerp(69 * Math.sin(a), 43 + 46 * u, t);
      const y = lerp(80 * Math.cos(a) - 15, 105 - 21 * u, t) + Math.sin(t * Math.PI) * (7 + 10 * u);
      const z = lerp(1540 + 8 * u, 1453 + 52 * u, t) - 5 * bell(u, 0.13);
      return {
        p: [s * x, y, z],
        uv: white(u, t)!,
        occlusion: 0.91 - 0.26 * u - 0.22 * bell(t, 0.07),
      };
    };
    m.patch("sleeve", 14, 14, (u, t) => tip(u, t), false, s < 0);
    for (const u of [0, 1]) {
      m.tube(
        "sleeve",
        7,
        14,
        (t) => tip(u, t).p,
        2.19,
        (t) => ({ uv: white(u, t)! }),
      );
    }
    m.tube(
      "sleeve",
      7,
      11,
      (u) => tip(u, 1).p,
      2.21,
      (u) => ({ uv: white(u, 1)!, occlusion: 0.72 }),
    );
    m.detail = true;
    m.stud("nickel", add(tip(0.12, 0.82).p, [0, 2.4, 0]), [2.69, 2.17, 2.69]);
    m.detail = false;
  }
  m.ring("sleeve", 26, 13, (a, t) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const w = (17 + 9 * bell(t - 0.33, 0.38) - 8 * t) * smooth(1.18, 0.87, t);
    const p: V = [w * spow(s, 0.82), lerp(58, 86, t) + c * 16 - 3 * s * s, 1527 - t * 51 + 4 * c];
    return {
      p,
      uv: [447 - s * 17, 81 + t * 39],
      occlusion: 0.85 + 0.14 * c - 0.28 * bell(t - 0.95, 0.061),
    };
  });
}
