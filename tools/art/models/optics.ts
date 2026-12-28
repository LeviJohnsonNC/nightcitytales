import { add, unit, type V } from "@/features/play/people/frames";
import { type Sculpt, spow, TAU, lerp } from "./mesh";
import { spline } from "./weft";

/** A jeweller's adjustable pair and a low angular racing frame. The
 * magnifier is on the right. Its casing has room for an iris and dial. */
export function goggles(m: Sculpt, wide = false) {
  m.part = wide ? "wrap" : "goggles";
  for (const s of [-1, 1]) {
    const macro = s === 1 && !wide;
    const shell = (a: number, r: number, d = 0): V => {
      const u = spow(Math.sin(a), wide ? 0.56 : macro ? 1 : 0.8) * r;
      const v = spow(Math.cos(a), wide ? 0.61 : macro ? 1 : 0.89) * r;
      const x = (wide ? 38 : 35) + u * (wide ? 34 : macro ? 25.5 : 27);
      const y = (wide ? 110 : macro ? 127 : 115) - x * x * (wide ? 0.0061 : 0.0046) + d;
      const z = 1666 + (wide ? 18.1 : macro ? 25 : 21.7) * v + (wide ? u * 7 : u * 2);
      return [s * x, y, z];
    };
    const band = (r: number, d: number) => (t: number) => shell(t * TAU, r, d);
    m.ring(
      "prism",
      39,
      8,
      (a, t) => {
        const p = shell(a, t, 3.24 * (1 - t * t));
        return {
          p,
          normal: unit([
            p[0] * (wide ? 0.011 : 0.0067) + s * Math.sin(a) * t * 0.28,
            1,
            (p[2] - 1665) * 0.014,
          ]),
          uv: [100 + 100 * t * Math.sin(a), 100 + 100 * t * Math.cos(a), macro ? 1 : 0, 0, 0],
        };
      },
      s > 0,
    );
    const length = wide ? 14 : macro ? 32 : 22;
    m.ring(
      "frame",
      36,
      7,
      (a, t) => ({
        p: shell(a, 1 + 0.067 * Math.sin(t * Math.PI), -length * t),
        occlusion: 1 - 0.47 * t,
      }),
      s < 0,
    );
    m.tube("rubber", 8, 38, band(0.98, -length), wide ? 5 : 7.2);
    m.tube("ink", 7, 39, band(1.019, 0.2), wide ? 2.6 : 3.84);
    m.tube(wide ? "frame" : "nickel", 7, 38, band(0.967, 2.39), wide ? 2.89 : 1.34);
    m.tube("brass", 6, 20, (t) => shell((wide ? -0.8 : -0.34) + t * 1.72, 0.98, 3.27), 0.95);
    if (macro) {
      m.tube("brass", 6, 44, band(1.061, -8), 1.69);
      m.tube("frame", 7, 38, band(1.07, -17), 2.7);
      m.detail = true;
      for (let i = 0; i < 32; i++) {
        m.tube("nickel", 5, 3, (t) => shell((TAU * i) / 32, 1.076, lerp(-10, -15, t)), 0.66);
      }
      m.detail = false;
    }
    if (wide) {
      m.tube("led", 6, 21, (t) => shell(lerp(-0.21, 1.34, t), 1.01, 3.86), 1.14);
      m.tube("frame", 7, 27, (t) => shell(lerp(-1.24, 1.49, t), 1.13, 0.14), 4.47);
    }
    const arm = spline(
      shell(1.32, 1, -length * 0.47),
      [s * 75, 78, 1666],
      [s * 79, 46, 1669],
      [s * 80, 8, 1670],
      [s * 76, -37, 1664],
    );
    m.tube("frame", 8, 19, arm, wide ? 6.4 : 5.07);
    m.tube("rubber", 6, 17, (t) => add(arm(t), [0, 0, -6.8]), 3.52);
    m.tube("led", 6, 9, (t) => add(arm(lerp(0.27, 0.6, t)), [s * 5.4, 0, 0]), wide ? 1.75 : 0.89);
    const hinge = arm(0.28);
    m.stud("frame", hinge, [9, 17, 11]);
    m.stud("brass", add(hinge, [s * 7.5, 0, 0]), [2.9, 5.4, 5.4]);
    m.stud("ink", add(hinge, [s * 10, 0, 0]), [1.72, 2.7, 2.7]);
  }
  m.tube(
    "frame",
    7,
    14,
    (t) => [lerp(-12, 12, t), wide ? 111 : 114 + 9 * t, 1667 + 4 * Math.sin(t * Math.PI)],
    4.51,
  );
  m.tube(
    "nickel",
    6,
    10,
    (t) => [lerp(-7, 7, t), wide ? 115 : 120 + 4 * t, 1671 + 2.1 * Math.sin(t * Math.PI)],
    1.02,
  );
}
