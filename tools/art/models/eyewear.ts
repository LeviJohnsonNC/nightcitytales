import { add, type V } from "@/features/play/people/frames";
import { type Sculpt, lerp, TAU } from "./mesh";
import { spline } from "./weft";

/** The mechanics wear their goggles off the eyes in conversation. The
 * strap and lens both follow the pitch of the forehead. Halvor's smaller
 * pair sits on wire temples at the eye line. */
function round(m: Sculpt, raised: boolean) {
  m.part = raised ? "lifted" : "rounds";
  const h = raised ? 1739 : 1664;
  for (const side of [-1, 1]) {
    const lens = (a: number, r: number, d = 0): V => {
      const x = 36 + Math.sin(a) * r * (raised ? 27 : 23),
        z = Math.cos(a) * r * (raised ? 26 : 23);
      return [
        side * x,
        (raised ? 111 : 105) - x * x * 0.0048 - (raised ? 0.36 : -0.045) * z + d,
        h + z + (raised ? 0.36 : 0) * d,
      ];
    };
    const band = (r: number, d: number) => (t: number) => lens(TAU * t, r, d);
    m.ring(
      "lens",
      40,
      6,
      (a, t) => {
        const p = lens(a, t, 0.6 + 2.8 * (1 - t * t));
        return {
          p,
          normal: [0.0096 * p[0], 1, (raised ? 0.36 : -0.045) + 0.005 * (p[2] - h)],
          uv: [Math.sin(a) * t, 1.02 + Math.cos(a) * t],
        };
      },
      side > 0,
    );
    m.tube("frame", 8, 39, band(1, 0), raised ? 4.6 : 2.05);
    m.tube(
      raised ? "brass" : "nickel",
      7,
      39,
      band(0.984, raised ? 4.5 : 1.94),
      raised ? 1.46 : 0.64,
    );
    if (raised) {
      m.ring(
        "frame",
        34,
        4,
        (a, t) => ({ p: lens(a, 1.05 + t * 0.13, -t * 18), uv: [0, 0] }),
        side > 0,
      );
      m.tube("frame", 8, 39, band(1.17, -16), 4.28);
      m.tube("nickel", 7, 39, band(1.11, -8), 1.27);
      m.stud("frame", [side * 67, 84, h - 6], [9, 15, 13]);
      m.stud("brass", [side * 72, 89, h - 3], [4, 5, 9]);
      m.tube("led", 6, 10, (t) => lens(1.83 + t * 0.46, 0.93, 5), 1);
    } else {
      m.stud("nickel", [side * 63, 87, h + 3], [6, 3, 2]);
      m.tube(
        "frame",
        7,
        16,
        spline(
          [side * 65, 87, h + 3],
          [side * 73, 57, h + 4],
          [side * 76, 0, 1673],
          [side * 74, -34, 1654],
        ),
        1.68,
      );
      m.tube("nickel", 6, 10, (t) => lens(0.16 + t * 1.4, 1.132, 1), 0.86);
    }
  }
  const center = raised ? 108 : 107;
  m.tube(
    raised ? "frame" : "nickel",
    7,
    12,
    (t) => [lerp(-14, 14, t), center + Math.sin(t * Math.PI), h + 5.5 * Math.sin(t * Math.PI)],
    raised ? 6.4 : 1.41,
  );
  if (!raised) return;
  const band = (s: number, t: number): V => {
    const a = lerp(0.78, TAU - 0.78, s);
    return [Math.sin(a) * 93, Math.cos(a) * 112, h - 35 + Math.cos(a) * 30 + 12 * t];
  };
  m.patch("frame", 44, 3, (s, t) => ({ p: band(s, t * 2 - 1), uv: [0, 0] }));
  for (const d of [-1, 1]) m.tube("frame", 6, 44, (t) => band(t, d), 2.21);
  m.tube("brass", 5, 44, (t) => band(t, -0.62), 0.87);
}
function ears(m: Sculpt) {
  m.part = "catEars";
  const band = (t: number): V => {
    const a = (t - 0.5) * Math.PI;
    return [Math.sin(a) * 88, 15 - 21 * Math.sin(a) ** 2, 1674 + 136 * Math.cos(a)];
  };
  m.tube("frame", 9, 46, band, 5);
  m.tube("brass", 6, 46, (t) => add(band(t), [0, 4.8, 0]), 1.3);
  for (const s of [-1, 1]) {
    const wire = spline(
      [s * 24, 16, 1804],
      [s * 49, 14, 1829],
      [s * 70, 13, 1840],
      [s * 76, 10, 1821],
      [s * 75, 6, 1744],
    );
    m.tube("frame", 8, 28, wire, 5.6);
    m.tube("brass", 6, 28, (t) => add(wire(t), [0, 5.07, 0]), 1.73);
    m.tube(
      "led",
      7,
      20,
      spline([s * 37, 18, 1795], [s * 62, 19, 1821], [s * 65, 16, 1800], [s * 65, 12, 1775]),
      2.7,
    );
    m.stud("brass", [s * 75, 13, 1819], [5.8, 5.8, 3.76]);
  }
}
export function eyewear(m: Sculpt) {
  m.joint = "head";
  round(m, false);
  round(m, true);
  ears(m);
}
