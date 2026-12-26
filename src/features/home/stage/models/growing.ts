/** What somebody made upstairs at GraffitiX, and what grew at Nana Meow's. */
import type { Builder } from "../build";
import type { V3 } from "../view";
import { LEAF, picture, pot } from "./having";
import {
  black,
  chrome,
  clay,
  curve,
  enamel,
  glass,
  lit,
  matt,
  mixed,
  neon,
  shaded,
  some,
  steel,
  wood,
  type Make,
} from "./kit";

const TWICE = [-1, 1] as const;
const plinth = (b: Builder, wide: number, h: number, color: string) => {
  b.box(0, 0, 0, wide, wide, h, enamel(color), 0.01);
  b.box(0, -wide / 2 - 0.004, h * 0.55, 0.12, 0.006, 0.07, steel("#c9b38a"), 0.003);
};
/** Leaves all over a round of branches. */
const crown = (
  b: Builder,
  mid: V3,
  r: V3,
  n: number,
  leaf: (i: number, at: V3, out: V3) => void,
) => {
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996;
    const s = Math.sqrt(1 - z * z);
    const out: V3 = [Math.cos(a) * s, Math.sin(a) * s, z];
    const far = 0.72 + some(i) * 0.3;
    leaf(
      i,
      [mid[0] + out[0] * r[0] * far, mid[1] + out[1] * r[1] * far, mid[2] + out[2] * r[2] * far],
      out,
    );
  }
};

export const GROWING: Record<string, Make> = {
  slab(b, k) {
    const stone = { color: "#8b8a84", gloss: 0.12, pattern: "leather" as const };
    b.box(0, 0.02, 0.04, 1.14, 0.2, 1.24, stone, 0.03);
    // Broken along the top, with the bars still in it.
    for (let i = 0; i < 8; i++)
      b.at(
        -0.5 + i * 0.143,
        0.02 + (some(i) - 0.5) * 0.04,
        1.2 + some(i + 3) * 0.06,
        () => b.box(0, 0, 0, 0.15, 0.17, 0.1, stone, 0.03),
        { roll: some(i + 7) * 40 - 20 },
      );
    for (const x of [-0.42, -0.1, 0.2, 0.46])
      b.tube(
        curve([
          [x, 0.02, 1.2],
          [x + 0.01, 0.02, 1.32],
          [x + (some(x * 9) - 0.5) * 0.12, -0.02, 1.38],
        ]),
        0.009,
        { color: "#7a4a2f", gloss: 0.3, metal: 0.4 },
        { sides: 5 },
      );
    for (const s of TWICE) {
      b.box(s * 0.45, 0, 0, 0.09, 0.44, 0.05, steel("#3a3f48"), 0.008);
      b.box(s * 0.45, -0.12, 0.04, 0.07, 0.03, 0.12, steel("#3a3f48"));
      b.box(s * 0.45, 0.16, 0.04, 0.07, 0.03, 0.12, steel("#3a3f48"));
    }
    const uv = k.picture(`framed-${k.good.picture}`, k.color, 300, 320);
    b.card(
      [
        [-0.55, -0.085, 0.09],
        [0.55, -0.085, 0.09],
        [0.55, -0.085, 1.22],
        [-0.55, -0.085, 1.22],
      ],
      { color: "#ffffff", gloss: 0.12, pattern: "picture" },
      uv,
    );
  },
  hand(b, k) {
    const skin = { color: k.color, gloss: 0.8 };
    b.lathe(
      0,
      0.08,
      0,
      [
        [0.3, 0],
        [0.31, 0.03],
        [0.17, 0.09],
        [0.15, 0.2],
        [0.2, 0.26],
      ],
      skin,
      26,
    );
    // The palm to sit in, the fingers to lean on, and the thumb for an arm.
    b.cushion(0, 0.02, 0.2, 0.84, 0.82, 0.22, skin, 2.7);
    b.at(0, 0.34, 0.33, () => b.cushion(0, 0, 0, 0.8, 0.24, 0.42, skin, 2.6), { tip: -16 });
    for (const [x, long, lean] of [
      [-0.29, 0.38, -7],
      [-0.1, 0.5, -2],
      [0.1, 0.47, 3],
      [0.29, 0.34, 9],
    ] as const)
      b.at(
        x,
        0.42,
        0.6,
        () => {
          b.tube(
            curve([
              [0, 0, 0],
              [0, 0.03, long * 0.45],
              [0, -0.01, long * 0.85],
              [0, -0.06, long],
            ]),
            0.088,
            skin,
            { sides: 12 },
          );
          b.ball(0, -0.06, long, 0.088, skin);
          b.at(
            0,
            -0.135,
            long - 0.01,
            () =>
              b.cushion(
                0,
                0,
                -0.05,
                0.1,
                0.02,
                0.11,
                { color: mixed(k.color, "#ffffff", 0.5), gloss: 0.9 },
                2.4,
              ),
            { tip: 22 },
          );
        },
        { roll: lean },
      );
    b.tube(
      curve([
        [-0.32, 0.22, 0.32],
        [-0.42, 0.0, 0.42],
        [-0.4, -0.22, 0.52],
        [-0.35, -0.34, 0.6],
      ]),
      0.084,
      skin,
      { sides: 12 },
    );
    b.ball(-0.35, -0.34, 0.6, 0.084, skin);
    for (const z of [0.418])
      b.tube(
        curve([
          [0.26, -0.22, z - 0.016],
          [0.05, -0.05, z],
          [-0.1, 0.18, z - 0.004],
        ]),
        0.006,
        { color: shaded(k.color, 0.6), gloss: 0.5 },
        { sides: 4 },
      );
  },
  skull(b, k) {
    plinth(b, 0.44, 0.78, k.color);
    const m = { ...chrome, color: "#c2ccd4" };
    const pit = { color: "#0c0d10", gloss: 0.6 };
    b.cushion(0, 0.05, 0.93, 0.4, 0.46, 0.37, m, 2.3);
    b.cushion(0, -0.1, 0.85, 0.35, 0.25, 0.3, m, 2.8);
    for (const s of TWICE) {
      b.cushion(s * 0.135, -0.12, 0.93, 0.09, 0.16, 0.08, m, 2.4);
      b.cushion(s * 0.085, -0.205, 0.99, 0.115, 0.08, 0.105, pit, 2.3);
      b.ball(s * 0.085, -0.225, 1.042, 0.026, lit(k, 5));
      b.tube(
        curve([
          [s * 0.16, 0.0, 0.94],
          [s * 0.17, -0.06, 0.86],
          [s * 0.1, -0.17, 0.8],
        ]),
        0.026,
        m,
      );
      b.tube(
        [
          [s * 0.2, 0.08, 1.12],
          [s * 0.21, 0.14, 1.1],
          [s * 0.19, 0.2, 1.02],
        ],
        0.008,
        steel("#c9a24a"),
        { sides: 5 },
      );
      b.drum(s * 0.19, 0.06, 1.1, 0.026, 0.02, steel("#c9a24a"), { sides: 12 });
    }
    for (const s of TWICE)
      b.at(s * 0.014, -0.232, 0.935, () => b.cushion(0, 0, 0, 0.022, 0.03, 0.06, pit, 2.3), {
        roll: s * -16,
      });
    b.cushion(0, -0.13, 0.78, 0.2, 0.17, 0.07, m, 3);
    for (let i = 0; i < 8; i++) {
      const x = -0.077 + i * 0.022;
      const y = -0.226 + (x / 0.08) ** 2 * 0.022;
      b.box(x, y, 0.868, 0.0185, 0.02, 0.034, m, 0.004);
      b.box(x, y + 0.006, 0.83, 0.0175, 0.02, 0.032, m, 0.004);
    }
  },
  canvas(b, k) {
    const [w, , h] = k.good.size;
    b.box(0, 0, -h / 2, w - 0.01, 0.05, h, matt("#e8e2d4"), 0.004);
    picture(b, k, 0.012, -0.027);
  },
  wings(b, k) {
    b.box(0, 0.03, -0.14, 0.2, 0.02, 0.24, steel("#23272f"), 0.01);
    for (const s of TWICE) {
      // One long bone along the top, then feather under feather.
      neon(
        b,
        k,
        [
          [s * 0.06, -0.08],
          [s * 0.16, 0.24],
          [s * 0.4, 0.46],
          [s * 0.68, 0.52],
          [s * 0.84, 0.4],
        ],
        { r: 0.014 },
      );
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const x = 0.14 + t * 0.62;
        const top = 0.17 + Math.sin(t * 2.1) * 0.29;
        const foot = -0.36 + t * 0.44 - (i % 2) * 0.03;
        neon(
          b,
          k,
          [
            [s * x, top],
            [s * (x + 0.03), (top + foot) / 2 + 0.05],
            [s * (x + 0.06 + t * 0.03), foot],
            [s * (x - 0.035), foot + 0.1],
            [s * (x - 0.05), (top + foot) / 2],
          ],
          { glow: i % 2 ? mixed(k.glow, "#ffffff", 0.45) : k.glow },
        );
      }
      for (let i = 0; i < 3; i++)
        neon(
          b,
          k,
          [
            [s * (0.1 + i * 0.03), -0.06 - i * 0.02],
            [s * (0.13 + i * 0.05), -0.34 - i * 0.05 + i * i * 0.03],
            [s * (0.07 + i * 0.03), -0.5 + i * 0.05],
          ],
          { r: 0.009 },
        );
      b.tube(
        [
          [s * 0.06, 0.03, -0.05],
          [s * 0.5, 0.03, 0.35],
          [s * 0.8, 0.03, 0.42],
        ],
        0.008,
        steel("#2a2d33"),
        { sides: 5 },
      );
    }
  },
  cube(b, k) {
    b.box(0, 0, 0, 0.52, 0.52, 0.32, enamel(k.color), 0.02);
    b.box(0, 0, 0.32, 0.4, 0.4, 0.02, lit(k, 2.4), 0.008);
    b.box(0, 0, 0.335, 0.34, 0.34, 0.012, black);
    // It isn't resting on anything.
    b.at(
      0,
      0,
      1.02,
      () => {
        const h = 0.225;
        b.box(
          0,
          0,
          -h * 0.86,
          h * 1.72,
          h * 1.72,
          h * 1.72,
          { color: "#101218", gloss: 0.98, metal: 0.6 },
          0.004,
        );
        const p = (x: number, y: number, z: number): V3 => [x * h, y * h, z * h];
        for (const [i, j] of [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ] as const) {
          b.tube([p(-1, i, j), p(1, i, j)], 0.013, lit(k, 2.8), { sides: 6 });
          b.tube([p(i, -1, j), p(i, 1, j)], 0.013, lit(k, 2.8), { sides: 6 });
          b.tube([p(i, j, -1), p(i, j, 1)], 0.013, lit(k, 2.8), { sides: 6 });
        }
        for (const s of TWICE) {
          const c = 0.52;
          for (const line of [
            [p(-c, s * 0.88, -c), p(c, s * 0.88, -c), p(c, s * 0.88, c), p(-c, s * 0.88, c)],
            [p(s * 0.88, -c, -c), p(s * 0.88, c, -c), p(s * 0.88, c, c), p(s * 0.88, -c, c)],
          ])
            b.tube(line, 0.006, lit({ glow: mixed(k.glow, "#ffffff", 0.4), on: k.on }, 3.5), {
              sides: 5,
              shut: true,
            });
        }
      },
      { spin: 32, tip: 35, roll: 45 },
    );
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      b.at(
        Math.cos(a) * (0.26 + some(i) * 0.06),
        Math.sin(a) * (0.26 + some(i) * 0.06),
        0.62 + some(i + 4) * 0.7,
        () =>
          b.box(0, 0, 0, 0.026, 0.026, 0.026, { color: "#1a1d26", gloss: 0.95, metal: 0.6 }, 0.003),
        { spin: i * 40, tip: i * 60 },
      );
    }
  },
  angel(b, k) {
    const m = steel(mixed(k.color, "#ffffff", 0.22), 0.6);
    const dark = steel(shaded(k.color, 0.8), 0.5);
    b.box(0, 0.02, 0, 0.62, 0.58, 0.14, dark, 0.02);
    // A robe made of barrels, hanging straight.
    for (let ring = 0; ring < 2; ring++)
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * Math.PI * 2 + ring * 0.2;
        const r = ring ? 0.13 : 0.2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const top = 1.04 + some(i + ring * 9) * 0.05;
        b.tube(
          [
            [c * r * 1.18, 0.02 + s * r * 0.95, 0.14],
            [c * r * 0.62, 0.03 + s * r * 0.5, top],
          ],
          0.03,
          i % 3 ? m : dark,
          { sides: 8 },
        );
        b.drum(c * r * 1.18, 0.02 + s * r * 0.95, 0.14, 0.037, 0.05, dark, { sides: 10 });
      }
    b.cushion(0, 0.03, 0.98, 0.32, 0.21, 0.44, m, 2.8);
    for (let i = 0; i < 4; i++)
      b.tube(
        [
          [-0.12, -0.075 - Math.sin(i) * 0.004, 1.08 + i * 0.07],
          [0, -0.095, 1.06 + i * 0.07],
          [0.12, -0.075, 1.08 + i * 0.07],
        ],
        0.011,
        dark,
        { sides: 5 },
      );
    b.tube(
      [
        [0, 0.03, 1.38],
        [0, 0.02, 1.48],
      ],
      0.045,
      dark,
    );
    b.at(
      0,
      0.0,
      1.57,
      () => {
        b.ball(0, 0, 0, 0.09, m, 1.22);
        b.cushion(
          0,
          -0.055,
          -0.07,
          0.115,
          0.06,
          0.13,
          steel(mixed(k.color, "#ffffff", 0.3), 0.75),
          2.4,
        );
        for (const s of TWICE) b.box(s * 0.032, -0.088, 0.0, 0.034, 0.008, 0.007, black);
        for (let i = 0; i < 9; i++)
          b.tube(
            curve([
              [-0.05 + i * 0.0125, 0.01, 0.1],
              [-0.09 + i * 0.0225, 0.07, 0.05],
              [-0.1 + i * 0.025, 0.1, -0.14],
            ]),
            0.013,
            dark,
            { sides: 5 },
          );
      },
      { tip: 14 },
    );
    // Hands open, holding nothing.
    for (const s of TWICE) {
      b.tube(
        curve([
          [s * 0.15, 0.03, 1.36],
          [s * 0.24, -0.02, 1.16],
          [s * 0.2, -0.2, 1.08],
          [s * 0.15, -0.29, 1.12],
        ]),
        0.034,
        m,
      );
      b.cushion(s * 0.14, -0.31, 1.115, 0.07, 0.1, 0.03, m, 2.4);
      // Wings of slides and blades.
      for (let i = 0; i < 11; i++) {
        const t = i / 10;
        const a = ((74 - t * 118) * Math.PI) / 180;
        const long = 0.6 - Math.abs(t - 0.3) * 0.34;
        const [x, z] = [s * (0.13 + t * 0.06), 1.36 - t * 0.12];
        b.tube(
          [
            [x, 0.17 + t * 0.03, z],
            [x + s * Math.cos(a) * long * 0.55, 0.2 + t * 0.03, z + Math.sin(a) * long * 0.62],
            [
              x + s * Math.cos(a) * long * 0.78,
              0.2 + t * 0.03,
              z + Math.sin(a) * long * 1.02 - 0.03,
            ],
          ],
          0.026 - t * 0.006,
          i % 2 ? m : dark,
          { sides: 5 },
        );
      }
    }
    const halo = Array.from({ length: 24 }, (_, i): V3 => [
      Math.cos((i / 24) * Math.PI * 2) * 0.17,
      0.07 + Math.sin((i / 24) * Math.PI * 2) * 0.04,
      1.8 + Math.sin((i / 24) * Math.PI * 2) * 0.12,
    ]);
    b.tube(halo, 0.012, lit(k, 5), { sides: 7, shut: true });
  },
  cactus(b, k) {
    pot(b, 0.23, 0.32, k.color);
    const flesh = matt("#4a7a4a");
    const column = (x: number, y: number, z: number, r: number, h: number) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const [c, s] = [Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66];
        b.tube(
          [
            [x + c, y + s, z],
            [x + c, y + s, z + h - r * 0.7],
            [x + c * 0.4, y + s * 0.4, z + h - r * 0.1],
          ],
          r * 0.4,
          matt(i % 2 ? "#4a7a4a" : "#416f45"),
          { sides: 6 },
        );
        for (let j = 0; j < h / 0.09; j++) {
          const [px, py, pz] = [
            x + Math.cos(a) * r * 1.05,
            y + Math.sin(a) * r * 1.05,
            z + 0.05 + j * 0.09,
          ];
          if (pz < z + h - r * 0.6)
            b.tube(
              [
                [px, py, pz],
                [px + Math.cos(a) * 0.022, py + Math.sin(a) * 0.022, pz + 0.008],
              ],
              0.0022,
              matt("#e8dcb0"),
              { sides: 3 },
            );
        }
      }
      b.ball(x, y, z + h - r * 0.5, r * 0.72, flesh);
    };
    column(0, 0, 0.28, 0.1, 0.98);
    b.tube(
      curve([
        [0.08, 0, 0.62],
        [0.17, 0, 0.62],
        [0.185, 0, 0.72],
      ]),
      0.05,
      flesh,
    );
    column(0.185, 0, 0.7, 0.052, 0.33);
    b.tube(
      curve([
        [-0.08, 0.01, 0.76],
        [-0.16, 0.01, 0.76],
        [-0.175, 0.01, 0.84],
      ]),
      0.042,
      flesh,
    );
    column(-0.175, 0.01, 0.83, 0.045, 0.24);
    for (const [x, z] of [
      [0, 1.27],
      [0.185, 1.04],
    ] as const) {
      for (let i = 0; i < 7; i++)
        b.leaf(
          [x, 0, z - 0.01],
          [Math.cos(i * 0.9), Math.sin(i * 0.9), 0.9],
          0.075,
          0.035,
          0.8,
          matt("#e85a8a"),
        );
      b.ball(x, 0, z + 0.012, 0.014, matt("#f0d040"));
    }
    for (let i = 0; i < 8; i++)
      b.ball(
        Math.cos(i * 1.3) * 0.14,
        Math.sin(i * 1.3) * 0.14,
        0.285,
        0.018 + some(i) * 0.012,
        matt("#a89a86"),
        0.7,
      );
  },
  terrarium(b, k) {
    b.drum(0, 0, 0, 0.2, 0.035, wood(k.color), { sides: 28 });
    b.lathe(
      0,
      0,
      0.035,
      [
        [0, 0],
        [0.13, 0],
        [0.175, 0.05],
        [0.185, 0.11],
      ],
      matt("#3a2a1c"),
      26,
    );
    b.lathe(
      0,
      0,
      0.145,
      [
        [0.185, 0],
        [0.15, 0.035],
        [0, 0.05],
      ],
      matt("#3f7a45"),
      26,
    );
    b.lathe(
      0,
      0,
      0.035,
      [
        [0.135, 0],
        [0.19, 0.07],
        [0.205, 0.17],
        [0.18, 0.29],
        [0.1, 0.37],
        [0.07, 0.39],
        [0.07, 0.43],
        [0.085, 0.44],
      ],
      glass("#cfe8e0", 0.16),
      30,
    );
    b.drum(0, 0, 0.465, 0.066, 0.05, matt("#b98a5a"), { sides: 18 });
    b.drum(0, 0, 0.462, 0.05, 0.006, lit(k, 5), { sides: 16 });
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const r = some(i) * 0.09;
      b.leaf(
        [Math.cos(a) * r, Math.sin(a) * r, 0.18],
        [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 1.2],
        0.1 + some(i + 3) * 0.09,
        0.035,
        1.1,
        matt(LEAF[i % 4]!),
      );
    }
    for (const [x, y, h] of [
      [-0.07, -0.08, 0.05],
      [0.05, -0.1, 0.035],
      [0.09, -0.05, 0.06],
    ] as const) {
      b.tube(
        [
          [x, y, 0.17],
          [x, y, 0.18 + h],
        ],
        0.006,
        matt("#efe6d2"),
        { sides: 6 },
      );
      b.cushion(x, y, 0.17 + h, 0.042, 0.042, 0.03, enamel("#c8452f"), 2.2);
    }
    b.cushion(-0.02, 0.05, 0.16, 0.09, 0.07, 0.06, matt("#8a8d92"), 2.4);
  },
  lemon(b, k) {
    pot(b, 0.29, 0.42, k.color);
    b.tube(
      curve([
        [0, 0, 0.36],
        [0.02, 0.01, 0.7],
        [-0.015, 0, 1.0],
        [0, 0, 1.25],
      ]),
      0.026,
      matt("#6b5238"),
    );
    for (const [x, y] of [
      [0.2, 0.05],
      [-0.18, 0.1],
      [0.02, -0.2],
    ] as const)
      b.tube(
        curve([
          [0, 0, 0.98],
          [x * 0.6, y * 0.6, 1.14],
          [x, y, 1.32],
        ]),
        0.013,
        matt("#6b5238"),
        { sides: 6 },
      );
    crown(b, [0, 0, 1.33], [0.33, 0.33, 0.38], 230, (i, at, out) =>
      b.leaf(
        at,
        [out[0] + some(i) - 0.5, out[1] + some(i + 5) - 0.5, out[2] * 0.6 + 0.35],
        0.12,
        0.062,
        0.9,
        matt(LEAF[i % 4]!),
      ),
    );
    crown(b, [0, 0, 1.3], [0.34, 0.34, 0.34], 17, (i, [x, y, z]) =>
      b.cushion(
        x,
        y,
        z - 0.07,
        0.066,
        0.066,
        0.086,
        { color: i % 5 === 3 ? "#b8c83a" : "#f2cf2c", gloss: 0.55 },
        2.2,
      ),
    );
  },
  moss(b, k) {
    b.box(0, 0.06, -0.54, 1.46, 0.06, 1.08, wood(shaded(k.color, 0.7)), 0.006);
    for (const s of TWICE) {
      b.box(s * 0.725, 0.02, -0.55, 0.045, 0.14, 1.1, wood(k.color, "woodZ"), 0.008);
      b.box(0, 0.02, s * 0.527 - 0.022, 1.45, 0.14, 0.045, wood(k.color), 0.008);
    }
    const greens = ["#4f7a35", "#6b9a3f", "#2f6b3a", "#86a84a", "#3f8a55"];
    for (let i = 0; i < 70; i++) {
      const r = 0.07 + some(i + 11) * 0.08;
      const [x, z] = [(((i * 0.618) % 1) - 0.5) * 2 * (0.7 - r), (some(i) - 0.5) * 2 * (0.5 - r)];
      b.cushion(
        x,
        0.03,
        z - r * 0.8,
        r * 2,
        0.09 + some(i + 2) * 0.05,
        r * 1.7,
        matt(greens[Math.floor(some(i + 4) * 5)]!),
        2.2,
      );
    }
    for (let i = 0; i < 46; i++) {
      const [x, z] = [(some(i + 100) - 0.5) * 1.25, (some(i + 200) - 0.5) * 0.85];
      const a = some(i + 300) * 6.28;
      b.leaf(
        [x, -0.02, z],
        [Math.cos(a) * 0.6, -0.9, 0.7],
        0.12 + some(i + 400) * 0.1,
        0.045,
        2.1,
        matt(LEAF[i % 4]!),
      );
    }
    for (let i = 0; i < 9; i++) {
      const [x, z] = [(some(i + 31) - 0.5) * 1.15, (some(i + 47) - 0.5) * 0.75];
      for (let j = 0; j < 5; j++)
        b.leaf(
          [x, -0.05, z],
          [Math.cos(j * 1.26), -0.8, Math.sin(j * 1.26)],
          0.05,
          0.03,
          0.2,
          matt(i % 2 ? "#f0c8d8" : "#f2e2a0"),
        );
    }
  },
  mushrooms(b, k) {
    b.cushion(0, 0.02, 0, 0.68, 0.42, 0.2, clay(k.color), 3.4);
    b.cushion(0, 0.02, 0.11, 0.62, 0.38, 0.11, matt("#4f7a35"), 2.6);
    for (const [x, y, h, r] of [
      [-0.05, 0.06, 0.46, 0.125],
      [0.17, 0.02, 0.32, 0.095],
      [-0.22, -0.02, 0.27, 0.085],
      [0.06, -0.1, 0.16, 0.06],
      [-0.1, -0.12, 0.12, 0.045],
      [0.27, -0.07, 0.15, 0.05],
      [-0.29, 0.1, 0.17, 0.05],
    ] as const) {
      const z = 0.17;
      const sway = (some(x * 40) - 0.5) * 0.06;
      b.tube(
        curve([
          [x, y, z],
          [x + sway, y, z + h * 0.5],
          [x + sway * 0.4, y, z + h * 0.92],
        ]),
        0.014 + r * 0.1,
        { color: mixed(k.glow, "#f4efe2", 0.72), gloss: 0.5, glow: k.on ? 0.35 : 0 },
        { sides: 10 },
      );
      const at = [x + sway * 0.4, y, z + h * 0.84] as const;
      b.lathe(
        ...at,
        [
          [0.012, 0.01],
          [r * 0.9, 0],
          [r, r * 0.16],
          [r * 0.82, r * 0.58],
          [r * 0.4, r * 0.88],
          [0, r * 0.95],
        ],
        lit(k, 2.2),
        20,
      );
      b.drum(
        at[0],
        at[1],
        at[2] - 0.004,
        r * 0.8,
        0.008,
        lit({ glow: mixed(k.glow, "#ffffff", 0.45), on: k.on }, 3.2),
        { sides: 18 },
      );
      for (let i = 0; i < 6; i++)
        b.ball(
          at[0] + Math.cos(i * 2.2) * r * 0.55,
          at[1] + Math.sin(i * 2.2) * r * 0.55,
          at[2] + r * 0.74,
          r * 0.09,
          enamel("#f4efe2"),
          0.6,
        );
    }
    for (let i = 0; i < 8; i++)
      b.leaf(
        [(some(i) - 0.5) * 0.5, (some(i + 9) - 0.5) * 0.28, 0.19],
        [Math.cos(i * 1.7) * 0.5, Math.sin(i * 1.7) * 0.5, 1],
        0.13,
        0.025,
        1.3,
        matt(LEAF[i % 4]!),
      );
  },
  flytrap(b, k) {
    pot(b, 0.27, 0.38, k.color);
    const stalk = matt("#5a9a4a");
    const mouth = (r: number, gape: number) => {
      for (const s of TWICE)
        b.at(
          0,
          0,
          0,
          () => {
            b.cushion(0, -r * 0.92, -r * 0.05, r * 1.9, r * 1.9, r * 0.5, matt("#6aa84a"), 2.3);
            b.cushion(
              0,
              -r * 0.95,
              r * 0.14,
              r * 1.62,
              r * 1.62,
              r * 0.36,
              { color: "#c8324a", gloss: 0.75 },
              2.3,
            );
            for (let i = 0; i < 11; i++) {
              const a = Math.PI * (1.02 + (i / 10) * 0.96);
              const [x, y] = [Math.cos(a) * r * 0.9, -r * 0.92 + Math.sin(a) * r * 0.9];
              b.tube(
                [
                  [x, y, r * 0.2],
                  [x * 1.08, y - r * 0.08, r * 0.45],
                  [x * 1.0, y + r * 0.02, r * 0.66],
                ],
                r * 0.045,
                matt("#e8e2a0"),
                { sides: 5 },
              );
            }
          },
          s > 0 ? { tip: gape } : { tip: -gape, roll: 180 },
        );
    };
    b.tube(
      curve([
        [0, 0.02, 0.34],
        [0.05, 0.1, 0.62],
        [0.02, 0.12, 0.95],
        [0, 0.03, 1.13],
      ]),
      0.04,
      stalk,
    );
    b.at(0, 0.04, 1.18, () => mouth(0.21, 27), { tip: -8 });
    for (const [x, y, z, r, spin, gape] of [
      [-0.2, -0.02, 0.86, 0.1, -48, 24],
      [0.21, 0.0, 0.72, 0.09, 52, 34],
      [0.04, -0.17, 0.6, 0.075, 8, 18],
    ] as const) {
      b.tube(
        curve([
          [x * 0.2, 0.02, 0.36],
          [x * 0.7, y * 0.5 + 0.06, z * 0.72],
          [x, y, z],
        ]),
        0.018,
        stalk,
        { sides: 7 },
      );
      b.at(x, y, z, () => mouth(r, gape), { spin, tip: -10 });
    }
    for (let i = 0; i < 12; i++)
      b.leaf(
        [0, 0, 0.35],
        [Math.cos(i * 2.4), Math.sin(i * 2.4), 0.9 + some(i) * 0.7],
        0.28 + some(i + 5) * 0.1,
        0.1,
        1.5,
        matt(LEAF[i % 4]!),
      );
  },
  cherry(b, k) {
    const bark = { color: "#3f2c28", gloss: 0.25, pattern: "leather" as const };
    b.lathe(
      0,
      0,
      0,
      [
        [0.34, 0],
        [0.38, 0.04],
        [0.42, 0.3],
        [0.43, 0.34],
        [0.38, 0.34],
        [0.36, 0.29],
        [0, 0.29],
      ],
      { color: k.color, gloss: 0.72 },
      32,
    );
    b.cushion(0, 0, 0.22, 0.72, 0.72, 0.1, matt("#4f7a35"), 2.6);
    b.tube(
      curve([
        [0.05, 0, 0.28],
        [0.1, 0.03, 0.55],
        [-0.05, 0.05, 0.85],
        [0.0, 0.0, 1.15],
      ]),
      0.062,
      bark,
      { sides: 10 },
    );
    b.tube(
      curve([
        [0.05, 0, 0.24],
        [-0.1, -0.06, 0.32],
        [-0.22, -0.1, 0.27],
      ]),
      0.035,
      bark,
    );
    const clouds: [number, number, number, number][] = [
      [0, 0.02, 1.85, 0.34],
      [-0.34, 0.06, 1.55, 0.26],
      [0.34, -0.08, 1.62, 0.27],
      [0.08, -0.33, 1.48, 0.22],
      [-0.05, 0.34, 1.6, 0.24],
    ];
    for (const [x, y, z] of clouds)
      b.tube(
        curve([
          [-0.01, 0.01, 1.0],
          [x * 0.45, y * 0.45, 1.0 + (z - 1.0) * 0.5],
          [x, y, z - 0.03],
        ]),
        0.026,
        bark,
        { sides: 7 },
      );
    clouds.forEach(([x, y, z, r], c) => {
      crown(b, [x, y, z], [r, r, r * 0.72], 64, (i, at, out) => {
        const tint = mixed(
          k.second,
          i % 3 ? "#ffffff" : shaded(k.second, 0.82),
          some(i + c * 70) * 0.4,
        );
        b.cushion(
          at[0],
          at[1],
          at[2] - 0.05,
          0.13,
          0.13,
          0.1,
          { color: tint, gloss: 0.1, glow: 0.05 },
          2.1,
          5,
        );
        if (i % 2)
          for (let j = 0; j < 3; j++)
            b.leaf(
              at,
              [out[0] + Math.cos(j * 2.1 + i), out[1] + Math.sin(j * 2.1 + i), out[2] + 0.5],
              0.085,
              0.055,
              0.7,
              { color: mixed(tint, "#ffffff", 0.25), gloss: 0.1, glow: 0.05 },
            );
      });
    });
    for (let i = 0; i < 26; i++) {
      const [a, r] = [some(i) * 6.28, 0.12 + some(i + 40) * 0.46];
      const down = r > 0.4;
      b.at(
        Math.cos(a) * r,
        Math.sin(a) * r,
        down ? 0.004 : 0.325,
        () => b.cushion(0, 0, 0, 0.034, 0.022, 0.006, matt(k.second), 2, 4),
        { spin: i * 47 },
      );
    }
  },
};
