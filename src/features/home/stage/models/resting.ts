/** What people sleep and sit on. */
import { coverlet } from "./bedding";
import {
  black,
  chrome,
  cloth,
  curve,
  enamel,
  leather,
  legs,
  lit,
  matt,
  mixed,
  plastic,
  shaded,
  steel,
  wood,
  type Make,
} from "./kit";

export const RESTING: Record<string, Make> = {
  mattress(b, k) {
    b.cushion(0, 0, 0, 0.96, 1.94, 0.2, cloth(k.color), 9);
    for (const y of [-0.62, -0.2, 0.22, 0.64])
      b.box(0, y, 0.192, 0.9, 0.012, 0.008, cloth(shaded(k.color, 0.7)));
    b.at(
      0.037,
      0.718,
      0.178,
      () => {
        b.cushion(0, 0, 0, 0.61, 0.37, 0.148, cloth("#d6ccba"), 3.5);
        b.box(-0.206, 0, 0.135, 0.035, 0.25, 0.003, cloth("#ac9f90"));
      },
      { spin: -8 },
    );
    for (const s of [-1, 1]) {
      for (const z of [0.048, 0.152])
        b.box(s * 0.477, 0, z, 0.012, 1.72, 0.012, cloth(shaded(k.color, 0.6)), 0.005);
      b.box(s * 0.479, -0.55, 0.073, 0.01, 0.135, 0.06, cloth("#df6336"));
    }
    coverlet(b, 1.01, -0.92, 0.35, 0.2, "#414e50", true);
  },
  cot(b, k) {
    const pipe = steel("#8d959d");
    for (const s of [-1, 1])
      b.tube(
        [
          [s * 0.36, -0.97, 0.34],
          [s * 0.36, 0.97, 0.34],
        ],
        0.016,
        pipe,
      );
    for (const y of [-0.8, 0, 0.8])
      for (const s of [-1, 1])
        b.tube(
          [
            [s * 0.36, y - 0.14 * s, 0.01],
            [-s * 0.36, y + 0.14 * s, 0.33],
          ],
          0.012,
          pipe,
        );
    b.cushion(0, 0, 0.32, 0.74, 1.94, 0.06, cloth(k.color), 9);
    b.cushion(0, 0.76, 0.36, 0.5, 0.3, 0.11, cloth("#cfc9b8"), 3);
    coverlet(b, 0.8, -0.96, 0.45, 0.38, shaded(k.color, 1.15));
  },
  futon(b, k) {
    for (let i = 0; i < 9; i++) b.box(0, -0.88 + i * 0.22, 0.06, 1.46, 0.11, 0.03, wood("#a67c4e"));
    for (const x of [-0.6, 0, 0.6]) b.box(x, 0, 0, 0.07, 1.86, 0.06, wood("#8a6238", "woodY"));
    b.cushion(0, 0, 0.09, 1.42, 1.92, 0.2, cloth("#e0d8c6"), 8);
    coverlet(b, 1.48, -0.96, 0.46, 0.29, k.color);
    for (const s of [-1, 1])
      b.cushion(
        s * 0.34,
        0.74,
        0.27,
        0.6,
        0.36,
        0.14,
        cloth(s < 0 ? "#efe8d8" : mixed(k.color, "#efe8d8", 0.6)),
        3,
      );
  },
  bed(b, k) {
    const w = wood(k.second);
    b.box(0, 1.08, 0, 1.75, 0.08, 0.95, wood(k.second), 0.02);
    for (const x of [-0.56, 0, 0.56])
      b.cushion(x, 1.03, 0.42, 0.54, 0.1, 0.46, cloth(shaded(k.color, 0.75)), 5);
    b.box(0, 0, 0.12, 1.7, 2.1, 0.14, w, 0.02);
    b.box(0, 0, 0, 1.4, 1.8, 0.12, black);
    b.cushion(0, 0.02, 0.24, 1.62, 2.02, 0.26, cloth("#e9e4d8"), 9);
    coverlet(b, 1.76, -1.035, 0.482, 0.5, k.color);
    // Folded wool runner over the foot, tucked into the frame.
    b.cushion(0, -0.665, 0.521, 1.77, 0.383, 0.105, cloth(mixed(k.color, "#17181c", 0.62)), 6);
    for (const x of [-0.63, -0.59, 0.59, 0.63])
      b.box(x, -0.665, 0.622, 0.014, 0.322, 0.004, cloth("#dbad6f"));
    b.box(0, 0.999, 0.89, 1.66, 0.015, 0.013, steel("#dab079"));
    for (const x of [-0.75, 0.75]) b.box(x, 1.02, 0.425, 0.024, 0.028, 0.49, steel("#a68459"));
    for (const s of [-1, 1]) {
      b.at(s * 0.4, 0.8, 0.5, () => b.cushion(0, 0, 0, 0.66, 0.4, 0.17, cloth("#f2eee4"), 3), {
        tip: 24,
      });
      b.at(
        s * 0.3,
        0.62,
        0.52,
        () => b.cushion(0, 0, 0, 0.42, 0.3, 0.14, cloth(shaded(k.color, 1.25)), 3),
        { tip: 34, spin: s * 9 },
      );
    }
  },
  pod(b, k) {
    const shell = enamel(k.color);
    b.cushion(0, 0, 0.02, 1.22, 2.22, 0.56, shell, 5);
    b.cushion(0, -0.02, 0.36, 1.0, 1.96, 0.2, cloth("#d9dde0"), 6);
    b.cushion(0, 0.7, 0.48, 0.56, 0.34, 0.12, cloth("#f4f5f5"), 3);
    b.cushion(0, -0.34, 0.45, 0.96, 1.2, 0.13, cloth("#39424f"), 5);
    // A hood over the head end, and light all round the inside of it.
    const ribs = (x: number, y: number, h: number) =>
      curve(
        [
          [-x, y, 0.42],
          [-x * 0.96, y, 0.42 + h * 0.62],
          [-x * 0.5, y, 0.42 + h * 0.97],
          [0, y, 0.42 + h],
          [x * 0.5, y, 0.42 + h * 0.97],
          [x * 0.96, y, 0.42 + h * 0.62],
          [x, y, 0.42],
        ],
        false,
        4,
      );
    for (let i = 0; i < 8; i++)
      b.tube(ribs(0.56, 1.02 - i * 0.062, 0.88 - i * 0.012), 0.04, shell, { sides: 6 });
    b.tube(ribs(0.52, 0.56, 0.8), 0.014, lit(k, 6), { sides: 6 });
    b.box(0, 1.03, 0.4, 1.02, 0.05, 0.72, shell, 0.02);
    b.box(0, 0.99, 0.72, 0.5, 0.02, 0.22, { color: "#0d1016", gloss: 0.9 });
    if (k.on)
      k.screen(
        [
          [-0.23, 0.975, 0.74],
          [0.23, 0.975, 0.74],
          [0.23, 0.975, 0.92],
          [-0.23, 0.975, 0.92],
        ],
        0.7,
      );
    b.tube(
      curve(
        [
          [-0.6, 0.5, 0.33],
          [-0.6, -0.8, 0.33],
          [-0.42, -1.09, 0.33],
          [0.42, -1.09, 0.33],
          [0.6, -0.8, 0.33],
          [0.6, 0.5, 0.33],
        ],
        false,
        6,
      ),
      0.012,
      lit(k, 5),
      { sides: 6 },
    );
    b.box(0, 0, 0, 0.9, 1.9, 0.05, black);
  },
  crate(b, k) {
    const p = plastic(k.color);
    b.box(0, 0, 0, 0.46, 0.46, 0.04, p);
    for (const s of [-1, 1]) {
      for (const z of [0.06, 0.18, 0.3]) {
        b.box(0, s * 0.225, z, 0.46, 0.024, 0.07, p);
        b.box(s * 0.225, 0, z, 0.024, 0.46, 0.07, p);
      }
      for (const t of [-1, 1])
        b.box(s * 0.22, t * 0.22, 0, 0.045, 0.045, 0.37, plastic(shaded(k.color, 0.85)));
    }
    b.box(0, 0, 0.355, 0.5, 0.5, 0.025, wood("#94703f"), 0.008);
    b.box(0.11, -0.02, 0.381, 0.012, 0.46, 0.002, matt("#4a3319"));
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        b.box(s * 0.209, t * 0.21, 0.377, 0.05, 0.05, 0.005, steel("#686563"));
        b.drum(s * 0.209, t * 0.21, 0.382, 0.007, 0.003, chrome, { sides: 6 });
      }
      b.box(0.038, s * 0.239, 0.18, 0.147, 0.004, 0.066, matt("#eee3c4"));
      b.box(-0.016, s * 0.242, 0.18, 0.034, 0.004, 0.066, enamel("#ed5b21"));
      b.box(0.054, s * 0.242, 0.213, 0.07, 0.004, 0.016, black);
      b.box(s * 0.239, -0.01, 0.182, 0.003, 0.215, 0.062, plastic(shaded(k.color, 0.45)));
      b.box(s * 0.242, -0.052, 0.197, 0.003, 0.076, 0.027, matt("#e0bc71"));
    }
  },
  folding(b, k) {
    const pipe = steel(k.color);
    for (const s of [-1, 1]) {
      b.tube(
        [
          [s * 0.2, -0.2, 0],
          [s * 0.2, 0.17, 0.6],
          [s * 0.2, 0.2, 0.84],
        ],
        0.012,
        pipe,
      );
      b.tube(
        [
          [s * 0.17, 0.22, 0],
          [s * 0.17, -0.17, 0.44],
        ],
        0.012,
        pipe,
      );
    }
    b.at(0, -0.01, 0.43, () => b.box(0, 0, 0, 0.4, 0.38, 0.025, enamel(k.color), 0.012), {
      tip: 3,
    });
    b.at(0, 0.18, 0.62, () => b.box(0, 0, 0, 0.42, 0.02, 0.2, enamel(k.color), 0.01), { tip: -8 });
  },
  stool(b, k) {
    b.drum(0, 0, 0, 0.21, 0.025, chrome);
    b.drum(0, 0, 0.02, 0.028, 0.6, chrome, { sides: 12 });
    b.tube(
      curve(
        [0, 1, 2, 3, 4, 5].map(
          (i) =>
            [Math.cos((i * Math.PI) / 3) * 0.17, Math.sin((i * Math.PI) / 3) * 0.17, 0.26] as const,
        ),
        true,
        4,
      ),
      0.012,
      chrome,
      { shut: true },
    );
    b.tube(
      [
        [-0.17, 0, 0.26],
        [0.17, 0, 0.26],
      ],
      0.009,
      chrome,
    );
    b.drum(0, 0, 0.6, 0.19, 0.03, chrome);
    b.lathe(
      0,
      0,
      0.62,
      [
        [0, 0],
        [0.19, 0],
        [0.205, 0.03],
        [0.2, 0.07],
        [0.15, 0.095],
        [0, 0.1],
      ],
      leather(k.color),
      24,
    );
  },
  beanbag(b, k) {
    b.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.38, 0],
        [0.47, 0.08],
        [0.48, 0.2],
        [0.42, 0.3],
        [0.3, 0.32],
        [0.12, 0.27],
        [0, 0.26],
      ],
      leather(k.color),
      22,
    );
    b.cushion(0, 0.24, 0.12, 0.8, 0.44, 0.46, leather(k.color), 2.6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.tube(
        curve(
          [
            [Math.cos(a) * 0.47, Math.sin(a) * 0.47, 0.06],
            [Math.cos(a) * 0.482, Math.sin(a) * 0.482, 0.2],
            [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.31],
          ],
          false,
          4,
        ),
        0.005,
        matt(shaded(k.color, 0.6)),
        { sides: 4 },
      );
    }
  },
  armchair(b, k) {
    const c = leather(k.color);
    legs(b, 0.86, 0.84, 0.16, wood("#3a2a20", "woodZ"), { round: true, thick: 0.05 });
    b.cushion(0, 0, 0.14, 0.86, 0.84, 0.2, c, 7);
    b.cushion(0, -0.06, 0.29, 0.58, 0.68, 0.17, c, 4);
    b.at(0, 0.36, 0.3, () => b.cushion(0, 0, 0, 0.8, 0.2, 0.7, c, 5), { tip: -9 });
    b.at(
      0,
      0.24,
      0.44,
      () => b.cushion(0, 0, 0, 0.54, 0.14, 0.46, leather(shaded(k.color, 1.1)), 4),
      { tip: -9 },
    );
    for (const s of [-1, 1]) {
      b.cushion(s * 0.37, -0.02, 0.22, 0.19, 0.82, 0.38, c, 4);
      b.at(s * 0.38, 0.28, 0.56, () => b.cushion(0, 0, 0, 0.13, 0.34, 0.4, c, 3), { spin: s * -8 });
    }
    for (let i = 0; i < 6; i++)
      b.ball(
        -0.16 + (i % 3) * 0.16,
        0.175 + Math.floor(i / 3) * 0.03,
        0.6 + Math.floor(i / 3) * 0.16,
        0.011,
        chrome,
      );
  },
  sofa(b, k) {
    const c = cloth(k.color);
    legs(b, 1.62, 0.82, 0.12, wood("#2a201a", "woodZ"), { round: true, thick: 0.05 });
    b.cushion(0, 0, 0.1, 1.68, 0.88, 0.2, c, 9);
    b.cushion(0, 0.36, 0.2, 1.64, 0.2, 0.58, c, 7);
    for (const s of [-1, 1]) {
      b.cushion(s * 0.76, -0.02, 0.16, 0.19, 0.9, 0.42, c, 5);
      b.cushion(s * 0.33, -0.08, 0.27, 0.66, 0.72, 0.18, c, 5);
      b.at(
        s * 0.33,
        0.24,
        0.42,
        () => b.cushion(0, 0, 0, 0.64, 0.18, 0.4, cloth(shaded(k.color, 1.08)), 4),
        { tip: -12 },
      );
    }
    b.at(-0.52, 0.04, 0.45, () => b.cushion(0, 0, 0, 0.38, 0.14, 0.36, cloth("#d9b45a"), 3), {
      tip: -28,
      spin: 24,
    });
    b.at(0.5, -0.34, 0.36, () => b.box(0, 0, 0, 0.34, 0.03, 0.3, cloth("#e2d8c4"), 0.012), {
      spin: 4,
    });
    b.box(0.5, -0.02, 0.455, 0.34, 0.62, 0.02, cloth("#e2d8c4"), 0.01);
  },
  sectional(b, k) {
    const c = cloth(k.color);
    for (const [x, y] of [
      [-1.15, -0.05],
      [-1.15, 0.75],
      [1.15, 0.75],
      [1.15, -0.75],
      [0.4, -0.75],
      [0.3, 0.75],
    ] as const)
      b.box(x, y, 0, 0.06, 0.06, 0.09, black);
    b.cushion(0, 0.4, 0.08, 2.46, 0.92, 0.22, c, 11);
    b.cushion(0.78, -0.4, 0.08, 0.92, 0.92, 0.22, c, 9);
    b.cushion(0, 0.76, 0.2, 2.44, 0.2, 0.56, c, 9);
    b.cushion(1.14, 0, 0.2, 0.2, 1.7, 0.56, c, 9);
    b.cushion(-1.14, 0.38, 0.2, 0.18, 0.86, 0.36, c, 6);
    for (const x of [-0.68, 0.1]) {
      b.cushion(x, 0.28, 0.26, 0.76, 0.76, 0.18, c, 5);
      b.at(
        x,
        0.62,
        0.42,
        () => b.cushion(0, 0, 0, 0.72, 0.18, 0.38, cloth(shaded(k.color, 1.08)), 4),
        { tip: -12 },
      );
    }
    b.cushion(0.72, -0.12, 0.26, 0.66, 1.4, 0.18, c, 6);
    for (const y of [0.2, -0.46])
      b.at(
        0.98,
        y,
        0.42,
        () => b.cushion(0, 0, 0, 0.18, 0.62, 0.38, cloth(shaded(k.color, 1.08)), 4),
        { roll: 12 },
      );
    b.at(-0.85, 0.34, 0.45, () => b.cushion(0, 0, 0, 0.4, 0.14, 0.38, cloth("#d9b45a"), 3), {
      tip: -26,
      spin: 18,
    });
    b.at(
      0.84,
      0.42,
      0.45,
      () => b.cushion(0, 0, 0, 0.42, 0.15, 0.4, cloth(mixed(k.color, "#f0e6d2", 0.65)), 3),
      { tip: -20, spin: -42 },
    );
  },
  gamer(b, k) {
    const c = leather(k.color);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      b.at(0, 0, 0.07, () => b.box(0.17, 0, 0, 0.32, 0.05, 0.03, steel("#3a4048")), {
        spin: (a * 180) / Math.PI,
      });
      b.ball(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.04, 0.036, black);
    }
    b.drum(0, 0, 0.09, 0.035, 0.24, chrome, { sides: 12 });
    b.cushion(0, 0, 0.32, 0.56, 0.58, 0.14, c, 6);
    for (const s of [-1, 1]) {
      b.cushion(s * 0.26, 0, 0.36, 0.12, 0.54, 0.15, c, 3.5);
      b.tube(
        [
          [s * 0.32, 0.05, 0.36],
          [s * 0.36, 0.05, 0.64],
        ],
        0.016,
        steel("#3a4048"),
      );
      b.box(s * 0.36, -0.02, 0.63, 0.09, 0.34, 0.035, black, 0.015);
    }
    b.at(
      0,
      0.28,
      0.42,
      () => {
        b.cushion(0, 0, 0, 0.5, 0.13, 0.82, c, 5);
        for (const s of [-1, 1]) {
          b.cushion(s * 0.25, -0.04, 0.12, 0.12, 0.15, 0.46, c, 3);
          b.tube(
            curve(
              [
                [s * 0.12, -0.075, 0.08],
                [s * 0.15, -0.08, 0.4],
                [s * 0.1, -0.075, 0.74],
              ],
              false,
              6,
            ),
            0.009,
            lit(k, 5),
            { sides: 6 },
          );
        }
        b.cushion(0, -0.08, 0.62, 0.3, 0.1, 0.16, leather("#17191d"), 3);
        b.box(0, 0.08, 0.3, 0.2, 0.05, 0.3, steel("#2a2f36"), 0.012);
        for (const x of [-0.05, 0.05])
          b.tube(
            curve(
              [
                [x, 0.1, 0.36],
                [x * 1.6, 0.2, 0.2],
                [x, 0.2, -0.1],
              ],
              false,
              5,
            ),
            0.012,
            black,
            { sides: 6 },
          );
      },
      { tip: -16 },
    );
    b.cushion(0, -0.44, 0.3, 0.4, 0.24, 0.09, c, 5);
  },
};
