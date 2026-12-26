/** What the last people left on the floor. */
import { Builder, type Mesh } from "./build";
import { cloth, curve, enamel, matt, shaded, steel, some } from "./models/kit";

export const LITTER_KINDS = 3;
export function litterOf(kind: number, seed: number): Mesh {
  const b = new Builder();
  if (kind === 0) {
    // Tins, one of them trodden on.
    for (const [i, [x, y]] of (
      [
        [-0.1, 0.03],
        [0.09, -0.06],
        [0.03, 0.12],
      ] as const
    ).entries())
      b.at(
        x,
        y,
        0.034,
        () =>
          b.drum(
            0,
            0,
            -0.06,
            0.033,
            i === 1 ? 0.06 : 0.12,
            { ...enamel(["#c8452f", "#e0a32e", "#2f8f86"][(i + seed) % 3]!), metal: 0.5 },
            { sides: 12 },
          ),
        { tip: 90, spin: some(seed + i) * 180 },
      );
  } else if (kind === 1) {
    // Somebody's dinner.
    b.at(
      0,
      0,
      0,
      () => {
        b.box(0, 0, 0, 0.32, 0.32, 0.035, matt("#b08a5a"), 0.004);
        b.box(0, 0, 0.035, 0.28, 0.28, 0.002, matt("#8a5a34"));
        b.at(0, 0.16, 0.034, () => b.box(0, 0.16, 0, 0.32, 0.32, 0.01, matt("#c9a272"), 0.003), {
          tip: 52,
        });
        b.at(-0.05, -0.04, 0.037, () => b.cushion(0, 0, 0, 0.13, 0.09, 0.016, matt("#d99a4a"), 2), {
          spin: 30,
        });
      },
      { spin: some(seed) * 90 },
    );
    b.lathe(
      0.24,
      -0.05,
      0,
      [
        [0, 0],
        [0.034, 0],
        [0.043, 0.1],
        [0.045, 0.105],
      ],
      matt("#d8d2c4"),
      14,
    );
  } else {
    // Paper, a rag, and a bit of cable.
    for (let i = 0; i < 3; i++)
      b.at(
        -0.12 + i * 0.1,
        some(seed + i) * 0.16 - 0.08,
        0,
        () => b.cushion(0, 0, 0, 0.09, 0.08, 0.06, matt(i ? "#cfc7b4" : "#b9b2a0"), 2.4),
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
    );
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
