import {
  type Bone,
  type V,
  type Profile,
  type Side,
  type Pin,
  Form,
  MM,
  base,
  smooth,
  peak,
  between,
  round,
  sin,
  cos,
  abs,
  at,
  crease,
  interpolate,
  mix,
  tau,
  max,
} from "./form";

function shoe(b: Form, s: Side) {
  const foot = s === 1 ? "footR" : "footL",
    shin = s === 1 ? "shinR" : "shinL";
  const f = base(b.bind[foot]);
  const type = b.spec.shoes ?? "boots",
    boot = type === "boots",
    high = type === "heels",
    sport = type === "trainers",
    platform = type === "platforms";
  const width = high ? 45 : boot || platform ? 60 : sport ? 56 : 51;
  const tip = high ? 205 : boot ? 200 : 190;
  const heel = high ? 40 : platform ? 34 : boot ? 15 : 10;
  const sole = platform ? 45 : boot ? 23 : sport ? 25 : high ? 10 : 14;
  const local = (x: number, y: number, z: number) =>
    at({ ...f, o: [f.o[0], f.o[1], 0] }, [x, y, z]);
  const roll = (y: number) => heel * (1 - smooth(0, 107, y)) + smooth(tip - 63, tip, y) * 10;
  const edge = (t: number, c: number, z: number, trim = 0): V => {
    const y = -68 + (tip + 68) * (0.5 + 0.5 * round(c, high ? 0.98 : 0.77));
    const w =
      width *
      (0.9 + 0.12 * smooth(55, 105, y) - 0.11 * peak(y - 44, 35) - 0.07 * smooth(tip - 48, tip, y));
    return local((w + trim) * round(t, 0.67) - s * 4 * smooth(66, tip, y), y, z + roll(y));
  };
  b.fix(foot);
  // Heel block supports the ankle. The last curves up under the toe.
  b.rings(
    "dark",
    [
      [1, 4, 5],
      [1, width * 0.74, 37],
      [6, width * 0.78, 38],
      [heel + 4, width * 0.86, 43],
      [heel + 6, 10, 10],
    ],
    14,
    ([x, y, z]) => local(x, y - 24, z),
    0.84,
    0.6,
  );
  const soleEdge = (a: number, z: number, d = 0) => edge(sin(a), cos(a), z, d);
  b.sheet(
    "dark",
    24,
    5,
    (u, v) => {
      const i = Math.round(v * 5);
      const p = soleEdge(tau * u, [1, 1, 4, sole - 2, sole, sole][i]!, [-3, -3, 1, 1, -1, -1][i]!);
      return i === 0 || i === 5 ? mix(p, local(0, 60, i === 0 ? 4 : sole), 0.97) : p;
    },
    true,
    0.87,
  );
  b.line(sport ? "extra" : "shoes", 28, (t) => soleEdge(t * tau, sole * 0.78, 1), sport ? 4 : 2, 5);
  if (b.stuff.has("glowsoles"))
    b.line("glow", 28, (t) => soleEdge(t * tau, sole * 0.42, 1.7), 1.6, 5);
  if (!high)
    for (let i = 0; i < 5; i++) {
      const y = 69 + i * 22;
      b.plate("dark", local(0, y, 5), [width * 0.96, 6, 3.8], 2, f, 0.81);
    }
  b.sheet("shoes", 24, 8, (u, v) => {
    const a = tau * u,
      p = soleEdge(a, sole - 4, -1);
    const last = local((width - 8) * sin(a), 51 * cos(a), 109);
    const y = cos(a);
    const h = sole + 31 + 14 * (1 - y) + 34 * max(0, -y);
    const knee = soleEdge(a, h, -4 - 12 * max(0, y));
    if (v < 0.5) return mix(p, knee, v * 2);
    const t = (v - 0.5) * 2;
    return mix(knee, last, t ** 1.6);
  });
  // Vamp seam and toe cap. Rounded soles carry a small stitched welt.
  b.line("inner", 16, (t) => soleEdge(t * tau, sole + 2, -0.4), 1.9, 5);
  const top = high ? 208 : boot ? 252 : sport ? 148 : 126;
  const wide = width + (boot ? 5 : 2);
  const map = ([x, y, z]: V) => local(x - s * (z - 80) * 0.06, y + (z - 80) * 0.19, z);
  b.fix((p) => between(foot, shin, smooth(65, 136, p[2])));
  b.rings(
    high ? "shoes" : boot ? "leather" : "shoes",
    [
      [55, width - 4, 63, 3],
      [77, width, 66, 6],
      [98, width - 2, 59],
      [115, width * 0.96, 56],
      [top - 16, wide - 3, wide + 3],
      [top - 11, wide + 1, wide + 4],
      [top, wide, wide + 6],
      [top, width - 9, width - 8],
    ],
    16,
    map,
    0.96,
    0.88,
  );
  if (top > 160) {
    for (const z of [top - 70, top - 22]) {
      b.rings(
        "dark",
        [
          [z - 8, wide, wide + 3],
          [z - 5, wide + 2, wide + 6],
          [z + 7, wide + 2, wide + 6],
          [z + 9, wide - 1, wide + 3],
        ],
        16,
        map,
        0.88,
      );
      b.plate("metal", map([s * (wide - 6), 34, z]), [7, 14, 9], 3, f, 0.79);
      b.plate("inner", map([s * wide, 34, z]), [6, 9, 4], 2, f);
    }
  }
  if (!high) {
    for (let i = 0; i < (boot ? 6 : 4); i++) {
      const z = 89 + i * 15;
      const y = 65 + max(0, 114 - z) * 1.28;
      b.pipe(
        i === 3 && sport ? "trim" : "inner",
        [map([-32, y - 9, z + 3]), map([1, y + 5, z - 1]), map([32, y - 8, z + 4])],
        3,
        5,
      );
    }
  } else {
    b.line("metal", 10, (t) => map([s * (wide - 3), -16, 99 + t * 90]), 1.6, 5);
  }
}

function trouser(b: Form, s: Side) {
  const r = s === 1,
    leg: Bone = r ? "thighR" : "thighL",
    shin: Bone = r ? "shinR" : "shinL";
  const hip = MM(b.bind[leg].o),
    knee = MM(b.bind[shin].o),
    foot = MM(b.bind[r ? "footR" : "footL"].o);
  const slim = b.spec.legs === "slim",
    cargo = b.spec.legs === "cargo",
    bare = b.spec.legs === "skirt" || b.spec.legs === "tights";
  const chrome = b.stuff.has("chromeLeg") && !r;
  const w = b.curved ? 1 : 1.025,
    fit = bare ? 0.87 : slim ? 0.95 : cargo ? 1.12 : 1.02;
  const widths: Profile = [
    [66, 39, 45],
    [126, 43, 50],
    [162, 47, 53],
    [192, 54, 59],
    [229, 53, 55],
    [280, 60, 64, -3],
    [323, 65, 69, -7],
    [362, 66, 68, -6],
    [430, 58, 62],
    [468, 57, 61],
    [497, 59, 65, 4],
    [537, 60, 68],
    [623, 73, 82],
    [701, 83, 92],
    [787, 89, 102],
    [849, 88, 104],
    [908, 80, 98],
    [968, 64, 79],
    [992, 20, 36],
  ];
  const center = (z: number) =>
    z < knee[2]
      ? mix(foot, knee, (z - foot[2]) / (knee[2] - foot[2]))
      : mix(knee, hip, (z - knee[2]) / (hip[2] - knee[2]));
  const cut = (a: number, z: number, bias = 0): V => {
    const [x, y] = center(z),
      [rx, ry, cy] = interpolate(widths, z);
    const compression = peak(z - 494, 84) + peak(z - 241, 65) * 0.76 + peak(z - 827, 75) * 0.48;
    const fold =
      bare || (chrome && z < 471)
        ? 0
        : crease(
            a,
            z,
            ((slim ? 1.6 : 2.5) + (cargo ? 10 : 6) * compression) * smooth(76, 194, z),
            s * 0.7,
          );
    const stretch = fit * w * (1 + (b.build - 1) * 0.39);
    const taper = 1 - 0.07 * smooth(767, 950, z);
    return [
      x + (rx * stretch * taper + bias + fold) * sin(a),
      y + cy + (ry * stretch + bias + fold) * cos(a),
      z,
    ];
  };
  const pin: Pin = ([x, , z]) =>
    z > 746
      ? between(leg, "pelvis", smooth(752, 942, z + 76 * (1 - smooth(0, 100, abs(x)))))
      : between(shin, leg, smooth(428, 558, z));
  b.fix(pin);
  const material = bare ? (b.spec.legs === "tights" ? "dark" : "skin") : "bottom";
  const start = chrome ? 462 : 74;
  if (bare) b.sheet(material, 20, 42, (u, v) => cut(tau * u, start + (992 - start) * v));
  else {
    // One continuous piece per leg. At the inside seam the two edges meet
    // below the fork. Above it each edge becomes the front or back rise.
    // This keeps the thigh and seat continuous even in a high step.
    const wide = (b.curved ? 182 : 178) * (1 + (b.build - 1) * 0.47);
    const hips: Profile = [
      [793, wide + 5, 107, 10],
      [862, wide + 3, 115, -1],
      [907, wide, 122, -4],
      [946, wide - 4, 118, -3],
      [989, wide - 10, 114],
      [1030, wide - 22, 106],
      [1050, wide - 29, 99],
    ];
    const rise = (u: number, z: number, extra = 0): V => {
      const theta = Math.PI * u,
        a = s * (theta * 2 - Math.PI / 2);
      const p = cut(a, z, extra);
      if (z < 704) return p;
      const [w, d, cy] = interpolate(hips, z);
      const arc = sin(theta);
      const join = smooth(717, 900, z);
      const delta = 3 * peak(z - 900, 93) * sin(arc * 7 + 0.055 * z) * arc;
      const x =
        abs(p[0]) -
        max(0, 1 - arc * 1.61) ** 2 *
          abs(cut((-s * Math.PI) / 2, z, extra)[0]) *
          smooth(704, 805, z);
      // Gather at the inseam, then open into the wider hip curve.
      const flatten = smooth(730, 868, z - 34 * (1 - arc));
      const ease = smooth(0.45, 0, arc) * smooth(704, 805, z);
      const y = cy + (d + delta + extra) * round(cos(theta), 0.9);
      const front = cy + (y - cy) * smooth(805, 862, z);
      return [
        s * ((1 - join) * x + join * (w + extra) * arc),
        (p[1] + (y - p[1]) * flatten) * (1 - ease) + front * ease,
        z,
      ];
    };
    const grid = chrome ? 23 : 43;
    b.sheet(
      "bottom",
      24,
      grid + 16,
      (u, v) => {
        const row = v * (grid + 16);
        return rise(
          r ? u : 1 - u,
          row < grid
            ? start + ((805 - start) * row) / grid
            : 805 + ((1050 - 805) * (row - grid)) / 16,
        );
      },
      false,
    );
    for (const o of [0, 1]) {
      b.line(
        o ? "bottom" : "inner",
        10,
        (t) => rise(0.085 + t * 0.3, 978 - t * t * 83, 1 + o * 2),
        o ? 2.4 : 3,
        5,
        o ? 0.85 : 0.65,
      );
    }
    b.bead("metal", rise(0.09, 974, 3), [3.5, 3.5, 3.5], 6);
    if (r) {
      b.line("bottom", 9, (t) => rise(0.006, 864 + 133 * t, 1), 3.4, 5, 0.64);
      b.line(
        "bottom",
        10,
        (t) => rise(0.012 + 0.036 * smooth(0, 0.32, t), 858 + 139 * t, 2),
        2.3,
        5,
        0.79,
      );
    }
  }
  if (!bare) {
    // The outseam creases over the knee and follows the tibia as the leg turns.
    const seam = (t: number, a: number, r: number) => cut(s * a, start + 71 + (786 - start) * t, r);
    b.line("inner", 32, (t) => seam(t, 1.58, 0), 2.8, 5, 0.85);
    b.line("bottom", 32, (t) => seam(t, 1.64, 1), 2, 5);
    for (const z of [228, 518, 676]) {
      if (z < start) continue;
      b.line("bottom", 18, (t) => cut(tau * t, z + 9 * cos(tau * t + s), 1), 1.8, 5, 0.71);
    }
    if (cargo) {
      const [x, y] = center(683);
      const outer = x + s * (91 + 19 * (b.build - 1));
      for (const z of [620, 735]) {
        b.sheet("inner", 18, 2, (t, v) => cut(tau * t, z + 17 * v, 3), true, 0.78);
        b.plate("metal", [x + s * 54, y + 73, z + 8], [12, 6, 9], 3);
      }
      b.plate("bottom", [outer, y, 694], [24, 62, 72], 10);
      b.plate("inner", [outer + s * 8, y + 1, 727], [21, 64, 22], 6);
      b.plate("leather", [outer + s * 24, y + 2, 704], [5, 10, 37], 2);
      b.plate("metal", [outer + s * 28, y + 2, 686], [4, 11, 9], 2);
      b.plate("trim", [outer + s * 30, y + 32, 729], [3, 12, 4], 1);
    }
  }
  if (b.stuff.has("kneepads")) {
    const [x, y, z] = knee,
      face = y + 62;
    for (const k of [-53, 52])
      b.sheet("dark", 16, 1, (t, v) => cut(t * tau, z + k + 22 * (v - 0.5), 5));
    b.plate("inner", [x, face, z], [63, 29, 76], 21);
    b.plate("leather", [x, face + 17, z], [54, 25, 60], 16);
    for (let i = -1; i < 2; i++) b.plate("dark", [x, face + 41, z + i * 18], [30, 3, 3], 2);
    b.plate("trim", [x + 31 * s, face + 41, z + 34], [12, 3, 3], 2);
  }
  if (chrome) {
    b.fix(shin);
    for (const [mat, z0, z1, off] of [
      ["metal", 83, 467, -3],
      ["dark", 390, 456, 1],
      ["inner", 123, 162, 3],
      ["glow", 340, 346, 1],
    ] as const) {
      b.sheet(mat, 16, 8, (t, v) => cut(t * tau, z0 + (z1 - z0) * v, off));
    }
    for (const a of [-1.3, -0.65, 0.65, 1.3]) b.line("dark", 7, (t) => cut(a, 165 + t * 218), 4, 5);
  }
}
export function lower(b: Form) {
  for (const s of [1, -1] as const) {
    trouser(b, s);
    shoe(b, s);
  }
}
