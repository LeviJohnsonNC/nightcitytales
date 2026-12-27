import {
  Form,
  type V,
  type Pin,
  type Profile,
  type Made,
  sideList,
  tau,
  interpolate,
  smooth,
  peak,
  torso,
  between,
  round,
  crease,
  max,
  abs,
  cos,
  sin,
  add,
} from "./form";

export const hem: Pin = (p) => {
  const [x, y, z] = p;
  if (z > 1030) return torso(p);
  const front = smooth(-117, 127, y);
  const side = smooth(-62, 62, x);
  const flow = smooth(1020, 865, z);
  return [
    ["pelvis", 1 - flow],
    ["hemFR", side * front * flow],
    ["hemFL", (1 - side) * front * flow],
    ["hemBR", side * (1 - front) * flow],
    ["hemBL", (1 - side) * (1 - front) * flow],
  ];
};

/** The inside shirt, waist, coat and lining share the same cut line.
 * Coordinates are measured from the bind floor. Positive Y is the front. */
export function jacket(b: Form) {
  const { spec, curved, stuff } = b,
    top = spec.top;
  const open = ["jacket", "suit", "cardigan", "coat", "vest", "waistcoat"].includes(top);
  const broad = (b.build - 1) * 0.75;
  const belly = (spec.belly ?? 0) * 1000;
  const loose = top === "bomber" || top === "hoodie",
    coat = top === "coat" || top === "robe",
    formal = top === "suit";
  const hide = top === "plate",
    low = top === "tank" || top === "dress" || top === "crop",
    long = coat || top === "dress" || top === "poncho";

  const d = curved ? 1 : 0,
    width = 1 + broad,
    w = 1 + broad * 0.75;
  const rows: Profile = [
    [352, 253, 208, -16],
    [458, 244, 199, -10],
    [599, 232, 188, -9],
    [805, 204, 158, -3],
    [943, 181, 121, -2],
    [993, 164, 111, 1],
    [1046, 150 - 7 * d, 104 + belly * 0.38, belly * 0.3],
    [1112, 134 - 11 * d, 96 - 6 * d + belly * 0.65, belly * 0.52],
    [1190, 140 - 14 * d, 98 - 6 * d + belly * 0.61, belly * 0.45 - 5],
    [1260, 156 - 18 * d, 106 - 4 * d + belly * 0.25, -12],
    [1322, 174 - 22 * d, 117 - 2 * d, -10 + 6 * d],
    [1367, 179 - 22 * d, 117 - d, -11 + 5 * d],
    [1420, 184 - 24 * d, 103 - 6 * d, -12],
    [1446, 191 - 24 * d, 94 - 6 * d, -16],
    [1473, 183 - 25 * d, 81 - 4 * d, -20],
    [1499, 147 - 20 * d, 69 - 6 * d, -17],
    [1515, 113 - 14 * d, 62 - 4 * d, -13],
    [1533, 56 - 6 * d, 49 - 6 * d, -10],
  ];
  const lower =
    top === "robe"
      ? 228
      : top === "dress"
        ? 699
        : coat
          ? 454
          : top === "poncho"
            ? 848
            : formal
              ? 925
              : top === "crop"
                ? 1201
                : top === "waistcoat"
                  ? 1015
                  : top === "scrubs"
                    ? 930
                    : open
                      ? 1011
                      : loose
                        ? 973
                        : 1002;
  const outer = loose ? 21 : hide ? 6 : spec.sleeve === "none" ? 7 : open ? 17 : 8;
  const garment = (a: number, z: number, off = 0, core = false): V => {
    const [rx, ry, y] = interpolate(rows, z);
    const u = sin(a),
      v = cos(a);
    const slack = 1 - smooth(1430, 1520, z);
    const free = 1 - smooth(805, 1070, z);
    const rush = smooth(860, 1041, z) * (1 - smooth(1208, 1355, z));
    const wave = crease(a, z, (rush * 6.6 + (1 - rush) * 2.3) * slack, 0.7);
    const drape =
      peak(z - 1260, 188) *
      slack *
      6.8 *
      sin(9 * a + 0.96 * sin(0.017 * z) - z * 0.006) *
      sin(3 * a + 0.017 * z);
    const lap = peak(z - 1334, 72) * peak(abs(u) - 0.43, 0.38) * max(0, v) * d * 17;
    const folds =
      (5 * cos(8 * a + z / 143) + 6 * sin(4 * a - 0.02 * z) + 4 * cos(12 * a - z / 200)) * free;
    const slackBand = loose ? peak(z - lower - 52, 52) * 17 - peak(z - lower, 24) * 12 : 0;
    const layer = core ? 0 : outer * (1 - 0.68 * free) + slackBand;
    const looseBack = v < 0 ? 8 * peak(z - 1370, 123) : 0;
    const style =
      top === "poncho"
        ? smooth(1545, 1095, z) * (98 + 18 * sin(8 * a - z * 0.01) + 9 * sin(12 * a))
        : 0;
    const radius = off + layer + (wave + drape) * (core ? 0.42 : 1) + folds;
    const x = (rx * width + radius + style) * round(u, 0.89 + 0.11 * free);
    return [
      x,
      y + (ry * w + radius + style * 0.41 + looseBack) * round(v, 0.9 + 0.1 * free) + lap,
      z +
        (top === "poncho"
          ? smooth(1390, 830, z) * (43 * sin(3 * a) - 53 * cos(2 * a) + 26 * sin(a))
          : 0) +
        free * (6 * sin(6 * a) + 17 * v + 7 * u) -
        slack * (core ? 0 : 5 * sin(3 * a + z * 0.013)),
    ];
  };
  const gap = (z: number) => {
    if (!open) return 0;
    const lapel = smooth(formal ? 1210 : 1295, 1512, z);
    return (
      (formal ? 0.17 : top === "vest" ? 0.34 : 0.3) +
      0.51 * lapel +
      0.113 * smooth(841, 456, z) +
      0.023 * sin(z * 0.023)
    );
  };
  const edge = (u: number, z: number, off = 0) => {
    const g = gap(z);
    return garment(g + u * (tau - 2 * g), z, off);
  };
  b.fix(torso);
  if (open || top === "crop")
    b.sheet(top === "crop" ? "skin" : "inner", 24, 32, (u, v) =>
      garment(u * tau, 956 + v * 557, 0, true),
    );
  b.fix(hem);
  const material: Made = hide ? "inner" : "top";
  const face = (u: number, v: number, off = 0) => {
    const z = lower + (1520 - lower) * v;
    return edge(u, z, off);
  };
  b.sheet(material, 36, long ? 68 : 42, (u, v) => face(u, v), !open);
  if (open) {
    // Fabric thickness at the opening, bottom and lapel. Line the skirt as
    // a reverse-facing surface so it remains readable during a high knee.
    b.sheet("inner", 28, long ? 30 : 11, (u, v) => face(1 - u, v, -9), false, 0.55);
    b.sheet(material, 32, 2, (u, v) => face(1 - u, 0, -9 * v), false, 0.8);
    for (const s of sideList) {
      const right = s > 0;
      const front = (t: number, o = 0, r = 0) => face(right ? o : 1 - o, t, r);
      b.sheet("leather", 2, 42, (u, v) => front(v, 0, -9 * (right ? u : 1 - u)), false, 0.74);
      b.line(material, 47, (t) => front(t), 4.6, 6, 0.82);
      b.line(
        stuff.has("piping") && !spec.patterned ? "glow" : "inner",
        48,
        (t) => front(t, 0.012, 2.6),
        2,
        5,
      );
      b.line(material, 43, (t) => front(t, 0.024, 1), 1.45, 5, 0.63);
      b.line(material, 42, (t) => front(t, 0.208 + 0.014 * sin(t * 6.1), 0.4), 2.5, 5, 0.6);
      if (!spec.patterned) {
        // The lapel widens, cuts a notch near the collarbone and rolls back.
        const lapel = (t: number, u: number): V => {
          const z = 1222 + 267 * t;
          const spread = (0.04 + 0.52 * t ** 0.62) * (1 - 0.44 * peak(t - 0.78, 0.039));
          const a = s * (gap(z) - 0.05 + u * spread);
          const bulge = 8 + 18 * sin(Math.PI * u) * (0.31 + 0.69 * t) + 13 * (1 - u) * t;
          return garment(a, z, bulge);
        };
        b.sheet(
          stuff.has("fur") || formal ? "top" : "inner",
          8,
          23,
          (u, v) => lapel(v, right ? u : 1 - u),
          false,
          0.9,
        );
        b.line("top", 23, (t) => lapel(t, 1), 4.2, 6, 0.72);
        b.line("top", 23, (t) => lapel(t, 0), 5.2, 7);
        b.bead("metal", lapel(0.72, 0.45), [4, 4, 4], 6);
      }
      const side = (h: number, a: number, y = 2) => garment(s * a, h, y);
      const button = side(1130, gap(1130) + 0.13);
      if (!spec.patterned) b.bead("metal", button, [6, 5, 6], 7);
      const pocketBase = coat ? 934 : 1074;
      const pocket = (t: number, h: number, offset: number) =>
        side(pocketBase + 68 * t + h, 0.73 + t * 0.59, offset);
      b.sheet(material, 9, 4, (u, v) => pocket(right ? u : 1 - u, v * 26, 5), false, 0.81);
      b.line("inner", 10, (t) => pocket(t, 1, 6), 3.6);
      b.line("metal", 9, (t) => pocket(t, 6, 8), 1.2);
      b.bead("metal", pocket(0.13, 16, 9), [5, 3, 5], 6);
    }
  } else if (!low && top !== "tee" && top !== "scrubs") {
    b.line("inner", 34, (t) => face(0, t, 2), 5.1, 6, 0.65);
    b.line("metal", 34, (t) => face(0, t, 6), 1.6, 5, 0.7);
    b.plate("metal", face(0, 0.86, 10), [5, 4, 15], 2);
  }
  b.line(material, 38, (t) => face(t, 0.008, 2), 3.4, 6, 0.73);
  if (loose) b.sheet("inner", 28, 3, (u, v) => edge(u, lower + 34 * v, 3), true, 0.9);
  if (coat || top === "poncho") {
    const band = top === "poncho" ? 31 : 19;
    b.line("inner", 40, (t) => edge(t, lower + band, 2), 3, 5, 0.72);
    b.line("top", 40, (t) => edge(t, lower + band + 7, 1), 2, 5);
    for (const s of sideList) {
      const track = (t: number, r = 0) =>
        garment(Math.PI + s * (0.46 + 0.26 * t), lower + 31 + (1409 - lower) * t, r);
      b.line("top", 44, (t) => track(t, 0), 3.2, 5, 0.61);
      b.line("top", 44, (t) => track(t, 3), 1.4, 5);
      if (coat) {
        const tab = (t: number) => garment(Math.PI + s * (0.11 + 0.89 * t), 1399 + t * 45, 3);
        b.line("inner", 14, tab, 5, 5);
        b.line(stuff.has("piping") ? "trim" : "top", 14, (t) => add(tab(t), [0, -1, 6]), 2.5, 5);
      }
    }
  }
  if (spec.legs === "skirt") {
    b.sheet("bottom", 28, 16, (u, t) => garment(u * tau, 628 + t * 383, -6));
    b.line("inner", 29, (t) => garment(t * tau, 640, -4), 4);
  }
  b.fix(([, , z]) => between("chest", "head", smooth(1532, 1624, z)));
  const neck = curved ? 46 : 52;
  b.rings(
    "skin",
    [
      [1450, 99, 67, -15],
      [1491, 72, 57, -15],
      [1517, neck + 7, neck + 4, -16],
      [1556, neck, neck, -15],
      [1574, neck + 1, neck, -11],
      [1601, neck + 6, neck + 6, -8],
      [1626, neck + 10, neck + 11, -8],
    ],
    24,
  );
  b.fix("chest");
  if (low || top === "tee" || top === "scrubs") {
    b.rings(
      "inner",
      [
        [1498, 88, 76, -11],
        [1508, 80, 65, -11],
        [1517, 65, 58, -11],
        [1519, 59, 53, -11],
      ],
      24,
    );
  } else {
    b.rings(
      "inner",
      [
        [1471, 99, 90, -13],
        [1515, 75, 68, -12],
        [1539, 66, 60, -9],
        [1541, 52, 51, -8],
      ],
      24,
    );
  }
  const c = (a: number, t: number, r: number): V => {
    const v = cos(a);
    const rad = r + 88 + 22 * t + 9 * sin(2 * a + 0.7) * t + 7 * t * t;
    const rise = stuff.has("collar") ? 99 : 74;
    return [rad * sin(a), -17 + rad * v, 1452 + rise * t - v * (49 - 9 * t) + 6 * sin(3 * a) * t];
  };
  if ((stuff.has("collar") || coat || loose) && !stuff.has("fur") && !spec.patterned) {
    const path = (u: number, t: number, r: number) => c(0.29 + u * (tau - 0.58), t, r);
    b.sheet("top", 32, 7, (u, v) => path(u, v, 0), false);
    b.sheet("inner", 32, 4, (u, v) => path(1 - u, v, -12), false, 0.7);
    b.sheet("top", 32, 2, (u, v) => path(u, 1, -v * 12), false);
    b.line("inner", 31, (t) => path(t, 0.92, 1), 4.2);
    b.line(stuff.has("piping") ? "trim" : "leather", 31, (t) => path(t, 0.97, 2), 2.4);
    for (const u of [0, 1]) b.line("top", 6, (t) => path(u, t, -5), 8);
  }
  if (stuff.has("fur") || stuff.has("scarf")) {
    const fur = stuff.has("fur");
    // Overlapping locks, not spherical beads. The fur narrows to the chain.
    const center = (a: number): V => [
      125 * sin(a),
      -3 + 129 * cos(a),
      1488 - 98 * cos(a) - 24 * peak(a, 0.66),
    ];
    const color = fur ? "leather" : "trim";
    for (const s of sideList) {
      const path = (t: number) => center((0.29 + t * 2.86) * s);
      b.pipe(
        color,
        Array.from({ length: 23 }, (_, i) => path(i / 22)),
        Array.from({ length: 23 }, (_, i) => (fur ? 35 + 13 * sin(i * 0.15) : 32)),
        14,
        0.95,
      );
      if (fur)
        for (let i = 0; i < 145; i++) {
          const a = 0.3 + ((i + 0.32 * sin(i * 24)) * 2.85) / 145;
          const p = center(s * a),
            tilt = i * 2.39996;
          const dx = s * (19 + 18 * cos(tilt)) * sin(a),
            dy = (19 + 19 * cos(tilt)) * cos(a),
            dz = 35 * sin(tilt);
          const outer: V = [dx + s * 10, dy, dz];
          const tip: V = [dx * 1.46 + s * 13, dy * 1.33 + 10, dz * 1.23 - 35 + 15 * cos(i * 12)];
          b.pipe(
            color,
            [add(p, [dx, dy, dz]), add(p, outer), add(p, tip)],
            [14, 17, 0.8],
            5,
            0.68,
            0.85 + 0.13 * cos(i * 5),
          );
        }
    }
  }
  if (stuff.has("chain")) {
    for (const s of sideList) b.bead("metal", [s * 53, 132, 1352], [16, 13, 23], 10);
    b.line("metal", 16, (t) => [t * 110 - 55, 140, 1320 + 28 * (2 * t - 1) ** 2], 3.2, 6);
    for (let i = 0; i <= 10; i++)
      b.bead("trim", [i * 10 - 50, 142, 1320 + 28 * (0.18 * i - 0.9) ** 2], [3, 2, 4], 6);
  }
  return garment;
}
