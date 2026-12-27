import type { Head } from "../figure";
import {
  type V,
  type Made,
  type Profile,
  Form,
  sideList,
  tau,
  sin,
  cos,
  abs,
  smooth,
  interpolate,
} from "./form";

function shield(b: Form, combat: boolean) {
  // A bowed pane, a rubber seal, the emitter and two little readouts.
  const lens = (u: number, v: number, r = 0): V => {
    const a = (u - 0.5) * (combat ? 2.76 : 3.02);
    const high = combat ? 36 : 22;
    return [
      (combat ? 111 + r : 98 + r) * sin(a),
      (128 + r) * cos(a) - 3,
      (2 * v - 1) * high + 13 * abs(sin(a)) ** 2 - 7 * cos(a),
    ];
  };
  b.sheet("dark", 32, 7, (u, v) => lens(u, v), false);
  if (!combat) b.sheet("extra", 26, 4, (u, v) => lens(u, 0.21 + 0.64 * v, 2), false, 0.72);
  for (const edge of [0, 1]) {
    b.line(combat ? "extra" : "metal", 28, (t) => lens(t, edge), combat ? 8 : 3);
    b.line("inner", 28, (t) => lens(t, 0.1 + 0.8 * edge, 1.2), 1.4);
  }
  b.line("glow", 16, (t) => lens(0.22 + t * 0.56, 0.59, 3), combat ? 3.8 : 2.4);
  for (let j = 0; j < 4; j++)
    b.line("glow", 4, (t) => lens(0.18 + t * (0.083 - 0.014 * j), 0.48 - j * 0.07, 3), 1.12, 5);
  for (const s of sideList) {
    b.plate("dark", [99 * s, 19, 7], [17, 30, 23], 7);
    b.plate("metal", [113 * s, 16, 5], [6, 12, 12], 4);
    if (!combat)
      b.pipe(
        "dark",
        [
          [94 * s, 47, 7],
          [97 * s, 6, 12],
          [86 * s, -35, -11],
        ],
        6,
      );
  }
}

function helmet(b: Form) {
  b.rings(
    "extra",
    [
      [4, 93, 119, -5],
      [23, 113, 128, 0],
      [48, 110, 127, -3],
      [88, 98, 111, -9],
      [121, 74, 85, -8],
      [137, 49, 54, -9],
      [145, 12, 13, -12],
      [145, 1, 1, -12],
    ],
    32,
    undefined,
    1,
    0.82,
  );
  b.rings(
    "inner",
    [
      [-120, 49, 65, 2],
      [-108, 74, 99, -8],
      [-65, 98, 112, -10],
      [27, 108, 124, -8],
    ],
    28,
  );
  shield(b, true);
  for (const s of sideList) {
    b.pipe(
      "dark",
      [
        [s * 91, 35, -7],
        [s * 101, -9, 5],
        [s * 81, -57, -4],
        [s * 70, -75, -48],
      ],
      19,
    );
    b.plate("extra", [s * 103, -20, -2], [18, 49, 47], 15);
    b.plate("dark", [s * 119, -23, -7], [11, 38, 37], 10);
    b.plate("metal", [s * 128, -19, -10], [6, 24, 22], 4);
    b.plate("trim", [s * 134, -19, -8], [2, 12, 3], 2);
    b.pipe(
      "extra",
      [
        [s * 96, 13, -26],
        [s * 88, 44, -61],
        [s * 59, 77, -96],
        [s * 21, 108, -102],
      ],
      [25, 21, 23, 18],
    );
    b.pipe(
      "metal",
      [
        [s * 94, 26, -34],
        [s * 82, 62, -61],
        [s * 63, 86, -86],
        [s * 29, 119, -94],
      ],
      4,
    );
    const groove = (t: number, d = 0): V => [
      s * (39 + 21 * sin(t * Math.PI) + d),
      -8 + 111 * cos(t * Math.PI),
      36 + 99 * sin(t * Math.PI),
    ];
    b.line("inner", 17, (t) => groove(t), 4.6);
    b.line("trim", 17, (t) => groove(t, 6), 2.7);
  }
  b.plate("extra", [0, 92, -73], [62, 32, 41], 22);
  b.plate("dark", [0, 122, -80], [32, 4, 21], 4);
  for (const i of [-1, 0, 1]) b.plate("metal", [0, 126, -80 + 9 * i], [24, 3, 2], 2);
  b.plate("dark", [0, 121, 57], [24, 9, 17], 4);
  b.plate("trim", [0, 128, 58], [13, 4, 7], 2);
}

function hood(b: Form, wrap: boolean) {
  const pigment = wrap ? "extra" : "top";
  const rows: Profile = [
    [-199, 154, 137, -22],
    [-155, 135, 118, -21],
    [-119, 114, 119, -19],
    [-40, 107, 133, -14],
    [17, 108, 135, -11],
    [67, 102, 129, -15],
    [105, 91, 103, -20],
    [133, 61, 63, -26],
    [148, 32, 28, -33],
    [154, 1, 1, -39],
  ];
  const opening = (z: number) => 0.83 * smooth(-205, -42, z) * smooth(102, 62, z);
  const cloth = (u: number, v: number, offset = 0): V => {
    const z = -199 + v * 353,
      s = opening(z),
      a = s + u * (tau - 2 * s);
    const [w, d, y] = interpolate(rows, z);
    const fold = (sin(6 * a + z * 0.035) * 7 + sin(12 * a + 0.021 * z) * 4) * smooth(90, -123, z);
    return [(w + fold + offset) * sin(a), y + (d + fold + offset) * cos(a), z];
  };
  b.sheet(pigment, 34, 35, (u, v) => cloth(u, v), false);
  b.sheet("inner", 22, 23, (u, v) => cloth(1 - u, v, -12), false, 0.61);
  for (const u of [0, 1]) {
    b.line("inner", 36, (t) => cloth(u, t), 7.1);
    b.line(pigment, 32, (t) => cloth(u, t, 5), 4.5);
    b.line(wrap ? "trim" : "top", 25, (t) => cloth(u === 0 ? 0.025 : 0.975, t, 1.6), 2);
  }
  b.line(pigment, 27, (t) => cloth(0.5, t, 1), 3, 5, 0.69);
  if (wrap)
    b.pipe(
      "extra",
      [
        [65, 72, -101],
        [17, 86, -133],
        [-77, 122, -159],
        [-89, 116, -209],
      ],
      [25, 32, 36, 24],
      10,
      0.52,
    );
}

export function headgear(b: Form, { hat }: Head) {
  if (!hat) return;
  if (hat === "helmet") return helmet(b);
  if (hat === "hood" || hat === "headscarf") return hood(b, hat === "headscarf");
  if (hat === "visor") return shield(b, false);
  const hard = hat === "hardhat" || hat === "firehat",
    peak = hat === "peaked";
  const knit = hat === "beanie" || hat === "scrubcap";
  const width = hard ? 106 : knit ? 100 : 97;
  const cap = (t: number, v: number, r = 0): V => {
    const a = t * tau,
      h = v * 1.572;
    const rise = hat === "beanie" ? 141 : hat === "scrubcap" ? 108 : hard ? 119 : 113;
    const pleat = knit ? 3 * sin(a * 25 + 0.35 * h) + 2 * cos(10 * a) : 0;
    const radius =
      r +
      width +
      pleat +
      (peak ? 33 * sin(v * Math.PI) : hat === "beanie" ? 16 * sin(v * Math.PI) : 0);
    return [
      radius * cos(h) * sin(a),
      -7 + (radius + 18) * cos(a) * cos(h) - (hat === "beanie" ? v * v * 47 : 0),
      26 + rise * sin(h) + cos(a) * 11 * cos(h),
    ];
  };
  if (hat !== "bandana") {
    b.sheet("extra", knit ? 52 : 30, 18, (t, v) => cap(t, v));
    b.line("inner", 36, (t) => cap(t, 0), 4.6);
    for (let k = 0; k < 6; k++) b.line("extra", 14, (t) => cap(k / 6, t, 0.6), 2.2, 5, 0.67);
  }
  if (hat === "bandana" || knit || peak) {
    const wrap = hat === "bandana";
    const band = (u: number, t: number): V => {
      const a = u * tau,
        w = width + (wrap ? 10 : 7) + 2.4 * sin(2 * a + 4 * t);
      return [
        sin(a) * w,
        cos(a) * (w + 19) - 7,
        (hat === "beanie" ? 6 : 19) +
          t * (hat === "beanie" ? 59 : wrap ? 39 : 33) +
          14 * cos(a) +
          5 * sin(2 * a + t),
      ];
    };
    b.sheet(peak ? "dark" : "extra", 40, 6, band);
    b.line(peak ? "trim" : "extra", 40, (t) => band(t, 0.84), 3, 6, 0.8);
    if (hat === "beanie")
      for (let i = 0; i < 52; i++) b.line("extra", 4, (v) => band(i / 52, v), 2.6, 5, 0.72);
    b.plate("dark", [53, 89, 50], [18, 6, 10], 4);
    b.plate("trim", [53, 96, 53], [12, 2, 3], 1);
    if (wrap) {
      b.bead("extra", [36, -119, 16], [28, 23, 19]);
      for (const s of sideList)
        b.pipe(
          "extra",
          [
            [34, -120, 18],
            [46 + s * 17, -134, 0],
            [59 + s * 35, -152, -44],
            [78 + s * 38, -136, -85],
          ],
          [14, 17, 12, 2],
          6,
          0.43,
        );
    }
  }
  if (hat === "cap" || peak) {
    const brim = (u: number, v: number): V => {
      const x = (u - 0.5) * 162;
      return [x, 99 + v * (peak ? 60 : 79) - 0.0059 * x * x, 38 - 0.0021 * x * x - v * 7];
    };
    b.sheet(peak ? "dark" : "extra", 20, 5, (u, v) => brim(1 - u, v), false);
    b.line("extra", 20, (t) => brim(t, 1), 5.5);
    b.line(peak ? "trim" : "glow", 14, (t) => brim(0.12 + t * 0.76, 1.02), 1.55);
    b.plate(peak ? "metal" : "inner", [0, 111, 78], [19, 9, 20], 6);
    b.plate("trim", [0, 120, 78], [11, 3, 7], 2);
  }
  if (hat === "brim" || hard) {
    const soft = hat === "brim",
      fire = hat === "firehat";
    const brim = (u: number, v: number): V => {
      const a = u * tau,
        x = sin(a),
        y = cos(a);
      return [
        (88 + v * (soft ? 73 : 38)) * x,
        -4 + (109 + v * (soft ? 63 : fire ? 82 : 52)) * y + (fire ? -15 : 0),
        42 + v * (14 * x * x - 7 * y) + 6 * sin(a + 0.6),
      ];
    };
    b.sheet("extra", 32, 4, (u, v) => brim(1 - u, v), true);
    b.line("inner", 32, (u) => brim(u, 1), 3.5);
    b.line("trim", 32, (u) => cap(u, 0.16, 2), 7, 7);
    if (soft) b.line("inner", 32, (u) => cap(u, 0.11, 2), 4, 5);
  }
  if (hard) {
    for (const s of [-1, 0, 1])
      b.line(
        "extra",
        16,
        (t) => [s * 37, -3 + 111 * cos(Math.PI * t), 46 + 105 * sin(Math.PI * t) - 6 * abs(s)],
        9,
      );
    b.plate("dark", [0, 113, 83], [31, 17, 22], 6);
    b.plate("metal", [0, 129, 84], [25, 7, 18], 5);
    b.plate("glow", [0, 135, 85], [19, 3, 11], 2);
    if (hat === "firehat") shield(b, false);
  }
  if (hat === "chef") {
    b.rings(
      "extra",
      [
        [64, 91, 97],
        [120, 102, 118],
        [164, 129, 147],
        [189, 120, 135],
        [208, 76, 98],
        [213, 1, 1],
      ],
      32,
    );
    b.line("trim", 26, (t) => [98 * sin(tau * t), 111 * cos(tau * t), 104], 4);
  }
}
