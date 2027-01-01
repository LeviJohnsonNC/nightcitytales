/** Salvage and keepsakes sold at the city’s counters. */
import { black, chrome, enamel, glass, legs, lit, matt, rubber, steel, type Make } from "./kit";

const grid: Record<string, string> = {
  V: "101101101101010",
  A: "010101111101101",
  C: "111100100100111",
  N: "101111111111101",
  T: "111010010010010",
  H: "101101111101101",
  I: "111010010010111",
  R: "110101110101101",
  E: "111100110100111",
  D: "110101101101110",
};
const dark = steel("#27303c");
const hazard = enamel("#ffb436");
const ceramic = enamel("#ecdfc6");

export const SALVAGE: Record<string, Make> = {
  signal_glass(b, k) {
    b.box(0, 0, 0.025, 0.36, 0.24, 0.05, steel("#252629"), 0.02);
    b.box(0, 0.008, 0.085, 0.065, 0.06, 0.12, dark);
    const lens = k.on ? lit(k, 1.8) : enamel("#806037");
    b.tube(
      [
        [0, 0.055, 0.205],
        [0, -0.055, 0.205],
      ],
      0.135,
      enamel(k.color),
    );
    b.tube(
      [
        [0, -0.056, 0.205],
        [0, -0.071, 0.205],
      ],
      0.105,
      lens,
    );
    for (const x of [-0.125, 0.125]) {
      b.drum(x, -0.075, 0.052, 0.009, 0.003, { ...chrome, color: "#a4733b" }, { sides: 8 });
    }
  },
  marrows_mug(b, k) {
    const glaze = enamel(k.color);
    const rim = enamel(k.second);
    b.lathe(
      -0.018,
      0,
      0,
      [
        [0, 0],
        [0.036, 0],
        [0.042, 0.098],
        [0.038, 0.1],
        [0.035, 0.012],
        [0, 0.012],
      ],
      glaze,
      20,
    );
    b.lathe(
      -0.018,
      0,
      0,
      [
        [0.035, 0.006],
        [0.038, 0.006],
        [0.039, 0.018],
        [0.037, 0.018],
      ],
      rim,
      20,
    );
    b.tube(
      [
        [0.022, 0, 0.082],
        [0.05, 0, 0.081],
        [0.061, 0, 0.061],
        [0.056, 0, 0.039],
        [0.02, 0, 0.032],
      ],
      0.006,
      rim,
    );
  },
  cab_light(b, k) {
    const casework = enamel(k.color);
    b.box(0, 0, -0.14, 0.68, 0.075, 0.28, dark, 0.025);
    b.box(0, -0.013, -0.115, 0.78, 0.125, 0.23, casework, 0.042);
    b.box(0, -0.07, -0.087, 0.681, 0.02, 0.174, black);
    const word = k.glow === "#30ffd2" ? "HIRED" : "VACANT";
    const diode = lit(k, 2.15);
    const pitch = 0.025;
    [...word].forEach((letter, n) => {
      const bits = grid[letter]!;
      for (let i = 0; i < bits.length; i++)
        if (bits[i] === "1")
          b.box(
            (n * 4 + (i % 3) - (word.length * 2 - 1)) * pitch,
            -0.082,
            0.057 - Math.floor(i / 3) * pitch - 0.018,
            0.019,
            0.009,
            0.019,
            diode,
            0.002,
          );
    });
    for (const side of [-1, 1]) {
      b.box(side * 0.336, 0, -0.132, 0.052, 0.09, 0.264, chrome, 0.012);
      for (let i = 0; i < 4; i++)
        b.box(side * 0.351, -0.069, -0.074 + i * 0.042, 0.034, 0.018, 0.022, i % 2 ? black : diode);
    }
    b.box(0, -0.037, -0.135, 0.54, 0.013, 0.012, diode);
  },
  borrowed_sun(b, k) {
    const rail = steel(k.color);
    const light = lit(k, 1.4);
    b.box(0, 0, 0, 1.08, 0.96, 0.038, rubber, 0.018);
    b.box(
      0,
      0,
      0.038,
      1.01,
      0.89,
      0.019,
      { color: k.on ? "#efd49b" : "#645e57", pattern: "cloth", glow: k.on ? 0.25 : 0 },
      0.009,
    );
    for (const s of [-1, 1]) {
      const x = 0.459 * s;
      b.box(x, 0.403, 0.042, 0.11, 0.132, 1.71, rail);
      b.box(x, 0.328, 0.24, 0.04, 0.024, 1.38, chrome);
      b.box(x, 0.411, 0.042, 0.135, 0.162, 0.21, dark);
      b.tube(
        [
          [x, 0.344, 1.38],
          [x, -0.15, 1.744],
        ],
        0.024,
        chrome,
      );
      b.box(x, 0, 1.699, 0.11, 0.946, 0.119, rail, 0.04);
      b.box(x * 0.829, 0, 1.716, 0.056, 0.867, 0.034, light);
      b.box(x, 0.37, 1.814, 0.052, 0.13, 0.036, hazard);
      b.box(0, s * 0.415, 1.689, 0.95, 0.115, 0.128, rail, 0.031);
    }
    b.box(0, 0, 1.752, 0.758, 0.727, 0.028, light);
    b.box(0, 0, 1.781, 0.768, 0.733, 0.014, glass("#add4d6", 0.33));
    for (const y of [-0.265, -0.139, -0.015, 0.113, 0.238]) {
      b.box(0, y, 1.792, 0.755, 0.023, 0.016, dark);
      b.box(0, y, 0.058, 0.83, 0.018, 0.002, matt(k.on ? "#b89368" : "#4a463c"), 0);
    }
    b.tube(
      [
        [0.455, 0.324, 1.033],
        [0.46, 0.276, 0.83],
        [0.504, 0.315, 0.48],
        [0.488, 0.337, 0.203],
      ],
      0.014,
      hazard,
    );
    b.box(0.459, 0.282, 1.047, 0.157, 0.146, 0.288, dark, 0.022);
    b.box(0.459, 0.202, 1.227, 0.115, 0.015, 0.054, light);
    b.box(0.459, 0.2, 1.137, 0.089, 0.022, 0.06, hazard, 0.009);
    b.ball(0.459, 0.2, 1.075, 0.018, chrome);
    for (const side of [-1, 1]) {
      b.box(0.46 + side * 0.051, 0.199, 1.083, 0.021, 0.01, 0.018, light);
      for (let n = 0; n < 3; n++)
        b.box(0.459 * side, 0.327, 0.375 + 0.049 * n, 0.112, 0.038, 0.023, hazard);
    }
  },
  last_stop_table(b, k) {
    legs(b, 0.96, 0.54, 0.49, dark, { thick: 0.058, inset: 0.035 });
    b.box(0, 0, 0.467, 1.08, 0.62, 0.073, steel(k.color), 0.021);
    b.box(0, 0.274, 0.528, 1.036, 0.048, 0.016, hazard);
    b.box(0, 0.314, 0.47, 1.05, 0.012, 0.052, hazard);
    b.box(-0.33, -0.025, 0.54, 0.238, 0.348, 0.006, ceramic, 0);
    b.box(-0.33, 0.068, 0.547, 0.171, 0.025, 0.003, dark, 0);
    for (let n = 0; n < 6; n++) {
      const y = 0.15 - n * 0.064;
      b.box(0.137, y, 0.54, 0.52, 0.011, 0.006, n % 2 ? ceramic : chrome, 0);
      b.drum(0.429, y, 0.54, 0.015, 0.006, n < 3 ? hazard : ceramic);
    }
    // The hole pattern is stable and absent on an untouched panel.
    for (let i = 0; i < Math.min(7, k.kind); i++) {
      const x = Math.sin(i * 12.3 + 1.2) * 0.36,
        y = Math.cos(i * 5.8 + 1) * 0.199;
      b.drum(x, y, 0.55, 0.029, 0.003, chrome);
      b.drum(x, y, 0.553, 0.017, 0.003, black);
    }
    b.box(0, 0, 0.557, 1.072, 0.616, 0.013, glass("#d4f0fb", 0.24), 0.005);
  },
};
