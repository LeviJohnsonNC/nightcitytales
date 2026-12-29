import { facialPlanes } from "./facialPlanes";
import { mouth } from "./lips";
import { EAR_FLEX } from "@/features/likeness/models/format";
import { add, mix, sub, mul, unit, cross, type V } from "@/features/play/people/frames";
import {
  bell,
  clamp,
  smooth,
  lerp,
  section,
  TAU,
  noise,
  Sculpt,
  type Sections,
  type Tex,
  type Vertex,
} from "./mesh";

/** Values are measured on the two views of the same head. Widths are half
 * widths about the middle of the front view. The depth columns are on the
 * horizontal axis of the profile, pointing towards the back of the skull.
 *          row  wide  face   turn  back  bridge  nose half width */
const skull = [
  [9, 2, 1360, 1363, 1365, 0, 32],
  [16, 69, 1267, 1355, 1446, 0, 32],
  [32, 128, 1192, 1340, 1518, 0, 32],
  [56, 173, 1140, 1337, 1562, 0, 32],
  [90, 207, 1091, 1340, 1612, 0, 32],
  [135, 231, 1060, 1347, 1664, 0, 32],
  [170, 237, 1070, 1360, 1683, 0, 32],
  [194, 234, 1096, 1365, 1693, 0, 32],
  [215, 229, 1108, 1374, 1696, 0, 32],
  [257, 229, 1090, 1388, 1703, 0, 32],
  [303, 224, 1071, 1392, 1705, 0, 31],
  [340, 220, 1060, 1395, 1698, 0, 31],
  [361, 216, 1058, 1395, 1690, 0, 29],
  [381, 214, 1074, 1396, 1681, 12, 25],
  [401, 214, 1084, 1397, 1669, 23, 27],
  [432, 218, 1086, 1396, 1656, 43, 29],
  [460, 217, 1083, 1394, 1644, 57, 33],
  [490, 211, 1076, 1392, 1625, 72, 36],
  [510, 204, 1073, 1394, 1612, 77, 39],
  [525, 202, 1072, 1394, 1596, 69, 41],
  [538, 200, 1065, 1395, 1581, 39, 32],
  [547, 201, 1049, 1395, 1566, 6, 18],
  [560, 202, 1043, 1394, 1545, 0, 16],
  [582, 201, 1036, 1388, 1507, 0, 16],
  [601, 201, 1040, 1380, 1469, 0, 16],
  [614, 200, 1053, 1369, 1447, 0, 16],
  [635, 197, 1045, 1350, 1420, 0, 16],
  [654, 191, 1053, 1329, 1391, 0, 16],
  [676, 175, 1061, 1304, 1367, 0, 16],
  [699, 150, 1048, 1261, 1331, 0, 16],
  [721, 124, 1049, 1209, 1293, 0, 16],
  [744, 100, 1061, 1165, 1242, 0, 16],
  [761, 59, 1086, 1128, 1180, 0, 16],
  [767, 2, 1116, 1120, 1124, 0, 16],
] as const;
// Bald base. The hero's ridges belong to his hairstyle. Clear the
// forehead on every other plate, with a round parietal arc and temples.
const bare = [
  [24, 0.8, 1351, 1353, 1355, 0, 32],
  [29, 44, 1291, 1353, 1414, 0, 32],
  [38, 74, 1254, 1353, 1461, 0, 32],
  [59, 117, 1196, 1350, 1525, 0, 32],
  [90, 157, 1148, 1352, 1579, 0, 32],
  [137, 191, 1100, 1357, 1628, 0, 32],
  [187, 213, 1079, 1370, 1661, 0, 32],
  [245, 223, 1067, 1380, 1682, 0, 32],
  [298, 223, 1062, 1390, 1681, 0, 32],
  [341, 219, 1060, 1395, 1674, 0, 31],
  ...skull
    .filter((r) => r[0] >= 361)
    .map(([y, r, x, m, b, w, n]) => [
      y,
      r * (1 - 0.062 * bell(y - 633, 86)),
      x,
      m,
      y >= 601
        ? b
        : section(
            [
              [298, 1681],
              [341, 1674],
              [390, 1660],
              [435, 1642],
              [484, 1612],
              [517, 1588],
              [562, 1546],
              [601, 1469],
              [614, 1447],
            ],
            y,
            1,
          ),
      w,
      n,
    ]),
];
const mm = 0.321;
export const xyz = (x: number, y: number, depth: number): V => [
  x * mm,
  (1360 - depth) * mm - 2,
  1666 + (400 - y) * mm,
];

// Vex has a separate hairline, ports and wraparound glasses. Continue
// his own profile below the frames using the common cheek and jaw fit.
const pivot = 1360 - 2 / mm;
const soloProfile = skull.map(([y, , face, , , bridge]) => [y, face - bridge, face]);
const solo = facialPlanes(
  { pivot, mm, profile: soloProfile, cornea: pivot - 78 / mm, relief: [52, 27, 76, 6, 6] },
  97.5 * mm,
  515,
  612,
  { x: 28.5, row: 533.5 },
);

/** Deviations from a round cross section at the eye sockets, orbital rims,
 * cheekbones, alar cartilage, corners of the mouth and jaw. */
function plane(x: number, y: number) {
  const a = Math.abs(x);
  const bump = (xc: number, yc: number, rx: number, ry: number) =>
    bell(a - xc, rx) * bell(y - yc, ry);
  return (
    30 * bump(90, 403, 58, 37) -
    14 * bump(97, 402, 31, 19) -
    26 * bump(108, 361, 72, 24) -
    10 * bump(116, 461, 54, 51) +
    9 * bump(175, 403, 41, 68) +
    16 * bump(152, 550, 59, 55) -
    29 * bump(41, 522, 20, 18) +
    11 * bump(32, 535, 12, 7) +
    8 * bump(0, 562, 9, 19) -
    7 * bump(20, 591, 21, 9) +
    22 * bump(77, 616, 44, 40) -
    4 * bump(163, 597, 58, 87) +
    7 * bump(55, 676, 22, 28) -
    4 * bump(0, 712, 62, 43)
  );
}
const span = (y: number) => section(skull, y, 1);
function point(a: number, y: number, clean = false): Vertex {
  const rows = clean ? bare : skull;
  const r = clean
      ? section(bare, y, 1)
      : y >= 767
        ? 0
        : span(y) * (1 - 0.091 * smooth(687, 759, y)),
    s = Math.sin(a),
    c = Math.cos(a),
    x = r * s;
  const middle = section(rows, y, 3),
    back = section(rows, y, 4);
  const jaw = smooth(500, 614, y) * (1 - smooth(670, 766, y));
  // The profile includes the sharp break under the nose. Blend it out
  // towards the cheekbone so the philtrum ends inside the smile lines.
  const cheek = smooth(347, 442, y) * (1 - smooth(623, 745, y)) * smooth(34, 98, Math.abs(x));
  const midline = lerp(
    section(rows, y, 2),
    1086 + 6 * bell(y - 559, 40) - 11 * bell(y - 497, 46),
    cheek,
  );
  let depth =
    c < 0
      ? lerp(middle, back, -c)
      : lerp(middle, midline, c ** (1.06 - 0.07 * jaw)) +
        smooth(0, 0.29, c) *
          (plane(x, y) * (clean ? 0.76 : 1) -
            section(rows, y, 5) * (clean ? 0.91 : 1) * bell(x, section(rows, y, 6)));
  // Turn across the cheek in the clear stretch between the eye and port.
  // Match the second view at the contact studs, keeping a single eyebrow.
  const side = clean ? smooth(0.683, 0.205, c) : smooth(0.73, 0.38, c);
  const h = smooth(227 - 29 * c, 101, y);
  const rough = clean
    ? 0
    : h *
      smooth(9, 48, y) *
      (7 * Math.sin(9 * a + y * 0.014) +
        3.2 * Math.sin(14 * a - y * 0.044) +
        1.3 * Math.cos(19 * a + y * 0.066));
  depth -= rough * c;
  // Keep the port etched into the profile texture aligned with its
  // rail. The original projection is independent of the new surface.
  const photoDepth = depth;
  let lift = rough * smooth(175, 62, y);
  if (!clean && y > 414) {
    const front = (pivot - section(soloProfile, y, 1)) * mm;
    const fitted = solo(Math.abs(x) * mm, y, front, c, (pivot - (c > 0 ? middle : depth)) * mm);
    const transition = smooth(414, 491, y - 0.14 * Math.abs(x));
    depth = lerp(depth, pivot - fitted / mm, transition);
    if (y < 767)
      depth -= 10.7 * bell(Math.abs(x) - 159, 62) * bell(y - 535, 53) * smooth(0.03, 0.47, c);
    lift += 24 * smooth(19, 67, mm * Math.abs(x)) * bell(y - 637, 87);
  }
  const v = y;
  const u = 447.5 - x;
  const fitPort = clean
    ? 0
    : section(
        [
          [338, 0],
          [369, 12],
          [380, 0],
          [399, -15],
          [421, -13],
          [437, -10],
          [458, -15],
          [466, -7],
          [482, 12],
          [514, 0],
        ],
        y,
        1,
      );
  const b =
    photoDepth +
    fitPort *
      bell(photoDepth - lerp(1260, 1193, smooth(412, 482, y)), 79) *
      smooth(322, 353, y) *
      (1 - smooth(484, 517, y));
  const q = clamp(b, 1054, back - 12);
  const hair = clean ? 0 : smooth(236, 165, y);
  const fu =
    447.5 -
    (447.5 - u) * (1 - 0.07 * hair) -
    2.75 * bell(y - 399, 52) * bell(Math.abs(x) - 194, 19);
  const fv = Math.max(21, y);
  const su = Math.max(1082, q);
  return {
    p: xyz(x + s * rough, y - lift, depth),
    ...(!clean && y >= 767 ? { normal: [0, 0, -1] as V } : {}),
    uv: [fu, fv, su, Math.max(25, v), side],
    occlusion:
      1 -
      0.2 * bell(y - 698, 60) * smooth(0.74, -0.38, c) -
      0.26 * bell(q - 1420, 65) * bell(y - 455, 80),
  };
}
export const skin = (x: number, y: number, clean = false) =>
  point(Math.asin(clamp(x / span(y), -1, 1)), y, clean);
export const scalp = (a: number, y: number) => point(a, Math.max(24, y), true).p;

function ears(m: Sculpt, side: number) {
  m.flex = () => [EAR_FLEX, 0, 0, 0];
  // Edge of the helix, then a recess for the concha, tragus and antihelix.
  const rim = [
    [355, 1461, 1461, 224, 232],
    [357, 1441, 1475, 214, 239],
    [362, 1430, 1488, 214, 243],
    [376, 1412, 1502, 212, 259],
    [394, 1399, 1509, 211, 266],
    [414, 1394, 1509, 207, 268],
    [430, 1398, 1505, 205, 264],
    [446, 1392, 1499, 203, 262],
    [457, 1391, 1490, 200, 258],
    [466, 1394, 1484, 197, 257],
    [478, 1388, 1479, 194, 255],
    [501, 1385, 1471, 190, 251],
    [516, 1390, 1458, 191, 245],
    [527, 1399, 1444, 195, 236],
    [532, 1410, 1433, 202, 228],
    [534, 1418, 1418, 215, 218],
  ];
  m.ring(
    "face",
    m.room ? 40 : 56,
    m.room ? 36 : 50,
    (a, t) => {
      // Keep more of the existing grid on the visible cartilage.
      const arc = a + 0.39 * Math.cos(a);
      const y = lerp(355, 534, lerp(t, 0.5 - 0.5 * Math.cos(Math.PI * t), 0.77)),
        s = Math.sin(arc),
        c = Math.cos(arc);
      const d = lerp(section(rim, y, 1), section(rim, y, 2), 0.5 - 0.5 * c);
      // The root disappears into the cheek at the front. Curl the rim
      // forward from the rear edge and split the ridge before it meets
      // the upper bowl. The lobe has no cartilage below the antitragus.
      const wall = section(rim, y, 4);
      const outer = smooth(-0.13, 0.61, s);
      const upper = smooth(498, 446, y);
      const slope = d - 1452 + (y - 423) * 0.21;
      const edge = Math.hypot(slope / 54, (y - 430) / 78);
      const rimWeight = upper * smooth(426, 383, y - 71 * smooth(1408, 1466, d));
      const lip = bell(edge - 0.852, 0.157) * rimWeight;
      const trough = bell(edge - 0.65, 0.152) * rimWeight;
      // The raised root of the helix descends through the opening.
      // Opposite it, the ridge divides into two over the concha.
      const stem = bell(y - 418 - 0.49 * (d - 1420), 7.8) * bell(d - 1420, 22);
      const canal = bell(d - 1426, 12.6) * bell(y - 440, 17.6);
      const bowl = bell(d - 1439, 23.4) * bell(y - 435, 28.8);
      const fork = bell(d - 1445 - 0.64 * (y - 400), 12.1) * bell(y - 399, 20);
      const turn = bell(y - 421 + 0.31 * (d - 1459), 8.9) * bell(d - 1454, 19.3);
      const tragus = bell(d - 1418, 14.1) * bell(y - 450, 12.6);
      const spur = bell(d - 1431, 13.1) * bell(y - 483, 9.8);
      const ridge = bell(slope - 15.5 + 0.0067 * (y - 430) * (y - 430), 10.7) * bell(y - 440, 46);
      const inner = section(rim, y, 3) - 14;
      const root = (28 - 3 * bell(y - 466, 39)) * smooth(0.62, 0.996, c) * smooth(530, 489, y);
      const lobe = bell(y - 503, 26);
      const flare = -c * (6.4 * upper + 1.6) - 3.2 * lobe;
      const end = smooth(355, 364, y) * smooth(534, 501, y);
      const outside = lerp(inner, wall - 6.1, 0.5 + 0.5 * s) + flare - root - 16.7 * bowl * s;
      const curl =
        (12.1 * lip -
          7.7 * trough -
          11.3 * canal +
          8.1 * fork +
          5.4 * turn +
          13.2 * tragus +
          8.6 * spur +
          12.1 * ridge +
          8.3 * stem) *
        outer;
      const x = lerp(lerp(231, 218, t), outside + curl, Math.pow(end, 0.316));
      const forward =
        d -
        8.9 * smooth(1481, 1403, d) -
        8.7 * lobe -
        end * (3.9 * lip + 5.8 * tragus + 1.5 * ridge);
      const row = y + 8 * smooth(445, 532, y) + end * (-0.94 * lip + 3.3 * stem - 1.12 * spur);
      return {
        p: xyz(side * x, row, forward),
        ...(t === 0 || t === 1 ? { normal: [0, 0, t ? -1 : 1] as V } : {}),
        uv: [
          447.5 - side * clamp(x, 204, wall - 6),
          lerp(392, 522, (y - 355) / 179),
          1447 + (d - 1447) * 1.14 + 7.4 * bell(y - 441, 46),
          y - 3 + 8 * smooth(430, 511, y),
          smooth(0.78, 0.21, c),
        ],
        occlusion: clamp(
          lerp(0.59, 1, smooth(200, 240, x)) -
            (0.195 * bowl +
              0.18 * lobe * smooth(1441, 1468, d) +
              0.47 * canal +
              0.29 * trough -
              0.027 * lip -
              0.11 * ridge -
              0.172 * tragus -
              0.04 * spur -
              0.09 * stem) *
              outer,
          0.24,
          1,
        ),
      };
    },
    side < 0,
  );
  if (side === -1) {
    m.part = "earrings";
    // On the opposite ear a hinged cuff wraps the rear edge of the
    // helix. Both clamps sit on the same moving anchors as the hoops.
    const cuff = (row: number, around: number, lift: number) => {
      const depth = section(rim, row, 2);
      const edge = section(rim, row, 4);
      const reach = 33 + 9 * smooth(421, 467, row);
      const x = edge - 30 + (30 + lift) * Math.cos(around);
      return xyz(x, row, depth - reach + (reach + lift) * Math.sin(around));
    };
    for (const row of [406, 477]) {
      m.patch("brushed", 15, 8, (u, t) => {
        const end = 1 - smooth(0, 0.155, u);
        const y = row + (2 * t - 1) * (11 - 4 * end) + (1 - u) * (row < 450 ? -5 : 5);
        const bevel = smooth(0.68, 1, Math.abs(2 * t - 1));
        return {
          p: cuff(y, lerp(-0.31, 2.44, u), 4.4 - 3.2 * bevel - 10 * end),
          uv: [u * 32, t * 7, 0, 0, 0.22 + 0.45 * bevel],
        };
      });
      m.stud("nickel", cuff(row, 0.26, 5.1), [1.73, 1.78, 1.8], {}, 9);
      m.stud("ink", cuff(row, 0.26, 9.1), [0.73, 0.96, 0.93], {}, 8);
    }
    const rail = (t: number, delta = 0, lift = 3) =>
      cuff(408 + 69 * t, 0.26 + 0.23 * Math.min(1.8 * t, 2.25 * (1 - t)) + delta, lift);
    m.tube("frame", 8, 13, (t) => rail(t), 2.46);
    m.tube("nickel", 6, 10, (t) => rail(0.089 + 0.81 * t, 0.127, 8.5), 0.61);
    m.tube(
      "frame",
      9,
      26,
      (t) =>
        add(xyz(-218, 538, 1415), [
          4.2 * Math.sin(t * TAU),
          -1.8 * Math.sin(t * TAU),
          5.0 * Math.cos(t * TAU),
        ]),
      1.37,
    );
    m.tube(
      "frame",
      12,
      20,
      (t) =>
        add(xyz(-250, 419, 1491), [
          5.6 * Math.cos(t * TAU),
          -6.8 * Math.sin(t * TAU),
          -1.4 * Math.sin(t * TAU),
        ]),
      2.3,
    );
  }
  m.flex = undefined;
}
function throat(m: Sculpt) {
  m.ring("neck", 64, 32, (a, t) => {
    const s = Math.sin(a),
      c = Math.cos(a),
      y = lerp(438, 941, t);
    const base = smooth(579, 900, y);
    // Sternomastoid bands sweep from the mastoids towards the inside
    // edges of the clavicles. Keep a narrow recess just behind each.
    const muscle = lerp(-0.49, 0.94, smooth(493, 889, y));
    const tendon = bell(c - muscle, 0.214) * bell(y - 706, 175);
    const recess = bell(c - muscle + 0.275, 0.185) * bell(y - 727, 147);
    const cord = 15 * tendon - 7 * recess;
    // Narrow the notch just below the ear. The back then flares towards
    // the shoulder blades while the front tucks in behind the mandible.
    const pit = bell(y - 629, 73);
    const r = lerp(160, 214, base) - 10 * pit + cord;
    const nape = bell(c + 0.79, 0.34) * smooth(532, 846, y);
    const larynx = bell(c - 1, 0.066) * bell(y - 754, 34);
    const depth =
      1432 -
      40 * base -
      c *
        (lerp(c > 0 ? 171 : 156, c > 0 ? 191 : 184, base) +
          cord +
          17 * larynx +
          14 * nape -
          12 * pit) +
      11 * bell(Math.abs(s) - 0.36, 0.14) * base;
    return {
      p: xyz(s * r, y, depth),
      uv: [
        447 - s * 151,
        773 + 54 * base - 42 * s * s,
        clamp(depth, 1289, 1616),
        lerp(541, 703, t),
        smooth(0.83, 0.42, c),
      ],
      joint: ["head", "chest", smooth(526, 812, y)],
      occlusion:
        lerp(0.93 - 0.39 * smooth(-0.44, 0.74, c), 0.83, base) -
        0.14 * smooth(0.8, 1, t) +
        0.06 * tendon -
        0.135 * recess,
    };
  });
}
function contacts(m: Sculpt, side: number) {
  const fix = (x: number, y: number, reach: number) =>
    add(skin(x * side, y).p, [side * reach * 0.7, reach * 0.62, 0]);
  const x = side === 1 ? 131 : 135;
  const track = [
    [x, 480],
    [178, 459],
    [195, 424],
    [194, 371],
  ];
  for (let i = 1; i < track.length; i++) {
    const [x0, y0] = track[i - 1]!,
      [x1, y1] = track[i]!;
    m.tube("frame", 6, 10, (t) => fix(lerp(x0!, x1!, t), lerp(y0!, y1!, t), 0.19), 0.49);
  }
  for (const [u, v] of [
    [x, 480],
    [194, 369],
  ] as const) {
    m.stud("frame", fix(u, v, 0.24), [1.74, 1.75, 2.37]);
    m.stud("brass", fix(u, v, 0.71), [1.49, 1.52, 1.97]);
    m.stud("frame", fix(u, v, 1.63), [0.69, 0.7, 0.94]);
    m.stud("brass", fix(u, v, 2.2), [0.38, 0.38, 0.5]);
  }
}
function lids(m: Sculpt, side: number, clean = false) {
  // The top edge rolls out from under the orbital fold. The mobile
  // lash line reaches all the way to the lower lid at full closure.
  function at(u: number, t: number) {
    const x = side * lerp(45, 156, u);
    const arch = Math.sin(u * Math.PI) ** 0.81;
    const y = 409 - 9 * u - arch * (17.2 + 15 * (1 - t));
    const v = y + arch * t * (31.55 + 1.26 * Math.cos(Math.PI * u));
    const p = add(skin(x, y, clean).p, [0, -0.31 - 1.52 * (1 - t), 0]);
    const closed = skin(x, v, clean).p;
    const bulge =
      0.53 +
      arch * (0.96 * Math.sin(t * Math.PI) - 0.34 * bell(t - 0.19, 0.07)) -
      0.97 * bell(t, 0.134);
    return { p, travel: add(closed, [0, bulge, 0]), x, v };
  }
  m.patch("lid", 30, 13, (u, t) => {
    const { p, travel, x, v } = at(u, t);
    return {
      p,
      normal: unit([x * 0.0023, 0.966, 0.46 - 0.75 * t - 0.16 * bell(t - 0.2, 0.055)]),
      uv: [447.5 - x, v, 447.5 - x, 260 + 35 * t, smooth(0.008, 0.278, t)],
      flex: [8, ...sub(travel, p)],
      occlusion:
        (1 - 0.31 * smooth(0.846, 1, t)) * (1 - 0.37 * smooth(0.18, 1, Math.abs(2 * u - 1))),
    };
  });
  if (m.room) return;
  // Each hair belongs to both poses. The tips follow the fold down,
  // curving away from the lower rim as the lashes meet.
  const random = noise(side === 1 ? 347 : 247);
  for (let i = 0; i < 47; i++) {
    const a = 0.096 + (0.834 * (i + random())) / 47;
    const size = bell(a - 0.66, 0.444) * (0.7 + 0.57 * random());
    const width = 0.056 + 0.053 * random();
    const splay = side * (2.67 * (a - 0.237) + 1.44 * (random() - 0.46));
    const length = 2.62 * size;
    const { p, travel } = at(a, 1);
    m.patch("ink", 1, 3, (t, v) => {
      const x = (t - 0.5) * 2 * width * (1 - v * 0.93);
      const s = add(p, [splay * v + x, 0.13 + length * v, 0.29 + v * v * length * 0.82]);
      const end = add(travel, [splay * v + x, 0.19 + length * v, -v * length * (1.15 - 0.31 * v)]);
      return { p: s, flex: [8, ...sub(end, s)], occlusion: 0.74 + 0.22 * v };
    });
  }
}
/** The fade lies on the skull. Over it, shaped locks separate into finer
 * strands along the crown and the fringe. Their roots end inside the scalp. */
function haircut(m: Sculpt) {
  const rand = noise(794405);
  const drive = (a: number, y: number): V =>
    unit([Math.sin(a), Math.cos(a) * 0.9, 1.6 * smooth(194, 25, y)]);
  const lock = (
    a: number,
    y: number,
    d: number,
    length: number,
    h: number,
    w: number,
    fine: boolean,
  ) => {
    const over = rand() * TAU;
    const px = 319 + rand() * 203,
      py = 71 + rand() * 62;
    const dir = rand() > 0.5 ? 1 : -1;
    const strand = (t: number) => {
      const sin = Math.sin(Math.PI * t);
      const k = a + d * (t - 0.44) + 0.105 * Math.sin(TAU * t + over);
      const z = clamp(y + length * (t - 0.5) + 14 * Math.cos(t * TAU + over), 23, 263);
      const root = point(k, z).p;
      const normal = drive(k, z);
      const lift = h * sin + 1.37 * Math.sin(t * TAU * 1.4 + over) * sin - 3.65;
      return { normal, p: add(root, mul(normal, lift)) };
    };
    const samples = Array.from({ length: 6 }, (_, i) => [i / 5, ...strand(i / 5).p]);
    const curve = (t: number): V => [
      section(samples, t, 1),
      section(samples, t, 2),
      section(samples, t, 3),
    ];
    if (fine) {
      m.tube(
        "hair",
        3,
        13,
        curve,
        (t) => w * (0.01 + Math.sin(Math.PI * t) ** 0.56),
        (t) => ({ uv: [px + t * 53, py + t * 24], occlusion: 0.73 }),
      );
    } else {
      let last = -1,
        p: V = [0, 0, 0],
        out: V = p,
        left: V = p;
      m.patch("hair", 4, 14, (u, t) => {
        if (t !== last) {
          const knot = strand(t);
          p = curve(t);
          const v = unit(sub(curve(clamp(t + 0.001)), curve(clamp(t - 0.001))));
          left = unit(cross(v, knot.normal));
          out = cross(left, v);
          last = t;
        }
        const arc = (u - 0.5) * 3.96;
        const width = w * (0.018 + Math.sin(t * Math.PI) ** 0.76) * (1.36 - t * 0.72);
        const edge = add(mul(left, Math.sin(arc) * width), mul(out, Math.cos(arc) * width * 0.57));
        const normal = unit(
          add(mul(out, 0.87 + 0.46 * Math.cos(arc)), mul(left, 0.56 * Math.sin(arc))),
        );
        return {
          p: add(p, edge),
          normal,
          uv: [px + (t - 0.5) * 112 * dir, py + 11 * Math.sin(t * 3.1 + over) + u * 12],
          occlusion: 0.84 + 0.07 * Math.cos(arc),
        };
      });
    }
  };
  for (let tier = 0; tier < 4; tier++) {
    const n = [41, 38, 31, 26][tier]!;
    for (let i = 0; i < n; i++) {
      const a = ((i + rand() * 0.54) * TAU) / n;
      const y =
        [163, 117, 76, 39][tier]! - (tier === 0 ? 28 * Math.cos(a) : 0) + (rand() - 0.5) * 35;
      const sweep = (rand() > 0.22 ? 1 : -1) * (0.32 + 0.53 * rand());
      const len = (rand() - 0.36) * 119;
      const lift = 3 + rand() * 6.8;
      lock(a, y, sweep, len, lift, 0.7 + rand() * 2.88, false);
    }
  }
  if (m.room) return;
  m.detail = true;
  for (let i = 0; i < 312; i++) {
    const a = rand() * TAU;
    const y = 24 + rand() * (160 - 25 * Math.cos(a));
    lock(
      a,
      y,
      (rand() > 0.24 ? 1 : -1) * (0.21 + 0.67 * rand()),
      (rand() - 0.43) * 149,
      4.6 + rand() * 7.9,
      0.062 + 0.18 * rand(),
      true,
    );
  }
  m.detail = false;
}
/** Preserve the visible mass of facial hair across camera tiers. A few
 * tufts make the distant silhouette. Fine whiskers come in at close range. */
// The edge rises in front of the ear and curves around the mouth. Both
// the close-up hairs and the low-poly core grow from this same contour.
function beardEdge(a: number) {
  return section(
    [
      [0, 654],
      [0.163, 655],
      [0.315, 671],
      [0.488, 638],
      [0.59, 618],
      [0.709, 603],
      [0.944, 554],
      [1.23, 496],
      [1.47, 422],
      [1.8, 469],
    ],
    Math.abs(a),
    1,
  );
}
function lipHair(a: number, t: number) {
  const d = Math.abs(a);
  const corner = smooth(0.34, 0.533, d);
  return (
    lerp(544 + 83 * d * d + 4 * bell(a, 0.045), 578 + 117 * d * d - 4 * bell(a, 0.061), t) +
    19 * corner
  );
}
function upperLip(m: Sculpt, surface: typeof scalp) {
  // With a straight hairline across the lip even the wisps read as
  // a single shape. Leave the centre thinner and sweep towards the corners.
  const rand = noise(801);
  m.detail = true;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 96; i++) {
      const from = 0.008 + (0.402 * (i + rand())) / 96;
      const taper = 1 - smooth(0.33, 0.49, from);
      const x = from ** 0.84;
      const shape = rand();
      const bend = (0.018 + 0.067 * x + 0.083 * rand()) * taper;
      const length = 0.62 + 0.56 * rand() - 0.088 * bell(from, 0.084);
      const width = 0.002 + 0.012 * rand() ** 2;
      const lift = rand() * 0.9;
      m.patch("scruff", 1, 5, (u, t) => {
        const arc = Math.sin(t * Math.PI);
        const angle = s * (from + bend * t + 0.021 * arc + (u - 0.5) * width * (1 - 0.91 * t));
        const y = lipHair(angle, length * t);
        const p = surface(angle, y);
        const h = 0.75 * arc + 2.07 * t + lift - 0.8;
        return {
          p: add(p, [h * Math.sin(angle), h * Math.cos(angle), -0.53 * h]),
          normal: [Math.sin(angle), Math.cos(angle), -0.21 - 0.36 * t],
          uv: [97 + 107 * shape + 11 * u, 137 + 282 * t, 256 * t, 0, 1],
          occlusion: 0.78 + 0.11 * shape,
        };
      });
    }
  }
  m.detail = false;
}
function whiskers(
  m: Sculpt,
  kind: "full" | "goatee" | "stubble" | "mustache",
  surface: typeof scalp,
) {
  const moustache = kind === "mustache",
    sparse = kind === "stubble";
  const short = kind === "goatee",
    n = moustache ? 21 : sparse ? 29 : short ? 23 : 55;
  if (moustache) upperLip(m, surface);
  const random = noise(9021);
  const depth = moustache ? 1.34 : sparse ? 0.03 : short ? 2.17 : 3.35;
  const angle = moustache ? 0.554 : short ? 0.52 : 1.491;
  const ridge = (x: number, t: number, lift: number): Vertex => {
    const a = x * angle,
      d = Math.abs(a);
    const edge = beardEdge(a);
    const end = 764 - 88 * smooth(0.17, 1.6, d);
    const stray = (sparse ? 18 : 5) * Math.sin(a * 42) * Math.cos(a * 29);
    const y = moustache ? lipHair(a, t) + 0.49 * stray : lerp(edge + stray, end, t);
    const h =
      depth *
        (moustache ? 0.71 + 0.54 * bell(d - 0.29, 0.24) : 1 + 0.32 * bell(d, 0.55)) *
        (Math.sin(t * 2.87) * 0.81 + 0.098 * Math.sin(88 * x + 3 * t)) *
        smooth(1.04, 0.71, Math.abs(x)) +
      lift;
    const root = surface(a, y);
    const down = moustache ? h * 0.85 : h * 1.79 * smooth(566, 740, y);
    return {
      p: add(root, [h * Math.sin(a), h * Math.cos(a), -down]),
      uv: [197 + 364 * x, 680 + 411 * t - 91 * x, t * 256, 0, 1],
      occlusion: 0.84 + 0.11 * t,
    };
  };
  if (!sparse) m.patch("scruff", n, 13, (u, t) => ridge(u * 2 - 1, t, moustache ? -0.58 : -1.58));
  for (let i = 0; i < n; i++) {
    const x = ((i + random()) / n) * 2 - 1,
      from = random() * 0.83;
    const size = moustache ? 0.014 : sparse ? 0.002 : 0.006;
    const tilt = (random() - 0.53) * size * 2.34;
    const length = (0.34 + random() * 0.74) * (sparse ? 0.066 : moustache ? 0.63 : 0.21);
    m.patch("scruff", 3, 4, (u, t) =>
      ridge(
        x + tilt * t + size * (u * 2 - 1) * (1 - t * 0.94),
        lerp(from, Math.min(0.996, from + length), t),
        t * (sparse ? 0.46 : 1.63) - 0.1,
      ),
    );
  }
}
function stubble(
  m: Sculpt,
  kind: "stubble" | "full" | "goatee" | "mustache" | "vex" = "vex",
  surface = scalp,
) {
  const random = noise(37579);
  const moustache = kind === "mustache";
  for (let i = 0; i < (moustache ? 480 : kind === "full" ? 2760 : 1170); i++) {
    const a = (random() - 0.5) * (moustache ? 1.022 : kind === "goatee" ? 1.08 : 3.03);
    const start =
      kind !== "vex"
        ? beardEdge(a) - 0.71 + 4 * Math.cos(a * 38)
        : section(
            [
              [0, 682],
              [0.29, 684],
              [0.61, 632],
              [0.87, 589],
              [1.21, 555],
              [1.49, 477],
              [1.8, 504],
            ],
            Math.abs(a),
            1,
          );
    const end = 764 - 95 * smooth(0.12, 1.8, Math.abs(a));
    const y = moustache ? lipHair(a, random() * 0.91) : lerp(start, end, random());
    const root = kind === "vex" ? point(a, y).p : surface(a, y);
    const side = Math.sin(a),
      front = Math.cos(a),
      rise = smooth(616, 744, y);
    const dir: V = [side, front, -rise * 1.64];
    const fuller = kind === "full" || kind === "goatee";
    const fall = (1.15 + rise * 1.54 + random() * 1.24) * (fuller ? 3.39 : moustache ? 2.07 : 1);
    const sweep = (random() - 0.55) * (fuller ? 5.2 : 1.3) + (moustache ? a * 6.8 : 0);
    const width =
      kind === "vex" ? 0.044 + random() * 0.138 : 0.069 + random() * (fuller ? 0.211 : 0.124);
    m.patch(kind === "vex" ? "ink" : "scruff", 1, 2, (u, t) => {
      const across = sweep * t * t + (u - 0.5) * 2 * width * (1 - t * 0.95);
      const reach =
        (t * (1.04 + rise * 1.13) - 0.5 + 0.52 * Math.sin(t * Math.PI)) *
        (fuller ? 3.32 : moustache ? 1.97 : 1);
      return {
        p: add(root, [side * reach + front * across, front * reach - side * across, -fall * t]),
        normal: dir,
        uv: [140 + (i % 14) * 23, 670 + (i % 100) + t * 64],
        occlusion: 0.71,
      };
    });
  }
}
export function head(m: Sculpt, seam: Sections) {
  m.joint = "head";
  m.part = "head";
  throat(m);
  for (const side of [1, -1]) ears(m, side);
  // Vex is the only face in the shared file. The others mount their
  // own measured heads, eyelids, facial hair and piercings together.
  m.part = "solo";
  m.ring(
    "head",
    m.room ? 130 : 164,
    m.room ? 128 : 150,
    mouth(
      point,
      [
        [0, 9],
        [0.8, 612],
        [1, 767],
      ],
      seam,
    ),
  );
  for (const side of [-1, 1]) lids(m, side);
  m.part = "vex";
  haircut(m);
  if (!m.room) stubble(m);
  m.part = "bridge";
  for (const side of [-1, 1]) contacts(m, side);
}
export function facialHair(m: Sculpt, surface = scalp, cropped = false) {
  for (const kind of ["full", "stubble", "goatee", "mustache"] as const) {
    if (cropped && (kind === "mustache" || kind === "goatee")) continue;
    m.part = "beard-" + kind;
    whiskers(m, kind, surface);
    if (!m.room) stubble(m, kind, surface);
  }
}
export function piercing(m: Sculpt, surface = skin) {
  m.part = "septum";
  const tip = surface(0, 546, true).p;
  const hoop = (t: number): V => [
    Math.cos(t * TAU) * 5.36,
    tip[1] + 4.29,
    tip[2] - 2.9 + Math.sin(t * TAU) * 6.26,
  ];
  m.tube("nickel", 8, 28, hoop, 1.13);
  m.stud("brass", hoop(0.75), [1.76, 1.79, 1.76]);
}
