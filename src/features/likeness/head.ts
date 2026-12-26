import { sign, type Chrome } from "./chrome";
import type { Likeness } from "@/engine/likeness";
import type { V } from "../play/people/frames";
import type { Made } from "../play/people/peopleSheet";
import { Sculpt, tau } from "./sculpt";
import { hairOn } from "./hair";

const bump = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const clamp = (x: number) => Math.max(0, Math.min(x, 1));
/** The brow, nose bridge, eyes, cheekbones, lips and marks all use the
 * same skin surface. A change to the jaw cannot leave a floating scar. */
export function sculptHead(f: Likeness, covered = false, chrome?: Chrome) {
  const b = new Sculpt();
  const [cheek, jaw, length] = {
    angular: [0, -7, 2],
    round: [4, 4, -5],
    long: [-4, -3, 8],
    heart: [2, -10, -3],
    square: [2, 10, 2],
    oval: [0, 0, 0],
  }[f.face] as [number, number, number];
  const width = f.frame === "curved" ? -3 : 1;
  const lower = (z: number) => clamp((-z - 17) / 92) ** 1.6;
  const rx = (z: number) => {
    const dome = Math.sqrt(Math.max(0.0001, 1 - ((z - 14) / 110) ** 2));
    const arch = (81 + width + cheek * bump(z + 18, 28)) * dome;
    const chin =
      (74 + width + jaw) * Math.sqrt(Math.max(0.0001, 1 - ((z + 29) / (80 + length)) ** 2));
    return z > 0 ? arch : Math.max(arch, chin);
  };
  const chin = 109 + length;
  const front = (x: number, z: number) => {
    const w = rx(z),
      ax = Math.abs(x);
    const t = Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
    const tip = f.nose === "wide" ? 15 : f.nose === "narrow" ? 9 : 11.5;
    const offset = f.nose === "crooked" ? 5 * bump(z + 16, 15) : 0;
    const bone =
      8 * bump(ax - 44, 19) * bump(z + 21, 16) +
      5 * bump(ax - 30, 30) * bump(z - 17, 10) -
      (f.face === "round" ? 1 : 4) * bump(ax - 54, 17) * bump(z + 47, 19);
    const nose =
      (15 * bump(z + 12, 29) + 16 * bump(z + 30, 10)) * bump(x - offset, tip) +
      11 * bump(z + 34, 7) * bump(ax - 11, 7) -
      1.8 * bump(x, 3.2) * bump(z + 46, 6);
    const mouth =
      9 * bump(x, 32) * bump(z + 59, 16) +
      8 * bump(x, 24) * bump(z + 92, 12) -
      1.8 * bump(z + 73, 6) * bump(x, 14);
    const socket = 7 * bump(ax - 33, 21) * bump(z - 2, 12);
    const depth = 95 * Math.sqrt(Math.max(0, 1 - ((z - 13) / 111) ** 2));
    const j = lower(z);
    const center = -6 + 49 * j;
    const face = Math.max(depth, 68 * Math.sqrt(Math.max(0, 1 - ((z + 34) / (75 + length)) ** 2)));
    return center + (face + bone + mouth - socket) * t ** 0.73 + nose * t;
  };
  b.sheet("skin", 88, 72, (u, v) => {
    const a = u * tau,
      z = (124 - chin) / 2 + ((124 + chin) / 2) * Math.sin((v - 0.5) * 3.139);
    const x = rx(z) * Math.sin(a);
    const j = lower(z);
    const back =
      -6 + 49 * j + 104 * Math.cos(a) * Math.sqrt(Math.max(0, 1 - ((z - 14) / 110) ** 2));
    return [x, Math.cos(a) > 0 ? front(x, z) : back, z];
  });
  const on = (x: number, z: number, lift = 1.2): V => [x, front(x, z) + lift, z];
  const line = (mat: Made, coords: [number, number][], r: number | number[], lift = 1, open = 1) =>
    b.strand(
      mat,
      coords.map(([x, z]) => on(x, z, lift)),
      r,
      1,
      6,
      open,
    );
  const eyeH = { wide: 7.5, narrow: 4.5, almond: 5.8, hooded: 5.1 }[f.eyes];
  const brow = { natural: 3.6, arched: 3.2, heavy: 5.6, fine: 2.1 }[f.brow];
  for (const s of [-1, 1]) {
    // Helix, concha and lobe.
    const side = (81 + width) * s;
    b.bead("skin", [side, -7, -10], [13, 15, 29], 14, 0.94);
    b.bead("extra", [side + 5 * s, 5, -9], [7, 4, 16], 10, 0.65);
    b.strand(
      "skin",
      [
        [side, 4, -29],
        [side + 9 * s, 5, -6],
        [side + 8 * s, 3, 11],
        [side, 7, 10],
        [side - 3 * s, 7, 2],
      ],
      [2, 3, 4, 3, 1],
    );
    if (f.metal === "earrings" || f.metal === "both") {
      b.flex(5, ([, , z]) => [0, 0, Math.max(0, -z - 31)]);
      b.bead("metal", [side, 6, -31], [4, 4, 4]);
      b.strand(
        "metal",
        Array.from(
          { length: 13 },
          (_, i) =>
            [side + 8 * Math.cos((i * tau) / 12), 5, -41 + 11 * Math.sin((i * tau) / 12)] as V,
        ),
        1.55,
      );
    }
    b.flex(0);
    const implant = chrome?.sites.find((l) => l.site === "eye" && sign(l.side) === s);
    const audio = chrome?.sites.find((l) => l.site === "ear" && sign(l.side) === s);
    if (audio && !covered) {
      b.bead("dark", [side + 7 * s, -5, -9], [16, 21, 31], 16);
      b.bead("metal", [side + 10 * s, 1, -8], [15, 19, 25], 16);
      b.bead("dark", [side + 14 * s, 6, -8], [13, 15, 17], 16);
      b.bead("glow", [side + 16 * s, 10, -8], [12, 12, 13], 14);
      b.bead("dark", [side + 20 * s, 11, -8], [10, 9, 9], 14);
      b.strand(
        "metal",
        [
          [side + 9 * s, 6, -22],
          [side + 10 * s, 6, -45],
          [66 * s, 19, -61],
          [46 * s, 5, -80],
        ],
        3,
      );
      b.strand(
        "glow",
        [
          [side + 13 * s, 10, -26],
          [side + 11 * s, 11, -38],
          [70 * s, 21, -58],
        ],
        1.4,
      );
      line(
        "metal",
        [
          [side - 4 * s, 1],
          [s * 67, 4],
          [s * 61, 16],
        ],
        2.3,
        2,
      );
      if (audio.options.includes("sensor_array"))
        b.strand(
          "metal",
          [
            [side + 12 * s, 3, 4],
            [side + 17 * s, -7, 25],
            [side + 17 * s, -18, 55],
          ],
          [4, 3, 1],
        );
    }
    // Almond lids with the iris clipped to the eye opening.
    const eye = (t: number, h: number, offset = 0): V => {
      const x = s * (32 + 17 * t),
        edge = Math.max(0, 1 - t * t);
      const z = 1.8 * t + eyeH * h * edge ** 0.74;
      return [x, front(x, z) + 1.7 + edge * (4.8 - 1.9 * h * h) + offset, z];
    };
    b.flex(2, ([x, , z]) => [0, -11, -z + (1.8 * (s * x - 32)) / 17 - 1.3]);
    b.sheet(implant ? "dark" : "inner", 16, 6, (u, v) => eye((u * 2 - 1) * s, v * 2 - 1), false);
    b.flex(2, ([x, , z]) => [1, -12, -z + (1.8 * (s * x - 32)) / 17 - 1.3]);
    for (const ring of implant ? [1, 0.9, 0.74, 0.57, 0.39] : [1, 0.84, 0.43]) {
      b.sheet(
        implant
          ? ring === 0.9
            ? "glow"
            : ring === 0.57
              ? "top"
              : ring === 1
                ? "metal"
                : "dark"
          : ring === 1 || ring < 0.5
            ? "dark"
            : f.optics === "natural" || chrome?.sites.some((l) => l.site === "eye")
              ? "top"
              : "glow",
        18,
        4,
        (u, v) => {
          const t = 0.38 * ring * v * Math.sin(u * tau) * s;
          const h =
            clamp(
              0.5 +
                (6.35 * ring * v * Math.cos(u * tau) - 1.8 * t) / (2 * eyeH * (1 - t * t) ** 0.74),
            ) *
              2 -
            1;
          return eye(t, h, 1.55 - ring);
        },
      );
    }
    b.bead("white", eye(0.12 * s, 0.35, 1.9), [1.18, 0.72, 1.18], 8);
    b.bead("white", eye(-0.17 * s, -0.35, 1.5), [0.53, 0.4, 0.53], 6);
    // Each lid folds down over the eyeball along its curved surface.
    // The iris and white tuck into the socket as the lids meet.
    for (const h of [1, -1]) {
      b.flex(1, ([x, , z]) => {
        const t = (x * s - 32) / 17;
        if (Math.abs(t) >= 1) return [0, 0, 0];
        const rim = eye(t, h, 0.9);
        const shut = eye(t, -0.27, 2.55);
        const weight = clamp(1 - ((z - rim[2]) * h) / 3.5);
        return [0, (shut[1] - rim[1]) * weight, (shut[2] - rim[2]) * weight];
      });
      b.sheet(
        implant ? "metal" : "skin",
        22,
        3,
        (u, v) => {
          const t = (u * 2 - 1) * s;
          const rim = eye(t, h, 1);
          const fold = h === 1 ? v : 1 - v;
          return [rim[0], rim[1] + 0.85 - fold * 4, rim[2] + h * fold * 3.8];
        },
        false,
        0.88,
      );
      // Translate the whole lash, including its upper edge, to the new lid.
      b.flex(1, ([x, , z]) => {
        const t = (x * s - 32) / 17;
        if (Math.abs(t) >= 1) return [0, 0, 0];
        const rim = eye(t, h, 0.9);
        const shut = eye(t, -0.27, 2.88);
        return [0, shut[1] - rim[1], shut[2] - rim[2] - (z - rim[2]) * 0.44];
      });
      const lash = h === 1 || f.makeup !== "none";
      b.strand(
        lash ? "dark" : "extra",
        [-1, -0.6, 0, 0.56, 1, 1.18].map((t) => eye(t, h, 0.9)),
        [0.4, 1.1, lash ? 1.55 : 0.9, lash && f.makeup !== "none" ? 2.6 : 1.1, 1, 0.1],
      );
    }
    b.flex(3);
    const lift = f.brow === "arched" ? 6 : 0;
    line(
      "bottom",
      [
        [13 * s, 15],
        [22 * s, 18],
        [41 * s, 21 + lift],
        [57 * s, 16],
        [62 * s, 12],
      ],
      [1.5, brow, brow * 0.84, 1.7, 0.2],
      2,
    );
    b.flex(0);
    if (f.eyes !== "wide" || f.age !== "smooth")
      line(
        "extra",
        [
          [18 * s, 8],
          [31 * s, 11],
          [48 * s, 8],
        ],
        [0.2, f.eyes === "hooded" || f.age !== "smooth" ? 1 : 0.63, 0.15],
        0.7,
        0.7,
      );
    if (f.age !== "smooth") {
      line(
        "extra",
        [
          [21 * s, -11],
          [37 * s, -14],
          [50 * s, -8],
        ],
        [0.15, 0.98, 0.3],
        1,
        0.74,
      );
      line(
        "extra",
        [
          [18 * s, -40],
          [26 * s, -50],
          [33 * s, -68],
        ],
        [0.25, 1.15, 0.1],
        0.8,
        0.71,
      );
      if (f.age === "weathered")
        for (const z of [3, -3, -9])
          line(
            "extra",
            [
              [50 * s, 1],
              [62 * s, z],
              [66 * s, z + 1],
            ],
            [0.4, 0.94, 0.2],
            0.75,
            0.68,
          );
    }
    line(
      "extra",
      [
        [6 * s, -39],
        [10 * s, -37],
        [15 * s, -38],
      ],
      [0.5, 1.85, 0.5],
      0.45,
      0.34,
    );
    if (f.freckles)
      for (let i = 1; i < 31; i++) {
        const p = on(
          s * (11 + 42 * (0.5 + 0.5 * Math.sin(31.3 * i * i + s))),
          -21 + 9 * Math.sin(i * 7.12 + s * 2) - 4 * Math.cos(i * i),
          0.52,
        );
        b.bead("extra", p, [i % 3 ? 0.63 : 1.04, 0.58, i % 3 ? 0.67 : 1.1], 6, 0.92);
      }
    if (implant) {
      line(
        "dark",
        [
          [49 * s, 11],
          [58 * s, 8],
          [61 * s, -5],
          [51 * s, -17],
          [32 * s, -18],
        ],
        3.5,
        1.6,
      );
      line(
        "metal",
        [
          [49 * s, 11],
          [58 * s, 8],
          [61 * s, -5],
          [51 * s, -17],
          [32 * s, -18],
        ],
        2,
        4,
      );
      line(
        "glow",
        [
          [52 * s, -16],
          [45 * s, -19],
          [33 * s, -19],
        ],
        1.5,
        5,
      );
      for (let j = 0; j < 3; j++)
        b.bead("glow", on((51 + 3 * j) * s, 14 - j * 2, 3.2), [1.2, 1.2, 1.2], 7);
      if (
        implant.options.includes("targeting_scope") ||
        implant.options.includes("cybereye_dartgun")
      ) {
        b.bead("metal", on(54 * s, 0, 4), [6, 6, 6]);
        b.bead("dark", on(54 * s, 0, 9), [4, 3, 4]);
        b.bead("glow", on(54 * s, 0, 11), [2, 2, 2]);
      }
    } else if (f.optics === "cybernetic" && !chrome?.sites.some((l) => l.site === "eye")) {
      line(
        "metal",
        [
          [49 * s, 9],
          [56 * s, 6],
          [57 * s, -5],
          [50 * s, -13],
          [41 * s, -14],
        ],
        2.1,
        2,
      );
      line(
        "glow",
        [
          [53 * s, -12],
          [46 * s, -16],
          [40 * s, -16],
        ],
        1.1,
        2.6,
      );
    }
    if (f.optics === "mirrorshades") {
      b.bead("dark", [s * 33, 100, -1], [34, 8, 22], 20);
      b.bead("metal", [s * 33, 102, 0], [33, 9, 19], 20);
      b.strand(
        "glow",
        [
          [s * 10, 110, 1],
          [s * 34, 112, 4],
          [s * 61, 107, 7],
        ],
        [0.9, 1.75, 1],
      );
      b.strand(
        "dark",
        [
          [s * 62, 100, 6],
          [s * 79, 59, 8],
          [s * 82, -3, 7],
        ],
        3,
      );
    }
  }
  if (f.optics === "mirrorshades")
    b.strand(
      "dark",
      [
        [-10, 109, 5],
        [0, 112, 7],
        [10, 109, 5],
      ],
      3,
    );
  if (f.metal === "septum" || f.metal === "both")
    b.strand(
      "metal",
      Array.from({ length: 15 }, (_, i) => {
        const t = (i * tau) / 14;
        // The upper arc enters the septum. Measure from this nose
        // rather than floating at the tip of the widest preset.
        return [
          6.8 * Math.sin(t),
          front(0, -38) - 1.6 - 4.1 * Math.cos(t),
          -41 + 6.8 * Math.cos(t),
        ] as V;
      }),
      1.45,
    );
  b.flex(4);
  const lipZ = -60 - length * 0.32;
  for (const h of [-1, 1]) {
    b.sheet(
      "lip",
      26,
      5,
      (u, v) => {
        const t = 2 * u - 1;
        const z =
          lipZ +
          (t * t - 0.6) * 1.3 +
          h *
            (1 - t * t) *
            (h === 1 ? 4.1 + 2.5 * bump(Math.abs(t) - 0.3, 0.22) : 6) *
            (h === 1 ? v : 1 - v);
        return on(t * 23, z, 1 + (1 - t * t) * (2 + Math.sin(v * 2.8) * 2));
      },
      false,
      h > 0 ? 0.68 : 1,
    );
  }
  line(
    "dark",
    [
      [-23, lipZ],
      [-10, lipZ - 1],
      [0, lipZ - 0.8],
      [10, lipZ - 1],
      [23, lipZ],
    ],
    [0.2, 0.7, 0.85, 0.7, 0.2],
    4,
  );
  b.flex(0);
  if (f.scar !== "none") {
    const path: [number, number][] =
      f.scar === "brow"
        ? [
            [-45, 37],
            [-39, 23],
            [-37, 16],
            [-32, 10],
          ]
        : [
            [52, -9],
            [43, -27],
            [40, -30],
            [31, -51],
          ];
    line("extra", path, [0.1, 2.1, 1.7, 0.1], f.scar === "brow" ? 6 : 1.4, 0.74);
  }
  if (chrome?.threading) {
    for (const s of [-1, 1]) {
      line(
        "metal",
        [
          [67 * s, -12],
          [59 * s, -26],
          [47 * s, -36],
          [45 * s, -53],
          [32 * s, -70],
        ],
        1.6,
        2,
      );
      line(
        "dark",
        [
          [62 * s, -22],
          [64 * s, -31],
          [48 * s, -43],
        ],
        1.15,
        1.8,
      );
    }
  }
  if (chrome?.tattoo) {
    for (const j of [0, 1, 2]) {
      line(
        "glow",
        [
          [-57 + j * 6, -25],
          [-50 + j * 6, -33],
          [-40 + j * 6, -34],
          [-34 + j * 6, -42],
        ],
        1.25,
        2.8,
      );
      b.bead("glow", on(-34 + j * 6, -42, 2.8), [1.7, 1.7, 1.7], 7);
    }
  }
  if (f.ink === "teardrop")
    b.strand("dark", [on(-44, -13), on(-44, -21), on(-44, -26)], [0.3, 3.5, 0.3]);
  if (f.ink === "circuit") {
    for (const k of [0, 5])
      line(
        "dark",
        [
          [-60 + k, 10],
          [-60 + k, -19],
          [-45 + k, -29],
          [-42 + k, -40],
        ],
        1.4,
        1.7,
      );
    b.bead("glow", on(-37, -40, 2), [2.6, 2, 2.6]);
  }
  if (f.beard === "full" || f.beard === "stubble" || f.beard === "goatee") {
    const full = f.beard === "full",
      half = f.beard === "goatee" ? 0.64 : 1.48;
    b.sheet(
      f.beard === "stubble" ? "leather" : "bottom",
      40,
      18,
      (u, v) => {
        const a = (2 * u - 1) * half;
        const edge = Math.abs(a) / half;
        const base = -chin + 1 + edge ** 3 * 44;
        const top =
          (full || f.beard === "stubble"
            ? -72 + 55 * edge ** 1.92 + 5 * bump(edge - 0.43, 0.08) + 3 * bump(edge, 0.11)
            : -73 + 16 * edge) +
          1.08 * Math.sin(52 * a);
        const z = base + v * (top - base);
        const x = rx(z) * Math.sin(a);
        const grow = (full ? 16 : f.beard === "goatee" ? 8 : 0) * (1 - edge ** 3) * (1 - v ** 2);
        return [x * (1 + grow / 150), front(x, z) + 1.3 + grow * 0.7, z - grow * (1 - v)];
      },
      false,
    );
    if (full) {
      b.bead("bottom", [0, 44, -chin + 4], [34, 30, 19], 16);
      for (const s of [-1, 1]) {
        b.strand(
          "bottom",
          [
            [s * (76 + width), 9, -9],
            [s * (72 + width), 14, -34],
            [s * 60, 37, -67],
            [s * 40, 54, -90],
            [s * 9, 65, -chin + 2],
          ],
          [2, 7, 11, 16, 13],
          1.2,
          10,
        );
        for (let i = 0; i < 12; i++) {
          const x = s * (i * 2.7 + 1),
            z = -77 + Math.abs(x) * 0.22;
          line(
            "bottom",
            [
              [x, z],
              [x, z - 7],
              [x * 0.91, -98],
            ],
            [1, 3, 1],
            6,
            0.72 + (i % 3) * 0.1,
          );
        }
      }
    }
  }
  if (f.beard !== "none" && f.beard !== "stubble")
    for (const s of [-1, 1])
      line(
        "bottom",
        [
          [s * 0.3, -48],
          [s * 12, -49],
          [s * 22, -53],
          [s * 28, f.beard === "full" ? -68 : -62],
        ],
        [2.7, 5, 5, f.beard === "full" ? 2.5 : 0.7],
        4,
      );
  hairOn(b, chrome?.techhair && !f.accent ? { ...f, accent: chrome.color } : f, covered);
  return b.finish();
}
