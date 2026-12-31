/** Tables, shelves, and what stands in the kitchen and behind the shower door. */
import type { Builder } from "../build";
import { NOZZLE } from "../bathing";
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
  plastic,
  rubber,
  shaded,
  some,
  steel,
  wood,
  type Make,
} from "./kit";

const SPINES = [
  "#8a2f2c",
  "#2f5a5c",
  "#c9a24a",
  "#3a4668",
  "#6b4528",
  "#d8d2c4",
  "#5f7a5a",
  "#7d4f86",
  "#23272f",
];
/** A row of books from `x0` to `x1`, on a shelf. */
const books = (b: Builder, x0: number, x1: number, y: number, z: number, seed: number) => {
  let x = x0;
  for (let i = 0; x < x1 - 0.03; i++) {
    const w = 0.022 + some(seed + i) * 0.03,
      h = 0.19 + some(seed + i * 3) * 0.09;
    if (some(seed + i * 7) > 0.9) {
      x += 0.09;
      continue;
    }
    const lean = some(seed + i * 11) > 0.88 ? 9 : 0;
    b.at(
      x + w / 2,
      y,
      z,
      () =>
        b.box(
          0,
          0,
          0,
          w,
          0.17,
          h,
          matt(SPINES[Math.floor(some(seed + i * 5) * SPINES.length)]!),
          0.004,
        ),
      { roll: lean },
    );
    x += w + 0.002 + (lean ? 0.035 : 0);
  }
};
/** A tin, a jar or a bottle. */
const tin = (b: Builder, x: number, y: number, z: number, n: number) => {
  const color = SPINES[n % SPINES.length]!;
  if (n % 3 === 0) b.drum(x, y, z, 0.037, 0.1, enamel(color), { sides: 12 });
  else if (n % 3 === 1) {
    b.drum(x, y, z, 0.034, 0.12, glass("#b98b4a", 0.75), { sides: 12 });
    b.drum(x, y, z + 0.12, 0.03, 0.02, steel("#8d959d"), { sides: 12 });
  } else b.box(x, y, z, 0.09, 0.06, 0.13, matt(color), 0.004);
};

export const STORING: Record<string, Make> = {
  spool(b, k) {
    b.drum(0, 0, 0.44, 0.36, 0.055, wood(k.color), { sides: 28 });
    b.drum(0, 0, 0, 0.34, 0.05, wood(shaded(k.color, 0.8)), { sides: 28 });
    b.drum(0, 0, 0.05, 0.15, 0.39, wood(shaded(k.color, 0.7), "woodZ"), { sides: 14 });
    b.drum(0, 0, 0.494, 0.04, 0.004, black, { sides: 12 });
    for (let i = 0; i < 6; i++)
      b.drum(
        Math.cos(i * 1.047) * 0.17,
        Math.sin(i * 1.047) * 0.17,
        0.494,
        0.012,
        0.007,
        steel("#6b7480"),
        { sides: 6 },
      );
  },
  coffee(b, k) {
    legs(b, 1.14, 0.64, 0.34, wood(shaded(k.color, 0.8), "woodZ"), { round: true, thick: 0.05 });
    b.box(0, 0, 0.335, 1.2, 0.7, 0.04, wood(k.color), 0.016);
    b.box(0, 0, 0.14, 1.0, 0.5, 0.02, wood(shaded(k.color, 0.85)));
    b.box(-0.2, 0, 0.16, 0.3, 0.22, 0.02, matt("#c9b79a"));
    b.at(-0.18, 0, 0.18, () => b.box(0, 0, 0, 0.28, 0.21, 0.015, matt("#8a2f2c")), { spin: 12 });
  },
  table(b, k) {
    legs(b, 1.2, 0.7, 0.71, wood(shaded(k.color, 0.85), "woodZ"), { thick: 0.06, inset: 0.05 });
    b.box(0, 0, 0.64, 1.08, 0.58, 0.07, wood(shaded(k.color, 0.75)));
    b.box(0, 0, 0.71, 1.22, 0.73, 0.04, wood(k.color), 0.012);
  },
  desk(b, k) {
    const m = steel(k.color, 0.45);
    b.box(0, 0, 0.72, 1.48, 0.73, 0.035, m, 0.012);
    b.box(0, 0, 0.752, 1.36, 0.62, 0.004, leather("#23272f"));
    b.box(0.5, 0.02, 0.04, 0.42, 0.64, 0.68, m);
    for (const z of [0.08, 0.3, 0.52]) {
      b.box(0.5, -0.305, z, 0.37, 0.02, 0.19, enamel(shaded(k.color, 1.15)));
      b.box(0.5, -0.325, z + 0.1, 0.13, 0.02, 0.018, chrome);
    }
    for (const y of [-0.3, 0.3]) b.box(-0.68, y, 0, 0.05, 0.05, 0.72, m);
    b.box(-0.2, 0.33, 0.3, 0.95, 0.015, 0.4, m);
  },
  sideboard(b, k) {
    legs(b, 1.4, 0.42, 0.16, wood("#2a201a", "woodZ"), { round: true, thick: 0.05 });
    b.box(0, 0, 0.14, 1.48, 0.47, 0.46, wood(k.color), 0.014);
    for (const x of [-0.48, 0, 0.48]) {
      b.box(x, -0.236, 0.18, 0.455, 0.015, 0.38, wood(shaded(k.color, x ? 1.12 : 0.92)), 0.005);
      b.box(x + (x > 0 ? -0.18 : 0.18), -0.25, 0.36, 0.02, 0.018, 0.09, chrome);
    }
  },
  shelves(b, k) {
    const m = steel(k.color, 0.5);
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) b.box(sx * 0.475, sy * 0.225, 0, 0.035, 0.035, 1.8, m, 0.004);
    for (const z of [0.12, 0.62, 1.12, 1.62]) b.box(0, 0, z, 0.96, 0.47, 0.03, m, 0.006);
    b.tube(
      [
        [-0.46, 0.235, 0.14],
        [0.46, 0.235, 1.6],
      ],
      0.006,
      m,
      { sides: 5 },
    );
    b.box(-0.22, 0, 0.15, 0.42, 0.36, 0.28, matt("#a07a4a"));
    b.box(-0.22, -0.183, 0.27, 0.42, 0.006, 0.05, matt("#c9b38a"));
    b.box(0.24, 0.02, 0.15, 0.34, 0.3, 0.22, plastic("#2f5a5c"));
    b.drum(0.24, 0, 0.37, 0.09, 0.05, rubber);
    for (let i = 0; i < 8; i++) tin(b, -0.4 + i * 0.115, -0.05 + 0.09 * (i % 2), 0.65, i * 5 + 1);
    b.at(-0.2, 0, 1.15, () => b.cushion(0, 0, 0, 0.46, 0.34, 0.2, cloth("#55603f"), 4), {
      spin: 6,
    });
    b.box(0.25, 0.02, 1.15, 0.3, 0.26, 0.17, enamel("#7c2f2b"));
    b.tube(
      curve(
        [
          [0.17, 0.02, 1.32],
          [0.17, 0.02, 1.38],
          [0.33, 0.02, 1.38],
          [0.33, 0.02, 1.32],
        ],
        false,
        4,
      ),
      0.01,
      chrome,
    );
    b.drum(0.3, 0, 1.65, 0.14, 0.13, plastic("#c9a24a"));
    b.box(-0.24, 0, 1.65, 0.36, 0.3, 0.12, matt("#8a6a48"));
  },
  bookcase(b, k) {
    const w = wood(k.color, "woodZ");
    for (const s of [-1, 1]) b.box(s * 0.48, 0, 0, 0.035, 0.42, 2, w, 0.006);
    b.box(0, 0.2, 0, 0.95, 0.018, 2, wood(shaded(k.color, 0.6), "woodZ"));
    for (const z of [0.05, 0.43, 0.81, 1.19, 1.57, 1.965])
      b.box(0, 0, z, 0.95, 0.4, 0.028, wood(k.color));
    books(b, -0.45, 0.42, -0.02, 0.078, 3);
    books(b, -0.45, 0.12, -0.02, 0.458, 17);
    books(b, -0.1, 0.44, -0.02, 0.838, 29);
    books(b, -0.45, 0.44, -0.02, 1.218, 41);
    books(b, -0.45, 0, -0.02, 1.598, 57);
    b.lathe(
      0.3,
      -0.02,
      0.458,
      [
        [0, 0],
        [0.06, 0],
        [0.09, 0.06],
        [0.08, 0.14],
        [0.035, 0.19],
        [0.045, 0.22],
      ],
      enamel("#2f8f86"),
      16,
    );
    b.box(-0.3, -0.03, 0.838, 0.24, 0.05, 0.19, wood("#a67c4e"));
    b.ball(0.24, -0.02, 1.7, 0.095, enamel("#3d5fa8"));
    b.drum(0.24, -0.02, 1.598, 0.05, 0.02, chrome);
  },
  wardrobe(b, k) {
    b.box(0, 0.02, 0.06, 0.98, 0.66, 1.92, wood(k.color, "woodZ"), 0.014);
    b.box(0, 0.02, 0, 0.9, 0.58, 0.06, black);
    b.box(0, 0.01, 1.96, 1, 0.7, 0.04, wood(shaded(k.color, 0.8)));
    for (const s of [-1, 1]) {
      b.box(s * 0.24, -0.32, 0.12, 0.46, 0.022, 1.8, wood(shaded(k.color, 1.1), "woodZ"), 0.006);
      for (const [z, h] of [
        [0.2, 0.62],
        [0.92, 0.9],
      ] as const)
        b.box(s * 0.24, -0.334, z, 0.33, 0.012, h, wood(shaded(k.color, 0.85), "woodZ"), 0.005);
      b.ball(s * 0.05, -0.35, 1, 0.017, chrome);
    }
    b.at(0.36, -0.36, 1.5, () => b.cushion(0, 0, -0.62, 0.3, 0.09, 0.7, leather("#23272f"), 3), {
      spin: 3,
    });
  },
  locker(b, k) {
    const m = steel(k.color, 0.5);
    b.box(0, 0.225, 0, 1, 0.03, 1.9, m);
    for (const s of [-1, 1]) b.box(s * 0.485, 0, 0, 0.03, 0.48, 1.9, m);
    b.box(0, 0, 1.87, 1, 0.48, 0.03, m);
    b.box(0, 0, 0, 1, 0.48, 0.42, m, 0.01);
    for (const x of [-0.24, 0.24]) {
      b.box(x, -0.243, 0.05, 0.44, 0.012, 0.32, enamel(shaded(k.color, 1.2)));
      b.box(x, -0.256, 0.21, 0.12, 0.014, 0.018, chrome);
    }
    b.box(0, 0.2, 0.44, 0.92, 0.015, 1.4, matt("#1b1e24"));
    for (const s of [-1, 1]) b.box(s * 0.462, -0.15, 0.46, 0.012, 0.02, 1.38, lit(k, 5));
    b.box(0, -0.15, 1.845, 0.9, 0.02, 0.012, lit(k, 5));
    // Two long ones stood up, and a shelf of short ones.
    for (const [x, long] of [
      [-0.3, 1],
      [-0.12, 0.86],
    ] as const) {
      b.box(x, 0.13, 0.46, 0.05, 0.09, 0.3, black, 0.012);
      b.box(x, 0.13, 0.74, 0.045, 0.07, long * 0.42, steel("#3a4048"), 0.008);
      b.tube(
        [
          [x, 0.12, 0.7 + long * 0.4],
          [x, 0.12, 0.62 + long * 0.78],
        ],
        0.011,
        steel("#2a2f36"),
      );
      b.box(x, 0.07, 0.82, 0.028, 0.1, 0.14, black, 0.006);
      b.box(x, 0.12, 0.72 + long * 0.42, 0.03, 0.04, 0.16, steel("#59616b"), 0.008);
    }
    for (const z of [0.98, 1.36]) b.box(0.24, 0.1, z, 0.4, 0.2, 0.014, m);
    for (const [x, z] of [
      [0.13, 0.994],
      [0.34, 0.994],
      [0.24, 1.374],
    ] as const) {
      b.box(x, 0.04, z + 0.07, 0.16, 0.026, 0.045, steel("#4a525c"), 0.006);
      b.at(x + 0.055, 0.04, z, () => b.box(0, 0, 0, 0.04, 0.026, 0.09, black, 0.008), {
        roll: -12,
      });
    }
    for (let i = 0; i < 4; i++)
      b.box(
        0.09 + i * 0.1,
        0.08,
        0.44,
        0.08,
        0.14,
        0.09,
        matt(i % 2 ? "#55603f" : "#8a6a48"),
        0.004,
      );
  },
  divider(b, k) {
    for (let i = 0; i < 3; i++)
      b.at(
        -0.58 + i * 0.58,
        0,
        0,
        () => {
          const w = wood(k.second, "woodZ");
          for (const s of [-1, 1]) b.box(s * 0.275, 0, 0, 0.03, 0.03, 1.7, w);
          for (const z of [0.1, 0.62, 1.14, 1.66])
            b.box(0, 0, z, 0.54, 0.024, 0.03, wood(k.second));
          b.box(0, 0, 0.12, 0.52, 0.008, 1.55, {
            color: k.color,
            gloss: 0.1,
            clear: 0.93,
            pattern: "cloth",
          });
          for (const x of [-0.09, 0.09]) b.box(x, 0, 0.12, 0.012, 0.018, 1.55, w);
        },
        { spin: i % 2 ? 18 : -18 },
      );
  },
  sink(b, k) {
    const m = steel(k.color);
    // The cabinet stops under the bowl. Its old solid lid hid the drain.
    const body = enamel("#858782");
    b.box(0, 0.02, 0.05, 0.72, 0.66, 0.605, body, 0.01);
    for (const s of [-1, 1]) {
      b.box(s * 0.32, 0.02, 0.65, 0.08, 0.66, 0.164, body, 0.004);
      b.box(0, s * 0.28 - 0.007, 0.65, 0.567, 0.053, 0.164, steel("#757c7e"), 0);
      b.box(s * 0.276, -0.017, 0.65, 0.017, 0.483, 0.16, steel("#9ca5a5"), 0);
    }
    b.box(0, 0.305, 0.65, 0.57, 0.09, 0.16, body, 0);
    b.box(0, 0.22, 0.65, 0.57, 0.08, 0.16, steel("#566074"), 0);
    b.box(0, -0.296, 0.65, 0.57, 0.029, 0.16, body, 0);
    // Inspection port for the grey water unit on the side.
    for (const s of [-1, 1]) {
      b.box(s * 0.36, 0.02, 0.25, 0.012, 0.47, 0.42, steel("#4e535c"), 0);
      b.box(s * 0.368, 0.02, 0.267, 0.006, 0.43, 0.38, body, 0);
      for (let i = 0; i < 4; i++)
        b.box(s * 0.372, 0.025, 0.535 + i * 0.024, 0.005, 0.25, 0.013, black, 0);
      b.box(s * 0.373, 0.12, 0.3, 0.004, 0.162, 0.103, plastic("#303641"), 0);
      b.box(s * 0.377, 0.149, 0.365, 0.004, 0.064, 0.013, enamel("#ef8351"), 0);
      b.box(s * 0.377, 0.083, 0.323, 0.004, 0.042, 0.057, chrome, 0);
    }
    b.box(0, 0.05, 0, 0.66, 0.56, 0.06, black);
    for (const s of [-1, 1]) {
      b.box(s * 0.175, -0.318, 0.1, 0.33, 0.014, 0.66, enamel("#bdb8a8"), 0.006);
    }
    b.box(0, -0.325, 0.63, 0.16, 0.012, 0.025, steel("#343f4d"), 0);
    for (const s of [-1, 1]) {
      b.box(s * 0.062, -0.345, 0.528, 0.022, 0.045, 0.129, chrome, 0.005);
      b.box(s * 0.062, -0.369, 0.554, 0.023, 0.005, 0.082, steel("#50505c"), 0);
      b.box(s * 0.176, -0.329, 0.14, 0.23, 0.006, 0.012, steel("#878378"), 0);
    }
    b.box(0, -0.327, 0.102, 0.012, 0.004, 0.657, steel("#504d4b"), 0);
    // The basin: four sides and a bottom, a long way down.
    b.box(0, -0.31, 0.81, 0.75, 0.1, 0.05, m, 0.01);
    b.box(0, 0.28, 0.81, 0.75, 0.17, 0.05, m, 0.01);
    for (const s of [-1, 1]) b.box(s * 0.325, -0.03, 0.81, 0.1, 0.47, 0.05, m, 0.01);
    b.box(0, -0.03, 0.66, 0.56, 0.47, 0.012, steel("#4c545c"));
    b.drum(0, -0.03, 0.672, 0.056, 0.004, chrome, { sides: 16 });
    b.drum(0, -0.03, 0.676, 0.039, 0.004, black, { sides: 16 });
    for (const x of [-0.018, 0, 0.018]) b.box(x, -0.03, 0.68, 0.005, 0.067, 0.003, chrome, 0);
    b.drum(0, 0.27, 0.856, 0.038, 0.027, chrome, { sides: 12 });
    b.drum(0, 0.06, 1.015, 0.021, 0.027, steel("#6c7c83"), { sides: 12 });
    b.box(-0.25, 0.275, 0.859, 0.121, 0.091, 0.016, steel("#47444a"));
    b.box(-0.25, 0.275, 0.874, 0.093, 0.068, 0.032, matt("#e5af80"), 0.013);
    b.tube(
      curve(
        [
          [0, 0.27, 0.85],
          [0, 0.27, 1.05],
          [0, 0.2, 1.13],
          [0, 0.08, 1.1],
          [0, 0.06, 1.03],
        ],
        false,
        5,
      ),
      0.014,
      chrome,
    );
    for (const s of [-1, 1]) {
      b.drum(s * 0.12, 0.27, 0.86, 0.02, 0.05, chrome, { sides: 10 });
      b.box(s * 0.12, 0.27, 0.905, 0.07, 0.018, 0.014, chrome);
      b.drum(s * 0.12, 0.27, 0.919, 0.012, 0.004, enamel(s < 0 ? "#ff6146" : "#328bc2"), {
        sides: 8,
      });
    }
    b.drum(0.26, 0.27, 0.86, 0.034, 0.1, glass("#8fb0a4", 0.7), { sides: 12 });
    b.tube(
      [
        [0.25, 0.27, 0.88],
        [0.28, 0.28, 1.03],
      ],
      0.005,
      plastic("#c8452f"),
      { sides: 5 },
    );
  },
  hotplate(b, k) {
    b.box(0, 0, 0.012, 0.48, 0.24, 0.06, enamel(k.color), 0.012);
    for (const s of [-1, 1]) {
      b.drum(s * 0.12, 0.01, 0.072, 0.085, 0.012, black);
      b.tube(
        curve(
          [0, 1, 2, 3, 4, 5].map(
            (i) =>
              [
                s * 0.12 + Math.cos(i * 1.047) * 0.058,
                0.01 + Math.sin(i * 1.047) * 0.058,
                0.088,
              ] as const,
          ),
          true,
          4,
        ),
        0.007,
        s < 0 ? lit(k, 3.2) : black,
        { shut: true, sides: 6 },
      );
      b.drum(s * 0.15, -0.115, 0.035, 0.014, 0.012, chrome, { sides: 10 });
    }
    b.drum(0.12, 0.01, 0.09, 0.075, 0.07, steel("#9aa3aa"));
    b.drum(0.12, 0.01, 0.158, 0.066, 0.002, matt("#a8542a"));
    b.tube(
      [
        [0.18, 0.0, 0.14],
        [0.235, -0.11, 0.15],
      ],
      0.009,
      black,
    );
  },
  cooker(b, k) {
    b.box(0, 0.02, 0.04, 0.72, 0.66, 0.83, enamel(k.color), 0.014);
    b.box(0, 0.04, 0, 0.66, 0.56, 0.05, black);
    b.box(0, 0.02, 0.87, 0.74, 0.68, 0.03, { color: "#121418", gloss: 0.8 });
    b.box(0, 0.33, 0.9, 0.74, 0.05, 0.14, enamel(k.color), 0.012);
    for (const [i, [x, y]] of (
      [
        [-0.18, -0.14],
        [0.18, -0.14],
        [-0.18, 0.15],
        [0.18, 0.15],
      ] as const
    ).entries()) {
      b.drum(x, y, 0.9, 0.105, 0.008, black);
      b.tube(
        curve(
          [0, 1, 2, 3, 4, 5].map(
            (n) =>
              [x + Math.cos(n * 1.047) * 0.075, y + Math.sin(n * 1.047) * 0.075, 0.91] as const,
          ),
          true,
          4,
        ),
        0.006,
        i === 1 ? lit(k, 3) : steel("#4a5058"),
        { shut: true, sides: 6 },
      );
    }
    b.box(0, 0.35, 0.107, 0.586, 0.012, 0.652, steel("#74747b"), 0);
    b.box(0, 0.359, 0.134, 0.533, 0.008, 0.592, steel("#555962"), 0);
    for (let i = 0; i < 5; i++) b.box(0, 0.364, 0.542 + i * 0.032, 0.423, 0.011, 0.016, black, 0);
    b.box(0.152, 0.366, 0.218, 0.162, 0.008, 0.104, matt("#c6c3ba"), 0);
    b.box(0.152, 0.372, 0.249, 0.131, 0.007, 0.02, matt("#952b20"), 0);
    // Induction status strip and vents on the exposed ends.
    b.box(0, 0.299, 0.93, 0.51, 0.018, 0.073, black, 0);
    for (let i = 0; i < 5; i++)
      b.box(-0.18 + i * 0.036, 0.288, 0.966, 0.025, 0.008, 0.014, lit(k, 1.6), 0);
    b.box(0.151, 0.288, 0.954, 0.12, 0.008, 0.026, lit(k, 2.3), 0);
    for (const s of [-1, 1]) {
      b.box(s * 0.36, 0.028, 0.664, 0.012, 0.54, 0.112, steel("#34363a"), 0);
      for (let i = 0; i < 9; i++)
        b.box(s * 0.367, -0.113 + i * 0.04, 0.68, 0.004, 0.021, 0.079, black, 0);
      b.box(s * 0.361, 0.02, 0.142, 0.005, 0.5, 0.006, steel("#404245"), 0);
    }
    b.box(0, -0.316, 0.16, 0.6, 0.02, 0.46, { color: "#14161b", gloss: 0.85 }, 0.01);
    b.box(0, -0.328, 0.22, 0.44, 0.012, 0.26, {
      color: "#3a1a0c",
      gloss: 0.9,
      glow: k.on ? 0.5 : 0,
    });
    b.tube(
      [
        [-0.27, -0.36, 0.66],
        [0.27, -0.36, 0.66],
      ],
      0.013,
      chrome,
    );
    for (const s of [-1, 1])
      b.tube(
        [
          [s * 0.25, -0.31, 0.66],
          [s * 0.25, -0.36, 0.66],
        ],
        0.008,
        chrome,
      );
    for (let i = 0; i < 5; i++)
      b.at(
        -0.24 + i * 0.12,
        -0.315,
        0.78,
        () => b.drum(0, 0, 0, 0.024, 0.026, chrome, { sides: 14 }),
        { tip: 90 },
      );
    b.drum(0.18, 0.15, 0.915, 0.11, 0.13, enamel("#c8452f"));
    b.drum(0.18, 0.15, 1.045, 0.112, 0.012, steel("#9aa3aa"));
    b.ball(0.18, 0.15, 1.075, 0.018, black);
    for (const s of [-1, 1]) b.box(0.18 + s * 0.13, 0.15, 0.99, 0.04, 0.05, 0.014, black);
  },
  counter(b, k) {
    b.box(0, 0.02, 0.05, 0.99, 0.64, 0.81, enamel(k.color), 0.008);
    b.box(0, 0.05, 0, 0.95, 0.54, 0.06, black);
    b.box(
      0,
      0,
      0.86,
      1,
      0.72,
      0.04,
      k.second === "#6b4528" ? wood(k.second) : { color: k.second, gloss: 0.6, pattern: "leather" },
      0.01,
    );
    for (const s of [-1, 1]) {
      b.box(s * 0.245, -0.308, 0.1, 0.47, 0.016, 0.54, enamel(shaded(k.color, 1.1)), 0.006);
      b.box(s * 0.245, -0.308, 0.67, 0.47, 0.016, 0.16, enamel(shaded(k.color, 1.1)), 0.006);
      b.box(s * 0.245, -0.326, 0.75, 0.16, 0.016, 0.014, chrome);
      b.box(s * 0.06, -0.326, 0.48, 0.014, 0.016, 0.12, chrome);
    }
  },
  fridge(b, k) {
    const c = enamel(k.color);
    b.box(0, 0.03, 0.05, 0.72, 0.62, 1.65, c, 0.05);
    b.box(0, 0.05, 0, 0.62, 0.5, 0.07, black);
    b.box(0, -0.31, 0.08, 0.71, 0.09, 1.02, c, 0.04);
    b.box(0, -0.31, 1.12, 0.71, 0.09, 0.56, c, 0.04);
    for (const [z, h] of [
      [0.68, 0.32],
      [1.2, 0.2],
    ] as const)
      b.box(-0.27, -0.375, z, 0.028, 0.03, h, chrome, 0.012);
    b.box(0.12, -0.358, 1.453, 0.275, 0.01, 0.104, steel("#222738"), 0.004);
    b.box(0.16, -0.365, 1.48, 0.126, 0.005, 0.046, lit(k, 1.4), 0);
    for (const x of [0.008, 0.036, 0.064]) b.box(x, -0.365, 1.505, 0.017, 0.005, 0.02, chrome, 0);
    // Compressor and exhaust seen from above.
    b.box(0, 0.222, 1.699, 0.51, 0.158, 0.012, steel("#778088"), 0);
    for (let i = 0; i < 12; i++)
      b.box(-0.214 + i * 0.039, 0.222, 1.711, 0.015, 0.122, 0.004, black, 0);
    b.at(0.1, -0.359, 0.72, () => b.box(0, 0, 0, 0.12, 0.004, 0.15, matt("#efe6d2")), { roll: 5 });
    b.at(0.21, -0.359, 0.84, () => b.box(0, 0, 0, 0.1, 0.004, 0.1, matt("#e0a32e")), { roll: -8 });
    b.ball(0.1, -0.362, 0.865, 0.012, plastic("#c8452f"));
    b.ball(0.2, -0.362, 0.93, 0.012, plastic("#2f8f86"));
  },
  microwave(b, k) {
    b.box(0, 0.02, 0.012, 0.49, 0.38, 0.29, enamel(k.color), 0.016);
    b.box(-0.06, -0.172, 0.035, 0.32, 0.014, 0.24, { color: "#101216", gloss: 0.85 }, 0.006);
    b.box(-0.06, -0.182, 0.07, 0.24, 0.006, 0.17, {
      color: "#3a2a14",
      gloss: 0.9,
      glow: k.on ? 0.7 : 0,
    });
    b.box(0.175, -0.174, 0.2, 0.09, 0.008, 0.045, lit(k, 2.5));
    for (let i = 0; i < 9; i++)
      b.box(
        0.15 + (i % 3) * 0.026,
        -0.175,
        0.06 + Math.floor(i / 3) * 0.038,
        0.018,
        0.008,
        0.024,
        matt("#8d959d"),
        0.003,
      );
    b.box(0.108, -0.195, 0.05, 0.014, 0.02, 0.2, chrome);
  },
  coffee_maker(b, k) {
    b.box(0, 0.02, 0, 0.2, 0.2, 0.03, enamel(k.color));
    b.box(0, 0.085, 0.03, 0.2, 0.07, 0.22, enamel(k.color));
    b.box(0, 0.01, 0.24, 0.21, 0.21, 0.11, enamel(k.color), 0.02);
    b.lathe(
      0,
      -0.01,
      0.035,
      [
        [0, 0],
        [0.055, 0],
        [0.066, 0.05],
        [0.06, 0.12],
        [0.04, 0.14],
      ],
      glass("#4a2a18", 0.7),
      16,
    );
    b.tube(
      curve(
        [
          [0.06, -0.01, 0.14],
          [0.1, -0.02, 0.13],
          [0.1, -0.02, 0.07],
          [0.062, -0.01, 0.06],
        ],
        false,
        4,
      ),
      0.007,
      black,
      { sides: 6 },
    );
    b.ball(0.06, -0.1, 0.3, 0.009, lit(k, 5));
    b.box(-0.03, -0.098, 0.285, 0.07, 0.006, 0.03, chrome);
  },
  shower(b, k) {
    b.box(0, 0, 0, 0.98, 0.98, 0.1, enamel("#e2e4e0"), 0.03);
    b.box(0, 0, 0.1, 0.8, 0.8, 0.004, matt("#b9bdb9"));
    b.drum(0.196, -0.194, 0.105, 0.073, 0.003, steel("#565965"), { sides: 12 });
    for (let i = -2; i <= 2; i++)
      b.box(0.196 + i * 0.022, -0.194, 0.108, 0.014, 0.102, 0.003, chrome, 0);
    // Filter, shower controls and a dark gasket behind the glass.
    for (const x of [0.465, -0.466])
      b.box(x, 0, 1.981, 0.039, 0.973, 0.041, steel("#333d46"), 0.004);
    b.box(0, 0.438, 1.216, 0.184, 0.03, 0.503, steel("#46505f"), 0.007);
    b.box(0, 0.419, 1.539, 0.127, 0.01, 0.106, lit(k, 1.04), 0);
    for (const x of [-0.045, 0, 0.045]) b.box(x, 0.416, 1.47, 0.025, 0.011, 0.03, chrome, 0);
    b.box(0.257, 0.472, 2.085, 0.329, 0.05, 0.029, steel("#353e4a"), 0);
    for (let i = 0; i < 7; i++)
      b.box(0.125 + i * 0.043, 0.472, 2.114, 0.018, 0.04, 0.006, chrome, 0);
    b.box(0, 0.47, 0.08, 0.98, 0.04, 2.02, enamel(k.color), 0.01);
    b.box(-0.47, 0, 0.08, 0.04, 0.98, 2.02, enamel(shaded(k.color, 0.94)), 0.01);
    for (let i = 1; i < 10; i++)
      b.box(0, 0.448, 0.08 + i * 0.2, 0.92, 0.006, 0.008, matt(shaded(k.color, 0.7)), 0.002);
    for (let i = 0; i < 4; i++)
      b.box(-0.28 + i * 0.19, 0.448, 0.1, 0.008, 0.006, 1.96, matt(shaded(k.color, 0.7)), 0.002);
    const pane = glass("#cfe3e6", 0.16);
    b.box(0.47, 0, 0.1, 0.014, 0.94, 1.9, pane, 0.002);
    b.box(-0.22, -0.47, 0.1, 0.48, 0.014, 1.9, pane, 0.002);
    for (const [x, y] of [
      [0.47, -0.47],
      [0.47, 0.45],
      [-0.47, -0.47],
      [0.03, -0.47],
    ] as const)
      b.box(x, y, 0.08, 0.03, 0.03, 1.95, chrome, 0.004);
    b.box(0, -0.47, 2.02, 0.96, 0.03, 0.03, chrome, 0.004);
    b.box(-0.208, -0.472, 1.585, 0.464, 0.02, 0.069, glass("#78b7ba", 0.55), 0);
    b.box(0.47, 0, 1.585, 0.02, 0.93, 0.069, glass("#78b7ba", 0.55), 0);
    b.box(-0.033, -0.505, 1.06, 0.021, 0.025, 0.24, steel("#55545c"));
    for (const z of [1.056, 1.278]) b.box(-0.033, -0.491, z, 0.03, 0.05, 0.022, chrome);
    b.box(0.47, 0, 2.02, 0.03, 0.96, 0.03, chrome, 0.004);
    b.tube(
      curve(
        [
          [0, 0.45, 1.0],
          [0, 0.42, 1.5],
          [0, 0.42, 1.95],
          [0, 0.3, 2.02],
          [0, 0.16, 2.0],
        ],
        false,
        5,
      ),
      0.011,
      chrome,
    );
    b.drum(NOZZLE[0], NOZZLE[1], NOZZLE[2] + 0.007, 0.11, 0.022, chrome);
    b.drum(...NOZZLE, 0.09, 0.006, lit(k, 3));
    b.drum(0.1, 0.43, 1.05, 0.03, 0.03, chrome, { sides: 12 });
    b.box(-0.28, 0.41, 1.2, 0.26, 0.09, 0.014, chrome);
    b.drum(-0.34, 0.41, 1.214, 0.024, 0.13, plastic("#e0a32e"), { sides: 10 });
    b.drum(-0.25, 0.41, 1.214, 0.022, 0.1, plastic("#8a3d7c"), { sides: 10 });
  },
  vending(b, k) {
    b.box(0, 0.04, 0.05, 0.98, 0.66, 1.85, enamel(k.color), 0.03);
    b.box(0, 0.06, 0, 0.9, 0.56, 0.06, black);
    b.box(-0.12, -0.3, 0.58, 0.68, 0.03, 1.2, { color: "#0c0e12", gloss: 0.8 });
    const poster = k.picture("fizz", k.color, 104, 208);
    for (const s of [-1, 1]) {
      b.card(
        [
          [s * 0.492, 0.04 - s * 0.29, 0.534],
          [s * 0.492, 0.04 + s * 0.29, 0.534],
          [s * 0.492, 0.04 + s * 0.29, 1.782],
          [s * 0.492, 0.04 - s * 0.29, 1.782],
        ],
        { color: "#ffffff", pattern: "picture", glow: k.on ? 0.52 : 0, gloss: 0.58 },
        poster,
      );
      b.box(s * 0.492, 0.04, 0.318, 0.014, 0.46, 0.102, steel("#343b40"), 0);
      for (let i = 0; i < 12; i++)
        b.box(s * 0.502, -0.143 + 0.033 * i, 0.334, 0.011, 0.019, 0.072, black, 0);
      b.box(s * 0.49, 0.04, 1.804, 0.012, 0.525, 0.013, lit(k, 2.04), 0);
    }
    b.box(0.366, -0.299, 1.423, 0.184, 0.021, 0.31, black, 0.004);
    b.box(0.366, -0.313, 1.58, 0.152, 0.008, 0.125, lit(k, 1.1), 0);
    for (const y of [1.467, 1.496]) b.box(0.37, -0.316, y, 0.113, 0.01, 0.015, chrome, 0);
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      b.box(-0.12, -0.314, 0.62 + r * 0.225, 0.62, 0.02, 0.012, lit(k, 3.5));
      for (let i = 0; i < 6; i++) {
        if ((r * 6 + i) % 13 === 4) continue;
        const x = -0.37 + i * 0.1;
        b.drum(x, -0.335, 0.765 + r * 0.225, 0.032, 0.006, chrome, { sides: 8 });
        b.box(
          x,
          -0.365,
          0.669 + r * 0.225,
          0.041,
          0.009,
          0.046,
          matt(i % 2 ? "#e4e2cd" : "#f2ad4c"),
          0,
        );
        b.drum(
          -0.37 + i * 0.1,
          -0.335,
          0.635 + r * 0.225,
          0.031,
          0.13,
          { ...enamel(SPINES[(r * 5 + i * 2) % SPINES.length]!), glow: k.on ? 0.35 : 0 },
          { sides: 10 },
        );
      }
    }
    b.box(-0.12, -0.372, 0.58, 0.68, 0.008, 1.2, glass("#cfe3e6", 0.1), 0.002);
    for (const s of [-1, 1]) b.box(-0.12 + s * 0.355, -0.35, 0.56, 0.02, 0.05, 1.24, lit(k, 4.5));
    b.box(-0.12, -0.35, 1.79, 0.72, 0.05, 0.02, lit(k, 4.5));
    b.box(-0.12, -0.3, 0.26, 0.6, 0.03, 0.2, black);
    b.box(-0.12, -0.322, 0.28, 0.54, 0.012, 0.14, { color: "#22262c", gloss: 0.5 });
    b.box(0.37, -0.3, 1.16, 0.14, 0.02, 0.24, steel("#6b7480"));
    b.box(0.37, -0.314, 1.31, 0.1, 0.01, 0.05, lit({ glow: "#5dff9b", on: k.on }, 3));
    for (let i = 0; i < 6; i++)
      b.box(
        0.345 + (i % 2) * 0.05,
        -0.314,
        1.18 + Math.floor(i / 2) * 0.036,
        0.032,
        0.012,
        0.024,
        chrome,
        0.004,
      );
    b.box(0.37, -0.314, 1.02, 0.09, 0.01, 0.02, black);
  },
};
