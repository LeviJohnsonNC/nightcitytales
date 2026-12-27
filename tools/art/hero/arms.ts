import { REST, bonesOf, type Bone } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { add, sub, mul, mix, unit, type Frame, type V } from "@/features/play/people/frames";
import {
  type Vertex,
  type Joint,
  type Tex,
  Sculpt,
  lerp,
  smooth,
  spow,
  clamp,
  bell,
  section,
  TAU,
} from "./mesh";
const pose = bonesOf(skeleton(REST, { woman: false, build: 1 }));
type Side = 1 | -1;
type Point = (x: number, y: number, z: number) => V;

/** In each limb's bind frame X is the outside of the sleeve, Y runs
 * down it and the thumb lies towards positive Z. */
function armSpace(f: Frame, side: Side, twist: number): Point {
  const s = Math.sin(twist),
    c = Math.cos(twist);
  const outward = add(mul(f.x, -c * side), mul(f.z, s));
  const ahead = add(mul(f.x, -s * side), mul(f.z, -c));
  const o = mul(f.o, 1000);
  return (x, y, z) => add(add(o, mul(f.y, y)), add(mul(outward, x), mul(ahead, z)));
}

const sleeve = [
  // millimetres from shoulder, width, depth, jacket row, inner and outer edge
  [-61, 6, 7, 158, 213, 219],
  [-55, 38, 38, 169, 190, 229],
  [-39, 62, 61, 185, 158, 220],
  [-8, 77, 85, 212, 142, 204],
  [21, 82, 91, 246, 121, 190],
  [65, 79, 83, 293, 95, 173],
  [92, 74, 78, 326, 86, 160],
  [120, 72, 75, 351, 78, 156],
  [155, 70, 72, 388, 66, 175],
  [180, 66, 70, 418, 62, 187],
  [208, 69, 68, 449, 52, 188],
  [242, 67, 69, 487, 39, 186],
  [273, 71, 68, 514, 29, 180],
  [298, 66, 66, 544, 22, 172],
  [322, 64, 63, 581, 14, 161],
  [332, 61, 61, 608, 13, 153],
  [344, 60, 61, 625, 11, 150],
  [349, 54, 56, 634, 11, 150],
  [354, 40, 40, 640, 11, 150],
];
function coatSleeve(m: Sculpt, side: Side, upper: Bone, fore: Bone) {
  const a = armSpace(pose[upper], side, 0.47),
    b = armSpace(pose[fore], side, 0.47);
  const shell = (angle: number, d: number, extra = 0): Vertex => {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const y = section(sleeve, d, 3);
    const inside = section(sleeve, d, 5),
      outside = section(sleeve, d, 4);
    const offset = 8.2 * Math.sin(angle + 1.26) + 6 * Math.cos(angle * 2.0 + d * 0.062);
    const fold = d + offset;
    const bunch = smooth(115, 220, d) * (1 - smooth(311, 331, d));
    const crease =
      (3.9 * Math.sin(fold * 0.132) +
        2.1 * Math.cos(fold * 0.237) -
        2.6 * Math.cos(d * 0.19 - 2.6 * c)) *
      bunch;
    const radius = crease + extra + 4.8 * bell(d - 315, 6) - 5 * bell(d - 322, 3.4);
    const x = 0.93 * s * (section(sleeve, d, 1) + radius),
      z = 0.966 * c * (section(sleeve, d, 2) + radius);
    const k = smooth(208, 337, d);
    const p = mix(a(x, d, z), b(x, d - 285, z), k);
    const rel = lerp(
      inside,
      outside,
      0.5 + 0.49 * (0.27 * s + 0.73 * ((Math.asin(s) * 2) / Math.PI)),
    );
    const ux = rel;
    const back = 1774 - rel;
    const v = y + offset * 0.26 * bunch;
    return {
      p,
      joint: [upper, fore, k],
      uv: [ux, v, back, v + 1.6, smooth(0.09, -0.09, c)],
      occlusion: 1 - 0.29 * smooth(-0.42, -0.99, s) - 0.08 * bell(d - 322, 4),
    };
  };
  m.ring("jacket", 40, 74, (n, t) => shell(n, lerp(-61, 354, t)), side < 0);
  for (const d of [322, 345]) {
    m.tube(
      "rubber",
      5,
      38,
      (t) => shell(t * TAU, d, 1).p,
      1.75,
      (t) => ({ joint: shell(t * TAU, d).joint! }),
    );
  }
  if (side < 0) {
    // A patch follows the curve of the sleeve rather than floating on a plane.
    const at = (u: number, v: number) => {
      const x = u * 2 - 1,
        y = v * 2 - 1;
      const d = 93 + y * 33 - x * 4;
      const r = shell(1.19 + x * 0.46 + y * 0.047, d, 3.7);
      return { ...r, uv: [276 + x * 24, 696 + y * 34] as Tex };
    };
    m.patch("jacket", 12, 9, at, false, true);
    const corners = [
      [0.16, 0.22],
      [0.84, 0.22],
      [0.51, 0.8],
      [0.16, 0.22],
    ];
    for (const u of [0.02, 0.98])
      m.tube(
        "frame",
        6,
        10,
        (t) => at(u, t).p,
        1.6,
        () => ({ joint: upper }),
      );
    for (const v of [0.02, 0.98])
      m.tube(
        "frame",
        6,
        10,
        (t) => at(t, v).p,
        1.6,
        () => ({ joint: upper }),
      );
    for (let j = 0; j < 3; j++) {
      const [u, v] = corners[j]!,
        [a, b] = corners[j + 1]!;
      m.tube(
        "lining",
        6,
        6,
        (t) => at(lerp(u!, a!, t), lerp(v!, b!, t)).p,
        3.28,
        () => ({ joint: upper }),
      );
    }
  }
}
const foreShape = [
  // mm, two radii, row, outer and inner UV
  [16, 43, 46, 381, 171, 129],
  [54, 49, 56, 391, 170, 128],
  [80, 51, 57, 400, 169, 122],
  [113, 47, 53, 414, 166, 121],
  [157, 41, 46, 438, 155, 119],
  [194, 34, 39, 457, 148, 117],
  [232, 29, 32, 476, 140, 114],
  [255, 27, 29, 485, 139, 113],
  [276, 26, 29, 493, 140, 113],
];
function lower(m: Sculpt, side: Side, fore: Bone, hand: Bone) {
  m.joint = fore;
  const space = armSpace(pose[fore], side, 0.42);
  const chrome = side < 0;
  const surface = (a: number, d: number, lift = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const panel = chrome ? 1.42 * Math.cos(a * 5 + d * 0.002) - 1.15 * bell(d - 232, 3) : 0;
    const x = s * (section(foreShape, d, 1) + panel + lift);
    const z = c * (section(foreShape, d, 2) + panel + lift);
    const y = section(foreShape, d, 3);
    const u = lerp(section(foreShape, d, 4), section(foreShape, d, 5), 0.5 + 0.47 * s);
    const ux = chrome ? 608 - u : u;
    const bx = chrome ? 490 + u : 1580 - (490 + u);
    const uv: Tex = [ux, y, bx, y, smooth(0.27, -0.29, c)];
    return {
      p: space(x, d, z),
      uv,
      joint: [fore, hand, smooth(233, 290, d)],
      occlusion: 1 - 0.29 * smooth(104, 45, d) - 0.1 * smooth(-0.34, -1, s),
    };
  };
  m.ring(
    chrome ? "alloy" : "skin",
    32,
    30,
    (a, t) => surface(a, lerp(19, chrome ? 243 : 276, t)),
    side < 0,
  );
  if (!chrome) return;
  for (const [a, b] of [
    [0.085, 0.93],
    [1.02, 2.38],
    [2.446, 3.52],
    [-2.62, -1.44],
    [-1.34, 0.02],
  ] as const) {
    m.patch(
      "bright",
      9,
      22,
      (u, t) => {
        const angle = lerp(a, b, u) - t * 0.28;
        const d = lerp(83 - 14 * Math.sin(3 * u), 234 - 17 * Math.cos(Math.PI * (u - 0.5)), t);
        return surface(angle, d, 1.4 + 2.1 * Math.sin(Math.PI * u) ** 0.46);
      },
      false,
      true,
    );
  }
  m.ring(
    "frame",
    32,
    13,
    (a, t) => {
      const r = 28 + 1.9 * Math.cos(4 * Math.PI * t) - 2.2 * bell(t - 0.5, 0.19);
      return { p: space(Math.sin(a) * r, lerp(230, 274, t), Math.cos(a) * r) };
    },
    true,
  );
  for (const a of [0.73, 2.38, 4.63, 5.6]) {
    m.stud("frame", space(Math.sin(a) * 29, 247, Math.cos(a) * 29), [6.8, 6.8, 7.8]);
  }
  for (const a of [0.064, 0.981, 2.407, 3.57, -1.378]) {
    m.tube("frame", 6, 16, (t) => surface(a - t * 0.28, lerp(86, 226, t), 1.47).p, 1.39);
  }
  for (const [a, d, w] of [
    [0.73, 106, 8],
    [1.31, 153, 13],
    [0.56, 211, 14],
    [3.61, 115, 13],
  ] as const) {
    for (const r of [3.1, 1.7]) {
      m.tube(
        r > 2 ? "frame" : "glow",
        7,
        4,
        (t) => surface(a, d + w * (t - 0.5), r > 2 ? 3 : 4.9).p,
        r,
      );
    }
  }
}
function fingers(m: Sculpt, side: Side, hand: Bone) {
  m.joint = hand;
  const metal = side < 0;
  const matte = metal ? "frame" : "skin";
  const layer = metal ? "alloy" : "skin";
  const p = armSpace(pose[hand], side, 0.39);
  const palm = [
    [-12, 22, 26],
    [5, 27, 30],
    [23, 28, 38],
    [42, 27, 44],
    [60, 24, 43],
    [75, 21, 40],
    [86, 15, 36],
    [92, 2, 27],
  ];
  m.ring(
    layer,
    24,
    15,
    (a, t) => {
      const y = lerp(-12, 92, t);
      const c = spow(Math.cos(a), 0.72),
        s = spow(Math.sin(a), 0.81);
      const z = c * section(palm, y, 2);
      return {
        p: p(s * section(palm, y, 1), y, z),
        uv: metal ? [483 - c * 9, lerp(496, 528, t)] : [126 + c * 10, lerp(489, 530, t)],
        occlusion: 0.91 - 0.21 * smooth(-0.25, -0.87, s),
      };
    },
    metal,
  );
  const thumb = (t: number) =>
    p(-9 - 24 * Math.sin(2.1 * t), 18 + 78 * t, 21 + 34 * Math.sin(2.04 * t));
  m.tube(
    layer,
    10,
    14,
    thumb,
    (t) => lerp(18, 9.1, t) * (1 - smooth(0.86, 1, t) * 0.87),
    (t) => ({ uv: metal ? [478, 414 + t * 24] : [135, 502 + t * 21] }),
  );
  if (metal) {
    m.stud("frame", thumb(0.39), [15.6, 15.6, 15.6]);
    m.stud("rubber", thumb(0.74), [12.6, 12.6, 12.6]);
    m.tube("glow", 7, 4, (t) => p(27.2, 28 + t * 18, 0), 1.28);
  }
  for (let i = 0; i < 4; i++) {
    const shift = (1.5 - i) * 20.6;
    const reach = [-1, 4, -3, -16][i]!;
    const joint = (open: boolean, t: number, a: number) => {
      const rows = open
        ? [
            [0, 2, 63, 0],
            [0.2, 3, 84, 0.04],
            [0.44, 2, 110, 0.13],
            [0.57, -3, 126, 0.32],
            [0.77, -11, 144, 0.48],
            [1, -24, 161, 0.66],
          ]
        : [
            [0, 2, 63, 0],
            [0.2, 3, 83, 0.24],
            [0.44, -5, 105, 0.79],
            [0.57, -20, 113, 1.45],
            [0.77, -38, 105, 2.33],
            [1, -44, 85, 3.01],
          ];
      const bend = section(rows, t, 3);
      const r = (11.7 - 2.98 * t - 0.64 * i) * (1 - 0.88 * smooth(0.9, 1, t));
      const h = r * Math.sin(a);
      return p(
        section(rows, t, 1) + Math.cos(bend) * h,
        section(rows, t, 2) + Math.sin(bend) * h + reach * t * (open ? 1 : 0.34),
        shift * (1 + (open ? 0.12 : 0.022) * t) + r * Math.cos(a),
      );
    };
    const segment = (metalBand: boolean, from: number, to: number, n: number) => {
      m.ring(
        metalBand ? matte : layer,
        10,
        n,
        (a, u) => {
          const t = lerp(from, to, u);
          const fully = joint(false, t, a),
            open = joint(true, t, a);
          const d = sub(open, fully);
          const k = (side > 0 ? 0 : 4) + i;
          const texture: Tex = metal
            ? [470 + i * 5 + Math.sin(a) * 2, 412 + t * 30]
            : [134 - i * 5 + Math.sin(a) * 3, 506 + 16 * t];
          // Surface normals follow the average curl as the fingers open.
          return {
            p: fully,
            uv: texture,
            flex: [k, ...d],
            occlusion: 0.96 - 0.13 * bell(t - 0.44, 0.059) - 0.13 * bell(t - 0.77, 0.065),
          };
        },
        side < 0,
      );
    };
    if (metal) {
      segment(true, 0, 0.21, 3);
      segment(false, 0.21, 0.43, 3);
      segment(true, 0.43, 0.51, 2);
      segment(false, 0.51, 0.74, 3);
      segment(true, 0.74, 0.8, 2);
      segment(false, 0.8, 1, 4);
    } else segment(false, 0, 1, 15);
  }
}
export function arms(m: Sculpt) {
  for (const side of [-1, 1] as const) {
    const [upper, fore, hand] =
      side > 0 ? (["armR", "foreR", "handR"] as const) : (["armL", "foreL", "handL"] as const);
    coatSleeve(m, side, upper, fore);
    lower(m, side, fore, hand);
    fingers(m, side, hand);
  }
}
