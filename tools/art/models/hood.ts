import { add, mix, type V } from "@/features/play/people/frames";
import { bell, lerp, smooth, TAU, type Sculpt, type Vertex } from "./mesh";
import { sweater } from "./necklines";

type Panel = (a: number, d: number, lift: number) => Vertex;

// The loose cowl rolls from the front opening into the folded hood
// as a single loop. Its bottom edge turns under the back yoke. No
// pointed ends or open sheets beside the cheek when seen in profile.
export function hood(m: Sculpt, panel: Panel) {
  m.joint = "chest";
  sweater(m, 1546);
  const fold = (a: number, t: number): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const front = smooth(-0.24, 1, c),
      back = smooth(0.06, -0.92, c);
    const seam = Math.sin(3 * a + 0.9);
    const start = 1552 - 38 * front - 11 * front * bell(s, 0.32) + 3 * seam;
    const fall = 27 + 38 * front + 132 * back + 7 * seam;
    const opening = 86 + 9 * back - 3 * front;
    const r = opening + 9 * smooth(0, 0.16, t) + 3.7 * bell(t - 0.136, 0.086);
    const ripple =
      (4.1 * Math.sin(6 * a + 0.64) + 5.5 * Math.sin(10 * t + 2.6 * s)) * Math.sin(Math.PI * t);
    const lift = 8 + 25 * back + ripple - 42 * smooth(0.76, 1, t) - 19 * front * bell(s, 0.46);
    const hem = panel(a, fall, lift);
    const shoulder = panel(a, lerp(1503 - start, fall, t), lift);
    const base: V = [s * r, c * r - 15, lerp(start, hem.p[2], t)];
    const hit = mix(base, shoulder.p, smooth(0.06, 0.88, t));
    const p: V = [hit[0] * (1 - 0.213 * back * t), hit[1], hit[2]];
    const row = 31 + 221 * t;
    return {
      p,
      joint: hem.joint,
      uv: [1321 + 157 * s, 72 + 128 * t, 1331 + s * 161, row, smooth(0.61, -0.25, c)],
      occlusion: 0.96 - 0.31 * bell(t - 0.98, 0.11) - 0.18 * bell(t - 0.27, 0.053),
    };
  };
  m.ring("sleeve", 64, 23, fold);
  m.ring(
    "knit",
    64,
    8,
    (a, t) => {
      const p = fold(a, 0).p;
      return {
        p: [p[0] * (1 - t * 0.63), p[1] * (1 - 0.63 * t), p[2] - t * 62],
        uv: [a * 96, 70 * t],
        occlusion: 0.58 - 0.46 * t,
      };
    },
    true,
  );
  const old = m.cast;
  m.cast = false;
  m.tube(
    "knit",
    7,
    64,
    (t) => fold((t - 0.5) * TAU, 0.008).p,
    4.7,
    (t, a) => ({ uv: [t * 656, a * 4] }),
  );
  // Both cords start in the actual collar and settle over the jacket.
  for (const side of [-1, 1]) {
    const outlet = fold(side * 0.76, 0.645).p;
    const path = (t: number): V => {
      const d = lerp(33, 209 - 13 * side, t);
      const a = side * (0.523 + 0.036 * Math.sin(5.37 * t + side) + 0.123 * bell(t - 0.09, 0.21));
      const p = panel(a, d, 9 + 4 * Math.sin(Math.PI * t)).p;
      return mix(add(outlet, [0, 8.5, -173 * t]), p, smooth(0.021, 0.21, t));
    };
    m.stud("brushed", add(outlet, [0, 4, 0]), [7.1, 6.3, 7.2], { uv: [0, 0, 0, 0, 0.53] }, 9);
    m.tube("trim", 7, 25, path, 3.87);
    m.tube(
      "brushed",
      7,
      5,
      (t) => path(0.921 + 0.079 * t),
      4.32,
      (t) => ({ uv: [0, t * 16, 0, 0, 0.72] }),
    );
    if (m.room) continue;
    m.tube(
      "trim",
      6,
      18,
      (t) => add(path(0.16 + 0.05 * t), [3.7 * Math.cos(t * TAU), 3.2 * Math.sin(t * TAU), 0]),
      2.43,
    );
  }
  m.cast = old;
}
