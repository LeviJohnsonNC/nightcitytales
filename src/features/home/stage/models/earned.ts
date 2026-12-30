/** What nobody can buy: a thing for everything the campaign's record says happened. */
import type { Builder, Skin } from "../build";
import type { V3 } from "../view";
import {
  black,
  chrome,
  clay,
  cloth,
  curve,
  enamel,
  glass,
  leather,
  lit,
  matt,
  mixed,
  plastic,
  shaded,
  some,
  steel,
  wood,
  type Kit,
  type Make,
} from "./kit";

const BRASS = steel("#c9a24a", 0.78);
const TWICE = [-1, 1] as const;
/** Whatever is written or drawn on it, so far out from the wall. */
const paper = (
  b: Builder,
  k: Kit,
  w: number,
  h: number,
  { x = 0, y = 0.012, z = 0, fine = 460, gloss = 0.14 } = {},
) =>
  b.card(
    [
      [x - w / 2, y, z - h / 2],
      [x + w / 2, y, z - h / 2],
      [x + w / 2, y, z + h / 2],
      [x - w / 2, y, z + h / 2],
    ],
    { color: "#ffffff", gloss, pattern: "picture" },
    k.picture(k.good.id, k.color, Math.round(w * fine), Math.round(h * fine), k.words, k.kind),
  );
const frame = (b: Builder, w: number, h: number, skin: Skin, upright: Skin, thick = 0.04) => {
  for (const s of TWICE) {
    b.box(s * (w / 2 - thick / 2), 0, -h / 2, thick, 0.045, h, upright, 0.006);
    b.box(0, 0, s < 0 ? -h / 2 : h / 2 - thick, w, 0.045, thick, skin, 0.006);
  }
};
const framed = (b: Builder, k: Kit, color: string, thick = 0.04, fine = 460) => {
  const [w, , h] = k.good.size;
  frame(b, w, h, wood(color), wood(color, "woodZ"), thick);
  paper(b, k, w - thick * 1.8, h - thick * 1.8, { fine });
  b.box(0, -0.006, -h / 2 + thick, w - thick * 2, 0.002, h - thick * 2, glass("#dfeaf0", 0.06), 0);
};
/** A brass plate with nothing on it anybody could read from here. */
const plate = (b: Builder, y: number, z: number, w = 0.09) => {
  b.box(0, y, z, w, 0.005, 0.024, BRASS, 0.002);
  for (const i of [0, 1])
    b.box(0, y - 0.003, z + 0.007 + i * 0.007, w * 0.7, 0.001, 0.002, black, 0);
};
const jar = (b: Builder, r: number, h: number, lid: Skin) => {
  b.lathe(
    0,
    0,
    0,
    [
      [0, 0.004],
      [r * 0.94, 0.004],
      [r, 0.014],
      [r, h * 0.76],
      [r * 0.8, h * 0.86],
      [r * 0.8, h * 0.9],
    ],
    glass("#cfe4e2", 0.24),
    20,
  );
  b.drum(0, 0, h * 0.88, r * 0.86, h * 0.12, lid, { sides: 20 });
};
const casing = (b: Builder, at: V3, tip: number, spin: number) =>
  b.at(
    ...at,
    () =>
      b.lathe(
        0,
        0,
        -0.02,
        [
          [0, 0],
          [0.0085, 0],
          [0.0085, 0.006],
          [0.007, 0.008],
          [0.007, 0.04],
        ],
        BRASS,
        7,
      ),
    { tip, spin },
  );

export const EARNED: Record<string, Make> = {
  t_slug(b, k) {
    b.drum(0, 0, 0, 0.1, 0.03, wood("#3a2a20"), { sides: 24 });
    plate(b, -0.1, 0.004, 0.06);
    b.at(0, 0, 0.03, () => {
      jar(b, 0.075, 0.22, BRASS);
      // Flattened at one end, where it met something harder than they are.
      for (let i = 0; i <= k.kind; i++)
        b.at(
          [0, 0.03, -0.028][i]!,
          [-0.005, 0.022, 0.026][i]!,
          0.028,
          () =>
            b.lathe(
              0,
              0,
              -0.03,
              [
                [0, 0],
                [0.019, 0.003],
                [0.02, 0.044],
                [0.032, 0.062],
                [0.035, 0.074],
                [0.018, 0.083],
                [0, 0.077],
              ],
              steel(["#c08a5a", "#b8bec6", "#c9a24a"][i]!, 0.7),
              9,
            ),
          { tip: 74, spin: 30 + i * 115 },
        );
    });
  },
  t_page: (b, k) => framed(b, k, k.color, 0.04, 520),
  t_sign(b, k) {
    const [w, , h] = k.good.size;
    b.box(0, 0.015, -h / 2, w, 0.02, h, matt(shaded(k.color, 0.6)), 0.006);
    paper(b, k, w - 0.01, h - 0.01, { y: 0.003, fine: 420, gloss: 0.4 });
    for (const x of TWICE)
      for (const z of TWICE) b.ball(x * (w / 2 - 0.022), 0, z * (h / 2 - 0.026), 0.009, chrome);
  },
  t_shrine(b, k) {
    const dark = wood(k.color);
    b.box(0, 0, 0, 0.7, 0.36, 0.5, dark, 0.012);
    for (const s of TWICE) {
      b.box(s * 0.17, -0.184, 0.05, 0.31, 0.012, 0.4, wood(shaded(k.color, 1.15)), 0.004);
      b.ball(s * 0.035, -0.196, 0.25, 0.012, BRASS);
    }
    b.box(0, -0.01, 0.5, 0.75, 0.4, 0.03, wood(shaded(k.color, 0.75)), 0.008);
    b.box(0, -0.06, 0.53, 0.3, 0.24, 0.004, cloth("#7a1f22"), 0);
    // One frame each, with somebody in it and a black ribbon over the corner.
    for (let i = 0; i <= k.kind; i++) {
      const x = [[0], [-0.13, 0.13], [-0.22, 0, 0.22]][k.kind]![i]!;
      b.at(
        x,
        0.08,
        0.53,
        () => {
          b.box(0, 0.006, 0, 0.17, 0.018, 0.22, BRASS, 0.004);
          b.box(0, -0.005, 0.014, 0.142, 0.006, 0.192, matt("#cdbf9e"), 0.001);
          const who = matt(["#4a3a30", "#38424c", "#5a3f3a"][i]!);
          b.cushion(0, -0.008, 0.02, 0.1, 0.008, 0.06, who, 3, 5);
          b.cushion(0, -0.009, 0.085, 0.05, 0.008, 0.066, who, 2.2, 5);
          b.at(0.052, -0.012, 0.185, () => b.box(0, 0, 0, 0.075, 0.004, 0.018, black, 0), {
            roll: 40,
          });
        },
        { tip: -9 },
      );
    }
    [
      [-0.3, -0.07, 0.1],
      [-0.23, -0.13, 0.06],
      [0.3, -0.07, 0.13],
      [0.23, -0.14, 0.05],
    ].forEach(([x, y, h]) => {
      b.drum(x!, y!, 0.53, 0.02, h!, matt("#eee2c8"), { sides: 10 });
      if (k.on)
        b.lathe(
          x!,
          y!,
          0.53 + h!,
          [
            [0, 0],
            [0.008, 0.01],
            [0.006, 0.024],
            [0, 0.045],
          ],
          lit(k, 5),
          6,
        );
    });
    b.lathe(
      0,
      -0.12,
      0.534,
      [
        [0.025, 0],
        [0.045, 0.03],
        [0.04, 0.034],
        [0.03, 0.03],
        [0, 0.03],
      ],
      BRASS,
      14,
    );
    for (const x of [-0.012, 0, 0.012]) {
      b.tube(
        [
          [x, -0.12, 0.56],
          [x * 2, -0.12, 0.7],
        ],
        0.0016,
        matt("#6b3a2a"),
        { sides: 4 },
      );
      if (k.on) b.ball(x * 2, -0.12, 0.7, 0.004, lit({ glow: "#ff5a2a", on: true }, 5));
    }
    for (let i = 0; i < 5; i++)
      b.ball(
        0.14 + (i % 3) * 0.03,
        -0.14 - Math.floor(i / 3) * 0.03,
        0.546,
        0.016,
        enamel(i % 2 ? "#e08a2e" : "#c8452f"),
      );
  },
  t_chit: (b, k) => framed(b, k, k.color, 0.032, 620),
  t_bobble(b, k) {
    b.drum(0, 0, 0, 0.1, 0.035, black, { sides: 24 });
    plate(b, -0.1, 0.006, 0.07);
    const coat = enamel(k.color);
    for (const s of TWICE) {
      b.cushion(s * 0.028, 0, 0.035, 0.042, 0.055, 0.1, enamel("#23262d"), 3, 6);
      b.cushion(s * 0.062, -0.01, 0.12, 0.032, 0.04, 0.09, coat, 2.6, 6);
    }
    b.cushion(0, 0, 0.12, 0.1, 0.07, 0.11, coat, 3, 7);
    b.tube(
      Array.from({ length: 22 }, (_, i): V3 => [
        Math.cos(i) * 0.012,
        Math.sin(i) * 0.012,
        0.225 + i * 0.0014,
      ]),
      0.0025,
      chrome,
      { sides: 4 },
    );
    const skin = enamel("#c99a78");
    b.cushion(0, 0, 0.245, 0.16, 0.14, 0.155, skin, 2.6, 9);
    b.cushion(0, 0.012, 0.335, 0.168, 0.145, 0.075, enamel("#1b1a20"), 2.6, 8);
    b.box(0, -0.066, 0.315, 0.15, 0.016, 0.034, lit({ glow: "#35e0ff", on: true }, 2.2), 0.006);
    b.tube(
      curve(
        [
          [-0.024, -0.069, 0.283],
          [0.004, -0.073, 0.277],
          [0.03, -0.068, 0.288],
        ],
        false,
        4,
      ),
      0.003,
      black,
      { sides: 5 },
    );
  },
  t_frame(b, k) {
    const [w, , h] = k.good.size;
    frame(b, w, h, BRASS, BRASS, 0.05);
    for (const s of TWICE)
      for (const t of TWICE) b.ball(s * (w / 2 - 0.025), -0.012, t * (h / 2 - 0.025), 0.024, BRASS);
    plate(b, -0.024, -h / 2 + 0.013, 0.13);
  },
  t_casings(b, k) {
    b.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.06, 0],
        [0.065, 0.014],
        [0.12, 0.05],
        [0.15, 0.1],
        [0.143, 0.1],
        [0.11, 0.056],
        [0, 0.03],
      ],
      clay(k.color),
      22,
    );
    // The more there have been, the higher it is piled.
    const [many, high] = [
      [18, 0.02],
      [34, 0.055],
      [54, 0.095],
    ][k.kind]!;
    for (let i = 0; i < many!; i++) {
      const t = i / many!;
      const out = 0.105 * Math.sqrt(some(i)) * (1 - t * 0.75);
      const a = i * 2.4;
      casing(
        b,
        [Math.cos(a) * out, Math.sin(a) * out, 0.055 + t * high!],
        60 + some(i + 9) * 60,
        i * 77,
      );
    }
  },
  t_wanted(b, k) {
    const [w, , h] = k.good.size;
    paper(b, k, w, h, { fine: 440 });
    for (const s of TWICE) b.ball(s * (w / 2 - 0.04), 0.008, h / 2 - 0.035, 0.009, chrome);
  },
  t_bell(b, k) {
    const m = steel(k.color, 0.82);
    b.drum(0, 0, 0, 0.09, 0.022, black, { sides: 24 });
    b.lathe(
      0,
      0,
      0.026,
      [
        [0.08, 0],
        [0.079, 0.02],
        [0.062, 0.055],
        [0.03, 0.078],
        [0, 0.082],
      ],
      m,
      24,
    );
    b.drum(0, 0, 0.105, 0.007, 0.018, chrome, { sides: 10 });
    b.ball(0, 0, 0.126, 0.014, chrome, 0.7);
  },
  t_number(b, k) {
    const [w, , h] = k.good.size;
    b.box(0, 0.012, -h / 2, w, 0.02, h, steel(k.color), 0.005);
    paper(b, k, w - 0.012, h - 0.012, { y: 0.001, fine: 620, gloss: 0.6 });
    // One screw still in it, and a bit of the old door.
    b.ball(-w / 2 + 0.018, 0, 0, 0.007, chrome);
    b.at(
      w / 2 - 0.03,
      0.02,
      0.05,
      () => b.box(0, 0, 0, 0.08, 0.012, 0.05, wood("#6b4528"), 0.002),
      { roll: 18 },
    );
  },
  t_deed: (b, k) => framed(b, k, k.color, 0.05, 520),
  w_name: (b, k) => framed(b, k, "#2a2028", 0.035, 700),
  w_door(b, k) {
    const [w, , h] = k.good.size;
    frame(b, w, h, wood(k.color), wood(k.color, "woodZ"), 0.045);
    b.box(0, 0.012, -h / 2 + 0.03, w - 0.06, 0.012, h - 0.06, cloth("#5a1f26"), 0);
    b.drum(0, -0.006, 0.115, 0.006, 0.02, BRASS, { sides: 8 });
    const ring = Array.from({ length: 12 }, (_, i): V3 => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.cos(a) * 0.038, -0.012, 0.085 + Math.sin(a) * 0.042];
    });
    b.tube(ring, 0.009, BRASS, { sides: 7, shut: true });
    b.box(0, -0.012, -0.12, 0.016, 0.014, 0.165, BRASS, 0.004);
    b.box(0, -0.012, 0.028, 0.032, 0.018, 0.014, BRASS, 0.004);
    for (const [i, long] of [0.036, 0.024, 0.032].entries())
      b.box(0.008 + long / 2, -0.012, -0.118 + i * 0.022, long, 0.01, 0.013, BRASS, 0.002);
    plate(b, -0.018, -h / 2 + 0.052, 0.1);
  },
  w_blood(b, k) {
    b.drum(0, 0, 0, 0.122, 0.016, wood("#3a2a20"), { sides: 26 });
    b.at(0, 0, 0.016, () => b.box(0, 0, 0, 0.17, 0.17, 0.003, cloth(k.color), 0), { spin: 14 });
    // Upside down: the rim is on the cloth, and the thick end is in the air.
    b.lathe(
      0,
      0,
      0.02,
      [
        [0.054, 0],
        [0.057, 0.004],
        [0.05, 0.1],
        [0.047, 0.128],
        [0.04, 0.134],
        [0, 0.134],
      ],
      glass("#d6e6ea", 0.3),
      22,
    );
    b.drum(0, 0, 0.128, 0.041, 0.02, glass("#e6f1f3", 0.55), { sides: 22 });
    b.drum(0.075, -0.05, 0.02, 0.012, 0.004, chrome, { sides: 12 });
    b.drum(0.083, -0.03, 0.02, 0.012, 0.004, BRASS, { sides: 12 });
  },
  w_inside(b, k) {
    const [w] = k.good.size;
    b.box(0, 0, 0, w, 0.12, 0.022, wood("#2a1c16"), 0.006);
    b.box(0, 0.026, 0.02, w - 0.03, 0.03, 0.12, wood("#2a1c16"), 0.006);
    b.at(
      0,
      -0.012,
      0.022,
      () => {
        b.box(0, 0.006, 0, w - 0.04, 0.008, 0.13, BRASS, 0.002);
        paper(b, k, w - 0.056, 0.112, { y: 0.0005, z: 0.065, fine: 900, gloss: 0.6 });
      },
      { tip: -12 },
    );
  },
  w_truth(b, k) {
    const card = matt(k.color);
    const edge = matt(shaded(k.color, 0.8));
    b.box(0, 0, 0, 0.4, 0.3, 0.24, card, 0.004);
    // Fuller than the lid can manage.
    for (let i = 0; i < 9; i++)
      b.at(
        -0.15 + i * 0.037,
        0.005,
        0.2,
        () =>
          b.box(
            0,
            0,
            0,
            0.012,
            0.26,
            0.075 + some(i * 5) * 0.035,
            matt(["#e6dfcc", "#cfc4a4", "#b9b2a0"][i % 3]!),
            0,
          ),
        { roll: (some(i + 3) - 0.5) * 10 },
      );
    b.at(0, 0.115, 0.232, () => b.box(0, 0, 0, 0.43, 0.32, 0.05, edge, 0.004), { tip: 32 });
    paper(b, k, 0.2, 0.1, { y: -0.1525, z: 0.12, fine: 900 });
    b.box(0, -0.151, 0.19, 0.09, 0.004, 0.022, black, 0.002);
  },
  w_nobody(b, k) {
    const [w] = k.good.size;
    b.box(0, 0.02, 0.09, w, 0.03, 0.075, wood(k.color), 0.008);
    const five = ["#d8452e", "#2f6f8f", "#e0b45a", "#4d7a4a", "#8a4a86"];
    five.forEach((color, i) => {
      const x = -w / 2 + 0.085 + i * 0.138;
      b.tube(
        curve(
          [
            [x, 0, 0.115],
            [x, -0.045, 0.112],
            [x, -0.055, 0.135],
          ],
          false,
          4,
        ),
        0.006,
        BRASS,
        { sides: 7 },
      );
      // Hung by the handle, so each of them tips the way it was put back.
      b.at(
        x,
        -0.05,
        0.1,
        () => {
          const cup = enamel(color);
          b.tube(
            curve(
              [
                [0, 0.026, -0.036],
                [0, 0.03, 0.002],
                [0, 0.062, 0.006],
                [0, 0.068, -0.036],
              ],
              false,
              4,
            ),
            0.007,
            cup,
            { sides: 8 },
          );
          b.at(
            0,
            0.096,
            -0.076,
            () =>
              b.lathe(
                0,
                0,
                0,
                [
                  [0, 0],
                  [0.04, 0],
                  [0.044, 0.008],
                  [0.044, 0.094],
                  [0.038, 0.096],
                  [0.037, 0.014],
                  [0, 0.012],
                ],
                cup,
                18,
              ),
            { tip: 90 },
          );
        },
        { roll: (some(i * 7 + 2) - 0.5) * 18 },
      );
    });
  },
  t_jar(b, k) {
    const wet = (color: string): Skin => ({ color, gloss: 0.8 });
    b.drum(0, 0, 0.008, 0.094, 0.21, { color: k.color, gloss: 0.7, clear: 0.42 }, { sides: 20 });
    if (k.kind === 1) {
      b.ball(0.01, -0.03, 0.12, 0.036, wet("#efe6da"));
      b.ball(0.007, -0.059, 0.124, 0.017, wet("#5d8a8c"), 1);
      b.ball(0.006, -0.071, 0.126, 0.0085, wet("#0c0b0c"), 1);
      b.tube(
        curve(
          [
            [0.014, 0.0, 0.115],
            [0.03, 0.03, 0.09],
            [0.006, 0.04, 0.055],
            [0.03, 0.02, 0.03],
          ],
          false,
          4,
        ),
        0.006,
        wet("#b5525a"),
        { sides: 6 },
      );
    } else if (k.kind === 2) {
      const skin = wet("#c79a86");
      b.cushion(0, 0, 0.07, 0.07, 0.03, 0.075, skin, 3, 6);
      b.tube(
        [
          [0, 0, 0.03],
          [0, 0, 0.08],
        ],
        0.022,
        skin,
        { sides: 9 },
      );
      b.ball(0, 0, 0.03, 0.02, wet("#9a3030"), 0.4);
      for (let i = 0; i < 4; i++)
        b.tube(
          [
            [-0.026 + i * 0.0175, 0, 0.138],
            [-0.032 + i * 0.021, -0.01, 0.178 + (i % 3) * 0.008],
          ],
          0.0085,
          skin,
          { sides: 6 },
        );
      b.tube(
        [
          [0.032, 0, 0.09],
          [0.058, -0.008, 0.125],
        ],
        0.009,
        skin,
        { sides: 6 },
      );
    } else if (k.kind === 3) {
      const skin = wet("#c79a86");
      b.tube(
        curve(
          [
            [0, -0.03, 0.06],
            [0.03, -0.03, 0.1],
            [0.028, -0.03, 0.15],
            [-0.01, -0.03, 0.165],
            [-0.026, -0.03, 0.13],
          ],
          false,
          4,
        ),
        0.011,
        skin,
        { sides: 7 },
      );
      b.cushion(0.002, -0.022, 0.07, 0.05, 0.014, 0.08, skin, 2.4, 6);
    } else {
      b.cushion(0, -0.01, 0.07, 0.1, 0.08, 0.085, wet("#a5484a"), 2.3, 8);
      b.cushion(0.024, -0.02, 0.095, 0.06, 0.07, 0.06, wet("#b9605c"), 2.3, 7);
      b.tube(
        curve(
          [
            [-0.02, 0, 0.14],
            [-0.04, 0.01, 0.17],
            [-0.02, 0.02, 0.19],
          ],
          false,
          4,
        ),
        0.009,
        wet("#8a3338"),
        { sides: 6 },
      );
    }
    b.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.104, 0],
        [0.108, 0.012],
        [0.108, 0.25],
        [0.09, 0.28],
        [0.09, 0.295],
      ],
      glass("#d8ece0", 0.2),
      20,
    );
    b.drum(0, 0, 0.29, 0.098, 0.04, steel("#8a8f96"), { sides: 20 });
    b.box(0, -0.109, 0.2, 0.09, 0.002, 0.045, matt("#e8e0cc"), 0);
    for (const z of [0.212, 0.222, 0.232]) b.box(0, -0.1105, z, 0.066, 0.001, 0.003, black, 0);
  },
  t_cup(b, k) {
    const m = steel(["#b98a4c", "#c4ccd4", "#e0b64a"][k.kind] ?? k.color, 0.86);
    b.box(0, 0, 0, 0.17, 0.17, 0.06, black, 0.01);
    b.card(
      [
        [-0.07, -0.0865, 0.012],
        [0.07, -0.0865, 0.012],
        [0.07, -0.0865, 0.048],
        [-0.07, -0.0865, 0.048],
      ],
      { color: "#ffffff", gloss: 0.5, pattern: "picture" },
      k.picture("t_cup", k.color, 220, 56, k.words, k.kind),
    );
    b.lathe(
      0,
      0,
      0.06,
      [
        [0.055, 0],
        [0.05, 0.012],
        [0.014, 0.04],
        [0.014, 0.09],
        [0.03, 0.11],
        [0.078, 0.17],
        [0.098, 0.27],
        [0.104, 0.33],
        [0.096, 0.33],
        [0.07, 0.18],
        [0, 0.13],
      ],
      m,
      22,
    );
    b.ball(0, 0, 0.135, 0.022, m);
    for (const s of TWICE)
      b.tube(
        curve(
          [
            [s * 0.096, 0, 0.35],
            [s * 0.138, 0, 0.33],
            [s * 0.13, 0, 0.25],
            [s * 0.066, 0, 0.21],
          ],
          false,
          5,
        ),
        0.008,
        m,
        { sides: 7 },
      );
  },
  t_cat(b, k) {
    const c = enamel(k.color);
    const red = enamel("#b8302a");
    b.cushion(0, 0, 0.005, 0.24, 0.2, 0.23, c, 2.6);
    b.cushion(0, -0.012, 0.19, 0.205, 0.17, 0.16, c, 2.3);
    for (const s of TWICE) {
      b.at(
        s * 0.065,
        0,
        0.315,
        () =>
          b.lathe(
            0,
            0,
            0,
            [
              [0.036, 0],
              [0.02, 0.035],
              [0, 0.066],
            ],
            c,
            9,
          ),
        { roll: s * 14 },
      );
      b.cushion(s * 0.04, -0.094, 0.285, 0.034, 0.012, 0.011, black, 2, 5);
      b.cushion(s * 0.055, -0.095, 0.01, 0.075, 0.05, 0.045, c, 2.3, 6);
      for (const z of [0.25, 0.262])
        b.tube(
          [
            [s * 0.04, -0.099, z],
            [s * 0.1, -0.075, z + 0.004],
          ],
          0.0014,
          black,
          { sides: 3 },
        );
    }
    b.ball(0, -0.101, 0.268, 0.008, matt("#e08a8a"));
    b.tube(
      Array.from({ length: 16 }, (_, i): V3 => [
        Math.cos((i / 16) * 6.283) * 0.088,
        Math.sin((i / 16) * 6.283) * 0.075 - 0.005,
        0.205,
      ]),
      0.009,
      red,
      { sides: 6, shut: true },
    );
    b.ball(0, -0.088, 0.188, 0.018, BRASS);
    b.cushion(0, -0.1, 0.06, 0.082, 0.02, 0.105, BRASS, 2.4, 7);
    // The paw that waves.
    b.tube(
      curve(
        [
          [0.105, -0.01, 0.17],
          [0.13, -0.03, 0.25],
          [0.125, -0.045, 0.33],
        ],
        false,
        4,
      ),
      0.026,
      c,
      { sides: 9 },
    );
    b.ball(0.124, -0.047, 0.35, 0.034, c);
  },
  t_xray(b, k) {
    const [w, , h] = k.good.size;
    b.box(0, 0, -h / 2, w, 0.09, h, steel(mixed(k.color, "#8a929a", 0.35)), 0.012);
    b.box(0, -0.044, -h / 2 + 0.05, w - 0.09, 0.006, h - 0.1, lit(k, 1.5), 0.002);
    b.card(
      [
        [-w / 2 + 0.08, -0.05, -h / 2 + 0.09],
        [w / 2 - 0.08, -0.05, -h / 2 + 0.09],
        [w / 2 - 0.08, -0.05, h / 2 - 0.09],
        [-w / 2 + 0.08, -0.05, h / 2 - 0.09],
      ],
      { color: "#ffffff", gloss: 0.5, pattern: "picture", glow: k.on ? 1.3 : 0 },
      k.picture("t_xray", k.color, 220, 300, "", k.kind),
    );
    b.box(0, -0.052, h / 2 - 0.095, w - 0.12, 0.014, 0.02, chrome, 0.004);
  },
  t_photo(b, k) {
    const [w, , h] = k.good.size;
    b.at(
      0,
      0,
      0,
      () => {
        b.box(0, 0.013, -h / 2 + 0.02, w - 0.04, 0.004, h - 0.04, matt(k.color), 0.001);
        paper(b, k, w - 0.04, h - 0.04, { y: 0.0095, fine: 720, gloss: 0.5 });
      },
      { roll: -4 },
    );
    b.at(
      0,
      0.006,
      h / 2 - 0.035,
      () => b.box(0, 0, 0, 0.11, 0.003, 0.03, { color: "#d8cfa0", gloss: 0.3, clear: 0.8 }, 0),
      { roll: 6 },
    );
  },
  /** Which it is goes by who it came from (`engine/theirs/friends.ts`). */
  t_theirs(b, k) {
    const body = enamel(k.color);
    [
      () => {
        b.box(0, 0, 0, 0.21, 0.2, 0.055, body, 0.02);
        b.box(0, 0.03, 0.055, 0.12, 0.09, 0.035, body, 0.014);
        for (let i = 0; i < 9; i++)
          b.ball(((i % 3) - 1) * 0.032, -0.088 + Math.floor(i / 3) * 0.028, 0.056, 0.009, black);
        b.at(0, 0.03, 0.102, () => {
          b.box(0, 0, 0, 0.24, 0.03, 0.026, black, 0.01);
          for (const s of TWICE) b.drum(s * 0.1, 0, -0.018, 0.029, 0.03, black, { sides: 14 });
        });
        const cord = Array.from({ length: 14 }, (_, i): V3 => {
          const t = i / 13;
          return [-0.1 - Math.sin(t * Math.PI) * 0.035, 0.03 - t * 0.09, 0.1 - t * 0.075];
        });
        b.tube(cord, 0.0036, black, { sides: 5 });
      },
      () => {
        const sack = cloth("#b79a6a");
        b.cushion(0, 0, 0, 0.22, 0.19, 0.2, sack, 2.6);
        b.lathe(
          0,
          0,
          0.15,
          [
            [0.085, 0],
            [0.1, 0.045],
            [0.108, 0.06],
            [0.098, 0.06],
            [0.08, 0.02],
          ],
          sack,
          18,
        );
        for (let i = 0; i < 26; i++) {
          const [a, r] = [i * 2.4, 0.078 * Math.sqrt(some(i + 1))];
          b.at(
            Math.cos(a) * r,
            Math.sin(a) * r,
            0.178 + some(i + 5) * 0.016,
            () => b.cushion(0, 0, 0, 0.034, 0.016, 0.016, clay("#c79a5e"), 2, 6),
            { spin: i * 67 },
          );
        }
        b.box(0, -0.098, 0.07, 0.1, 0.004, 0.05, matt(k.color), 0.002);
      },
      () => {
        b.drum(0, 0, 0, 0.075, 0.018, black, { sides: 24 });
        b.drum(0, 0, 0.018, 0.008, 0.15, chrome, { sides: 10 });
        b.at(
          0,
          0,
          0.165,
          () => {
            b.lathe(
              0,
              0,
              0,
              [
                [0.012, 0],
                [0.021, 0.09],
                [0.021, 0.096],
              ],
              body,
              16,
            );
            b.drum(0, 0, 0.094, 0.028, 0.008, chrome, { sides: 18 });
            b.ball(0, 0, 0.125, 0.032, steel("#8d949c", 0.5));
          },
          { tip: 24 },
        );
      },
      () => {
        b.box(0, 0, 0, 0.18, 0.16, 0.32, body, 0.012);
        b.box(-0.025, -0.081, 0.13, 0.1, 0.004, 0.16, lit(k, 2.2), 0.002);
        for (let i = 0; i < 6; i++)
          b.box(
            -0.056 + (i % 3) * 0.031,
            -0.086,
            0.145 + Math.floor(i / 3) * 0.07,
            0.02,
            0.006,
            0.05,
            enamel(["#c8453a", "#e8e2d0", "#3d5fa8", "#d8a441", "#4f7f62", "#8a4a9c"][i]!),
            0.004,
          );
        for (let i = 0; i < 5; i++) b.ball(0.06, -0.082, 0.17 + i * 0.024, 0.007, chrome);
        b.box(-0.02, -0.079, 0.03, 0.11, 0.006, 0.06, black, 0.004);
      },
      () => {
        b.lathe(
          0,
          0,
          0,
          [
            [0, 0],
            [0.055, 0],
            [0.055, 0.012],
            [0.1, 0.05],
            [0.122, 0.1],
            [0.116, 0.1],
            [0.095, 0.056],
            [0, 0.03],
          ],
          enamel("#efe9da"),
          26,
        );
        b.lathe(
          0,
          0,
          0.084,
          [
            [0.117, 0],
            [0.1225, 0.012],
          ],
          body,
          26,
        );
        // The chip, and what it was hidden with.
        b.ball(0.112, -0.03, 0.1, 0.012, clay("#8a6b4c"));
        for (const s of TWICE)
          b.at(
            0.02 + s * 0.012,
            0,
            0.108,
            () => b.box(0, 0, 0, 0.27, 0.006, 0.006, wood("#5a2f22"), 0.002),
            { spin: 18 + s * 3 },
          );
      },
      () => {
        b.box(0, 0, 0, 0.24, 0.12, 0.024, wood("#3a2a20"), 0.006);
        plate(b, -0.062, 0.004, 0.1);
        b.drum(0.06, 0.01, 0.024, 0.014, 0.03, BRASS, { sides: 14 });
        b.at(
          0.06,
          0.01,
          0.045,
          () => {
            b.drum(0, 0, 0, 0.008, 0.16, body, { sides: 12 });
            b.drum(0, 0, 0.08, 0.0088, 0.008, BRASS, { sides: 12 });
            b.box(0.0, -0.01, 0.11, 0.004, 0.004, 0.05, BRASS, 0.001);
          },
          { tip: 14, roll: 16 },
        );
        b.at(-0.05, 0, 0.0245, () => b.box(0, 0, 0, 0.09, 0.07, 0.0015, matt("#ece6d6"), 0), {
          spin: 8,
        });
      },
    ][k.kind]?.();
  },
  /** By whose it was, in the order of `engine/theirs/fixers.ts`. */
  t_fixers(b, k) {
    const body = enamel(k.color);
    const card = matt("#ece6d6");
    [
      () => {
        // A stamp on its pad, and what it has just been used on.
        b.at(0.03, 0.02, 0, () => b.box(0, 0, 0, 0.2, 0.15, 0.003, card, 0), { spin: 9 });
        b.box(-0.05, -0.02, 0.003, 0.12, 0.085, 0.018, black, 0.006);
        b.box(-0.05, -0.02, 0.021, 0.104, 0.07, 0.003, body, 0.002);
        b.at(-0.05, -0.02, 0.026, () => {
          b.box(0, 0, 0, 0.09, 0.055, 0.022, wood("#5a2f22"), 0.006);
          b.lathe(
            0,
            0,
            0.022,
            [
              [0.018, 0],
              [0.011, 0.02],
              [0.012, 0.045],
              [0.023, 0.066],
              [0.021, 0.084],
              [0, 0.092],
            ],
            wood("#7a4030"),
            20,
          );
        });
      },
      () => {
        // Two notes, folded small, under a glass they are not to be taken out of.
        b.drum(0, 0, 0, 0.1, 0.016, wood("#3a2a20"), { sides: 28 });
        for (const s of TWICE)
          b.at(
            s * 0.018,
            s * 0.012,
            s > 0 ? 0.03 : 0.017,
            () => {
              b.box(0, 0, 0, 0.072, 0.042, 0.006, matt("#7f9a76"), 0.001);
              b.box(0, 0, 0.0062, 0.07, 0.04, 0.005, matt("#92ab87"), 0.001);
              b.drum(0, 0, 0.0113, 0.011, 0.0006, matt("#d5dcc6"), { sides: 14 });
            },
            { spin: s * 24, roll: s * 4 },
          );
        b.lathe(
          0,
          0,
          0.016,
          [
            [0.086, 0],
            [0.086, 0.07],
            [0.07, 0.108],
            [0.03, 0.128],
            [0, 0.131],
          ],
          glass("#dfeaf0", 0.14),
          28,
        );
        b.ball(0, 0, 0.153, 0.011, BRASS);
      },
      () => {
        // A stopwatch, propped where it can be read.
        b.box(0, 0.02, 0, 0.1, 0.07, 0.02, wood("#3a2a20"), 0.006);
        b.at(
          0,
          0.012,
          0.082,
          () => {
            b.drum(0, 0, -0.011, 0.062, 0.022, chrome, { sides: 34 });
            b.drum(0, 0, 0.0112, 0.054, 0.0012, card, { sides: 34 });
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * Math.PI * 2;
              b.at(
                Math.sin(a) * 0.045,
                Math.cos(a) * 0.045,
                0.0126,
                () => b.box(0, 0, 0, 0.003, i % 3 ? 0.007 : 0.012, 0.0006, black, 0),
                { spin: (-a * 180) / Math.PI },
              );
            }
            b.at(0, 0, 0.0134, () => b.box(0, 0.017, 0, 0.0028, 0.046, 0.0008, body, 0), {
              spin: 156,
            });
            b.drum(0, 0, 0.0134, 0.005, 0.003, BRASS, { sides: 12 });
            b.drum(0, 0, 0.0145, 0.053, 0.002, glass("#dfeaf0", 0.1), { sides: 30 });
          },
          { tip: 72 },
        );
        b.drum(0, 0.03, 0.142, 0.009, 0.018, chrome, { sides: 12 });
        b.drum(0, 0.03, 0.158, 0.014, 0.01, chrome, { sides: 16 });
        const loop = Array.from({ length: 16 }, (_, i): V3 => {
          const a = (i / 16) * Math.PI * 2;
          return [Math.sin(a) * 0.018, 0.03, 0.186 + Math.cos(a) * 0.018];
        });
        b.tube(loop, 0.0026, chrome, { sides: 6, shut: true });
      },
      () => {
        // A place card in a silver holder, and the napkin it came with.
        b.at(0.02, 0.02, 0, () => b.box(0, 0, 0, 0.2, 0.13, 0.008, cloth(k.color), 0.004), {
          spin: -7,
        });
        for (const s of TWICE) b.ball(s * 0.05, -0.02, 0.022, 0.014, chrome);
        b.box(0, -0.02, 0.014, 0.1, 0.008, 0.008, chrome, 0.003);
        b.at(
          0,
          -0.02,
          0.022,
          () => {
            b.box(0, 0, 0, 0.17, 0.003, 0.1, card, 0.001);
            b.box(0, -0.0024, 0.008, 0.156, 0.001, 0.002, BRASS, 0);
            b.box(0, -0.0024, 0.09, 0.156, 0.001, 0.002, BRASS, 0);
            // A name, from as near as anybody can get.
            const hand = Array.from({ length: 22 }, (_, i): V3 => {
              const t = i / 21;
              return [-0.055 + t * 0.11, -0.0026, 0.05 + Math.sin(t * 25) * 0.011 * (1 - t * 0.6)];
            });
            b.tube(hand, 0.0014, black, { sides: 4 });
          },
          { tip: -7 },
        );
      },
      () => {
        // A driver's cap, chewed at the front.
        b.lathe(
          0,
          0.03,
          0.012,
          [
            [0.098, 0],
            [0.1, 0.045],
            [0.09, 0.085],
            [0.055, 0.112],
            [0, 0.12],
          ],
          cloth(k.color),
          26,
        );
        b.ball(0, 0.03, 0.134, 0.008, cloth(k.color));
        b.box(0, -0.066, 0.03, 0.084, 0.016, 0.048, card, 0.004);
        for (const r of [0, 1])
          b.box(0, -0.0748, 0.04 + r * 0.017, 0.062 - r * 0.014, 0.002, 0.008, black, 0);
        for (let i = 0; i < 15; i++) {
          const x = (i - 7) * 0.012;
          const bite = [0, 0, 0, 0, 0, 0, 0, 0, 0.012, 0.024, 0.02, 0.006][i] ?? 0;
          const deep = 0.085 - x * x * 4.5 - bite;
          b.box(x, -0.04 - deep / 2, 0.01 - x * x * 1.4, 0.0125, deep, 0.007, cloth(k.color), 0);
        }
      },
      () => {
        // A handheld from ten years ago, with a crack across it, still on.
        b.box(0, 0.03, 0, 0.1, 0.09, 0.016, black, 0.005);
        b.at(
          0,
          0,
          0.016,
          () => {
            b.box(0, 0.012, 0, 0.098, 0.016, 0.19, body, 0.01);
            b.box(0, 0.003, 0.034, 0.082, 0.003, 0.13, black, 0.003);
            b.box(0, 0.0006, 0.04, 0.074, 0.001, 0.118, lit(k, 1.1), 0);
            b.box(-0.008, -0.0006, 0.095, 0.046, 0.001, 0.02, card, 0.001);
            const crack: V3[] = [
              [-0.036, -0.001, 0.144],
              [-0.014, -0.001, 0.12],
              [-0.02, -0.001, 0.098],
              [0.012, -0.001, 0.078],
              [0.036, -0.001, 0.05],
            ];
            b.tube(crack, 0.0009, black, { sides: 4 });
            b.tube([crack[2]!, [0.022, -0.001, 0.112]], 0.0007, black, { sides: 4 });
            for (const s of [-1, 0, 1])
              b.drum(s * 0.026, 0.002, 0.018, 0.006, 0.003, chrome, { sides: 12 });
          },
          { tip: -16 },
        );
      },
    ][k.kind]?.();
  },
  /** By whose it was, in the order of `engine/theirs/docs.ts`. */
  t_docs(b, k) {
    const body = enamel(k.color);
    [
      () => {
        // A ward badge on its cord, with one corner gone.
        b.box(0, 0.035, 0, 0.12, 0.07, 0.014, wood("#3a2a20"), 0.005);
        b.at(
          0,
          0,
          0.014,
          () => {
            b.box(0, 0, 0, 0.086, 0.004, 0.1, plastic("#eef1f2"), 0.003);
            b.box(-0.012, 0, 0.1, 0.062, 0.004, 0.02, plastic("#eef1f2"), 0.003);
            b.box(-0.008, -0.0026, 0.098, 0.05, 0.001, 0.014, body, 0);
            b.box(-0.02, -0.0026, 0.048, 0.034, 0.001, 0.042, matt("#8d949c"), 0);
            b.ball(-0.02, -0.003, 0.076, 0.009, matt("#c9a48a"));
            for (const r of [0, 1, 2])
              b.box(0.021, -0.0026, 0.052 + r * 0.012, 0.03 - r * 0.006, 0.001, 0.005, black, 0);
            b.box(0, -0.0026, 0.016, 0.066, 0.001, 0.016, black, 0);
          },
          { tip: -14 },
        );
        const cord = Array.from({ length: 18 }, (_, i): V3 => {
          const a = (i / 17) * Math.PI * 2;
          return [Math.sin(a) * 0.085, -0.045 + Math.cos(a) * 0.035, 0.006];
        });
        b.tube(cord, 0.004, cloth(k.color), { sides: 5 });
      },
      () => {
        // A spark plug, mounted like something out of a museum.
        b.box(0, 0, 0, 0.12, 0.12, 0.03, wood("#5a4030"), 0.008);
        plate(b, -0.062, 0.004, 0.07);
        b.drum(0, 0, 0.03, 0.006, 0.03, BRASS, { sides: 10 });
        b.at(
          0,
          0,
          0.06,
          () => {
            b.drum(0, 0, 0, 0.014, 0.036, steel("#8d949c", 0.5), { sides: 16 });
            for (let i = 0; i < 5; i++)
              b.drum(0, 0, 0.004 + i * 0.007, 0.0155, 0.003, steel("#6d747c", 0.5), { sides: 16 });
            b.drum(0, 0, 0.036, 0.026, 0.016, chrome, { sides: 6 });
            b.lathe(
              0,
              0,
              0.052,
              [
                [0.019, 0],
                [0.016, 0.01],
                [0.013, 0.052],
                [0.009, 0.056],
                [0, 0.056],
              ],
              enamel("#f2efe6"),
              18,
            );
            b.drum(0, 0, 0.066, 0.0165, 0.004, body, { sides: 18 });
            b.drum(0, 0, 0.108, 0.007, 0.018, BRASS, { sides: 12 });
          },
          { roll: 9 },
        );
      },
      () => {
        // A hand, no bigger than a real one, and nobody's.
        const silver = steel("#cdd5dc", 0.86);
        b.drum(0, 0, 0, 0.055, 0.014, black, { sides: 26 });
        b.drum(0, 0, 0.014, 0.02, 0.05, silver, { sides: 18 });
        b.drum(0, 0, 0.05, 0.0225, 0.005, BRASS, { sides: 18 });
        b.cushion(0, 0, 0.056, 0.062, 0.028, 0.066, silver, 2.6);
        [
          [-0.023, 0.046, -7],
          [-0.008, 0.056, -2],
          [0.008, 0.052, 3],
          [0.022, 0.038, 9],
        ].forEach(([x, long, roll]) =>
          b.at(
            x!,
            0,
            0.112,
            () => {
              b.drum(0, 0, 0, 0.0068, long! * 0.55, silver, { sides: 12 });
              b.ball(0, 0, long! * 0.55, 0.0074, BRASS);
              b.at(
                0,
                0,
                long! * 0.55,
                () => {
                  b.drum(0, 0, 0, 0.0062, long! * 0.45, silver, { sides: 12 });
                  b.ball(0, 0, long! * 0.45, 0.0062, silver);
                },
                { tip: 18 },
              );
            },
            { roll: roll! },
          ),
        );
        b.at(
          -0.028,
          -0.002,
          0.078,
          () => {
            b.drum(0, 0, 0, 0.0078, 0.032, silver, { sides: 12 });
            b.ball(0, 0, 0.034, 0.0074, silver);
          },
          { roll: -42 },
        );
      },
      () => {
        // A spoon, in a jar, like an instrument.
        b.lathe(
          0,
          0,
          0,
          [
            [0, 0],
            [0.046, 0],
            [0.048, 0.006],
            [0.048, 0.1],
            [0.044, 0.1],
            [0.044, 0.008],
            [0, 0.008],
          ],
          glass("#dfeaf0", 0.18),
          26,
        );
        b.box(0, -0.0485, 0.03, 0.05, 0.002, 0.034, matt("#ece6d6"), 0);
        b.box(0, -0.0498, 0.05, 0.034, 0.001, 0.005, body, 0);
        b.at(
          0.012,
          0,
          0.012,
          () => {
            b.tube(
              [
                [0, 0, 0],
                [0.002, 0.002, 0.06],
                [0, 0, 0.125],
              ],
              0.0042,
              chrome,
              { sides: 8 },
            );
            b.cushion(0, 0, 0.12, 0.038, 0.012, 0.058, chrome, 2);
          },
          { roll: 11 },
        );
      },
      () => {
        // The white king, lying down, on four squares of the board.
        const white = clay("#efe6d2");
        for (const x of TWICE)
          for (const y of TWICE)
            b.box(
              x * 0.045,
              y * 0.045,
              0,
              0.09,
              0.09,
              0.012,
              x === y ? wood("#d9b98a") : wood("#4a2f22"),
              0.001,
            );
        b.at(
          -0.07,
          -0.01,
          0.035,
          () => {
            b.lathe(
              0,
              0,
              0,
              [
                [0, 0],
                [0.026, 0],
                [0.027, 0.008],
                [0.018, 0.018],
                [0.011, 0.034],
                [0.009, 0.076],
                [0.017, 0.082],
                [0.012, 0.088],
                [0.018, 0.112],
                [0.012, 0.12],
                [0, 0.123],
              ],
              white,
              22,
            );
            b.box(0, 0, 0.12, 0.005, 0.005, 0.022, white, 0.001);
            b.box(0, 0, 0.13, 0.016, 0.005, 0.005, white, 0.001);
          },
          { roll: 84 },
        );
        b.at(0.06, 0.058, 0.012, () => b.drum(0, 0, 0, 0.016, 0.007, body, { sides: 18 }));
      },
      () => {
        // A brass tap, joined to nothing.
        b.box(0, 0.02, 0, 0.1, 0.1, 0.02, wood("#5a4030"), 0.006);
        b.drum(0, 0.03, 0.02, 0.016, 0.012, BRASS, { sides: 6 });
        b.drum(0, 0.03, 0.03, 0.011, 0.085, BRASS, { sides: 18 });
        b.ball(0, 0.03, 0.115, 0.019, BRASS);
        b.tube(
          [
            [0, 0.03, 0.115],
            [0, 0, 0.122],
            [0, -0.035, 0.118],
            [0, -0.052, 0.1],
            [0, -0.054, 0.082],
          ],
          0.0095,
          BRASS,
          { sides: 14 },
        );
        b.drum(0, -0.054, 0.074, 0.0125, 0.01, BRASS, { sides: 16 });
        b.drum(0, 0.03, 0.13, 0.006, 0.024, BRASS, { sides: 12 });
        b.at(
          0,
          0.03,
          0.152,
          () => {
            for (const s of [0, 90])
              b.at(0, 0, 0, () => b.box(0, 0, 0, 0.066, 0.01, 0.008, BRASS, 0.004), { spin: s });
            for (const [x, y] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ])
              b.ball(x! * 0.033, y! * 0.033, 0.004, 0.0085, BRASS);
            b.drum(0, 0, 0.006, 0.011, 0.006, body, { sides: 16 });
          },
          { spin: 24 },
        );
      },
    ][k.kind]?.();
  },
  /** By whose it was, in the order of `engine/theirs/landlords.ts`. */
  t_landlords(b, k) {
    const body = enamel(k.color);
    const card = matt("#ece6d6");
    [
      () => {
        // The rules, laminated, with one more written in at the bottom.
        b.box(0, 0.03, 0, 0.2, 0.08, 0.016, black, 0.005);
        b.at(
          0,
          0,
          0.016,
          () => {
            b.box(0, 0, 0, 0.18, 0.003, 0.24, card, 0.002);
            b.box(0, -0.002, 0.2, 0.16, 0.001, 0.022, body, 0);
            for (let i = 0; i < 6; i++) {
              const z = 0.17 - i * 0.021;
              b.drum(-0.07, -0.0022, z + 0.003, 0.0035, 0.001, black, { sides: 8 });
              b.box(
                0.008 - (i % 3) * 0.008,
                -0.002,
                z,
                0.126 - (i % 3) * 0.016,
                0.001,
                0.005,
                black,
                0,
              );
            }
            const pen = Array.from({ length: 24 }, (_, i): V3 => {
              const t = i / 23;
              return [-0.066 + t * 0.12, -0.0026, 0.026 + Math.sin(t * 31) * 0.007];
            });
            b.tube(pen, 0.0016, matt("#2f58b0"), { sides: 4 });
            b.box(0, -0.0036, -0.002, 0.19, 0.001, 0.25, glass("#dfeaf0", 0.1), 0.002);
          },
          { tip: -13 },
        );
      },
      () => {
        // A one and a nine, in brass, and the envelope with the screws.
        b.box(0, 0.03, 0, 0.24, 0.05, 0.022, wood("#3a2a20"), 0.006);
        b.box(0, 0.034, 0.022, 0.21, 0.016, 0.17, wood("#4f7f62", "woodZ"), 0.006);
        b.box(-0.045, 0.02, 0.05, 0.02, 0.012, 0.115, BRASS, 0.003);
        b.at(-0.053, 0.02, 0.146, () => b.box(0, 0, 0, 0.026, 0.012, 0.014, BRASS, 0.003), {
          roll: -34,
        });
        b.box(-0.045, 0.02, 0.044, 0.05, 0.012, 0.014, BRASS, 0.003);
        const nine = Array.from({ length: 24 }, (_, i): V3 => {
          const a = (i / 23) * Math.PI * 2;
          return [0.045 + Math.sin(a) * 0.026, 0.018, 0.132 + Math.cos(a) * 0.028];
        });
        b.tube(nine, 0.0095, BRASS, { sides: 8, shut: true });
        b.tube(
          [
            [0.071, 0.018, 0.132],
            [0.07, 0.018, 0.095],
            [0.058, 0.018, 0.062],
            [0.03, 0.018, 0.05],
          ],
          0.0095,
          BRASS,
          { sides: 8 },
        );
        b.at(0.03, -0.055, 0, () => b.box(0, 0, 0, 0.11, 0.065, 0.005, card, 0.001), { spin: 14 });
        for (const [x, long] of [
          [-0.05, 0.02],
          [-0.075, 0.02],
          [-0.1, 0.036],
        ] as const)
          b.at(x, -0.05, 0.005, () => {
            b.drum(0, 0, 0, 0.0065, 0.003, BRASS, { sides: 12 });
            b.drum(0, 0, 0.003, 0.0026, long, BRASS, { sides: 8 });
          });
      },
      () => {
        // A pan, with a dent in it the size of a fist.
        const iron = steel("#4a4a50", 0.45);
        b.box(0, 0.05, 0, 0.16, 0.05, 0.02, wood("#5a4030"), 0.005);
        b.at(
          -0.03,
          0.02,
          0.128,
          () => {
            b.drum(0, 0, 0, 0.108, 0.006, iron, { sides: 34 });
            b.lathe(
              0,
              0,
              0,
              [
                [0.1, 0],
                [0.118, 0.034],
                [0.121, 0.034],
                [0.108, 0],
              ],
              iron,
              34,
            );
            b.cushion(0.028, 0.02, 0.004, 0.07, 0.064, 0.02, steel("#6c6c74", 0.5), 2);
            b.cushion(0.028, 0.02, 0.011, 0.048, 0.044, 0.016, steel("#34343a", 0.4), 2);
            b.at(0.112, 0, 0.026, () => b.box(0.045, 0, 0, 0.1, 0.022, 0.012, body, 0.005), {
              roll: -9,
            });
            b.ball(0.19, 0, 0.04, 0.007, black);
          },
          { tip: 78 },
        );
      },
      () => {
        // A brass tag on a ring, with a number punched in it, on the desk it came from.
        b.box(0, 0.02, 0, 0.19, 0.12, 0.02, wood("#3a2a20"), 0.006);
        for (const s of TWICE) b.drum(s * 0.06, 0.03, 0.02, 0.005, 0.15, BRASS, { sides: 12 });
        b.box(0, 0.03, 0.166, 0.136, 0.01, 0.01, BRASS, 0.003);
        const ring = Array.from({ length: 16 }, (_, i): V3 => {
          const a = (i / 16) * Math.PI * 2;
          return [Math.sin(a) * 0.014, 0.024, 0.154 + Math.cos(a) * 0.014];
        });
        b.tube(ring, 0.0024, chrome, { sides: 6, shut: true });
        b.at(
          0,
          0.022,
          0.056,
          () => {
            b.box(0, 0, 0, 0.09, 0.006, 0.07, BRASS, 0.004);
            b.box(0, 0, 0.068, 0.05, 0.006, 0.022, BRASS, 0.004);
            b.box(0, -0.004, 0.046, 0.07, 0.001, 0.009, body, 0);
            for (let i = 0; i < 8; i++)
              b.box(
                (i - 3.5) * 0.0088,
                -0.0038,
                0.02,
                0.0044,
                0.001,
                0.014 - (i % 3) * 0.002,
                black,
                0,
              );
          },
          { roll: 4 },
        );
      },
      () => {
        // A lease, on good paper, with a ribbon and a seal, paid up for good.
        b.at(0.012, 0.03, 0, () => b.box(0, 0, 0, 0.19, 0.17, 0.004, matt("#d8c9ae"), 0.001), {
          spin: 6,
        });
        b.at(
          0,
          0.02,
          0.004,
          () => {
            b.box(0, 0, 0, 0.18, 0.16, 0.005, card, 0.001);
            b.box(0, 0.06, 0.0052, 0.1, 0.01, 0.0006, black, 0);
            for (let i = 0; i < 6; i++)
              b.box(
                -0.004 * (i % 2),
                0.036 - i * 0.012,
                0.0052,
                0.14 - (i % 3) * 0.02,
                0.003,
                0.0006,
                black,
                0,
              );
            b.box(-0.07, 0, 0.0054, 0.014, 0.16, 0.0008, body, 0);
            b.drum(0.05, -0.052, 0.005, 0.021, 0.006, enamel("#8e2030"), { sides: 20 });
            b.drum(0.05, -0.052, 0.011, 0.014, 0.002, enamel("#a82c3e"), { sides: 6 });
          },
          { spin: -5 },
        );
        // The key to nowhere.
        b.at(
          -0.03,
          -0.06,
          0.012,
          () => {
            b.tube(
              Array.from({ length: 14 }, (_, i): V3 => {
                const a = (i / 14) * Math.PI * 2;
                return [Math.sin(a) * 0.014, Math.cos(a) * 0.014, 0];
              }),
              0.0032,
              BRASS,
              { sides: 6, shut: true },
            );
            b.box(0.046, 0, -0.003, 0.064, 0.006, 0.006, BRASS, 0.002);
            for (const x of [0.066, 0.076])
              b.box(x, -0.008, -0.003, 0.005, 0.014, 0.006, BRASS, 0.001);
          },
          { spin: 18 },
        );
      },
      () => {
        // A bar glass, upside down so that you can read the bottom of it.
        b.box(0, 0, 0, 0.17, 0.17, 0.014, wood("#5a2f22"), 0.005);
        b.box(0, 0, 0.014, 0.13, 0.13, 0.004, cloth(k.color), 0.002);
        b.lathe(
          0,
          0,
          0.018,
          [
            [0.05, 0],
            [0.052, 0.003],
            [0.04, 0.13],
            [0.036, 0.137],
            [0, 0.137],
          ],
          glass("#dfeaf0", 0.24),
          28,
        );
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          b.at(Math.sin(a) * 0.0475, Math.cos(a) * 0.0475, 0.04, () =>
            b.box(0, 0, 0, 0.004, 0.004, 0.06, glass("#ffffff", 0.3), 0.001),
          );
        }
        const name = Array.from({ length: 20 }, (_, i): V3 => {
          const t = i / 19;
          return [-0.024 + t * 0.048, Math.sin(t * 23) * 0.008, 0.156];
        });
        b.tube(name, 0.0013, matt("#ffffff"), { sides: 4 });
      },
    ][k.kind]?.();
  },
  /** By whose it was, in the order of `engine/theirs/flames.ts`. */
  t_flames(b, k) {
    const body = enamel(k.color);
    const card = matt("#ece6d6");
    [
      () => {
        // Half of a pear, in brass, with its flat side out.
        b.box(0, 0.01, 0, 0.13, 0.1, 0.024, wood("#3a2a20"), 0.006);
        plate(b, -0.041, 0.002, 0.07);
        b.at(0, 0.02, 0.026, () => {
          b.lathe(
            0,
            0,
            0,
            [
              [0, 0],
              [0.034, 0.004],
              [0.052, 0.03],
              [0.053, 0.05],
              [0.038, 0.088],
              [0.024, 0.114],
              [0.02, 0.132],
              [0.01, 0.142],
              [0, 0.143],
            ],
            BRASS,
            30,
          );
          b.cushion(0, -0.05, 0.004, 0.08, 0.018, 0.1, steel("#e2c67a", 0.9), 2);
          b.cushion(0, -0.0585, 0.034, 0.022, 0.006, 0.034, body, 2);
          for (const s of TWICE) b.ball(s * 0.005, -0.061, 0.05, 0.004, black);
          b.at(0, 0, 0.14, () => b.drum(0, 0, 0, 0.0034, 0.034, wood("#4a2f22"), { sides: 8 }), {
            roll: 16,
          });
        });
      },
      () => {
        // A battery, by itself, that isn't in anything.
        b.box(0, 0, 0, 0.13, 0.09, 0.02, black, 0.006);
        b.box(0, 0, 0.02, 0.1, 0.06, 0.003, cloth(k.color), 0.002);
        for (const s of TWICE) b.box(s * 0.036, 0, 0.023, 0.012, 0.03, 0.016, chrome, 0.003);
        b.at(
          -0.05,
          0,
          0.054,
          () => {
            b.drum(0, 0, 0, 0.021, 0.07, black, { sides: 24 });
            b.drum(0, 0, 0.07, 0.0212, 0.024, body, { sides: 24 });
            b.drum(0, 0, 0.094, 0.018, 0.003, chrome, { sides: 24 });
            b.drum(0, 0, 0.097, 0.007, 0.006, BRASS, { sides: 14 });
            b.box(0, -0.0212, 0.024, 0.02, 0.001, 0.004, card, 0);
            b.box(0, -0.0212, 0.016, 0.004, 0.001, 0.02, card, 0);
          },
          { roll: 90 },
        );
      },
      () => {
        // Two tickets, never clipped, stood up side by side.
        b.box(0, 0.01, 0, 0.17, 0.06, 0.022, wood("#5a4030"), 0.006);
        for (const s of TWICE)
          b.at(
            s * 0.036,
            0.008 - s * 0.006,
            0.018,
            () => {
              b.box(0, 0, 0, 0.064, 0.002, 0.13, s < 0 ? card : matt("#dccfae"), 0.001);
              b.box(0, -0.0016, 0.104, 0.064, 0.001, 0.02, body, 0);
              for (const z of [0.08, 0.068, 0.056])
                b.box(-0.006, -0.0016, z, 0.044, 0.001, 0.004, black, 0);
              for (let i = 0; i < 7; i++)
                b.box((i - 3) * 0.0088, -0.0016, 0.034, 0.0042, 0.001, 0.0016, black, 0);
              for (let i = 0; i < 9; i++)
                b.box(
                  (i - 4) * 0.0058,
                  -0.0016,
                  0.01,
                  i % 3 ? 0.0014 : 0.003,
                  0.001,
                  0.018,
                  black,
                  0,
                );
            },
            { tip: -9, roll: s * 3 },
          );
      },
      () => {
        // An arm, up on its elbow, that nobody needs yet.
        const joint = steel("#8d949c", 0.6);
        b.drum(0, 0.01, 0, 0.066, 0.016, black, { sides: 26 });
        b.drum(0, 0.01, 0.016, 0.03, 0.026, joint, { sides: 20 });
        b.lathe(
          0,
          0.01,
          0.038,
          [
            [0.024, 0],
            [0.036, 0.018],
            [0.039, 0.06],
            [0.031, 0.12],
            [0.022, 0.15],
            [0, 0.151],
          ],
          body,
          24,
        );
        for (const z of [0.066, 0.13])
          b.drum(0, 0.01, z, 0.0405 - (z > 0.1 ? 0.004 : 0), 0.005, BRASS, { sides: 24 });
        b.drum(0, 0.01, 0.186, 0.019, 0.016, joint, { sides: 18 });
        b.cushion(0, 0.01, 0.198, 0.062, 0.03, 0.06, body, 2.6);
        for (const [x, long, roll] of [
          [-0.023, 0.042, -8],
          [-0.008, 0.052, -3],
          [0.008, 0.049, 3],
          [0.022, 0.037, 9],
        ] as const)
          b.at(
            x,
            0.01,
            0.25,
            () => {
              b.drum(0, 0, 0, 0.007, long * 0.55, body, { sides: 12 });
              b.ball(0, 0, long * 0.55, 0.0074, joint);
              b.at(
                0,
                0,
                long * 0.55,
                () => b.drum(0, 0, 0, 0.0063, long * 0.45, body, { sides: 12 }),
                {
                  tip: 22,
                },
              );
            },
            { roll },
          );
        b.at(0.03, 0.006, 0.216, () => b.drum(0, 0, 0, 0.0078, 0.036, body, { sides: 12 }), {
          roll: 42,
        });
      },
      () => {
        // A list, on a clip, with every line of it crossed off, and some glitter.
        b.box(0, 0.03, 0, 0.12, 0.07, 0.014, black, 0.005);
        b.at(
          0,
          0,
          0.014,
          () => {
            b.box(0, 0.004, 0, 0.13, 0.005, 0.2, wood("#7a5a3a"), 0.003);
            b.box(0, 0, 0.008, 0.112, 0.002, 0.172, card, 0.001);
            b.box(0, -0.003, 0.178, 0.05, 0.01, 0.018, chrome, 0.004);
            for (let i = 0; i < 9; i++) {
              const z = 0.16 - i * 0.0172;
              const w = [0.07, 0.05, 0.08, 0.06, 0.074, 0.044, 0.066, 0.056, 0.08][i]!;
              b.box(-0.044 + w / 2, -0.0016, z, w, 0.001, 0.004, black, 0);
              b.at(
                -0.044 + w / 2,
                -0.0024,
                z + 0.002,
                () => b.box(0, 0, 0, w + 0.014, 0.001, 0.0022, body, 0),
                {
                  roll: i % 2 ? 2 : -3,
                },
              );
            }
          },
          { tip: -14 },
        );
        const sparks = ["#ff5fd0", "#ffd24a", "#7fe0ff"];
        for (let i = 0; i < 14; i++)
          b.at(Math.sin(i * 2.4) * 0.075, -0.045 + Math.cos(i * 3.1) * 0.02, 0, () =>
            b.box(0, 0, 0, 0.004, 0.004, 0.001, enamel(sparks[i % 3]!), 0),
          );
      },
      () => {
        // A kitchen clock that somebody has stopped.
        b.box(0, 0.02, 0, 0.12, 0.07, 0.02, body, 0.006);
        b.at(
          0,
          0.02,
          0.115,
          () => {
            b.drum(0, 0, -0.018, 0.094, 0.034, body, { sides: 40 });
            b.drum(0, 0, 0.0162, 0.082, 0.001, card, { sides: 40 });
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * Math.PI * 2;
              b.at(
                Math.sin(a) * 0.069,
                Math.cos(a) * 0.069,
                0.0173,
                () => b.box(0, 0, 0, 0.004, i % 3 ? 0.009 : 0.017, 0.0008, black, 0),
                { spin: (-a * 180) / Math.PI },
              );
            }
            for (const [turn, long, wide] of [
              [340, 0.04, 0.006],
              [120, 0.062, 0.0042],
            ] as const)
              b.at(0, 0, 0.0184, () => b.box(0, long / 2 - 0.006, 0, wide, long, 0.001, black, 0), {
                spin: -turn,
              });
            b.drum(0, 0, 0.0184, 0.006, 0.004, BRASS, { sides: 14 });
            b.drum(0, 0, 0.022, 0.083, 0.002, glass("#dfeaf0", 0.08), { sides: 40 });
          },
          { tip: 82 },
        );
      },
    ][k.kind]?.();
  },
  /** By whose it was, in the order of `engine/theirs/foes.ts`. */
  t_foes(b, k) {
    const body = enamel(k.color);
    const card = matt("#ece6d6");
    [
      () => {
        // A license plate, hung on a chain off a little gallows.
        b.box(0, 0.03, 0, 0.25, 0.08, 0.02, black, 0.006);
        for (const s of TWICE) b.box(s * 0.114, 0.05, 0.02, 0.012, 0.012, 0.25, chrome, 0.003);
        b.box(0, 0.05, 0.262, 0.24, 0.012, 0.012, chrome, 0.003);
        for (const s of TWICE)
          for (let i = 0; i < 6; i++)
            b.ball(s * (0.03 + i * 0.011), 0.05, 0.255 - i * 0.0155, 0.0055, chrome);
        b.at(0, 0.045, 0.06, () => {
          b.box(0, 0, 0, 0.2, 0.004, 0.105, body, 0.008);
          b.box(0, -0.003, 0.008, 0.186, 0.002, 0.089, card, 0.006);
          b.box(0, -0.0045, 0.084, 0.1, 0.001, 0.005, body, 0);
          [0.024, 0.016, 0.026, 0.02, 0.026, 0.014].forEach((w, i) =>
            b.box(-0.072 + i * 0.029, -0.0052, 0.026, w, 0.003, 0.046, black, 0.002),
          );
          for (const s of TWICE) b.ball(s * 0.084, -0.004, 0.09, 0.004, chrome);
        });
      },
      () => {
        // A fountain pen, stood in the hole it lived in, with the cap by it.
        b.box(0, 0, 0, 0.2, 0.12, 0.022, wood("#2c1d16"), 0.008);
        b.box(0, -0.056, 0.006, 0.1, 0.004, 0.01, BRASS, 0.001);
        b.box(0, 0, 0.022, 0.18, 0.1, 0.003, leather("#1d1f24"), 0.002);
        b.drum(-0.03, 0.01, 0.025, 0.016, 0.018, BRASS, { sides: 20 });
        b.at(
          -0.03,
          0.01,
          0.036,
          () =>
            b.lathe(
              0,
              0,
              0,
              [
                [0, 0],
                [0.004, 0.004],
                [0.0075, 0.03],
                [0.0095, 0.06],
                [0.0095, 0.075],
                [0.0105, 0.077],
                [0.0105, 0.083],
                [0.0095, 0.085],
                [0.0095, 0.15],
                [0.006, 0.18],
                [0, 0.184],
              ],
              body,
              18,
            ),
          { roll: 14, tip: -8 },
        );
        b.at(
          0.03,
          -0.02,
          0.034,
          () => {
            b.drum(0, 0, 0, 0.0105, 0.06, body, { sides: 18 });
            b.drum(0, 0, 0, 0.011, 0.007, BRASS, { sides: 18 });
            b.box(0, -0.012, 0.014, 0.004, 0.002, 0.044, BRASS, 0.001);
          },
          { roll: 90 },
        );
      },
      () => {
        // The one mug, with a chip out of it, on a folded hymn sheet.
        b.at(0, 0, 0, () => b.box(0, 0, 0, 0.17, 0.13, 0.004, card, 0.001), { spin: 9 });
        b.lathe(
          0,
          0,
          0.004,
          [
            [0, 0.002],
            [0.044, 0.002],
            [0.05, 0.01],
            [0.052, 0.1],
            [0.05, 0.104],
            [0.046, 0.1],
            [0.044, 0.014],
            [0, 0.012],
          ],
          enamel("#e6e0d0"),
          30,
        );
        b.drum(0, 0, 0.03, 0.0522, 0.012, body, { sides: 30 });
        b.drum(0, 0, 0.078, 0.045, 0.002, matt("#3a2114"), { sides: 26 });
        b.tube(
          curve([
            [0.049, 0, 0.09],
            [0.082, 0, 0.088],
            [0.086, 0, 0.05],
            [0.05, 0, 0.03],
          ]),
          0.0065,
          enamel("#e6e0d0"),
        );
        b.ball(-0.03, -0.041, 0.106, 0.007, clay("#a89a80"));
      },
      () => {
        // A lipstick that nobody has ever used, on its box.
        b.box(0, 0.01, 0, 0.1, 0.08, 0.05, black, 0.004);
        b.box(0, -0.031, 0.012, 0.05, 0.002, 0.016, BRASS, 0.001);
        b.box(0, 0.01, 0.05, 0.08, 0.06, 0.006, cloth("#4a1420"), 0.003);
        b.drum(0, 0.01, 0.056, 0.019, 0.05, black, { sides: 26 });
        b.drum(0, 0.01, 0.106, 0.0165, 0.028, BRASS, { sides: 26 });
        b.lathe(
          0,
          0.01,
          0.13,
          [
            [0, 0],
            [0.0125, 0],
            [0.0125, 0.03],
            [0.011, 0.04],
            [0.006, 0.05],
            [0, 0.053],
          ],
          enamel(k.color),
          22,
        );
        b.at(
          0.075,
          -0.02,
          0.02,
          () => {
            b.drum(0, 0, 0, 0.02, 0.062, black, { sides: 26 });
            b.drum(0, 0, 0.002, 0.0205, 0.005, BRASS, { sides: 26 });
          },
          { roll: 90, spin: 80 },
        );
      },
      () => {
        // Handcuffs, lined by hand, hung open over a peg, with both of the keys.
        b.box(0, 0.03, 0, 0.2, 0.1, 0.02, wood("#5a4030"), 0.006);
        plate(b, -0.021, 0.002, 0.07);
        b.box(0, 0.05, 0.02, 0.016, 0.016, 0.22, wood("#5a4030", "woodZ"), 0.004);
        b.at(0, 0.044, 0.212, () => b.drum(0, 0, 0, 0.006, 0.04, BRASS, { sides: 12 }), {
          tip: 90,
        });
        for (const s of TWICE)
          b.at(
            s * 0.044,
            0.016,
            0.126,
            () => {
              const round = (r: number): V3[] =>
                Array.from({ length: 24 }, (_, i) => {
                  const a = (i / 24) * Math.PI * 2;
                  return [Math.sin(a) * r, 0, Math.cos(a) * r];
                });
              b.tube(round(0.04), 0.0058, chrome, { shut: true });
              b.tube(round(0.0335), 0.0046, cloth(k.color), { shut: true });
              b.box(s * -0.006, 0, 0.03, 0.03, 0.014, 0.022, chrome, 0.004);
              b.box(s * -0.006, -0.0078, 0.038, 0.004, 0.001, 0.008, black, 0);
            },
            { roll: s * -14 },
          );
        for (let i = 0; i < 5; i++)
          b.ball((i - 2) * 0.013, 0.016, 0.203 - Math.abs(i - 2) * 0.012, 0.0062, chrome);
        for (const s of TWICE)
          b.at(s * 0.02, 0.012, 0.026, () => b.box(0, 0, 0, 0.034, 0.005, 0.004, BRASS, 0.001), {
            spin: s * 24,
          });
      },
      () => {
        // Three from a photo booth, one over the other, with the bottom cut off crooked.
        b.box(0, 0.03, 0, 0.13, 0.06, 0.02, body, 0.006);
        b.at(
          0,
          0.024,
          0.018,
          () => {
            b.box(0, 0, 0.004, 0.066, 0.003, 0.23, card, 0.001);
            b.at(0, -0.0002, 0.001, () => b.box(0, 0, 0, 0.068, 0.0036, 0.01, body, 0), {
              roll: 5,
            });
            for (const i of [0, 1, 2])
              b.at(0, -0.002, 0.02 + i * 0.07, () => {
                b.box(0, 0, 0, 0.056, 0.002, 0.062, matt(["#26313c", "#3a2b3e", "#2c3a30"][i]!), 0);
                for (const s of TWICE) {
                  const up = s < 0 ? 0.004 * i : 0.007 - 0.004 * i;
                  const face = matt(s < 0 ? "#d9a98a" : "#a9775a");
                  b.box(s * 0.013, -0.0016, 0, 0.024, 0.001, 0.02, s < 0 ? body : black, 0);
                  b.cushion(s * 0.012, -0.001, 0.019 + up, 0.021, 0.006, 0.024, face, 2);
                  b.box(s * 0.012, -0.0046, 0.038 + up, 0.02, 0.001, 0.008, black, 0);
                  b.box(
                    s * 0.012,
                    -0.005,
                    0.025 + up,
                    0.007,
                    0.0006,
                    i === 1 ? 0.004 : 0.0016,
                    enamel("#8a2430"),
                    0,
                  );
                }
              });
          },
          { tip: -8 },
        );
      },
    ][k.kind]?.();
  },
  t_key(b, k) {
    b.box(0, 0.01, 0.06, 0.09, 0.02, 0.05, wood("#5a4030"), 0.005);
    b.tube(
      [
        [0, 0, 0.09],
        [0, -0.016, 0.085],
        [0, -0.02, 0.075],
        [0, -0.012, 0.068],
      ],
      0.0035,
      BRASS,
      { sides: 6 },
    );
    const ring = Array.from({ length: 14 }, (_, i): V3 => {
      const a = (i / 14) * Math.PI * 2;
      return [Math.sin(a) * 0.017, -0.012, 0.055 + Math.cos(a) * 0.017];
    });
    b.tube(ring, 0.0022, chrome, { sides: 5, shut: true });
    b.at(
      0.006,
      -0.012,
      0.038,
      () => {
        b.box(0, 0, -0.03, 0.03, 0.004, 0.03, BRASS, 0.002);
        b.box(0, 0, -0.095, 0.01, 0.004, 0.066, BRASS, 0.001);
        for (const i of [0, 1, 2])
          b.box(0.008, 0, -0.092 + i * 0.014, 0.008, 0.004, 0.007, BRASS, 0);
      },
      { roll: -5 },
    );
    b.at(
      -0.012,
      -0.014,
      0.04,
      () => b.box(0, 0, -0.075, 0.032, 0.005, 0.07, plastic(k.color), 0.004),
      { roll: 14 },
    );
  },
  t_board(b, k) {
    const [w, , h] = k.good.size;
    frame(b, w, h, wood("#6b4528"), wood("#6b4528", "woodZ"), 0.035);
    paper(b, k, w - 0.06, h - 0.06, { fine: 520, y: 0.004 });
  },
  t_map(b, k) {
    const [w, , h] = k.good.size;
    frame(b, w, h, black, black, 0.03);
    paper(b, k, w - 0.05, h - 0.05, { fine: 480, y: 0.004, gloss: 0.3 });
  },
  t_case(b, k) {
    const hide = leather(k.color);
    b.box(0, 0.03, 0, 0.46, 0.3, 0.055, hide, 0.016);
    b.box(0, 0.03, 0.055, 0.42, 0.26, 0.006, cloth("#5a1f26"), 0.002);
    b.at(
      0,
      0.18,
      0.055,
      () => {
        b.box(0, 0.02, 0, 0.46, 0.05, 0.3, hide, 0.016);
        b.box(0, -0.008, 0.02, 0.42, 0.006, 0.26, cloth("#5a1f26"), 0.002);
      },
      { tip: -14 },
    );
    // A few notes nobody noticed, under the lining.
    for (let i = 0; i < 3; i++)
      b.at(
        -0.1 + i * 0.06,
        0.02 - i * 0.03,
        0.062 + i * 0.003,
        () => b.box(0, 0, 0, 0.13, 0.06, 0.002, matt("#9db98a"), 0),
        { spin: 12 + i * 34 },
      );
    for (const s of TWICE) {
      b.box(s * 0.14, -0.123, 0.024, 0.04, 0.01, 0.026, BRASS, 0.003);
      for (const y of [-0.105, 0.165]) b.box(s * 0.215, y, 0.002, 0.036, 0.036, 0.057, BRASS, 0.01);
    }
    b.tube(
      curve(
        [
          [-0.06, -0.125, 0.03],
          [-0.05, -0.16, 0.03],
          [0.05, -0.16, 0.03],
          [0.06, -0.125, 0.03],
        ],
        false,
        4,
      ),
      0.009,
      hide,
      { sides: 7 },
    );
  },
  t_calendar(b, k) {
    const [w, , h] = k.good.size;
    for (let i = 0; i < 3; i++)
      b.box(0, 0.016 - i * 0.004, -h / 2 + i * 0.004, w, 0.003, h - 0.02, matt("#efeadd"), 0);
    paper(b, k, w, h - 0.03, { y: 0.004, fine: 560, z: 0.002 });
    for (let i = 0; i < 9; i++)
      b.tube(
        [
          [-w / 2 + 0.05 + i * 0.044, 0.002, h / 2 - 0.028],
          [-w / 2 + 0.05 + i * 0.044, 0.006, h / 2],
        ],
        0.004,
        black,
        { sides: 5 },
      );
  },
};
