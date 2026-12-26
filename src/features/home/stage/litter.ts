/** What the last people left on the floor. */
import { Builder, type Mesh } from "./build";
import {
  black,
  chrome,
  cloth,
  curve,
  enamel,
  matt,
  plastic,
  shaded,
  steel,
  some,
} from "./models/kit";

export const LITTER_KINDS = 3;
export function litterOf(kind: number, seed: number): Mesh {
  const b = new Builder();
  if (kind === 0) {
    // A dented tin and two spent drinks, labelled and ringed with bare metal.
    for (let i = 0; i < 3; i++) {
      const x = [-0.107, 0.072, 0.074][i]!,
        y = [0.043, -0.086, 0.101][i]!;
      const h = i === 1 ? 0.073 : 0.135;
      const color = ["#cc4932", "#cf971f", "#289797", "#4e499c"][(i + Math.abs(seed)) % 4]!;
      b.at(
        x,
        y,
        0.039,
        () => {
          b.drum(0, 0, -h * 0.5, 0.036, h, enamel(color), { sides: 10 });
          for (const sign of [-1, 1])
            b.drum(0, 0, sign * 0.5 * h - 0.003, 0.037, 0.006, chrome, { sides: 10 });
          b.drum(0, 0, -h * 0.32, 0.037, 0.013, matt("#e7d6bd"), { sides: 10 });
          b.drum(-0.014, 0, h * 0.5 + 0.003, 0.009, 0.001, black, { sides: 6 });
          b.box(0, 0.035, -0.006, 0.037, 0.004, 0.038, plastic(shaded(color, 0.42)), 0);
        },
        { tip: 90, spin: some(seed + i) * 180 },
      );
    }
  } else if (kind === 1) {
    b.at(0, 0, 0, () => supper(b, Math.abs(seed)), { spin: some(seed) * 156 - 60 });
  } else {
    // Paper, a rag, and a bit of cable.
    for (let i = 0; i < 3; i++)
      b.at(
        -0.12 + i * 0.1,
        some(seed + i) * 0.16 - 0.08,
        0,
        () => b.cushion(0, 0, 0, 0.09, 0.08, 0.055, matt(i ? "#cfc7b4" : "#b9b2a0"), 2.4, 4),
        { spin: i * 40 },
      );
    b.cushion(
      0.12,
      0.08,
      0,
      0.26,
      0.2,
      0.035,
      cloth(shaded("#5b6456", 0.8 + some(seed) * 0.5)),
      2.6,
      5,
    );
    // A torn receipt and a discarded charging lead.
    b.at(
      -0.104,
      0.132,
      0.005,
      () => {
        b.box(0, 0, 0, 0.112, 0.151, 0.005, matt("#d5d1c5"), 0);
        b.box(0, 0.043, 0.005, 0.095, 0.024, 0.002, matt("#267876"), 0);
        for (let i = 0; i < 4; i++)
          b.box(
            -0.008,
            0.016 - i * 0.019,
            0.005,
            0.08 - some(i + seed) * 0.034,
            0.008,
            0.002,
            matt("#626567"),
            0,
          );
      },
      { spin: some(seed) * 60 },
    );
    b.box(0.206, -0.16, 0.001, 0.043, 0.023, 0.021, plastic("#ef672c"), 0);
    b.box(0.235, -0.16, 0.005, 0.019, 0.02, 0.012, chrome, 0);
    b.tube(
      curve(
        [
          [-0.2, -0.12, 0.008],
          [-0.05, -0.18, 0.008],
          [0.1, -0.1, 0.008],
          [0.2, -0.16, 0.008],
        ],
        false,
        5,
      ),
      0.006,
      steel("#23272f"),
      { sides: 5 },
    );
  }
  return b.done();
}

/** One patch to pick up, whether the last tenant ordered soup, noodles
 * or boxed rice. Keep the shape small enough to reach from any side. */
function supper(b: Builder, seed: number) {
  const paper = matt("#e3d5b5"),
    ink = enamel(["#b43128", "#267a71", "#373647"][seed % 3]!);
  const broth = matt("#85432a"),
    noodle = matt("#d6a550");
  if (seed % 3 === 0) {
    b.lathe(
      0,
      0,
      0.002,
      [
        [0, 0],
        [0.079, 0],
        [0.15, 0.096],
        [0.15, 0.103],
        [0.143, 0.103],
        [0.084, 0.018],
        [0, 0.018],
      ],
      ink,
      14,
    );
    b.drum(0, 0, 0.07, 0.127, 0.012, broth, { sides: 14 });
    b.drum(0, 0, 0.097, 0.152, 0.007, paper, { sides: 14 });
    b.drum(0, 0, 0.101, 0.139, 0.004, broth, { sides: 14 });
    b.drum(0.051, 0.027, 0.105, 0.042, 0.006, paper, { sides: 10 });
    b.drum(0.055, 0.027, 0.111, 0.023, 0.006, noodle, { sides: 8 });
    for (let i = 0; i < 6; i++)
      b.box(
        -0.092 + some(i) * 0.078,
        some(17 + i) * 0.115 - 0.056,
        0.105,
        0.035,
        0.014,
        0.013,
        i % 2 ? noodle : matt("#707739"),
        0,
      );
  } else {
    const open = seed % 3 === 1;
    b.box(0, 0, 0, 0.29, 0.26, 0.041, ink, 0.008);
    b.box(0, 0, 0.04, 0.275, 0.244, 0.005, paper, 0.002);
    if (open) {
      b.box(0, 0, 0.044, 0.258, 0.23, 0.006, broth, 0);
      b.box(-0.058, 0, 0.05, 0.007, 0.23, 0.014, paper, 0);
      for (let i = 0; i < 5; i++)
        b.box(
          0.023 + some(i + 1) * 0.04,
          0.078 - i * 0.036,
          0.051,
          0.088,
          0.026,
          0.021,
          i % 2 ? noodle : paper,
          0.008,
        );
    }
    b.at(
      0,
      0.13,
      0.045,
      () => {
        b.box(0, -0.13, 0, 0.29, 0.26, 0.014, paper, 0);
        for (const s of [-1, 1]) {
          const z = s < 0 ? -0.005 : 0.014;
          b.box(-0.016, -0.13, z, 0.2, 0.254, 0.005, ink, 0);
          b.box(0.102, -0.13, z, 0.014, 0.254, 0.005, ink, 0);
          b.drum(-0.017, -0.126, z + (s < 0 ? -0.004 : 0.005), 0.064, 0.004, paper, { sides: 12 });
          for (let i = -1; i <= 1; i++)
            b.box(
              -0.017,
              -0.123 + i * 0.026,
              z + (s < 0 ? -0.006 : 0.009),
              0.071,
              0.012,
              0.002,
              ink,
              0,
            );
        }
      },
      { tip: open ? -122 : 0 },
    );
  }
  const cup = -0.204;
  b.drum(cup, -0.046, 0, 0.047, 0.137, paper, { sides: 10 });
  b.drum(cup, -0.046, 0.029, 0.048, 0.064, ink, { sides: 10 });
  b.drum(cup, -0.046, 0.137, 0.05, 0.01, black, { sides: 10 });
  b.tube(
    [
      [cup, -0.046, 0.14],
      [cup, -0.052, 0.198],
      [cup - 0.034, -0.07, 0.215],
    ],
    0.005,
    ink,
    { sides: 4 },
  );
  for (const s of [-1, 1])
    b.tube(
      [
        [0.16, -0.193 + s * 0.016, 0.009],
        [-0.072, -0.168 + s * 0.009, 0.009],
      ],
      0.007,
      noodle,
      { sides: 5 },
    );
}

/** What has not been unpacked, on the step outside: as many boxes as there are things, up to a
 * stack anybody would call a stack. */
export function boxesOf(many: number): Mesh {
  const b = new Builder();
  const card = ["#b08a5a", "#a27c4c", "#bb9765"];
  const spots = [
    [-0.42, 0.12, 0, 0.5],
    [0.2, 0.16, 0, 0.44],
    [-0.36, 0.1, 0.38, 0.4],
    [0.66, 0.1, 0, 0.36],
    [0.24, 0.14, 0.34, 0.36],
    [-0.36, 0.1, 0.68, 0.32],
  ] as const;
  spots.slice(0, Math.min(many, spots.length)).forEach(([x, y, z, w], i) => {
    const h = [0.38, 0.34, 0.3, 0.3, 0.28, 0.24][i]!;
    b.at(
      x,
      y,
      z,
      () => {
        b.box(0, 0, 0, w, w * 0.82, h, matt(card[i % 3]!), 0.006);
        // Tape, and which way up.
        b.box(0, 0, h - 0.002, 0.055, w * 0.83, 0.004, enamel("#d9c79a"));
        for (const s of [-1, 1])
          b.box(0, s * w * 0.411, h * 0.62, 0.055, 0.003, h * 0.38, enamel("#d9c79a"));
        b.box(w * 0.26, -w * 0.412, h * 0.2, 0.09, 0.003, 0.07, matt("#7a2f28"));
      },
      { spin: (some(i * 7 + 3) - 0.5) * 26 },
    );
  });
  return b.done();
}
