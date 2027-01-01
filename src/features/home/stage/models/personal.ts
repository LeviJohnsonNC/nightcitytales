/** Small, portable things. The standing photo is a strip from a booth:
 * four little portraits drawn here, with no need for a separate texture. */
import type { PersonalSpot, Decoration } from "../guests/things";
import { Builder } from "../build";
import type { Live } from "../painter";
import { placed, wallsSeen, type V3 } from "../view";
import { cloth, matt, steel, plastic, leather, clay, rubber, chrome, wood } from "./kit";

const cream = matt("#f7dfbd");
const ink = matt("#202538");
const copper = steel("#b26237");
const teal = cloth("#208c90");
const gold = cloth("#ffb83c");

function card(b: Builder, i: number) {
  b.box(0, 0, 0, 0.08, 0.114, 0.003, cream, 0.004);
  b.box(0, 0, -0.001, 0.074, 0.106, 0.001, teal);
  const suit = i % 2 ? ink : matt("#c11e4d");
  for (const s of [-1, 1]) b.drum(s * 0.027, s * 0.043, 0.003, 0.006, 0.001, suit, { sides: 4 });
  b.drum(0, 0, 0.003, 0.017, 0.001, suit, { sides: i % 2 ? 5 : 4 });
}
export function fan() {
  const b = new Builder();
  for (let i = 0; i < 3; i++)
    b.at((i - 1) * 0.034, 0, (2 - i) * 0.005, () => card(b, i), { spin: (i - 1) * 20 });
  return b.done();
}
const models: Record<Decoration, (b: Builder) => void> = {
  cup(b) {
    const glaze = clay("#e8c08e");
    b.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.041, 0],
        [0.045, 0.101],
        [0.039, 0.1],
        [0.033, 0.014],
        [0, 0.014],
      ],
      glaze,
      16,
    );
    b.tube(
      [
        [0.041, 0, 0.08],
        [0.067, 0, 0.079],
        [0.071, 0, 0.053],
        [0.067, 0, 0.027],
        [0.04, 0, 0.023],
      ],
      0.007,
      glaze,
    );
    b.drum(0, 0, 0.015, 0.032, 0.003, matt("#522d22"), { sides: 12 });
  },
  bowl(b) {
    b.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.05, 0],
        [0.098, 0.071],
        [0.098, 0.081],
        [0.089, 0.081],
        [0.046, 0.014],
        [0, 0.014],
      ],
      clay("#c7422e"),
      20,
    );
    b.lathe(
      0,
      0,
      0,
      [
        [0.097, 0.075],
        [0.1, 0.081],
        [0.088, 0.081],
        [0.046, 0.014],
        [0, 0.014],
      ],
      cream,
      20,
    );
    for (const sign of [-1, 1]) {
      b.tube(
        [
          [-0.111, 0.017 * sign, 0.084],
          [0.112, 0.014 * sign, 0.084],
        ],
        0.004,
        wood("#b47946"),
      );
      b.ball(0.018, 0.022 * sign, 0.016, 0.008, matt("#8c9d54"));
    }
  },
  cards(b) {
    for (let i = 0; i < 4; i++)
      b.at(-0.117 + 0.057 * i, -0.028 + Math.cos(i) * 0.026, i * 0.004, () => card(b, i), {
        spin: i * 17 - 24,
      });
    b.box(0.124, 0.072, 0, 0.08, 0.112, 0.032, cream, 0.004);
    b.box(0.124, 0.072, 0.032, 0.072, 0.103, 0.002, teal);
    for (let i = 0; i < 3; i++)
      b.drum(0.113 + 0.012 * i, -0.082, 0.011 * i, 0.026, 0.011, i === 1 ? ink : gold, {
        sides: 14,
      });
  },
  clothes(b) {
    // Folded bomber. A striped knit waistband peeks out below the sleeves.
    const shell = leather("#8b3340");
    b.cushion(0, 0, 0, 0.39, 0.32, 0.107, shell, 5);
    b.box(0, -0.148, 0.027, 0.34, 0.034, 0.04, ink);
    b.box(0, -0.161, 0.042, 0.32, 0.012, 0.009, gold);
    b.box(0, 0, 0.104, 0.012, 0.26, 0.006, copper);
    b.box(0, 0.086, 0.11, 0.018, 0.032, 0.009, chrome);
    for (const side of [-1, 1]) {
      b.at(
        side * 0.115,
        -0.025,
        0.082,
        () => {
          b.cushion(0, 0, 0, 0.115, 0.259, 0.064, shell, 4, 6);
          b.box(0, -0.095, 0.019, 0.1, 0.057, 0.052, ink);
          b.box(0, -0.096, 0.069, 0.1, 0.013, 0.006, gold);
        },
        { spin: -side * 17 },
      );
      b.at(side * 0.055, 0.107, 0.095, () => b.box(0, 0, 0, 0.094, 0.083, 0.05, ink), {
        spin: side * 29,
      });
    }
    b.box(-0.13, 0.018, 0.145, 0.06, 0.055, 0.007, teal);
    b.box(-0.13, 0.018, 0.152, 0.03, 0.01, 0.004, cream);
  },
  books(b) {
    [ink, teal, cloth("#b43d21")].forEach((skin, i) =>
      b.at(
        0,
        0,
        i * 0.045,
        () => {
          b.box(0, 0, 0, 0.25, 0.173, 0.045, skin, 0.005);
          b.box(0.003, 0.004, 0.005, 0.251, 0.166, 0.034, cream, 0.001);
          b.box(-0.058, -0.087, 0.01, 0.075, 0.003, 0.02, gold);
          b.box(0, 0, 0.045, 0.181, 0.021, 0.001, cream, 0);
          if (i === 2) b.box(0.057, -0.076, 0.02, 0.039, 0.092, 0.002, gold, 0);
        },
        { spin: [-6, 8, -10][i]! },
      ),
    );
  },
  photo(b) {
    b.box(0, 0, 0, 0.16, 0.094, 0.022, copper);
    b.at(
      0,
      -0.022,
      0.016,
      () => {
        b.box(0, 0, 0, 0.113, 0.013, 0.32, cream, 0.002);
        [teal, ink, teal, ink].forEach((back, i) => {
          const z = i * 0.075 + 0.012;
          b.box(0, -0.008, z, 0.094, 0.003, 0.067, back, 0);
          for (const side of [-1, 1]) {
            const x = side * 0.019 + (i % 2 ? 0.005 : 0);
            b.box(x, -0.011, z, 0.039, 0.002, 0.023, side < 0 ? gold : cloth("#bd4258"));
            b.ball(x, -0.01, z + 0.033, 0.014, cream);
            b.box(x, -0.017, z + 0.04, 0.029, 0.012, 0.012, ink);
          }
        });
      },
      { tip: -10, spin: 12 },
    );
  },
  headphones(b) {
    const arc: V3[] = Array.from({ length: 15 }, (_, i) => {
      const t = (i * Math.PI) / 14;
      return [Math.cos(t) * 0.09, Math.sin(t) * 0.133 - 0.047, 0.035];
    });
    b.tube(arc, 0.016, ink);
    for (const side of [-1, 1]) {
      b.drum(0.077 * side, -0.048, 0, 0.046, 0.052, rubber);
      b.drum(0.077 * side, -0.048, 0.052, 0.042, 0.027, teal);
      b.drum(0.077 * side, -0.048, 0.079, 0.026, 0.008, copper);
    }
    b.box(-0.077, -0.048, 0.086, 0.026, 0.09, 0.004, cream);
  },
  camera(b) {
    b.box(0, 0, 0, 0.208, 0.085, 0.123, leather("#614030"));
    b.box(0, 0, 0.101, 0.212, 0.088, 0.04, chrome);
    b.box(0.053, -0.046, 0.112, 0.045, 0.005, 0.021, ink);
    b.drum(-0.06, 0, 0.14, 0.02, 0.009, copper);
    b.at(
      -0.016,
      -0.04,
      0.062,
      () => {
        b.drum(0, 0, 0, 0.054, 0.045, ink);
        b.drum(0, 0, 0.044, 0.046, 0.012, chrome);
        b.drum(0, 0, 0.056, 0.038, 0.006, plastic("#13264a"));
        b.ball(0.012, 0.012, 0.063, 0.007, teal);
      },
      { tip: 90 },
    );
  },
  sprout(b) {
    b.drum(0, 0, 0, 0.057, 0.115, clay("#d86338"), { top: 0.08 });
    b.drum(0, 0, 0.094, 0.087, 0.024, clay("#f8a562"));
    b.drum(0, 0, 0.117, 0.074, 0.007, matt("#493125"));
    b.tube(
      [
        [0, 0, 0.12],
        [0, 0, 0.2],
        [0.014, 0.006, 0.251],
      ],
      0.006,
      matt("#5e8f30"),
    );
    b.leaf([0, 0, 0.156], [-1, 0, 0.5], 0.117, 0.06, 0.023, matt("#3d8c52"));
    b.leaf([0, 0, 0.2], [1, 0.25, 0.4], 0.113, 0.062, 0.027, matt("#7cb839"));
    b.leaf([0.014, 0, 0.247], [-0.5, 0, 1], 0.079, 0.03, 0.02, matt("#b9da58"));
  },
  dice(b) {
    b.box(0, 0, 0, 0.228, 0.143, 0.022, wood("#67422e"));
    b.box(0, 0, 0.021, 0.211, 0.13, 0.004, teal);
    for (const side of [-1, 1])
      b.at(
        side * 0.055,
        0,
        0.025,
        () => {
          b.box(0, 0, 0, 0.073, 0.073, 0.073, side < 0 ? plastic("#b23529") : ink);
          for (const sign of [-1, 1]) {
            b.ball(sign * 0.016, 0.016, 0.073, 0.006, cream);
            b.ball(sign * 0.016, -0.016, 0.073, 0.006, cream);
            b.ball(sign * 0.016, -0.036, 0.035 + sign * 0.016, 0.006, cream);
          }
          if (side === 1) b.ball(0, 0, 0.073, 0.006, cream);
        },
        { spin: side * 15 },
      );
  },
};

export function personalMesh(kind: Decoration, shelf: boolean) {
  const b = new Builder();
  if (shelf) {
    b.box(0, 0, -0.035, 0.51, 0.42, 0.035, wood("#82543d"));
    b.box(0, -0.206, -0.034, 0.502, 0.01, 0.024, copper);
    for (const side of [-1, 1]) {
      b.box(side * 0.19, 0.182, -0.19, 0.03, 0.058, 0.17, ink);
      b.tube(
        [
          [side * 0.19, 0.17, -0.16],
          [side * 0.19, -0.1, -0.042],
        ],
        0.012,
        ink,
      );
    }
  }
  models[kind](b);
  return b.done();
}

export function drawPersonal(live: Live, spots: readonly PersonalSpot[]) {
  if (!spots.length) return;
  const seen = wallsSeen(live.view);
  for (const { kind, x, y, z, shelf } of spots) {
    if (shelf && !seen.has(shelf)) continue;
    live.mesh(
      `their/${kind}/${!!shelf}`,
      () => personalMesh(kind, !!shelf),
      placed(x, y, z, shelf === "left" ? Math.PI / 2 : 0),
    );
  }
}
