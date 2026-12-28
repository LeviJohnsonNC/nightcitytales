/** Footwear shares the ankle and the ground plane. Keep the same contact
 * point at the ball of the foot even when a heel raises the back. */
import type { Outfit } from "@/features/play/people/costumes";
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
type Last = NonNullable<Outfit["shoes"]>;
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
  for (const cut of ["boots", "trainers", "shoes", "heels", "platforms"] as const)
    fit(m, side, cut);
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
    shoe = cut === "shoes",
    runner = cut === "trainers",
    stack = cut === "platforms";
  const smart = high || shoe;
  const thickness = high ? 14 : shoe ? 18 : stack ? 53 : runner ? 39 : 34;
  const shaft = shoe ? 143 : runner ? 184 : high ? 263 : 290;
  const raise = (y: number) =>
    smooth(151, 214, y) * (runner ? 17 : smart ? 7 : 13) +
    (high ? 58 * (1 - smooth(-6, 119, y)) : 0);
  const arch = (y: number) =>
    high ? 7 * bell(y - 24, 40) : bell(y - 34, 38) * (shoe ? 12 : runner ? 6 : 15);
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
        instep * (runner ? 0.97 : high ? 0.944 : 0.927) +
          (high ? 8 : runner ? 7 : 0) * bell(row - 958, 13),
        0.5 + 0.5 * spow(c, smart ? 0.935 : 0.839),
      ) +
      extra * c;
    const span = section(boot, row, 1) * (high ? 0.775 : shoe ? 0.79 : runner ? 0.91 : 0.853);
    const point =
      1 -
      toe *
        ((high ? 0.45 : shoe ? 0.18 : 0.06) * smooth(123, 209, depth) +
          (smart ? 0.14 : 0.091) * bell(depth - 51, 40) +
          (high ? 0.13 : 0.051) * heelIn);
    const x = spow(s, smart ? 0.87 : 0.784 - 0.037 * toe) * (span + extra) * point;
    const centre = section(boot, row, 4);
    const front = side > 0 ? centre : 604 - centre,
      rear = side > 0 ? 673 : 911;
    const v = clamp(row, 859, 1000);
    const upper = 1 - smooth(895, 942, row);
    const sole = smooth(986, 1005, row);
    const h =
      lerp(shaft, thickness, clamp((row - 847) / 141)) -
      (high ? 16 : runner ? 13 : shoe ? 5 : 0) * bell(row - 962, 15) +
      raise(depth) * smooth(867, 980, row) +
      arch(depth) * sole -
      (thickness - 4) * clamp((row - 988) / 17);
    const top = shoe ? 1 - smooth(849, 901, row) : 0;
    const leatherY = 455 + (row - 847) * 1.76;
    return {
      p: place(x, depth, h),
      joint: [
        name,
        shin,
        upper * (shoe ? 0.1 : runner ? 0.47 : 0.76 + 0.24 * smooth(936, 851, row)),
      ],
      uv:
        smart || runner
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
      occlusion: 0.87 - 0.22 * bell(row - 855, 14) - 0.21 * bell(row - 988, 2.1) - 0.16 * top,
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
  // The shaft ends inside the trousers. A technical knit sock extends
  // above low-tops so a deep lunge cannot open a gap below the cuff.
  if (shoe || runner) {
    m.joint = shin;
    m.ring("sock", 24, 18, (a, t) => {
      const r = 43 + 4 * t + 1.7 * Math.cos(t * 19);
      return {
        p: place(Math.sin(a) * r, Math.cos(a) * r * 1.13, lerp(300, shaft - 43, t)),
        uv: [a * 49, t * 148],
      };
    });
    m.joint = name;
  }
  m.ring("rubber", 24, 6, (a, t) => wall(a, 847 + 6 * t, -3 * t));
  m.ring(runner ? "runner" : smart ? "shoe" : "hide", 42, smart ? 25 : 34, (a, t) =>
    wall(a, lerp(847, 988, t)),
  );
  m.ring(runner ? "foam" : "tread", 42, 9, (a, t) => wall(a, lerp(987, 1005, t)));
  // Bridge the two edges through the arch instead of capping the
  // outsole with a flat disc. Keep both end rows just off the poles.
  m.patch("tread", 4, 28, (u, t) => {
    const a = lerp(0.001, Math.PI - 0.001, t);
    return { p: mix(wall(-a, 1005).p, wall(a, 1005).p, u) };
  });
  edge("ink", 858, 2.32);
  edge("tread", 987, smart ? 2.35 : 3.35, 1.65);
  if (!smart) edge(stack ? "frame" : "ink", 993, stack ? 3.1 : 1.75, 1.8);

  if (high || shoe) {
    // Angled chrome heel with a broad upper seat and a rubber strike cap.
    const anchor = (a: number, t: number, extra = 0) => {
      const spread = high ? 15 + 19 * t * t : 38 + 3 * t;
      return place(
        (spread + extra) * spow(Math.sin(a), 0.62),
        (high ? -33 + 9 * (1 - t) : -35) + (spread * 0.9 + extra) * spow(Math.cos(a), 0.59),
        t * (high ? 74 : 13),
      );
    };
    m.ring(high ? "frame" : "tread", 22, 9, (a, t) => ({ p: anchor(a, 1 - t) }));
    if (high) {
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
    } else edge("frame", 969, 1.38);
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
  if (runner) {
    // Two rigid heel cups, a swept side panel and high contrast speed
    // lacing. Keep the fabric and the light strip in the shoe palette.
    for (const s of [-1, 1]) {
      const trace = (t: number, off: number) =>
        wall(s * (2.72 - 2.06 * t), 956 + off - 54 * Math.sin(t * 2.22) * t, 2.3);
      m.patch(
        "ink",
        22,
        5,
        (t, u) =>
          wall(s * lerp(0.33, 2.36, t), lerp(984 - 12 * Math.sin(Math.PI * t), 986, u), 2.1),
        false,
        s > 0,
      );
      m.patch(
        "frame",
        19,
        4,
        (t, u) =>
          wall(s * lerp(2.31, Math.PI, t), lerp(941, 980, u) + 3 * Math.sin(Math.PI * t), 2.1),
        false,
        s < 0,
      );
      m.patch("trim", 24, 4, (t, u) => trace(t, lerp(-5, 6, u)), false, s > 0);
      m.tube(
        "ink",
        6,
        21,
        (t) => trace(t, 6).p,
        2.24,
        (t) => ({ joint: trace(t, 6).joint! }),
      );
      for (let i = 0; i < 3; i++) {
        const a = s * (1.65 + 0.283 * i);
        m.tube("frame", 6, 7, (t) => wall(a - 0.13 * s * t, lerp(983, 931 + i * 7, t), 3).p, 3.68);
      }
    }
    edge("trim", 866, 3.69, 1.9);
    m.patch("ink", 16, 12, (t, u) => wall(lerp(-0.48, 0.48, t), lerp(871, 960, u), 2.25));
    edge("tread", 875, 3);
    edge("tread", 1002, 3.5);
  } else if (!smart) {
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
  if (!smart) {
    const holes = runner ? 5 : 7;
    const step = runner ? 14.4 : 12.5;
    for (let i = 0; i < holes; i++) {
      const row = (runner ? 881 : 868) + i * step;
      for (const s of [-1, 1]) {
        const at = wall(s * 0.59, row, 2.72);
        m.stud(runner ? "ink" : "frame", at.p, [5.1, 4.8, 5.1], { joint: at.joint! }, 8);
        if (i === holes - 1) continue;
        const lace = (t: number) =>
          wall(s * lerp(0.57, -0.57, t), row + step * t, 3.7 + (s > 0 ? 1.9 : 0));
        m.tube(
          runner ? "trim" : "rubber",
          5,
          10,
          (t) => lace(t).p,
          runner ? 2.8 : 2.22,
          (t) => ({ joint: lace(t).joint! }),
        );
      }
    }
    m.part = "light-" + cut + id;
    edge("glow", 996, stack ? 2.8 : 2.1, 2.51);
  }
}
