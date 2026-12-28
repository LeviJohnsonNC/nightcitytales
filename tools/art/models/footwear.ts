/** Footwear shares the ankle and the ground plane. Keep the same contact
 * point at the ball of the foot even when a heel raises the back. */
import { cityShoes } from "./cityShoes";
import { bind } from "@/features/likeness/models/hands";
import { add, mix, mul, type V } from "@/features/play/people/frames";
import {
  Sculpt,
  TAU,
  section,
  smooth,
  clamp,
  lerp,
  bell,
  spow,
  type Vertex,
  type Finish,
} from "./mesh";
type Side = 1 | -1;
type Last = "boots" | "heels" | "platforms";
const boot = [
  // row, width, instep, heel, front texture centre and half-width
  [847, 48, 52, -45, 193, 22],
  [854, 57, 68, -55, 193, 26],
  [861, 61, 73, -56, 192, 27],
  [873, 61, 74, -57, 192, 27],
  [883, 56, 74, -58, 192, 25],
  [909, 53, 74, -60, 192, 24],
  [924, 54, 88, -63, 191, 25],
  [935, 56, 114, -68, 189, 26],
  [945, 59, 151, -72, 187, 28],
  [951, 63, 183, -74, 184, 29],
  [958, 66, 206, -76, 178, 31],
  [967, 68, 214, -77, 174, 31],
  [981, 68, 219, -78, 172, 31],
  [986, 69, 218, -78, 172, 31],
  [990, 71, 223, -80, 171, 33],
  [998, 71, 224, -80, 171, 33],
  [1005, 68, 221, -78, 171, 32],
];

export function footwear(m: Sculpt, side: Side) {
  for (const cut of ["boots", "heels", "platforms"] as const) fit(m, side, cut);
  cityShoes(m, side, false);
  cityShoes(m, side, true);
}

function fit(m: Sculpt, side: Side, cut: Last) {
  const id = side > 0 ? "R" : "L";
  const name = side > 0 ? "footR" : "footL",
    shin = side > 0 ? "shinR" : "shinL";
  m.joint = name;
  m.part = cut + id;
  const f = bind[name];
  const place = (x: number, y: number, h: number): V =>
    add(mul(f.o, 1000), add(mul(f.x, x), add(mul(f.y, y), mul(f.z, h - 80))));
  const high = cut === "heels",
    stack = cut === "platforms";

  const thickness = high ? 14 : stack ? 53 : 34;
  const shaft = high ? 263 : 290;
  const raise = (y: number) =>
    smooth(151, 214, y) * (high ? 7 : 13) + (high ? 58 * (1 - smooth(-6, 119, y)) : 0);
  const arch = (y: number) => (high ? 7 * bell(y - 24, 40) : bell(y - 34, 38) * 15);
  const wall = (a: number, row: number, extra = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const instep = section(boot, row, 2),
      heel = section(boot, row, 3);
    const toe = smooth(932, 975, row);
    const heelIn = 1 - smooth(-18, 92, heel + (instep - heel) * (0.5 + 0.5 * c));
    const depth =
      lerp(
        heel * (high ? 0.87 : 1),
        instep * (high ? 0.944 : 0.927) + (high ? 8 : 0) * bell(row - 958, 13),
        0.5 + 0.5 * spow(c, high ? 0.935 : 0.839),
      ) +
      extra * c;
    const span = section(boot, row, 1) * (high ? 0.775 : 0.853);
    const point =
      1 -
      toe *
        ((high ? 0.45 : 0.06) * smooth(123, 209, depth) +
          (high ? 0.14 : 0.091) * bell(depth - 51, 40) +
          (high ? 0.13 : 0.051) * heelIn);
    const x = spow(s, high ? 0.87 : 0.784 - 0.037 * toe) * (span + extra) * point;
    const centre = section(boot, row, 4);
    const front = side > 0 ? centre : 604 - centre,
      rear = side > 0 ? 673 : 911;
    const v = clamp(row, 859, 1000);
    const upper = 1 - smooth(895, 942, row);
    const sole = smooth(986, 1005, row);
    const h =
      lerp(shaft, thickness, clamp((row - 847) / 141)) -
      (high ? 16 : 0) * bell(row - 962, 15) +
      raise(depth) * smooth(867, 980, row) +
      arch(depth) * sole -
      (thickness - 4) * clamp((row - 988) / 17);

    const leatherY = 455 + (row - 847) * 1.76;
    return {
      p: place(x, depth, h),
      joint: [name, shin, upper * (0.76 + 0.24 * smooth(936, 851, row))],
      uv: high
        ? [
            1266 + x * 1.32,
            leatherY,
            1259 + (depth - 51) * 0.53,
            leatherY,
            1 - smooth(0.37, 0.91, Math.abs(c)),
          ]
        : [
            c > 0 ? front - x * 0.448 : rear + x * 0.411,
            v,
            clamp(1280 - depth * 0.52, 1167, 1314),
            v,
            1 - smooth(0.37, 0.91, Math.abs(c)),
          ],
      occlusion: 0.87 - 0.22 * bell(row - 855, 14) - 0.21 * bell(row - 988, 2.1),
    };
  };
  const edge = (finish: Finish, row: number, r: number, offset = 1) => {
    m.tube(
      finish,
      6,
      38,
      (t) => wall(t * TAU, row, offset).p,
      r,
      (t) => ({ joint: wall(t * TAU, row).joint! }),
    );
  };
  m.ring("rubber", 24, 6, (a, t) => wall(a, 847 + 6 * t, -3 * t));
  m.ring(high ? "shoe" : "hide", 42, high ? 25 : 34, (a, t) => wall(a, lerp(847, 988, t)));
  m.ring("tread", 42, 9, (a, t) => wall(a, lerp(987, 1005, t)));
  // Bridge the two edges through the arch instead of capping the
  // outsole with a flat disc. Keep both end rows just off the poles.
  m.patch("tread", 4, 28, (u, t) => {
    const a = lerp(0.001, Math.PI - 0.001, t);
    return { p: mix(wall(-a, 1005).p, wall(a, 1005).p, u) };
  });
  edge("ink", 858, 2.32);
  edge("tread", 987, high ? 2.35 : 3.35, 1.65);
  if (!high) edge(stack ? "frame" : "ink", 993, stack ? 3.1 : 1.75, 1.8);

  if (high) {
    // Angled chrome heel with a broad upper seat and a rubber strike cap.
    const anchor = (a: number, t: number, extra = 0) => {
      const spread = 15 + 19 * t * t;
      return place(
        (spread + extra) * spow(Math.sin(a), 0.62),
        -33 + 9 * (1 - t) + (spread * 0.9 + extra) * spow(Math.cos(a), 0.59),
        t * 74,
      );
    };
    m.ring("frame", 22, 9, (a, t) => ({ p: anchor(a, 1 - t) }));
    m.tube("trim", 6, 25, (t) => anchor(t * TAU, 0.63, 0.56), 2.03);
    m.ring("tread", 18, 4, (a, t) => ({ p: anchor(a, 0.11 * (1 - t), 2) }));
    for (const y of [876, 901, 941]) {
      edge("ink", y, 3.8, 1);
      edge(y === 901 ? "trim" : "frame", y, 1.74, 4.7);
      const stud = wall(side * 1.28, y, 7);
      m.stud("brass", stud.p, [5, 8, 5], { joint: stud.joint! }, 9);
    }
    m.tube(
      "ink",
      6,
      32,
      (t) => wall(side * (2.16 - 0.93 * t), lerp(864, 978, t), 3).p,
      3.26,
      (t) => ({ joint: wall(1.72, lerp(864, 978, t)).joint! }),
    );
    m.tube(
      "frame",
      6,
      22,
      (t) => wall(side * 1.78, lerp(855, 955, t), 3.1).p,
      1.87,
      (t) => ({ joint: wall(1.78, lerp(855, 955, t)).joint! }),
    );
  } else {
    const tread = [-57, -33, -9, 74, 97, 120, 143, 166, 188];
    for (const y of tread) {
      const half = y > 184 ? 29 : y < 0 ? 42 : 49;
      const base = raise(y) + arch(y) * 0.67;
      m.ring("tread", 12, 4, (a, t) => ({
        p: place(
          half * spow(Math.sin(a), 0.32),
          y + spow(Math.cos(a), 0.32) * 9.5,
          base + (1 - t) * 13,
        ),
      }));
    }
  }
  if (!high) {
    edge("rubber", 877, 1.77);
    edge("rubber", 956, 1.77);
    if (stack) {
      edge("trim", 981, 3.36);
      edge("frame", 1000, 3.44);
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          m.stud("frame", wall(s * (1.17 + 0.42 * i), 996, 1).p, [4.5, 5.7, 6.8], {}, 8);
    }
  }
  if (!high) {
    const holes = 7;
    const step = 12.5;
    for (let i = 0; i < holes; i++) {
      const row = 868 + i * step;
      for (const s of [-1, 1]) {
        const at = wall(s * 0.59, row, 2.72);
        m.stud("frame", at.p, [5.1, 4.8, 5.1], { joint: at.joint! }, 8);
        if (i === holes - 1) continue;
        const lace = (t: number) =>
          wall(s * lerp(0.57, -0.57, t), row + step * t, 3.7 + (s > 0 ? 1.9 : 0));
        m.tube(
          "rubber",
          5,
          10,
          (t) => lace(t).p,
          2.22,
          (t) => ({ joint: lace(t).joint! }),
        );
      }
    }
    m.part = "light-" + cut + id;
    edge("glow", 996, stack ? 2.8 : 2.1, 2.51);
  }
}
