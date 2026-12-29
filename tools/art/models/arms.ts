import { REST, bonesOf, type Bone } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { add, sub, mul, mix, unit, cross, type Frame, type V } from "@/features/play/people/frames";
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
export function armSpace(f: Frame, side: Side, twist: number): Point {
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
export function leatherSleeve(side: Side, upper: Bone, fore: Bone) {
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
  return shell;
}
function coatSleeve(m: Sculpt, side: Side, upper: Bone, fore: Bone) {
  const shell = leatherSleeve(side, upper, fore);
  m.ring("jacket", 40, 74, (n, t) => shell(n, lerp(-61, 354, t)), side < 0);
  // The shoulder piece is cut from its own quilted swatch. Keep the
  // padding and the small welt attached to the upper arm as it lifts.
  const panel = (u: number, t: number): Vertex => {
    const angle = lerp(-0.46, 3.32, u);
    const curve = Math.sin(u * Math.PI);
    const span = lerp(-43 - 10 * curve, 48 + 24 * curve, t);
    const hem = Math.min(1, curve * 7, Math.sin(Math.PI * t) * 7);
    const ridge = 1.35 * Math.cos(10 * Math.PI * u - 1.6 * t);
    const patch = shell(angle, span, 1.75 + hem * (3.6 + ridge));
    return { ...patch, uv: [lerp(119, 724, u), lerp(395, 882, t)], occlusion: 0.91 + 0.09 * hem };
  };
  m.patch("panel", 42, 19, panel, false, side < 0);
  m.tube(
    "rubber",
    7,
    46,
    (t) => panel(t, 1).p,
    1.58,
    () => ({ joint: upper }),
  );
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
// Coordinates along the dorsal and palm views, from the elbow to the wrist.
// Each horizontal section stops just short of the projected silhouette.
const foreShape = [
  // mm, rx, rz, row, skin outer centre / extent, inner centre / extent, metal equivalents
  [16, 43, 46, 48, 182, 73, 578, 71, 960, 73, 1332, 77],
  [54, 49, 56, 119, 185, 82, 581, 88, 960, 88, 1332, 89],
  [80, 51, 57, 160, 184, 91, 582, 94, 960, 92, 1332, 91],
  [113, 47, 53, 220, 182, 91, 582, 95, 962, 88, 1332, 87],
  [157, 41, 46, 305, 177, 74, 582, 78, 962, 74, 1332, 73],
  [194, 34, 39, 371, 176, 62, 581, 67, 960, 60, 1332, 64],
  [232, 28, 34, 439, 177, 56, 579, 60, 958, 54, 1330, 55],
  [255, 26, 32, 486, 178, 59, 576, 61, 958, 57, 1330, 55],
  [276, 25, 34, 530, 182, 62, 575, 63, 958, 55, 1330, 55],
];
function lower(m: Sculpt, side: Side, fore: Bone, hand: Bone, chrome: boolean) {
  m.joint = fore;
  const space = armSpace(pose[fore], side, 0.42);
  const surface = (a: number, d: number, lift = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const panel = chrome ? 1.42 * Math.cos(a * 5 + d * 0.002) - 1.15 * bell(d - 232, 3) : 0;
    const x = s * (section(foreShape, d, 1) + panel + lift);
    const z = c * (section(foreShape, d, 2) + panel + lift);
    const y = section(foreShape, d, 3);
    const col = chrome ? 8 : 4;
    const across = side * c;
    const ux = section(foreShape, d, col) + section(foreShape, d, col + 1) * across;
    const bx = section(foreShape, d, col + 2) - section(foreShape, d, col + 3) * across;
    const uv: Tex = [ux, y, bx, y, smooth(0.33, -0.39, s)];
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
    (a, t) => surface(a, lerp(19, chrome ? 243 : 264, t)),
    side < 0,
  );
  if (!chrome) {
    m.part = "wrist" + (side > 0 ? "R" : "L");
    // A narrow double leather band bridges the separate hand and forearm
    // projections. Follow both bones through the bend at the rifle grip.
    const wrap = (a: number, t: number) => {
      const d = lerp(229, 269, t);
      const lift =
        6.4 +
        1.8 * Math.sin(t * Math.PI) -
        2.4 * bell(t - 0.37, 0.055) -
        7 * bell(t, 0.063) -
        6.5 * bell(1 - t, 0.064);
      const anchor = surface(a, d, lift);
      return { ...anchor, uv: [427 + Math.sin(a * 3) * 28, 227 + 68 * t] as Tex };
    };
    m.ring("jacket", 32, 18, wrap);
    for (const t of [0.13, 0.41, 0.89])
      m.tube(
        t === 0.41 ? "frame" : "ink",
        5,
        32,
        (u) => wrap(u * TAU, t).p,
        1.45,
        (u) => ({ joint: wrap(u * TAU, t).joint! }),
      );
    for (const a of [0.88, 1.6, 2.32]) {
      const { p, joint } = wrap(a, 0.65);
      m.stud("brass", p, [3.24, 3.24, 3.24], { joint: joint! }, 8);
    }
    return;
  }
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
function fingers(m: Sculpt, side: Side, hand: Bone, metal: boolean, gloves = false) {
  m.joint = hand;
  const matte = metal ? "frame" : "skin";
  const layer = metal ? "alloy" : gloves ? "glove" : "skin";
  const p = armSpace(pose[hand], side, 0.39);
  const palm = [
    // mm, width, depth, UV row and the two sides of the hand.
    [-31, 0.58, 0.74, 438, 175, 22, 577, 25, 960, 22, 1331, 24],
    [-24, 16, 22, 451, 176, 42, 577, 44, 960, 42, 1331, 44],
    [-16, 22, 28, 466, 177, 56, 577, 60, 961, 55, 1331, 54],
    [1, 26.6, 32, 493, 178, 60, 575, 61, 957, 57, 1331, 51],
    [22, 26, 38, 545, 181, 63, 576, 68, 958, 56, 1333, 58],
    [42, 24, 44, 598, 188, 86, 568, 91, 957, 72, 1332, 75],
    [61, 21, 43, 651, 180, 84, 562, 80, 959, 81, 1331, 80],
    [78, 19, 41, 691, 180, 82, 568, 82, 963, 82, 1332, 81],
    [87, 14, 38, 709, 179, 82, 567, 82, 965, 81, 1334, 81],
    [92, 2, 30, 716, 181, 78, 565, 77, 963, 75, 1333, 76],
  ];
  const skin = !metal && !gloves;
  // The palm ends on a loop just behind the knuckles. Divide each
  // side into four finger widths and a half width at either end. The
  // shorter sides of two neighbouring finger loops touch each other.
  // Keep these counts integral after the room mesh reduction.
  const digitSides = m.room ? 20 : 16; // 8 or 16
  const knuckle = [
    [0, 0, 42.7],
    [0.1, 14.4, 38.7],
    [0.2, 18.7, 30.9],
    [0.3, 19.9, 20.6],
    [0.4, 21.7, 10.3],
    [0.5, 20.7, 0],
  ];
  const sectionAt = (a: number, y: number): V => {
    const c = spow(Math.cos(a), 0.72),
      s = spow(Math.sin(a), 0.81);
    const z = c * section(palm, y, 2);
    const tendons =
      (1.7 * Math.cos(z * 0.303) * bell(y - 56, 24) + 1.1 * bell(y - 73, 8)) * smooth(0, 1, s);
    const x = s * section(palm, y, 1) + tendons;
    if (!skin) return [x, y, z];
    const k = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI;
    const w = Math.min(k, 1 - k);
    const f = smooth(34, 63, y);
    const across = section(knuckle, w, 2) * (k > 0.5 ? -1 : 1);
    const thick = section(knuckle, w, 1) * Math.sign(s);
    return [lerp(x, thick, f), y, lerp(z, across, f)];
  };
  const palmPoint = (a: number, y: number): Vertex => {
    const [x, , z] = sectionAt(a, y);
    const c = z / section(palm, y, 2);
    const s = spow(Math.sin(a), 0.81);
    const col = metal ? 8 : 4;
    const row = section(palm, y, 3);
    const outer = section(palm, y, col) + section(palm, y, col + 1) * c * side;
    const inside = section(palm, y, col + 2) - section(palm, y, col + 3) * c * side;
    const point: Vertex = {
      p: p(x, y, z),
      joint: [side > 0 ? "foreR" : "foreL", hand, smooth(-37, 9, y)],
      uv: [outer, row, inside, row + (17 * (y + 31)) / 123, smooth(0.39, -0.28, s)],
      occlusion: 0.99 - 0.21 * smooth(-0.25, -0.87, s),
    };
    if (skin && y === 63) {
      const tangent = sub(p(...sectionAt(a + 0.001, y)), p(...sectionAt(a - 0.001, y)));
      point.normal = mul(unit(cross(tangent, pose[hand].y)), side);
    }
    return point;
  };
  m.ring(
    layer,
    skin ? digitSides * 2.5 : 24,
    skin ? 17 : 21,
    (a, t) => palmPoint(a, lerp(-31, skin ? 63 : 92, t)),
    side < 0,
  );
  // Unroll half a loop onto the back of the hand, the opposite half
  // onto the palm. The outer two fingers turn around its curved edges.
  const root = (index: number, a: number) => {
    const sector = (4 * Math.abs(a)) / Math.PI;
    const across = clamp(sector, index ? 1 : 0, index < 3 ? 3 : 4);
    const angle = ((a < 0 ? -1 : 1) * (2 * index + across) * Math.PI) / 10;
    const [x, , z] = sectionAt(angle, 63);
    const web = 1 - Math.abs(across - sector);
    return { angle, web, x: x * web, z };
  };
  if (gloves) {
    for (const d of [-30, -10, 10, 30]) {
      m.stud("rubber", p(18, 65, d), [8.7, 15.7, 11.8], {}, 10);
      m.tube("frame", 5, 5, (t) => p(24.2, 26 + t * 23, d * 0.94), 2.41);
    }
    m.ring(
      "rubber",
      21,
      5,
      (a, t) => ({ p: p(32 * Math.sin(a), -12 + t * 27, 37.5 * Math.cos(a)) }),
      side < 0,
    );
    m.tube("trim", 5, 5, (t) => p(31, 4, -14 + 28 * t), 2.46);
  }
  // Oppose the thumb across the index finger when bare-knuckle fighting.
  // Turn each circumference as well as its centre, to keep a round pad.
  const thumb = (t: number, curled = false): V => {
    if (!curled)
      return [-4 - 26 * Math.sin(1.65 * t) * t, 16 + 83 * t, 14 + 41 * Math.sin(t * 1.86)];
    const path = [
      [0, -4, 16, 14],
      [0.22, -15, 33, 32],
      [0.42, -30, 51, 43],
      [0.59, -43, 66, 45],
      [0.76, -52, 79, 34],
      [1, -53, 88, 12],
    ];
    return [section(path, t, 1), section(path, t, 2), section(path, t, 3)];
  };
  const pad = (t: number, a: number, curled: boolean, lift = 0) => {
    const dir = unit(
      sub(thumb(Math.min(1, t + 0.001), curled), thumb(Math.max(0, t - 0.001), curled)),
    );
    const x = unit(cross(dir, [0, 0, 1])),
      z = cross(x, dir);
    const r =
      (19.8 - 10.3 * t + 1.2 * bell(t - 0.7, 0.09)) *
        (skin ? Math.sqrt(1 - 0.9999 * smooth(0.899, 1, t)) : 1 - 0.991 * smooth(0.916, 1, t)) +
      lift;
    return p(...add(thumb(t, curled), add(mul(x, Math.sin(a) * r), mul(z, Math.cos(a) * r))));
  };
  // The source nail lies on the end of the flattened hand map. A
  // round finger tapers there, smearing that little highlight across
  // the pad. Wrap it on the back of the last phalanx instead.
  const bare = skin && !m.room;
  const nail = (axis: number, surface: (t: number, a: number, lift: number) => Vertex) => {
    if (!bare) return;
    m.patch(
      "nail",
      7,
      6,
      (u, v) => {
        const x = 2 * u - 1;
        const t = lerp(0.779 + 0.033 * x * x, 0.931 - 0.018 * x ** 4, v);
        const a = axis + 0.67 * x * (0.91 + 0.09 * Math.sin(v * Math.PI));
        const lift = 0.42 + 0.22 * (1 - x * x) + 0.18 * v;
        return { ...surface(t, a, lift), uv: [100 * u, 100 * v, 248 + x * 8, 907 + 14 * v, 0] };
      },
      false,
      side < 0,
    );
  };
  const thumbPoint = (t: number, a: number, lift = 0): Vertex => {
    const start = pad(t, a, false, lift);
    return {
      p: start,
      flex: [11, ...sub(pad(t, a, true, lift), start)],
      curl: [t * 40, 0],
    };
  };
  nail(0.52, thumbPoint);
  m.ring(
    layer,
    skin ? 16 : 13,
    skin ? 24 : 18,
    (a, t) => {
      return {
        ...thumbPoint(t, a),
        uv: metal
          ? [881 - 81 * t + Math.cos(a) * 9, 579 + t * 180]
          : [246 + (bare ? 63 : 72) * t + Math.cos(a) * 6, 579 + t * (bare ? 151 : 187)],
        occlusion: 0.96 - (metal || gloves ? 0.21 : 0.107) * bell(t - 0.44, 0.048),
      };
    },
    side < 0,
  );
  if (metal) {
    for (const [t, r, material] of [
      [0.39, 15.6, "frame"],
      [0.74, 12.6, "rubber"],
    ] as const) {
      const pos = p(...thumb(t));
      m.stud(material, pos, [r, r, r], {
        flex: [11, ...sub(p(...thumb(t, true)), pos)],
        curl: [t * 40, 0],
      });
    }
    m.tube("glow", 7, 4, (t) => p(27.2, 28 + t * 18, 0), 1.28);
  }
  for (let i = 0; i < 4; i++) {
    const shift = (1.5 - i) * 20.6;
    const digit = (
      metal
        ? [
            [896, 879, 1298, 938],
            [944, 939, 1347, 964],
            [993, 991, 1401, 941],
            [1035, 1037, 1249, 884],
          ]
        : [
            [244, 250, 492, 930],
            [196, 199, 552, 959],
            [149, 147, 604, 936],
            [108, 100, 653, 874],
          ]
    )[i]!;
    const reach = [-1, 4, -3, -16][i]!;
    const joint = (state: "grip" | "extend" | "fist", t: number, a: number, lift = 0): V => {
      const open = state === "extend";
      const rows =
        state === "fist"
          ? [
              [0, 2, 63, 0],
              [0.2, 3, 83, 0.24],
              [0.32, -1, 96, 0.72],
              [0.44, -14, 103, 1.42],
              [0.57, -28, 101, 1.99],
              [0.7, -39, 91, 2.83],
              [0.84, -38, 76, 3.6],
              [1, -26, 65, 4.29],
            ]
          : open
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
      const pad =
        metal || gloves
          ? 0
          : 1.32 * bell(t - 0.233, 0.112) +
            0.83 * bell(t - 0.56, 0.081) +
            0.54 * bell(t - 0.817, 0.11) +
            0.48;
      const r =
        (11.8 +
          pad -
          2.68 * t -
          0.55 * i +
          0.62 * bell(t - 0.53, 0.079) +
          0.52 * bell(t - 0.77, 0.065)) *
          (1 - 0.991 * smooth(0.907, 1, t)) +
        lift;
      const h = r * Math.sin(a);
      const rounded: V = [
        section(rows, t, 1) + Math.cos(bend) * h,
        section(rows, t, 2) + Math.sin(bend) * h + reach * t * (open ? 1 : 0.34),
        shift * (1 + (open ? 0.12 : 0.022) * t) + r * Math.cos(a),
      ];
      if (!skin || t >= 0.358) return rounded;
      const join = root(i, a);
      // Keep the web closed until the finger has cleared the palm.
      const f = smooth(0.036, 0.358, t);
      return [lerp(join.x, rounded[0], f), rounded[1], lerp(join.z, rounded[2], f)];
    };
    const fingerPoint = (t: number, a: number, lift = 0): Vertex => {
      const grip = joint("grip", t, a, lift);
      const fully = p(...grip);
      // Hand-plane travel of the bone centre and signed distance
      // around the shaft. The shader rotates that distance as it
      // straightens a knuckle. Preserve the packed 32-byte stride.
      const center = joint("grip", t, 0);
      const [du, dv] = sub(joint("extend", t, 0), center);
      const h = Math.sign(Math.sin(a)) * Math.hypot(grip[0] - center[0], grip[1] - center[1]);
      const [dx, dy] = sub(joint("fist", t, a, lift), grip);
      const k = (side > 0 ? 0 : 4) + i;
      return { p: fully, joint: [hand, hand, t], flex: [k, du, dv, h], curl: [dx, dy] };
    };
    nail(Math.PI * 0.5, fingerPoint);
    const segment = (metalBand: boolean, from: number, to: number, n: number) => {
      m.ring(
        metalBand ? matte : layer,
        skin ? digitSides : 10,
        n,
        (a, u) => {
          const t = lerp(from, to, u);
          const row = lerp(metal ? 667 : 635, digit[3]! - (bare ? 32 : 0), t);
          const spread =
            (i === 3 ? 10.4 : 13.3) * Math.cos(a) * (1 - 0.75 * smooth(0.92, 1, t)) * side;
          const texture: Tex = [
            lerp(digit[0]!, digit[1]!, t) + spread,
            row,
            digit[2]! - spread,
            lerp(706, digit[3]!, t),
            smooth(0.38, -0.38, Math.sin(a)),
          ];
          const point = fingerPoint(t, a);
          point.uv = texture;
          point.occlusion = 0.96 - 0.13 * bell(t - 0.44, 0.059) - 0.13 * bell(t - 0.77, 0.065);
          if (skin && t < 0.32) {
            const join = root(i, a);
            const palm = palmPoint(join.angle, 63);
            const f = smooth(0, 0.32, t);
            if (t === 0 && join.web > 0.99 && palm.normal) point.normal = palm.normal;
            const channel = (k: number) => lerp(palm.uv![k]!, texture[k]!, f);
            point.uv = [channel(0), channel(1), channel(2), channel(3), channel(4)];
            point.occlusion = lerp(palm.occlusion! * (0.55 + 0.45 * join.web), point.occlusion, f);
          }
          return point;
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
    } else segment(false, 0, 1, 21);
  }
}
export function arms(m: Sculpt) {
  m.part = "sleeves";
  for (const side of [-1, 1] as const)
    coatSleeve(m, side, side > 0 ? "armR" : "armL", side > 0 ? "foreR" : "foreL");
  for (const side of [-1, 1] as const) {
    const [fore, hand] = side > 0 ? (["foreR", "handR"] as const) : (["foreL", "handL"] as const);
    for (const metal of [false, true]) {
      m.part = (metal ? "metal" : "fore") + (side > 0 ? "R" : "L");
      lower(m, side, fore, hand, metal);
      m.part = (metal ? "alloyHand" : "hand") + (side > 0 ? "R" : "L");
      fingers(m, side, hand, metal);
    }
    const at = armSpace(pose[fore], side, 0.42);
    const id = side === 1 ? "R" : "L";
    m.part = "glove" + id;
    fingers(m, side, hand, false, true);
    m.joint = fore;
    m.part = "seal" + id;
    // The socket rounds over where bare metal meets the upper sleeve.
    const cap = (a: number, t: number, extra = 0): Vertex => {
      const r = lerp(65, 54, t) + 3.42 * Math.sin(t * Math.PI) + extra;
      return {
        p: at(Math.sin(a) * r, lerp(12, 81, t), Math.cos(a) * (r + 4)),
        uv: [956 + 64 * Math.cos(a), 83 + 42 * t],
        joint: [side === 1 ? "armR" : "armL", fore, 0.77 + 0.23 * t],
      };
    };
    m.ring("frame", 30, 11, cap, side < 0);
    for (const t of [0.67, 0.85]) {
      m.tube(
        t === 0.67 ? "alloy" : "glow",
        7,
        32,
        (u) => cap(u * TAU, t, 1).p,
        t === 0.67 ? 4.13 : 1.57,
        (u) => ({ joint: cap(u * TAU, t).joint, uv: [929, 274] }),
      );
    }
    m.part = "reader" + id;
    m.stud("frame", at(52, 126, 0), [19, 33, 31]);
    m.patch(
      "ink",
      11,
      15,
      (u, t) => ({ p: at(72 - 5 * t, 79 + 91 * t, (u - 0.5) * 46) }),
      false,
      side < 0,
    );
    for (let i = 0; i < 4; i++)
      m.tube("glow", 6, 6, (t) => at(74 - i * 1.19, 93 + i * 14, -11 + 18 * t - i * 2.1), 1.73);
  }
}
