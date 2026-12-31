/** What only a storage unit nobody paid for has, and what only the Executive Zone does. */
import type { Builder } from "../build";
import { coverlet } from "./bedding";
import { cross, unit, type V3 } from "../view";
import { HOME_TALL } from "@/engine/homeRoom";
import {
  black,
  chrome,
  cloth,
  curve,
  enamel,
  glass,
  leather,
  legs,
  lit,
  matt,
  mixed,
  rubber,
  shaded,
  some,
  steel,
  wood,
  type Kit,
  type Make,
} from "./kit";

const BRASS = steel("#c9a24a", 0.78);
const TWICE = [-1, 1] as const;
/** Something burning: a few tongues of it, all glowing. */
const flame = (
  b: Builder,
  x: number,
  y: number,
  z: number,
  h: number,
  k: Pick<Kit, "glow" | "on">,
  power = 3,
) =>
  b.lathe(
    x,
    y,
    z,
    [
      [0, 0],
      [h * 0.2, h * 0.16],
      [h * 0.17, h * 0.42],
      [h * 0.06, h * 0.78],
      [0, h],
    ],
    lit(k, power),
    7,
  );
export const GRAND: Record<string, Make> = {
  stag(b, k) {
    const fur = cloth(k.color);
    const pale = cloth(mixed(k.color, "#e8dcc4", 0.45));
    b.cushion(0, 0.2, -0.46, 0.34, 0.05, 0.56, wood("#4a3020", "woodZ"), 3);
    b.at(
      0,
      0.19,
      -0.2,
      () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0.135, 0],
            [0.13, 0.1],
            [0.095, 0.22],
            [0.08, 0.3],
            [0, 0.33],
          ],
          fur,
          16,
        ),
      { tip: 38 },
    );
    b.at(
      0,
      -0.02,
      0.05,
      () => {
        b.cushion(0, -0.02, -0.08, 0.17, 0.26, 0.17, fur, 2.3);
        b.cushion(0, -0.17, -0.09, 0.105, 0.17, 0.11, pale, 2.4);
        b.cushion(0, -0.25, -0.05, 0.06, 0.03, 0.04, black, 2.2);
        for (const s of TWICE) {
          b.ball(s * 0.078, -0.07, 0.03, 0.017, { color: "#120c08", gloss: 0.95 });
          b.leaf([s * 0.08, 0.06, 0.05], [s, 0.25, 0.35], 0.15, 0.085, 0.3, fur);
          const horn = matt("#cbb894");
          b.tube(
            curve([
              [s * 0.04, 0.05, 0.07],
              [s * 0.1, 0.07, 0.17],
              [s * 0.24, 0.05, 0.25],
              [s * 0.31, 0.0, 0.38],
            ]),
            0.014,
            horn,
            { sides: 6 },
          );
          for (const [x, y, z, dx, dz] of [
            [0.09, 0.07, 0.15, 0.0, 0.13],
            [0.17, 0.06, 0.21, -0.01, 0.16],
            [0.25, 0.04, 0.27, -0.02, 0.15],
          ] as const)
            b.tube(
              [
                [s * x, y, z],
                [s * (x + dx * 0.5), y - 0.05, z + dz * 0.6],
                [s * (x + dx), y - 0.06, z + dz],
              ],
              0.009,
              horn,
              { sides: 5 },
            );
        }
      },
      { tip: -6 },
    );
    b.box(0, 0.168, -0.38, 0.1, 0.01, 0.03, BRASS, 0.004);
  },
  barber(b, k) {
    const hide = leather(k.color);
    const white = enamel("#e4e0d6");
    b.drum(0, 0.08, 0, 0.29, 0.06, chrome, { top: 0.27, sides: 28 });
    b.lathe(
      0,
      0.08,
      0.06,
      [
        [0.12, 0],
        [0.075, 0.04],
        [0.06, 0.2],
        [0.085, 0.28],
        [0, 0.28],
      ],
      chrome,
      20,
    );
    b.box(0, 0.05, 0.33, 0.52, 0.5, 0.08, white, 0.03);
    b.cushion(0, 0.03, 0.4, 0.5, 0.52, 0.16, hide, 5);
    b.at(
      0,
      0.29,
      0.46,
      () => {
        b.cushion(0, 0.04, 0, 0.5, 0.15, 0.58, hide, 5);
        for (let i = 0; i < 3; i++)
          b.box(0, -0.036, 0.13 + i * 0.15, 0.44, 0.006, 0.008, matt(shaded(k.color, 0.6)));
        b.tube(
          [
            [-0.05, 0.05, 0.56],
            [-0.05, 0.05, 0.68],
          ],
          0.008,
          chrome,
        );
        b.tube(
          [
            [0.05, 0.05, 0.56],
            [0.05, 0.05, 0.68],
          ],
          0.008,
          chrome,
        );
        b.cushion(0, 0.02, 0.64, 0.27, 0.11, 0.14, hide, 3.5);
      },
      { tip: -14 },
    );
    for (const s of TWICE) {
      b.tube(
        curve([
          [s * 0.3, 0.27, 0.42],
          [s * 0.31, 0.25, 0.68],
          [s * 0.31, 0.02, 0.73],
          [s * 0.3, -0.2, 0.68],
          [s * 0.3, -0.21, 0.42],
        ]),
        0.022,
        white,
      );
      b.cushion(s * 0.31, 0.03, 0.72, 0.085, 0.36, 0.055, hide, 4);
    }
    b.tube(
      curve([
        [0, -0.2, 0.36],
        [0, -0.36, 0.28],
        [0, -0.47, 0.15],
      ]),
      0.024,
      chrome,
    );
    b.at(
      0,
      -0.48,
      0.12,
      () => {
        b.box(0, 0, 0, 0.36, 0.2, 0.022, chrome, 0.01);
        for (let i = 0; i < 5; i++) b.box(-0.12 + i * 0.06, 0, 0.022, 0.018, 0.17, 0.006, rubber);
      },
      { tip: 22 },
    );
    b.tube(
      [
        [0.27, 0.22, 0.3],
        [0.36, 0.1, 0.36],
        [0.37, -0.06, 0.42],
      ],
      0.011,
      chrome,
    );
    b.ball(0.37, -0.07, 0.43, 0.022, black);
  },
  grandfather(b, k) {
    const w = wood(k.color, "woodZ");
    const dark = wood(shaded(k.color, 0.72), "woodZ");
    b.box(0, 0.02, 0, 0.47, 0.36, 0.42, w, 0.012);
    b.box(0, -0.166, 0.07, 0.34, 0.012, 0.28, dark, 0.006);
    b.box(0, 0.02, 0.42, 0.49, 0.38, 0.035, dark, 0.012);
    for (const s of TWICE) b.box(s * 0.165, 0.02, 0.455, 0.05, 0.28, 0.95, w);
    b.box(0, 0.14, 0.455, 0.3, 0.03, 0.95, wood(shaded(k.color, 0.45), "woodZ"));
    b.box(0, -0.118, 0.455, 0.3, 0.008, 0.95, glass("#c9d6d2", 0.14));
    for (const [x, y, z, h] of [
      [-0.075, 0.03, 0.86, 0.22],
      [0.075, 0.03, 0.72, 0.22],
    ] as const) {
      b.drum(x, y, z, 0.026, h, BRASS, { sides: 14 });
      b.tube(
        [
          [x, y, z + h],
          [x, y, 1.4],
        ],
        0.003,
        BRASS,
        { sides: 4 },
      );
    }
    b.tube(
      [
        [0.03, -0.03, 1.4],
        [0.045, -0.03, 0.68],
      ],
      0.005,
      BRASS,
      { sides: 5 },
    );
    b.at(0.046, -0.045, 0.62, () => b.drum(0, 0, 0, 0.072, 0.02, BRASS, { sides: 24 }), {
      tip: 90,
    });
    b.box(0, 0.02, 1.4, 0.49, 0.38, 0.04, dark, 0.012);
    b.box(0, 0.02, 1.44, 0.45, 0.35, 0.46, w, 0.01);
    b.at(
      0,
      -0.152,
      1.67,
      () => {
        b.drum(0, 0, 0, 0.18, 0.014, BRASS, { sides: 32 });
        b.drum(0, 0, 0.012, 0.16, 0.006, enamel("#f0e8d2"), { sides: 32 });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          b.at(
            Math.sin(a) * 0.132,
            Math.cos(a) * 0.132,
            0.018,
            () => b.box(0, 0, 0, i % 3 ? 0.008 : 0.014, 0.032, 0.002, black),
            { spin: (-i / 12) * 360 },
          );
        }
        b.at(0, 0, 0.021, () => b.box(0, 0.04, 0, 0.012, 0.1, 0.003, black), { spin: 62 });
        b.at(0, 0, 0.025, () => b.box(0, 0.055, 0, 0.008, 0.14, 0.003, black), { spin: -48 });
        b.drum(0, 0, 0.02, 0.012, 0.012, BRASS, { sides: 12 });
      },
      { tip: 90 },
    );
    b.box(0, 0.02, 1.9, 0.49, 0.39, 0.03, dark, 0.01);
    for (const s of TWICE) {
      b.tube(
        curve([
          [s * 0.21, -0.12, 1.94],
          [s * 0.15, -0.12, 2.0],
          [s * 0.07, -0.12, 2.04],
          [s * 0.045, -0.12, 1.985],
        ]),
        0.02,
        dark,
      );
      b.lathe(
        s * 0.205,
        -0.1,
        1.93,
        [
          [0.02, 0],
          [0.027, 0.03],
          [0.008, 0.07],
          [0, 0.11],
        ],
        BRASS,
        12,
      );
    }
    b.lathe(
      0,
      -0.1,
      1.93,
      [
        [0.02, 0],
        [0.03, 0.05],
        [0.01, 0.1],
        [0, 0.16],
      ],
      BRASS,
      12,
    );
  },
  tub(b, k) {
    const out = enamel(k.color);
    const inside = enamel("#eceff0");
    // Out and up the outside, over the roll, and down the inside, higher where the head goes.
    const line: readonly (readonly [number, number])[] = [
      [0.3, 0.13],
      [0.52, 0.14],
      [0.7, 0.2],
      [0.83, 0.32],
      [0.91, 0.48],
      [0.95, 0.6],
      [1.05, 0.61],
      [1.07, 0.645],
      [1.0, 0.665],
      [0.9, 0.64],
      [0.85, 0.5],
      [0.76, 0.34],
      [0.6, 0.23],
      [0.02, 0.2],
    ];
    const at = (i: number, a: number): V3 => {
      const [grow, z] = line[Math.max(0, Math.min(line.length - 1, i))]!;
      const end = Math.sin(a);
      const rise = Math.max(0, end) ** 3 * 0.2 * Math.max(0, (z - 0.35) / 0.3) ** 2;
      return [Math.cos(a) * 0.335 * grow, end * 0.8 * grow, z + rise];
    };
    const n = 40;
    const skinAt = (i: number) => (i < 6 ? out : inside);
    const rows = line.map((_, i) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * Math.PI * 2;
        const [p, q] = [at(i - 1, a), at(i + 1, a)];
        const [u, v] = [at(i, a - 0.05), at(i, a + 0.05)];
        const along = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
        const round = [v[0] - u[0], v[1] - u[1], v[2] - u[2]] as const;
        return b.corner(at(i, a), unit(cross(round, along)), skinAt(i));
      }),
    );
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const j1 = (j + 1) % n;
        b.quad(rows[i]![j]!, rows[i]![j1]!, rows[i + 1]![j1]!, rows[i + 1]![j]!);
      }
    b.cushion(0, 0, 0.44, 0.55, 1.36, 0.02, { color: "#9fc6cf", gloss: 0.96, clear: 0.7 }, 2.1);
    for (let i = 0; i < 16; i++)
      b.ball(
        (some(i) - 0.5) * 0.42,
        -0.62 + some(i + 40) * 0.42,
        0.465,
        0.035 + some(i + 9) * 0.035,
        { color: "#f4f8fa", gloss: 0.7, clear: 0.85 },
        0.7,
      );
    for (const sx of TWICE)
      for (const sy of TWICE) {
        const joint = at(3, Math.atan2(sy, sx));
        b.ball(...joint, 0.032, BRASS);
        b.tube(
          curve([
            joint,
            [sx * 0.229, sy * 0.52, 0.264],
            [sx * 0.268, sy * 0.56, 0.13],
            [sx * 0.25, sy * 0.56, 0.05],
          ]),
          0.026,
          BRASS,
        );
        b.cushion(sx * 0.265, sy * 0.56, 0, 0.085, 0.09, 0.06, BRASS, 2.4);
      }
    for (const s of TWICE) {
      b.tube(
        [
          [s * 0.06, -0.86, 0],
          [s * 0.06, -0.86, 0.78],
        ],
        0.011,
        BRASS,
      );
      b.ball(s * 0.1, -0.85, 0.78, 0.022, enamel("#f0ece0"));
    }
    b.tube(
      [
        [-0.1, -0.86, 0.78],
        [0.1, -0.86, 0.78],
      ],
      0.014,
      BRASS,
    );
    b.tube(
      curve([
        [0, -0.86, 0.78],
        [0, -0.85, 0.9],
        [0, -0.74, 0.92],
        [0, -0.7, 0.8],
      ]),
      0.014,
      BRASS,
    );
  },
  jukebox(b, k) {
    const w = wood(k.color, "woodZ");
    b.box(0, 0.08, 0, 0.92, 0.52, 1.0, w, 0.02);
    b.at(
      0,
      0.34,
      1.0,
      () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0, 0],
            [0.46, 0],
            [0.46, 0.52],
            [0, 0.52],
          ],
          w,
          40,
        ),
      { tip: 90 },
    );
    // The arch, in tubes of light one inside another.
    const arch = (r: number, foot: number): V3[] => [
      [-r, -0.2, foot],
      [-r, -0.2, 0.7],
      ...Array.from({ length: 17 }, (_, i) => {
        const a = Math.PI - (i / 16) * Math.PI;
        return [Math.cos(a) * r, -0.2, 1.0 + Math.sin(a) * r] as const;
      }),
      [r, -0.2, 0.7],
      [r, -0.2, foot],
    ];
    b.tube(arch(0.43, 0.08), 0.03, lit(k, 2.6), { sides: 8 });
    b.tube(arch(0.36, 0.08), 0.022, lit({ glow: mixed(k.glow, "#ffb02e", 0.7), on: k.on }, 2.4), {
      sides: 8,
    });
    b.tube(arch(0.31, 0.62), 0.012, chrome, { sides: 6 });
    b.at(
      0,
      -0.182,
      1.0,
      () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0, 0],
            [0.3, 0],
            [0.3, 0.012],
            [0, 0.012],
          ],
          { color: "#1a0f16", gloss: 0.6, glow: k.on ? 0.3 : 0 },
          32,
        ),
      { tip: 90 },
    );
    for (let i = 0; i < 9; i++)
      b.at(
        -0.2 + i * 0.05,
        -0.21,
        1.06,
        () => b.drum(0, 0, 0, 0.09, 0.006, { color: "#15161a", gloss: 0.85 }, { sides: 18 }),
        { roll: 82 },
      );
    b.at(
      0.02,
      -0.23,
      0.99,
      () => {
        b.drum(0, 0, 0, 0.12, 0.012, { color: "#101114", gloss: 0.9 }, { sides: 24 });
        b.drum(0, 0, 0.012, 0.042, 0.004, enamel("#e0a32e"), { sides: 18 });
      },
      { tip: 58 },
    );
    b.at(
      0,
      -0.24,
      0.72,
      () => {
        b.box(0, 0, 0, 0.62, 0.13, 0.03, chrome, 0.01);
        for (let i = 0; i < 12; i++)
          b.box(
            -0.26 + i * 0.047,
            0,
            0.03,
            0.034,
            0.05,
            0.016,
            enamel(i % 5 === 2 ? "#c8452f" : "#efe6d2"),
            0.005,
          );
      },
      { tip: 28 },
    );
    b.box(0, -0.19, 0.1, 0.56, 0.02, 0.54, cloth("#3a2c1c"));
    for (let i = 0; i < 7; i++)
      b.box(-0.24 + i * 0.08, -0.206, 0.12, 0.012, 0.016, 0.5, chrome, 0.004);
    b.cushion(0, -0.21, 0.3, 0.2, 0.04, 0.16, lit(k, 1.6), 3);
    b.box(0, -0.16, 0, 0.94, 0.08, 0.08, chrome, 0.02);
  },
  piano(b, k) {
    const w = wood(k.color);
    const up = wood(shaded(k.color, 0.92), "woodZ");
    b.box(0, 0.42, 0.06, 1.48, 0.36, 1.18, up, 0.012);
    b.box(0, 0.41, 1.24, 1.5, 0.4, 0.035, w, 0.012);
    for (const s of TWICE) {
      b.box(s * 0.72, 0.13, 0.6, 0.05, 0.34, 0.19, w, 0.012);
      b.lathe(
        s * 0.68,
        0.02,
        0.06,
        [
          [0.03, 0],
          [0.024, 0.06],
          [0.036, 0.3],
          [0.022, 0.46],
          [0.034, 0.54],
        ],
        w,
        14,
      );
      b.box(s * 0.68, 0.18, 0, 0.09, 0.52, 0.06, w, 0.014);
      b.tube(
        curve([
          [s * 0.5, 0.235, 1.0],
          [s * 0.5, 0.15, 0.97],
          [s * 0.5, 0.12, 1.04],
        ]),
        0.008,
        BRASS,
        { sides: 6 },
      );
      b.drum(s * 0.5, 0.12, 1.04, 0.022, 0.09, matt("#efe6d2"), { sides: 10 });
      b.box(s * 0.36, 0.235, 0.84, 0.56, 0.008, 0.32, wood(shaded(k.color, 1.18)), 0.004);
    }
    b.box(0, 0.13, 0.6, 1.4, 0.3, 0.07, w);
    b.box(0, 0.07, 0.67, 1.34, 0.17, 0.022, enamel("#f0ead8"), 0.004);
    for (let i = 0; i < 38; i++) {
      const x = -0.655 + i * 0.0354;
      if (i) b.box(x - 0.0177, 0.07, 0.6922, 0.0018, 0.168, 0.0006, matt("#8d8676"));
      if (![2, 6].includes(i % 7)) b.box(x + 0.0177, 0.105, 0.69, 0.017, 0.1, 0.014, black, 0.003);
    }
    b.box(0, 0.165, 0.67, 1.38, 0.02, 0.055, cloth("#7a1f26"));
    b.at(
      0,
      0.2,
      0.9,
      () => {
        b.box(0, 0, 0, 0.5, 0.012, 0.02, w);
        for (const s of TWICE) b.box(s * 0.11, -0.004, 0.02, 0.21, 0.004, 0.28, matt("#efe6d2"));
        for (let i = 0; i < 10; i++)
          b.box(
            (i % 2 ? 1 : -1) * 0.11,
            -0.008,
            0.06 + Math.floor(i / 2) * 0.045,
            0.17,
            0.002,
            0.003,
            black,
          );
      },
      { tip: -10 },
    );
    for (const x of [-0.07, 0, 0.07]) b.box(x, 0.19, 0.05, 0.035, 0.14, 0.014, BRASS, 0.006);
    b.at(0, -0.4, 0, () => {
      legs(b, 0.78, 0.34, 0.42, w, { round: true, thick: 0.05 });
      b.box(0, 0, 0.38, 0.8, 0.35, 0.05, w, 0.01);
      b.cushion(0, 0, 0.42, 0.78, 0.34, 0.075, leather("#2a1c18"), 5);
    });
  },
  samurai(b, k) {
    const lift = (make: () => void) => b.at(0, 0, 0.06, make);
    const lacquer: ReturnType<typeof enamel> = { color: k.color, gloss: 0.86 };
    const trim = steel(k.second, 0.8);
    const lace = cloth(mixed(k.second, "#c8452f", 0.5));
    b.box(0, 0.06, 0, 0.62, 0.5, 0.34, wood("#2a1c16"), 0.014);
    b.box(0, 0.06, 0.34, 0.66, 0.54, 0.03, wood("#3a261c"), 0.01);
    b.box(0, 0.1, 0.37, 0.06, 0.06, 1.1, wood("#2a1c16", "woodZ"));
    const plates = (
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      n: number,
      spread: number,
    ) => {
      for (let i = 0; i < n; i++) {
        const g = 1 + (spread * i) / n;
        b.cushion(x, y, z - (i + 1) * 0.062, w * g, d * g, 0.07, lacquer, 5);
        b.box(x, y, z - (i + 1) * 0.062 + 0.056, w * g * 0.94, d * g * 0.94, 0.008, lace, 0.003);
      }
    };
    // The skirt, the body, the shoulders.
    plates(0, 0.08, 0.86, 0.42, 0.27, 6, 0.4);
    b.cushion(0, 0.08, 0.82, 0.42, 0.27, 0.46, lacquer, 3.4);
    for (let i = 0; i < 4; i++) b.box(0, 0.08, 0.9 + i * 0.08, 0.425, 0.276, 0.007, trim, 0.003);
    b.at(0, -0.06, 1.1, () => b.drum(0, 0, 0, 0.052, 0.014, trim, { sides: 22 }), { tip: 90 });
    b.cushion(0, 0.08, 0.84, 0.44, 0.29, 0.045, cloth(k.second), 4);
    for (const s of TWICE) {
      b.at(s * 0.27, 0.08, 1.28, () => plates(0, 0, 0, 0.2, 0.28, 5, 0.12), { roll: s * 13 });
      b.at(
        s * 0.33,
        0.02,
        1.0,
        () => {
          b.lathe(
            0,
            0,
            -0.26,
            [
              [0.035, 0],
              [0.05, 0.14],
              [0.045, 0.28],
            ],
            lacquer,
            12,
          );
          b.cushion(0, -0.01, -0.36, 0.075, 0.08, 0.11, leather("#3a2a20"), 3);
        },
        { roll: s * -6, tip: -8 },
      );
    }
    lift(() => {
      // A face that is all mustache and teeth.
      b.cushion(0, 0.05, 1.3, 0.17, 0.17, 0.2, { color: shaded(k.color, 0.7), gloss: 0.75 }, 2.6);
      for (const s of TWICE) {
        b.at(
          s * 0.037,
          -0.036,
          1.445,
          () => b.box(0, 0, 0, 0.042, 0.012, 0.012, lit({ glow: k.second, on: true }, 0.9), 0.003),
          { roll: s * 14 },
        );
        b.tube(
          curve([
            [s * 0.008, -0.045, 1.385],
            [s * 0.045, -0.05, 1.375],
            [s * 0.075, -0.03, 1.34],
          ]),
          0.007,
          matt("#efe6d2"),
          { sides: 5 },
        );
      }
      b.box(0, -0.04, 1.342, 0.06, 0.01, 0.014, trim);
      b.lathe(
        0,
        0.06,
        1.47,
        [
          [0.12, 0],
          [0.125, 0.03],
          [0.105, 0.09],
          [0.05, 0.135],
          [0, 0.145],
        ],
        lacquer,
        22,
      );
      for (let i = 0; i < 4; i++) {
        const r = 0.13 + i * 0.024;
        const back = Array.from({ length: 13 }, (_, j): V3 => {
          const a = ((-20 + (j / 12) * 220) * Math.PI) / 180;
          return [Math.cos(a) * r, 0.06 + Math.sin(a) * r, 1.475 - i * 0.036];
        });
        b.tube(back, 0.017, lacquer, { sides: 6 });
      }
      // Horns, and what stands up between them.
      for (const s of TWICE)
        b.tube(
          curve([
            [s * 0.02, -0.075, 1.52],
            [s * 0.1, -0.09, 1.56],
            [s * 0.18, -0.08, 1.66],
            [s * 0.2, -0.05, 1.79],
          ]),
          0.017,
          trim,
          { sides: 6 },
        );
      b.at(0, -0.075, 1.56, () => b.drum(0, 0, 0, 0.032, 0.01, trim, { sides: 18 }), { tip: 90 });
    });
    // And what it carries, across its knees.
    b.tube(
      curve([
        [-0.34, -0.2, 0.44],
        [0, -0.23, 0.46],
        [0.34, -0.2, 0.42],
      ]),
      0.016,
      { color: "#15161a", gloss: 0.85 },
    );
    b.tube(
      [
        [-0.34, -0.2, 0.44],
        [-0.36, -0.198, 0.443],
      ],
      0.03,
      trim,
    );
    for (const s of TWICE) b.box(s * 0.2, -0.17, 0.37, 0.03, 0.09, 0.075, wood("#2a1c16"));
  },
  candles(b, k) {
    b.box(0, 0, 0, 0.47, 0.22, 0.012, steel(k.color, 0.75), 0.006);
    b.tube(
      [
        [-0.235, -0.11, 0.014],
        [0.235, -0.11, 0.014],
        [0.235, 0.11, 0.014],
        [-0.235, 0.11, 0.014],
      ],
      0.007,
      steel(k.color, 0.75),
      { shut: true, sides: 6 },
    );
    for (const [x, y, r, h] of [
      [-0.16, 0.03, 0.036, 0.17],
      [-0.06, -0.035, 0.03, 0.09],
      [0.015, 0.045, 0.034, 0.21],
      [0.1, -0.03, 0.04, 0.12],
      [0.185, 0.035, 0.028, 0.15],
    ] as const) {
      b.drum(
        x,
        y,
        0.012,
        r,
        h,
        { ...matt(k.second), glow: k.on ? 0.14 : 0 },
        { sides: 16, soft: 0.004 },
      );
      b.tube(
        [
          [x, y, h + 0.01],
          [x, y, h + 0.024],
        ],
        0.002,
        black,
        { sides: 4 },
      );
      if (k.on) flame(b, x, y, h + 0.018, 0.05, k);
      b.tube(
        curve([
          [x + r, y, h + 0.008],
          [x + r + 0.004, y - 0.003, h * 0.75],
          [x + r + 0.002, y, h * 0.6],
        ]),
        0.005,
        matt(k.second),
        { sides: 5 },
      );
    }
  },
  lounger(b, k) {
    const hide = leather(k.color);
    const shell = wood(k.second, "woodX");
    const padded = (w: number, d: number, h: number) => {
      b.cushion(0, 0, -0.035, w * 1.04, d * 1.03, 0.06, shell, 5);
      b.cushion(0, 0, 0.005, w, d, h, hide, 4);
      for (const s of TWICE) b.ball(s * w * 0.22, 0, 0.005 + h * 0.93, 0.012, hide);
    };
    const star = (y: number, r: number, z: number) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        b.tube(
          curve([
            [0, y, z],
            [Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, z * 0.7],
            [Math.cos(a) * r, y + Math.sin(a) * r, 0.018],
          ]),
          0.017,
          chrome,
        );
      }
      b.drum(0, y, z - 0.03, 0.03, 0.16, black, { sides: 14 });
    };
    star(0.38, 0.33, 0.13);
    b.at(0, 0.32, 0.31, () => padded(0.68, 0.58, 0.14), { tip: 9 });
    b.at(0, 0.62, 0.42, () => b.at(0, 0, 0, () => padded(0.68, 0.27, 0.13), { tip: 72 }), {
      tip: 0,
    });
    b.at(0, 0.71, 0.69, () => padded(0.64, 0.26, 0.12), { tip: 76 });
    for (const s of TWICE) {
      b.tube(
        curve([
          [s * 0.34, 0.6, 0.44],
          [s * 0.4, 0.55, 0.52],
          [s * 0.41, 0.3, 0.52],
        ]),
        0.014,
        black,
      );
      b.cushion(s * 0.41, 0.3, 0.51, 0.085, 0.34, 0.06, hide, 4);
    }
    star(-0.58, 0.24, 0.12);
    b.at(0, -0.58, 0.27, () => padded(0.6, 0.46, 0.13));
  },
  bar(b, k) {
    const w = wood(k.color, "woodZ");
    const top = { color: "#15161a", gloss: 0.94 };
    b.box(0, -0.2, 0, 1.46, 0.3, 1.02, w, 0.012);
    for (let i = 0; i < 6; i++)
      b.box(
        -0.6 + i * 0.24,
        -0.354,
        0.12,
        0.2,
        0.01,
        0.78,
        wood(shaded(k.color, 1.16), "woodZ"),
        0.02,
      );
    b.box(0, -0.2, 1.02, 1.5, 0.36, 0.04, top, 0.012);
    b.tube(
      [
        [-0.7, -0.4, 0.17],
        [0.7, -0.4, 0.17],
      ],
      0.014,
      BRASS,
    );
    for (const x of [-0.6, 0, 0.6])
      b.tube(
        [
          [x, -0.4, 0.17],
          [x, -0.35, 0.17],
        ],
        0.009,
        BRASS,
        { sides: 6 },
      );
    b.box(0, -0.352, 0.985, 1.44, 0.01, 0.016, lit(k, 3));
    b.box(0, 0.33, 0, 1.46, 0.05, 1.88, w, 0.008);
    b.box(0, 0.302, 1.06, 1.36, 0.008, 0.72, { color: "#a9b8c0", gloss: 0.95, metal: 0.9 });
    for (const s of TWICE) b.box(s * 0.71, 0.22, 0, 0.04, 0.26, 1.88, w, 0.006);
    b.box(0, 0.22, 1.85, 1.46, 0.27, 0.04, w, 0.008);
    b.box(0, 0.1, 1.835, 1.38, 0.016, 0.014, lit(k, 4));
    const glassy = ["#7a3b16", "#2f6b4a", "#c98a2a", "#d8e4e6", "#7c2b46", "#2f5f8f", "#b8602a"];
    for (const [row, z] of [1.08, 1.45].entries()) {
      b.box(0, 0.21, z - 0.025, 1.38, 0.2, 0.02, glass("#cfe3e6", 0.4), 0.003);
      b.box(0, 0.105, z - 0.022, 1.36, 0.006, 0.012, lit(k, 2.4));
      for (let i = 0; i < 11; i++) {
        const n = i + row * 17;
        const r = 0.03 + some(n) * 0.012;
        const h = 0.17 + some(n + 5) * 0.06;
        const skin = {
          color: glassy[Math.floor(some(n + 2) * glassy.length)]!,
          gloss: 0.92,
          clear: 0.8,
          glow: k.on ? 0.16 : 0,
        };
        b.lathe(
          -0.6 + i * 0.12,
          0.21 + (some(n + 8) - 0.5) * 0.05,
          z,
          [
            [r, 0],
            [r, h * 0.6],
            [0.012, h * 0.76],
            [0.012, h],
            [0, h],
          ],
          skin,
          12,
        );
        b.drum(-0.6 + i * 0.12, 0.21, z + h, 0.014, 0.018, i % 2 ? BRASS : black, { sides: 8 });
      }
    }
    b.lathe(
      0.4,
      -0.18,
      1.06,
      [
        [0.03, 0],
        [0.036, 0.1],
        [0.042, 0.15],
        [0.03, 0.18],
        [0.016, 0.22],
        [0, 0.225],
      ],
      chrome,
      18,
    );
    for (const x of [-0.42, -0.3])
      b.lathe(
        x,
        -0.2,
        1.06,
        [
          [0.032, 0],
          [0.036, 0.09],
          [0.033, 0.09],
          [0.029, 0.012],
        ],
        glass("#dfeef0", 0.32),
        14,
      );
    b.drum(0.12, -0.2, 1.06, 0.075, 0.09, steel("#b8bec6"), { sides: 20 });
    for (let i = 0; i < 6; i++)
      b.box(
        0.12 + (some(i) - 0.5) * 0.08,
        -0.2 + (some(i + 3) - 0.5) * 0.08,
        1.13,
        0.035,
        0.035,
        0.035,
        glass("#e8f6fa", 0.5),
        0.008,
      );
  },
  chandelier(b, k) {
    const arm = steel(k.color, 0.8);
    const foot = HOME_TALL - 0.66;
    b.drum(0, 0, HOME_TALL - 0.03, 0.06, 0.03, arm);
    b.tube(
      [
        [0, 0, HOME_TALL - 0.03],
        [0, 0, foot + 0.42],
      ],
      0.007,
      arm,
      { sides: 6 },
    );
    b.lathe(
      0,
      0,
      foot,
      [
        [0, 0],
        [0.03, 0.03],
        [0.016, 0.06],
        [0.05, 0.13],
        [0.02, 0.2],
        [0.034, 0.3],
        [0.012, 0.42],
        [0, 0.44],
      ],
      arm,
      18,
    );
    const drop = (x: number, y: number, z: number, h = 0.05) =>
      b.lathe(
        x,
        y,
        z - h,
        [
          [0, 0],
          [0.012, h * 0.35],
          [0, h],
        ],
        { color: "#e6f3f7", gloss: 0.98, clear: 0.6, glow: k.on ? 0.55 : 0 },
        6,
      );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const r = 0.31;
      b.tube(
        curve([
          [c * 0.03, s * 0.03, foot + 0.12],
          [c * 0.14, s * 0.14, foot + 0.02],
          [c * 0.27, s * 0.27, foot + 0.05],
          [c * r, s * r, foot + 0.15],
        ]),
        0.009,
        arm,
        { sides: 6 },
      );
      b.drum(c * r, s * r, foot + 0.15, 0.034, 0.012, arm, { sides: 14 });
      b.drum(c * r, s * r, foot + 0.16, 0.012, 0.08, enamel("#f4ecd8"), { sides: 10 });
      if (k.on) flame(b, c * r, s * r, foot + 0.24, 0.07, k);
      drop(c * r, s * r, foot + 0.14);
      drop(c * 0.19, s * 0.19, foot + 0.02, 0.06);
      // Swags from the top to the arms, a bead at a time.
      for (let j = 1; j < 6; j++) {
        const t = j / 6;
        b.ball(c * r * t, s * r * t, foot + 0.4 - 0.25 * t - 0.09 * Math.sin(Math.PI * t), 0.009, {
          color: "#e6f3f7",
          gloss: 0.98,
          glow: k.on ? 0.6 : 0,
        });
      }
    }
    drop(0, 0, foot + 0.005, 0.09);
  },
  fireplace(b, k) {
    const stone = { color: k.color, gloss: 0.5, pattern: "leather" as const };
    b.box(0, 0.1, 0, 1.44, 0.28, 0.06, stone, 0.01);
    for (const s of TWICE) {
      b.box(s * 0.58, 0.06, 0.05, 0.24, 0.32, 1.02, stone, 0.012);
      b.box(
        s * 0.58,
        -0.106,
        0.18,
        0.15,
        0.014,
        0.74,
        { ...stone, color: shaded(k.color, 0.88) },
        0.01,
      );
      b.box(s * 0.58, 0.05, 0.98, 0.27, 0.36, 0.05, stone, 0.012);
    }
    b.box(0, 0.06, 0.8, 0.94, 0.32, 0.27, stone, 0.01);
    b.box(0, -0.106, 0.86, 0.7, 0.012, 0.13, { ...stone, color: shaded(k.color, 0.88) }, 0.01);
    b.box(0, 0.03, 1.07, 1.5, 0.42, 0.05, stone, 0.014);
    b.box(0, 0.02, 1.12, 1.44, 0.38, 0.13, { ...stone, color: shaded(k.color, 0.95) }, 0.02);
    b.box(0, 0.2, 0.06, 0.94, 0.05, 0.76, matt("#121317"));
    b.box(0, 0.06, 0.055, 0.86, 0.24, 0.03, steel("#23272f"), 0.004);
    b.box(0, -0.05, 0.075, 0.8, 0.03, 0.014, lit(k, 3));
    // What burns in it was never alight.
    if (k.on) {
      for (let i = 0; i < 22; i++) {
        const x = (some(i) - 0.5) * 0.7;
        const h = (0.18 + some(i + 7) * 0.36) * (1 - Math.abs(x) * 1.1);
        flame(b, x, 0.02 + some(i + 3) * 0.12, 0.085, h, {
          glow: mixed(k.glow, "#ffffff", some(i + 11) * 0.3),
          on: true,
        });
      }
      for (let i = 0; i < 9; i++)
        b.box(0, 0.165, 0.12 + i * 0.075, 0.84, 0.002, 0.003, {
          color: k.glow,
          glow: 1.4,
          clear: 0.35,
        });
    }
    for (const [x, y, a] of [
      [-0.12, 0.05, 14],
      [0.13, 0.03, -18],
      [0.0, 0.1, 4],
    ] as const)
      b.at(
        x,
        y,
        0.1,
        () =>
          b.tube(
            [
              [-0.2, 0, 0],
              [0.2, 0, 0],
            ],
            0.034,
            { color: "#1b1d22", gloss: 0.8, glow: 0 },
          ),
        { spin: a },
      );
  },
  canopy(b, k) {
    const w = wood(k.second, "woodZ");
    const drape = cloth(k.color);
    for (const sx of TWICE)
      for (const sy of TWICE) {
        const [x, y] = [sx * 0.81, sy * 1.06];
        b.box(x, y, 0, 0.1, 0.1, 0.62, w, 0.012);
        b.lathe(
          x,
          y,
          0.62,
          [
            [0.05, 0],
            [0.036, 0.05],
            [0.05, 0.14],
            [0.03, 0.24],
            [0.028, 1.3],
            [0.045, 1.4],
            [0.03, 1.46],
            [0.03, 1.54],
          ],
          w,
          14,
        );
        // Gathered at the posts, and tied back.
        const out = sy > 0 ? 0.24 : 0.17;
        for (let i = 0; i < 5; i++) {
          const o = (i / 4) * out;
          b.tube(
            curve([
              [x - sx * 0.05, y - sy * (0.05 + o), 2.1],
              [x - sx * 0.055, y - sy * (0.045 + o * 0.8), 1.6],
              [x - sx * 0.05, y - sy * (0.05 + o * 0.25), 1.12],
              [x - sx * 0.055, y - sy * (0.045 + o * 0.55), 0.7],
              [x - sx * 0.05, y - sy * (0.05 + o * 0.7), 0.42],
            ]),
            0.036,
            drape,
            { sides: 6 },
          );
        }
        b.cushion(x - sx * 0.045, y - sy * 0.085, 1.08, 0.11, 0.13, 0.05, BRASS, 3);
      }
    for (const s of TWICE) {
      b.box(s * 0.81, 0, 0.28, 0.06, 2.04, 0.2, w);
      b.box(s * 0.81, 0, 2.13, 0.07, 2.2, 0.06, w, 0.01);
      b.box(0, s * 1.06, 2.13, 1.7, 0.07, 0.06, w, 0.01);
      for (let i = 0; i < 9; i++)
        b.cushion(s * 0.83, -0.96 + i * 0.24, 1.98, 0.045, 0.25, 0.16, drape, 3);
    }
    for (let i = 0; i < 7; i++)
      b.cushion(-0.7 + i * 0.234, -1.085, 1.98, 0.24, 0.045, 0.16, drape, 3);
    b.box(0, 0, 2.17, 1.66, 2.16, 0.03, { ...drape, color: shaded(k.color, 0.8) }, 0.01);
    b.box(0, 1.05, 0.3, 1.56, 0.06, 0.95, wood(k.second), 0.012);
    for (const s of TWICE)
      b.cushion(s * 0.39, 1.0, 0.72, 0.72, 0.08, 0.48, leather(shaded(k.color, 0.9)), 4);
    b.box(0, -1.05, 0.28, 1.56, 0.05, 0.3, wood(k.second), 0.012);
    b.box(0, 0, 0.3, 1.58, 2.06, 0.1, wood(shaded(k.second, 0.7)));
    b.cushion(0, 0, 0.36, 1.56, 2.04, 0.26, cloth("#ebe5d8"), 7);
    coverlet(b, 1.62, -1.02, 0.46, 0.62, k.color, k.sleeper);
    for (const s of TWICE) {
      b.at(s * 0.39, 0.78, 0.6, () => b.cushion(0, 0, 0, 0.62, 0.4, 0.17, cloth("#f2ede2"), 2.7), {
        tip: 16,
      });
      b.at(
        s * 0.35,
        0.6,
        0.62,
        () => b.cushion(0, 0, 0, 0.42, 0.32, 0.15, cloth(mixed(k.color, "#c9a24a", 0.4)), 2.7),
        { tip: 24 },
      );
    }
  },
  hottub(b, k) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      b.at(
        Math.cos(a) * 0.82,
        Math.sin(a) * 0.82,
        0,
        () =>
          b.box(
            0,
            0,
            0,
            0.06,
            0.2,
            0.69,
            wood(shaded(k.color, 0.86 + some(i) * 0.3), "woodZ"),
            0.01,
          ),
        { spin: (a * 180) / Math.PI },
      );
    }
    const hoop = (r: number, z: number) =>
      Array.from({ length: 36 }, (_, i): V3 => [
        Math.cos((i / 36) * Math.PI * 2) * r,
        Math.sin((i / 36) * Math.PI * 2) * r,
        z,
      ]);
    for (const z of [0.14, 0.52]) b.tube(hoop(0.856, z), 0.012, chrome, { sides: 6, shut: true });
    b.lathe(
      0,
      0,
      0.0,
      [
        [0.86, 0.7],
        [0.865, 0.73],
        [0.72, 0.735],
        [0.7, 0.7],
      ],
      wood(k.color),
      40,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [0.79, 0.7],
        [0.77, 0.12],
        [0, 0.1],
      ],
      enamel("#dfe6ea"),
      40,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [0.76, 0.585],
        [0, 0.585],
      ],
      {
        color: k.on ? mixed(k.glow, "#e8fbff", 0.35) : "#6f9aa6",
        gloss: 0.97,
        clear: 0.55,
        glow: k.on ? 0.85 : 0,
      },
      40,
    );
    b.tube(hoop(0.755, 0.6), 0.012, lit(k, 3), { sides: 6, shut: true });
    for (let i = 0; i < 46; i++) {
      const a = some(i) * Math.PI * 2;
      const r = Math.sqrt(some(i + 60)) * 0.7;
      b.ball(
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.6,
        0.014 + some(i + 9) * 0.024,
        { color: "#f2fbff", gloss: 0.9, clear: 0.7, glow: k.on ? 0.3 : 0 },
        0.6,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + i * 1.57;
      b.at(
        Math.cos(a) * 0.71,
        Math.sin(a) * 0.71,
        0.63,
        () => b.cushion(0, 0, 0, 0.09, 0.26, 0.1, rubber, 3),
        { spin: (a * 180) / Math.PI },
      );
    }
    b.at(0.0, -0.83, 0.73, () => {
      b.box(0.1, 0, 0, 0.3, 0.12, 0.012, wood("#c9a06a"));
      b.lathe(
        0.03,
        0,
        0.012,
        [
          [0.028, 0],
          [0.004, 0.008],
          [0.004, 0.09],
          [0.026, 0.12],
          [0.022, 0.19],
        ],
        glass("#e8f6fa", 0.4),
        14,
      );
      b.lathe(
        0.17,
        0,
        0.012,
        [
          [0.036, 0],
          [0.036, 0.12],
          [0.012, 0.18],
          [0.012, 0.24],
          [0, 0.24],
        ],
        { color: "#1f4a2e", gloss: 0.92 },
        14,
      );
    });
  },
};
