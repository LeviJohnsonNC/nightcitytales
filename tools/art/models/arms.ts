import { REST, bonesOf, type Bone } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { add, mul, mix, type Frame, type V } from "@/features/play/people/frames";
import { type Vertex, type Tex, Sculpt, lerp, smooth, bell, section, TAU } from "./mesh";
import { fingers } from "./fingers";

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
    // The extensors run obliquely from the outer elbow into narrow
    // tendons at the wrist. Keep the steel housing on its machined profile.
    const diagonal = c - 0.63 + 0.0042 * (d - 51);
    const extensor =
      (5.2 * bell(diagonal, 0.324) - 1.42 * bell(diagonal + 0.402, 0.122)) * bell(d - 116, 66);
    const radius =
      3.1 * bell(c - 0.71, 0.37) * bell(d - 78, 48) -
      2.46 * bell(c + 0.09, 0.61) * bell(d - 29, 17);
    const tendon =
      (2.85 * bell(c - 0.19, 0.134) + 1.94 * bell(c + 0.285, 0.18) - 0.95 * bell(c + 0.044, 0.11)) *
      bell(d - 211, 39);
    const fold = -3.4 * bell(d - 44 + 9 * c, 6.3) * bell(c - 0.4, 0.574);
    const muscle =
      s > 0 ? extensor + tendon : fold + 4.2 * bell(c + 0.16, 0.536) * bell(d - 96, 53);
    const relief = chrome ? panel : radius + muscle * smooth(0.012, 0.644, Math.abs(s));
    const x = s * (section(foreShape, d, 1) + relief + lift);
    const z = c * (section(foreShape, d, 2) + 0.81 * relief + lift);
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
    chrome ? 32 : 44,
    chrome ? 30 : 39,
    (a, t) => surface(a, lerp(19, chrome ? 243 : 264, t)),
    side < 0,
  );
  if (!chrome) {
    m.part = "wrist" + (side > 0 ? "R" : "L");
    // A narrow double leather band bridges the separate hand and forearm
    // projections. Follow both bones through the bend at the rifle grip.
    const wrap = (a: number, t: number, edge = 0) => {
      const d = lerp(229, 269, t);
      const lift =
        6.4 +
        1.8 * Math.sin(t * Math.PI) -
        2.4 * bell(t - 0.37, 0.055) -
        7 * bell(t, 0.063) -
        6.5 * bell(1 - t, 0.064);
      const anchor = surface(a, d, lift + edge);
      return { ...anchor, uv: [427 + Math.sin(a * 3) * 28, 227 + 68 * t] as Tex };
    };
    m.ring("jacket", 32, 18, wrap, side < 0);
    // Dark turned edges and a stitched keeper follow the wrist bend
    // instead of exposing a bright slice of the sleeve atlas at the rim.
    for (const low of [false, true]) {
      m.ring(
        "belting",
        36,
        5,
        (a, t) => {
          const q = low ? 0.129 * t : 1 - 0.128 * t;
          const edge = wrap(a, q, 1.22);
          return { ...edge, uv: [a * 37, t * 7, 7, 53, 0.54] };
        },
        low ? side < 0 : side > 0,
      );
    }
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
export function arms(m: Sculpt) {
  m.part = "sleeves";
  for (const side of [-1, 1] as const)
    coatSleeve(m, side, side > 0 ? "armR" : "armL", side > 0 ? "foreR" : "foreL");
  for (const side of [-1, 1] as const) {
    const [fore, hand] = side > 0 ? (["foreR", "handR"] as const) : (["foreL", "handL"] as const);
    const palm = armSpace(pose[hand], side, 0.39);
    for (const metal of [false, true]) {
      m.part = (metal ? "metal" : "fore") + (side > 0 ? "R" : "L");
      lower(m, side, fore, hand, metal);
      m.part = (metal ? "alloyHand" : "hand") + (side > 0 ? "R" : "L");
      fingers(m, side, hand, palm, pose[hand].y, metal);
    }
    const at = armSpace(pose[fore], side, 0.42);
    const id = side === 1 ? "R" : "L";
    m.part = "glove" + id;
    fingers(m, side, hand, palm, pose[hand].y, false, true);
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
