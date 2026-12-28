import { add, type V } from "@/features/play/people/frames";
import { Sculpt, type Vertex, lerp, section, smooth, bell, clamp, spow, TAU } from "./mesh";
import { scalp } from "./head";
import { spline } from "./weft";

const frame = [
  // row, half-width, front, side, rear. Coordinate frame for both the
  // helmet and the removable optics and respirator below its brow.
  [6, 29, 1272, 1374, 1482],
  [16, 103, 1251, 1376, 1506],
  [41, 172, 1194, 1383, 1557],
  [72, 219, 1129, 1391, 1588],
  [116, 245, 1090, 1392, 1632],
  [165, 268, 1033, 1390, 1661],
  [224, 294, 1004, 1384, 1687],
  [263, 296, 988, 1376, 1693],
  [306, 293, 981, 1373, 1717],
  [359, 285, 982, 1368, 1713],
  [427, 276, 982, 1361, 1704],
  [462, 265, 986, 1360, 1691],
  [508, 259, 958, 1357, 1672],
  [548, 250, 951, 1349, 1643],
  [591, 243, 957, 1332, 1606],
  [650, 230, 969, 1291, 1425],
  [702, 211, 987, 1215, 1282],
  [761, 173, 995, 1146, 1163],
  [824, 117, 1000, 1087, 1106],
  [852, 86, 1012, 1065, 1084],
  [871, 65, 1026, 1044, 1056],
];
const z = (y: number) => 1809 - 0.347 * y;
const brow = (a: number) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return 334 - 32 * smooth(0.45, 0.86, Math.abs(s)) + 279 * smooth(0.51, -0.82, c);
};
const nose = (a: number) =>
  458 + 62 * bell(Math.abs(a) - 0.43, 0.29) - 72 * smooth(0.43, 1.25, Math.abs(a));
function cast(a: number, y: number, lift = 0): Vertex {
  const s = Math.sin(a),
    c = Math.cos(a);
  const r = section(frame, y, 1),
    h = section(frame, y, 3);
  const x = r * spow(s, 0.87);
  const d = lerp(h, section(frame, y, c < 0 ? 4 : 2), Math.abs(c) ** 0.8);
  const edge = bell(y - 305, 12);
  const rim = bell(y - 276, 9);
  const peak = bell(y - 544, 41);
  const browPlate = 4.8 * bell(x, 91) * smooth(329, 244, y);
  const bevel = lift + edge * 2.6 - 2.1 * rim + 3.6 * peak + browPlate;
  const outside = smooth(0.5, 0.84, Math.abs(s));
  const u = clamp(d, section(frame, y, 2) + 9, section(frame, y, 4) - 9);
  const rear = smooth(-0.53, -0.93, c);
  return {
    p: [0.32 * x + bevel * s, 0.336 * (1360 - d) - 3 + bevel * c, z(y)],
    uv: [
      443 - x,
      y,
      lerp(u, 1166 + 153 * s, rear),
      lerp(y, 188 + y * 0.29, rear),
      Math.max(outside, smooth(0.06, -0.12, c)),
    ],
    occlusion: 0.99 - 0.12 * bell(y - 349, 14) - 0.055 * rear,
  };
}
export { cast as helmetSurface };

const ear = (side: number, a: number, t: number): Vertex => {
  const dx = spow(Math.sin(a), 0.68),
    dy = spow(Math.cos(a), 0.68);
  const face = smooth(0.34, 0.46, t);
  const r = lerp(0.87, 1, smooth(0, 0.31, t)) - smooth(0.38, 1, t) * 0.99;
  const flat = bell(t - 0.44, 0.12);
  const y = 1462 + 120 * r * dx;
  const v = 377 + 119 * r * dy - 24 * r * dx;
  return {
    p: [side * (73 + 21 * face + 12 * t + flat * 3), 0.334 * (1361 - y), z(v)],
    uv: [y, v],
    occlusion: 0.83 + 0.15 * face,
  };
};
function helmet(m: Sculpt) {
  m.part = "ballistic";
  // A fitted skull liner and padded ear cups seal the hollow below the
  // ceramic shell, visible when the visor is raised.
  m.ring("pilot", 48, 13, (a, t) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const edge = 1715 - 101 * smooth(0.84, -0.08, c);
    const z = lerp(1734, edge, t);
    const r = 82 - 4 * bell(t - 1, 0.12);
    return { p: [r * s, c * (101 - 5 * t) - 4, z], uv: [1284 + 97 * s, 330 + 354 * t] };
  });
  m.ring("ceramic", 68, 33, (a, t) => cast(a, lerp(7, brow(a), t)));
  m.stud("tactical", [0, -8, 1801], [33, 26, 7], { uv: [1278, 433] }, 16);
  m.ring("ink", 59, 3, (a, t) => cast(a, brow(a) - t, -21 * t));
  m.tube(
    "frame",
    7,
    66,
    (t) => {
      const a = (t - 0.5) * TAU;
      return cast(a, brow(a), 1.5).p;
    },
    3.8,
  );
  m.tube("led", 7, 25, (t) => cast(lerp(-0.279, 0.279, t), 309, 3.1).p, 1.68);
  for (const side of [-1, 1]) {
    m.stud("rubber", [side * 79, -29, 1669], [14, 53, 51], {}, 16);
    m.ring("ceramic", 24, 13, (a, t) => ear(side, a, t), side < 0);
    m.tube("frame", 6, 32, (t) => ear(side, TAU * t, 0.43).p, 2.4);
    m.tube("led", 6, 6, (t) => [side * 103, 2, lerp(1665, 1683, t)], 1.64);
  }
  m.part = "headRails";
  for (const side of [-1, 1]) {
    const rail = spline(
      [side * 42, 109, 1716],
      [side * 48, 103, 1751],
      [side * 46, 41, 1792],
      [side * 41, -29, 1799],
      [side * 46, -92, 1778],
      [side * 46, -114, 1722],
    );
    m.tube("frame", 8, 28, rail, 5.46);
    m.tube("hatEdge", 6, 28, (t) => add(rail(t), [2 * side, 2.7, 4.5]), 2.4);
    for (let i = 0; i < 5; i++) m.stud("nickel", rail(0.15 + i * 0.163), [6, 6, 6], {}, 8);
  }
  m.part = "flakBand";
  m.ring("tactical", 51, 6, (a, t) => cast(a, lerp(176, 246, t), 6));
  m.tube("hatEdge", 6, 48, (t) => cast(TAU * t, 217, 7).p, 3.4);
}
function lower(m: Sculpt) {
  m.part = "shield";
  const glass = (a: number, t: number, lift = 0) => cast(a, lerp(290, nose(a) + 22, t), lift);
  m.patch("faceglass", 52, 18, (u, t) => glass(lerp(-1.38, 1.38, u), t, 1.4));
  for (const t of [0.135, 0.99])
    m.tube("frame", 7, 39, (u) => glass(lerp(-1.34, 1.34, u), t, 2.7).p, 3.6);
  // Registration lines printed on the inside edge of the removable
  // shield. Keep the centre of the sight line completely clear.
  const back = m.cast;
  m.cast = false;
  for (const s of [-1, 1]) {
    const rim = (u: number, h: number) => glass(s * lerp(0.53, 1.27, u), 0.862 - 0.14 * u, h).p;
    m.tube("frame", 6, 17, (t) => rim(t, 3), 3.21);
    m.tube("led", 6, 13, (t) => rim(0.09 + 0.47 * t, 5.65), 1.18);
    m.detail = true;
    for (const k of [0, 1, 2, 3]) {
      m.tube(
        "nickel",
        5,
        4,
        (t) => glass(s * (1.01 + 0.039 * k), 0.71 - t * (k === 0 ? 0.17 : 0.084), 3).p,
        0.76,
      );
    }
    m.detail = false;
  }
  m.cast = back;
  m.part = "respirator";
  m.ring("pilot", 51, 13, (a, t) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const top = 1655 + 15 * s;
    const y = lerp(top, 1520, t);
    return {
      p: [s * (73 - 6 * t), c * (c > 0 ? 113 : 92) - 3, y],
      uv: [1255 + 88 * s, 326 + 318 * t],
    };
  });
  const mouth = (u: number, t: number, lift = 0) => {
    const angle = (u * 2 - 1) * lerp(1.54, 1.78, t);
    const edge = lerp(815, 633, smooth(0.1, 1.74, Math.abs(angle)));
    const y = lerp(nose(angle) - 3, edge, t);
    const v = cast(angle, y, lift);
    const [x, f, z] = v.p;
    return { ...v, p: [x, f * (1 - 0.108 * t), z] as V };
  };
  m.patch("ceramic", 57, 26, (u, t) => mouth(u, t, 2));
  for (const t of [0, 1]) m.tube("frame", 7, 55, (u) => mouth(u, t, 3).p, t === 0 ? 2.6 : 4.5);
  m.patch("rubber", 37, 4, (u, t) => {
    const p = mouth(u, 1).p;
    return { p: [p[0] * (1 - 0.46 * t), p[1] * (1 - 0.71 * t), p[2] + t * 64] };
  });
  for (const side of [-1, 1]) {
    const u = side === 1 ? 1 : 0;
    m.tube("frame", 8, 17, (t) => mouth(u, t, 0).p, 6.4);
    m.tube(
      "rubber",
      7,
      21,
      spline(mouth(u, 0.26).p, [side * 86, -9, 1643], [side * 57, -69, 1637], [0, -94, 1649]),
      5.8,
    );
    m.tube("led", 6, 6, (t) => cast(side * 0.935, lerp(612, 649, t), 3.9).p, 1.53);
  }
  // Raised jaw seals. Follow the actual angled surface once for an
  // unhelmeted half mask and the same shell under each helmet fitting.
  m.cast = false;
  for (const s of [-1, 1]) {
    const seam = (t: number, h: number) =>
      mouth(0.5 + s * (0.078 + 0.263 * t), 0.8 - 0.21 * t + 0.05 * Math.sin(t * Math.PI), h).p;
    m.tube("frame", 7, 18, (t) => seam(t, 3.4), 4.17);
    m.tube("hatEdge", 6, 16, (t) => seam(0.063 + 0.81 * t, 6.7), 1.83);
    m.tube("led", 6, 8, (t) => seam(0.085 + 0.29 * t, 8.09), 1.56);
    m.detail = true;
    for (const k of [0, 1, 2]) {
      const line = (t: number, h: number) =>
        mouth(0.5 + s * (0.099 + 0.153 * t), 0.293 + 0.135 * k - 0.095 * t, h).p;
      m.tube("ink", 6, 12, (t) => line(t, 3.14), 3.76);
      m.tube("nickel", 6, 12, (t) => add(line(t, 5.88), [0, 0, 1.21]), 1.47);
    }
    for (const at of [0.044, 0.912]) m.stud("nickel", seam(at, 8.13), [2.21, 1.93, 2.21], {}, 7);
    m.detail = false;
  }
  for (let i = 0; i < 4; i++) {
    const slope = 0.28 + 0.121 * i;
    const bar = (u: number, h: number) =>
      mouth(lerp(0.469, 0.531, u), slope + 0.035 * Math.abs(2 * u - 1), h).p;
    m.tube("frame", 7, 7, (u) => bar(u, 3.8), 3.92);
    if (i === 0 || i === 3)
      m.tube(i === 0 ? "nickel" : "led", 6, 6, (u) => bar(0.091 + 0.818 * u, 7.02), 1.42);
  }
  m.cast = back;
  m.part = "mandible";
  for (const side of [-1, 1]) {
    const pad = (u: number, t: number, raise = 0): V => {
      const a = (0.13 + u * 1.495) * side;
      const row = lerp(696, 442, Math.pow(u, 1.26)) + t * (47 + 113 * u);
      const p = scalp(a, row);
      const h = 2 + 8 * Math.sin(Math.PI * t) ** 0.43 + raise;
      return add(p, [h * Math.sin(a), h * Math.cos(a), -3 * t]);
    };
    m.patch(
      "ceramic",
      32,
      8,
      (u, t) => ({
        p: pad(u, t),
        uv: [lerp(992, 1270, u), lerp(593, 712, t) - 66 * u],
      }),
      false,
      side < 0,
    );
    m.tube("frame", 6, 24, (t) => pad(t, 0.12, 1.3), 3.3);
    m.tube("nickel", 6, 22, (t) => pad(t, 0.82, 1.6), 1.7);
    m.tube("led", 6, 10, (t) => pad(0.42 + 0.39 * t, 0.52, 1), 1.7);
    const seat = pad(0.91, 0.5);
    m.stud("frame", seat, [9.8, 16, 16]);
    m.stud("nickel", add(seat, [side * 8, 2, 0]), [4, 9, 9]);
    m.stud("led", add(seat, [side * 11, 2, 0]), [2, 5, 5]);
  }
}
export function ballistic(m: Sculpt) {
  m.joint = "head";
  m.detail = false;
  m.cast = true;
  helmet(m);
  lower(m);
}
