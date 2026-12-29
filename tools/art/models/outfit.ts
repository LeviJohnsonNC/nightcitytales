import { webbing } from "./webbing";
import { arms } from "./arms";
import { add, mix, sub, cross, unit, mul, type V } from "@/features/play/people/frames";
import { bell, clamp, lerp, section, smooth, spow, Sculpt, type Joint, type Vertex } from "./mesh";

/** Coordinates follow the garment, in pixels on the front and rear
 * turnarounds until each panel is placed on the game's bind skeleton. */
export const height = (y: number) => 1.816 * (1007 - y);
const wide = 1.87;
const coatMap = [
  // row, matching leather row, furthest visible armpit, zip offsets
  [125, 8, 10, 77, 80],
  [155, 72, 112, 97, 102],
  [176, 128, 184, 98, 102],
  [189, 162, 257, 98, 98],
  [207, 214, 287, 95, 90],
  [240, 302, 266, 91, 81],
  [273, 386, 245, 91, 75],
  [300, 470, 233, 94, 78],
  [331, 571, 228, 99, 91],
  [367, 688, 227, 113, 109],
  [396, 767, 231, 124, 123],
  [418, 835, 242, 136, 139],
  [431, 856, 226, 137, 141],
];
const hideY = (y: number) => section(coatMap, y, 1);
const width = (x: number) => x * wide;
const torso = [
  // row   half-width  front  back
  [159, 39, 34, 58],
  [170, 62, 44, 66],
  [181, 94, 54, 69],
  [194, 120, 60, 72],
  [206, 124, 64, 76],
  [238, 110, 74, 78],
  [260, 107, 76, 77],
  [293, 103, 74, 77],
  [336, 98, 71, 75],
  [368, 96, 70, 73],
  [394, 93, 68, 71],
  [397, 95, 70, 73],
  [408, 96, 71, 74],
  [416, 95, 71, 74],
  [418, 94, 70, 72],
  [420, 87, 62, 68],
  [433, 87, 61, 67],
];
const hinge = (y: number): Joint => ["chest", "pelvis", smooth(263, 469, y)];
function seam(y: number, side: number) {
  return section(coatMap, y, side > 0 ? 3 : 4) / 2.5;
}
/** Rounded cross section with thicker rolled hide to either side of the opening. */
export function shell(x: number, y: number, front = true): Vertex & { joint: Joint } {
  const wx = section(torso, y, 1);
  const s = clamp(x / wx, -1, 1);
  const side = x < 0 ? -1 : 1;
  const face = Math.sqrt(Math.max(0, 1 - s * s));
  const w = seam(y, side);
  const gap = Math.abs(x) - w;
  let relief = 0;
  if (front) {
    relief =
      -10 * smooth(6, -6, gap) -
      13 * smooth(200, 161, y) * smooth(9, -4, gap) +
      2.1 * bell(gap - 1, 1.7) +
      1.9 * bell(y - 266, 22) * bell(Math.abs(x) - 66, 14) -
      1.8 * bell(x, 4) * smooth(182, 233, y) +
      1.3 * bell(y - 292 - x * 1.21, 15);
  } else {
    relief = 2.4 * bell(y - 221 - x * x * 0.0011, 6) + 1.7 * bell(y - 249 + x * 1.17, 16);
  }
  const ply =
    1.4 * Math.sin(x * 0.15 - y * 0.056) * bell(y - 366, 58) -
    1.45 * bell(y - 394, 1.28) -
    1.31 * bell(y - 372 + x * 0.064, 2.14);
  const depth = section(torso, y, front ? 2 : 3) * face ** 0.72 + (relief + ply) * face;
  const border = section(coatMap, y, 2);
  const nearSeam = seam(y, side);
  const dx = Math.abs(x) - nearSeam;
  const sampled =
    side *
    (nearSeam * 2.5 +
      dx * lerp(2.5, (border - nearSeam * 2.5) / Math.max(3, wx - nearSeam), smooth(0, 24, dx)));
  const clear = front && y < 252;
  const edge = nearSeam * 2.5;
  const px =
    clear && dx < 4
      ? side * Math.min(Math.abs(sampled), edge - 6 + smooth(-5, 4, dx) * 11)
      : sampled;
  const backY = Math.max(hideY(y), 78 + Math.abs(px) * 0.34);
  const frontY = Math.min(
    Math.max(hideY(y), 137 + Math.abs(px) * 0.138),
    Math.abs(x) < 46 ? 783 : 844,
  );
  // The lapels are separate folded surfaces. Where they lift off the
  // chest, project the black leather from the back of the jacket so
  // there isn't a second set of fasteners underneath.
  const lining = front
    ? smooth(-2, 4, dx) * (1 - smooth(218, 264, y)) * (1 - smooth(0.73, 0.95, Math.abs(s)))
    : 0;
  return {
    p: [width(x), 1.84 * (front ? depth : -depth) - 9, height(y)],
    joint: hinge(y),
    uv: [
      447 - px,
      frontY,
      front && face > 0.2 ? 1356 + 0.69 * px : 1329 + px,
      front && face > 0.2 ? 481 + 2.19 * (y - 163) : backY,
      Math.max(lining, smooth(0.09, -0.09, front ? face : -face)),
    ],
    occlusion:
      1 -
      0.14 * bell(gap + 2, 4) * Number(front) -
      0.16 * smooth(0.7, 0.98, Math.abs(s)) -
      0.17 * smooth(247, 175, y),
  };
}

function raisedCollar(m: Sculpt) {
  m.joint = "chest";
  // Knit undershirt follows the neck up inside the open jacket.
  m.ring("jacket", 58, 21, (a, t) => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const y = lerp(150 + 10 * c + 8 * c * c, 196 - 2 * c * c, t) + 2 * bell(t, 0.055);
    const edge = 2.7 * bell(t - 0.08, 0.043) - 7 * bell(t, 0.056);
    const r = 39 + 12 * t + 0.74 * Math.sin(9.4 * t) + edge;
    return {
      p: [s * r * wide, c * (82 + t * 18 + edge * 1.6 - 12 * bell(t - 1, 0.125)) - 19, height(y)],
      uv: [448 - 85 * s, 131 + 47 * t - 23 * s * s],
      occlusion: 0.71 + 0.27 * t,
    };
  });
  // A continuous crescent connects the two lapels behind the head.
  m.patch(
    "jacket",
    64,
    14,
    (u, t) => {
      const a = (u - 0.5) * 2.78,
        c = Math.cos(a),
        s = Math.sin(a);
      const r = lerp(68, 81, t);
      const y = lerp(125 + 21 * s * s, 186 + 14 * s * s, t);
      return {
        p: [width(s * r), -c * (127 + 13 * t) - 22, height(y)],
        uv: [1329 + s * (139 + 51 * t), lerp(26 + 66 * s * s, 165 + 49 * s * s, t)],
        occlusion: 0.86 + 0.14 * c,
      };
    },
    false,
    true,
  );
  m.patch("jacket", 58, 10, (u, t) => {
    const a = (u - 0.5) * 2.78,
      c = Math.cos(a),
      s = Math.sin(a);
    const r = lerp(68, 81, t) - 2.3;
    return {
      p: [
        width(s * r),
        -c * (123 + 13 * t) - 20,
        height(lerp(125 + 21 * s * s, 186 + 14 * s * s, t)),
      ],
      uv: [446 + 105 * s, 22 + 33 * t + 7 * s * s],
      occlusion: 1 - 0.58 * t,
    };
  });
  m.tube(
    "lining",
    8,
    48,
    (t) => {
      const a = (t - 0.5) * 2.78,
        c = Math.cos(a),
        s = Math.sin(a);
      return [width(67 * s), -125 * c - 21, height(125 + 21 * s * s)];
    },
    2.9,
  );
  for (const side of [-1, 1]) {
    // Boundary, throat edge and lifted outer corner of the folded collar.
    const field =
      side > 0
        ? [
            [132, 33, 38, -16, -23],
            [142, 35, 59, 14, -22],
            [161, 41, 76, 66, 14],
            [176, 43, 90, 88, 57],
            [190, 43, 66, 92, 86],
            [203, 43, 81, 96, 77],
            [208, 43, 81, 97, 78],
            [224, 43, 63, 103, 95],
            [241, 39, 49, 113, 110],
            [260, 36.4, 36.8, 119, 118],
          ]
        : [
            [132, 38, 44, -12, -21],
            [142, 38, 59, 14, -22],
            [162, 42, 74, 66, 14],
            [182, 44, 89, 88, 60],
            [189, 42, 81, 91, 82],
            [206, 39, 99, 101, 81],
            [214, 37, 101, 110, 89],
            [226, 34, 68, 118, 107],
            [239, 32, 49, 122, 114],
            [257, 30, 30.4, 124, 124],
          ];
    const lo = 132,
      hi = side > 0 ? 260 : 257;
    const bone = (u: number, y: number): Vertex => {
      const inner = section(field, y, 1),
        outer = section(field, y, 2, 0.25);
      const x = lerp(inner, outer, u) * side;
      const base = shell(x, Math.max(159, y)).p;
      const d = lerp(section(field, y, 3), section(field, y, 4), u);
      const depth =
        lerp(d, Math.max(base[1] + 5, d), smooth(178, 216, y)) +
        Math.sin(u * Math.PI) * 8 +
        6 * bell(y - 189, 4) * u;
      const pin = 1.1 * bell(u - 0.807, 0.16) * (bell(y - 176, 4.1) + bell(y - 208, 3.8));
      const p: V = [width(x), lerp(depth + pin, base[1] + 0.9, smooth(hi - 23, hi, y)), height(y)];
      const source =
        side > 0
          ? [
              [35, 356, 341],
              [73, 349, 296],
              [126, 347, 243],
              [163, 349, 304],
              [214, 352, 238],
              [258, 354, 311],
              [301, 355, 340],
              [354, 357, 351],
            ]
          : [
              [35, 541, 550],
              [72, 545, 592],
              [126, 550, 642],
              [164, 547, 590],
              [220, 537, 665],
              [259, 528, 592],
              [302, 522, 543],
              [354, 519, 524],
            ];
      const r = clamp(hideY(y), 35, 354);
      const texX = lerp(section(source, r, 1, 0.12), section(source, r, 2, 0.23), u);
      // Project flat grain below the metal snaps, including at oblique angles.
      const studs =
        side > 0
          ? [
              [265, 125],
              [262, 213],
            ]
          : [
              [631, 127],
              [643, 220],
            ];
      const zone = studs.some(([cx, cy]) => Math.hypot((texX - cx!) * 0.78, r - cy!) < 17);
      const grain = smooth(73, 23, r);
      return {
        p,
        uv: [texX, r, 341 - u * 34, 78 + 29 * Math.sin(r * 0.068) * 0.48 + 7 * u, zone ? 1 : grain],
        occlusion: 0.94 - 0.3 * smooth(167, 134, y) - 0.16 * bell(y - 190, 2.7),
      };
    };
    m.patch("jacket", 16, 43, (u, t) => bone(u, lerp(lo, hi, t)), false, side < 0);
    for (const edge of [0, 1])
      m.tube(
        "lining",
        6,
        46,
        (t) => bone(edge, lerp(lo, hi, t)).p,
        (t) => 1.35 * smooth(1.025, 0.93, t),
      );
    for (const [u, y] of side > 0
      ? ([
          [0.805, 175],
          [0.791, 207],
        ] as const)
      : ([
          [0.805, 179],
          [0.815, 212],
        ] as const)) {
      const anchor = bone(u, y).p;
      // The snaps stay round on the sloping leather.
      const across = mul(unit(sub(bone(u + 0.015, y).p, bone(u - 0.015, y).p)), side);
      const normal = unit(cross(across, sub(bone(u, y + 1).p, bone(u, y - 1).p)));
      const up = cross(across, normal);
      m.ring(
        "nickel",
        15,
        6,
        (a, t) => {
          const edge = Math.sin(t * Math.PI * 0.74 + 0.014);
          const r = 6.35 * edge;
          const x = r * Math.sin(a),
            z = r * Math.cos(a);
          const cap = 3.28 * Math.cos(t * Math.PI * 0.74) + 1.28;
          return {
            p: add(anchor, add(add(mul(across, x), mul(up, z)), mul(normal, cap))),
            occlusion: 0.87 - 0.61 * smooth(0.47, 0.8, t),
          };
        },
        true,
      );
    }
    // Fold back to the standing collar at the shoulder, including the
    // underside seen from the elevated apartment camera.
    const join = (u: number, t: number) => {
      const a = side * 1.39,
        c = Math.cos(a),
        s = Math.sin(a);
      const back: V = [
        width(s * lerp(68, 81, t)),
        -c * (127 + 13 * t) - 22,
        height(lerp(125 + 21 * s * s, 186 + 14 * s * s, t)),
      ];
      const end = bone(1, lerp(132, 182, t)).p;
      return add(mix(back, end, u), [
        side * 2.5 * Math.sin(u * Math.PI),
        0,
        1.5 * Math.sin(u * Math.PI),
      ]);
    };
    m.patch(
      "jacket",
      12,
      15,
      (u, t) => ({
        p: join(u, t),
        uv: [447 - side * (119 - 14 * u), 78 + 43 * t + 2 * (1 - u)],
        occlusion: 0.72,
      }),
      false,
      side > 0,
    );
    m.tube("lining", 7, 12, (t) => join(t, 0), 2.5);
    m.patch(
      "rubber",
      9,
      21,
      (u, t) => {
        const y = lerp(178, hi, t);
        const x = section(field, y, 2, 0.25) * side;
        const back = shell(0.89 * x, Math.max(181, y)).p;
        return { p: mix(bone(1, y).p, back, u) };
      },
      false,
      side > 0,
    );
    m.patch(
      "lining",
      9,
      35,
      (u, t) => {
        const y = lerp(132, hi, t),
          inner = bone(0, y).p;
        const root = shell(1.11 * section(field, y, 1) * side, Math.max(165, y)).p;
        return {
          p: mix(inner, add(root, [0, -29, -7]), u),
          occlusion: 0.23 + 0.31 * (1 - u),
        };
      },
      false,
      side < 0,
    );
    const crease = 190;
    m.tube("lining", 6, 16, (t) => bone(t, crease - 3 * t).p, 0.86);
  }
}
function front(m: Sculpt) {
  for (const side of [1, -1]) {
    const edge = (t: number) => {
      const y = lerp(235, 417, t);
      return shell(side * (seam(y, side) + 1), y);
    };
    m.tube(
      "frame",
      6,
      45,
      (t) => edge(t).p,
      2.05,
      (t) => ({ joint: edge(t).joint }),
    );
    m.tube(
      "lining",
      6,
      32,
      (t) => add(edge(t).p, [side * 4.15, 0.9, 0]),
      2.08,
      (t) => ({ joint: edge(t).joint }),
    );
    for (let i = 0; i < 38; i++) {
      const { p, joint } = edge(i / 38);
      m.stud("frame", add(p, [0, 1.1, 0]), [2.3, 1.4, 1.6], { joint: joint! }, 6);
    }
  }
  // The strap keeper lies on the webbing under the left lapel.
  const web = (u: number, t: number): Vertex => {
    const row = lerp(208, 511, t),
      px = lerp(550, 345, t) + (u - 0.5) * 78;
    const y = section(
        coatMap.map(([r, p]) => [p!, r!]),
        row,
        1,
      ),
      x = (447 - px) / 2.5;
    const q = shell(x, y),
      d = smooth(-4, 2, Math.abs(x) - seam(y, Math.sign(x)));
    return {
      ...q,
      p: add(q.p, [0, 3.75 - 12 * d + 2.6 * Math.sin(u * Math.PI), 0]),
      uv: [px, row],
    };
  };
  m.patch("jacket", 9, 39, web, false, true);
  const keeper = (u: number, t: number) =>
    add(web(u, 0.403 + 0.211 * t + 0.16 * (u - 0.5)).p, [0, 3, 0]);
  for (const t of [0, 1]) m.tube("frame", 7, 9, (u) => keeper(u, t), 2.08);
  for (const u of [0.075, 0.925]) m.tube("frame", 7, 9, (t) => keeper(u, t), 2.18);
}
function belt(m: Sculpt) {
  m.joint = "pelvis";
  m.ring("jacket", 72, 12, (a, t) => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const y = lerp(414, 450, t);
    const r = 1 - 0.043 * (bell(t, 0.07) + bell(t - 1, 0.07));
    return {
      p: [s * 168 * r, spow(c, 0.73) * 126 * r - 5, height(y)],
      uv: [
        448 - s * 211,
        lerp(807, 864, t),
        1329 + s * 198,
        lerp(835, 869, t),
        smooth(0.08, -0.08, c),
      ],
      occlusion: 0.89,
    };
  });
  const frame = (t: number): V => {
    const a = t * 2 * Math.PI;
    return [spow(Math.sin(a), 0.26) * 31, 124, height(433) + spow(Math.cos(a), 0.26) * 26];
  };
  m.tube("frame", 10, 56, frame, 4.5);
  m.tube(
    "bright",
    6,
    44,
    (t) => add(frame(t), [0, 3.54, 0]),
    1.53,
    () => ({ uv: [920, 289] }),
  );
  m.tube("frame", 8, 5, (t) => [lerp(31, 1, t), 128, height(433)], 2.75);
  for (const s of [1, -1])
    m.patch(
      "hide",
      6,
      10,
      (u, t) => {
        const x = 48 + 14 * u,
          y = lerp(415, 452, t),
          c = Math.sqrt(1 - (x / 91) ** 2);
        return {
          p: [s * width(x), c * 131 - 2 + Math.sin(Math.PI * t) * 6, height(y)],
          uv: [303 - s * x, y],
        };
      },
      false,
      s < 0,
    );
}
export function outfit(m: Sculpt) {
  m.part = "rider";
  m.joint = "chest";
  m.ring("jacket", 120, 80, (a, t) => {
    const y = lerp(159, 429, 0.63 * t + 0.37 * t * t);
    return shell(section(torso, y, 1) * Math.sin(a), y, Math.cos(a) > 0);
  });
  raisedCollar(m);
  front(m);
  m.part = "belt";
  belt(m);
  arms(m);
  webbing(m, "hide", (a, d, h) => {
    const row = (d - 1503) / 1.816 + 1007;
    const v = shell(Math.sin(a) * section(torso, row, 1), row, Math.cos(a) > 0);
    return { ...v, p: [v.p[0] + Math.sin(a) * h, v.p[1] + Math.cos(a) * (h + 6), v.p[2]] };
  });
}
