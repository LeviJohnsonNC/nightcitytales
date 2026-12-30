/** Things to do, and things to have. */
import type { V3 } from "../view";
import { Builder } from "../build";
import { HOME_TALL } from "@/engine/homeRoom";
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
  rubber,
  shaded,
  some,
  steel,
  wood,
  type Kit,
  type Make,
} from "./kit";

export const LEAF = ["#2f6b3a", "#3f8a45", "#27583a", "#57a04c"];
/** Something in a frame, or only pinned up. */
export const picture = (b: Builder, k: Kit, inset: number, y: number) => {
  const [w, , h] = k.good.size;
  const [x, z] = [w / 2 - inset, h / 2 - inset];
  const uv = k.picture(
    `framed-${k.good.picture}`,
    k.color,
    Math.round(w * 260),
    Math.round(h * 260),
  );
  b.card(
    [
      [-x, y, -z],
      [x, y, -z],
      [x, y, z],
      [-x, y, z],
    ],
    { color: "#ffffff", gloss: 0.18, pattern: "picture" },
    uv,
  );
};
const pinned: Make = (b, k) => {
  picture(b, k, 0, 0.012);
  const [w, , h] = k.good.size;
  for (const s of [-1, 1])
    b.box(s * (w / 2 - 0.05), 0.008, h / 2 - 0.04, 0.07, 0.004, 0.035, {
      color: "#cfc7a8",
      gloss: 0.3,
      clear: 0.8,
    });
};
const rug =
  (name: string): Make =>
  (b, k) => {
    const [w, d] = [k.good.size[0] / 2, k.good.size[1] / 2];
    const uv = k.picture(name, k.color, Math.round(w * 2 * 170), Math.round(d * 2 * 170));
    b.card(
      [
        [-w, -d, 0.014],
        [w, -d, 0.014],
        [w, d, 0.014],
        [-w, d, 0.014],
      ],
      { color: "#ffffff", gloss: 0.03, pattern: "picture" },
      uv,
    );
  };
export const pot = (b: Builder, r: number, h: number, color: string) => {
  b.lathe(
    0,
    0,
    0,
    [
      [0, 0],
      [r * 0.72, 0],
      [r * 0.98, h * 0.86],
      [r, h * 0.86],
      [r, h],
      [r * 0.86, h],
      [r * 0.82, h * 0.84],
      [0, h * 0.84],
    ],
    clay(color),
    22,
  );
  b.drum(0, 0, h * 0.82, r * 0.82, h * 0.06, matt("#2a1d14"));
};

/** The electric guitar itself, strings to the front, its body's middle at zero. */
export const guitarShape = (b: Builder, color: string) => {
  const body = enamel(color);
  b.at(0, 0, 0, () => {
    b.cushion(-0.02, 0, -0.17, 0.33, 0.045, 0.24, body, 3.2);
    b.cushion(0.01, 0, -0.03, 0.27, 0.044, 0.2, body, 3);
    b.at(0.102, 0, 0.035, () => b.cushion(0, 0, 0, 0.085, 0.042, 0.185, body, 2.6), { roll: 14 });
    b.at(-0.096, 0, 0.036, () => b.cushion(0, 0, 0, 0.084, 0.042, 0.213, body, 2.6), { roll: -10 });
    b.box(0.02, -0.023, -0.128, 0.15, 0.004, 0.244, steel("#433743"), 0.003);
    b.box(0.068, -0.0258, 0.051, 0.004, 0.002, 0.051, { color: "#5ee3d9", glow: 1.18 }, 0);
    for (const x of [-0.046, 0.086])
      for (const z of [-0.118, 0.105]) b.ball(x, -0.025, z, 0.0035, chrome);
    for (const z of [-0.06, 0.03]) {
      b.box(0, -0.028, z, 0.073, 0.01, 0.025, chrome, 0.003);
      b.box(0, -0.031, z + 0.003, 0.062, 0.007, 0.019, black, 0.002);
    }
    b.box(0, -0.028, -0.13, 0.08, 0.014, 0.02, chrome, 0.004);
    b.ball(-0.125, -0.018, 0.216, 0.011, chrome);
    b.ball(-0.026, 0.004, -0.169, 0.01, chrome);
    for (const [x, z] of [
      [0.085, -0.1],
      [0.1, -0.055],
    ] as const)
      b.at(x, -0.026, z, () => b.drum(0, 0, 0, 0.011, 0.014, chrome, { sides: 10 }), { tip: 90 });
    b.box(0, -0.012, 0.13, 0.042, 0.022, 0.5, wood("#a67c4e", "woodZ"), 0.006);
    b.box(0, -0.024, 0.13, 0.04, 0.005, 0.5, wood("#2a1c14", "woodZ"), 0.002);
    for (let i = 0; i < 11; i++)
      b.box(0, -0.028, 0.18 + i * 0.042 * (1 - i * 0.012), 0.04, 0.002, 0.003, chrome, 0.001);
    b.at(
      0,
      -0.006,
      0.613,
      () => {
        b.box(0, 0, 0, 0.066, 0.021, 0.156, body, 0.009);
        for (let i = 0; i < 3; i++) {
          const z = 0.04 + i * 0.04;
          b.box(0, 0, z - 0.003, 0.089, 0.006, 0.006, chrome, 0.002);
          for (const s of [-1, 1]) {
            b.ball(s * 0.043, 0, z, 0.009, chrome);
            b.ball(s * 0.018, -0.01, z, 0.006, chrome);
          }
        }
      },
      { tip: -9 },
    );
    for (let i = 0; i < 6; i++)
      b.tube(
        [
          [-0.015 + i * 0.006, -0.038, -0.12],
          [-0.013 + i * 0.0052, -0.029, 0.624],
          [i < 3 ? -0.018 : 0.018, -0.011 + (i % 3) * 0.006, 0.653 + (i % 3) * 0.04],
        ],
        0.0009,
        chrome,
        { sides: 3 },
      );
  });
};

/** Two cached strips meet over the clavicle. Their length and slope
 * change with the shoulder, while their width and trim stay fixed. */
export function sling(back: boolean) {
  const b = new Builder();
  const path: [number, number][] = back
    ? [
        [0, 0],
        [0.09, -0.108],
        [0.22, -0.236],
        [0.42, -0.284],
        [0.65, -0.256],
        [0.8, -0.21],
        [0.92, -0.142],
        [0.98, -0.081],
        [1, 0],
      ]
    : [
        [0, 0],
        [0.09, 0.011],
        [0.41, 0.043],
        [0.64, 0.058],
        [0.78, 0.059],
        [0.88, 0.052],
        [0.96, 0.032],
        [1, 0],
      ];
  const web = cloth("#403443");
  const edge = leather("#bb6761");
  for (let i = 1; i < path.length; i++) {
    const [t, y] = path[i - 1]!;
    const [u, h] = path[i]!;
    for (const [l, r, skin] of [
      [-0.023, -0.021, edge],
      [-0.021, 0.021, web],
      [0.021, 0.023, edge],
    ] as const) {
      const point = (x: number, v: number, along: number): V3 => [
        x,
        v,
        along * 0.32 + (back ? 0.41 * x * Math.sin(Math.PI * along) : 0),
      ];
      const a = point(l, y, t),
        d = point(r, y, t),
        c = point(r, h, u),
        e = point(l, h, u);
      b.card([a, e, c, d], skin);
      b.card([d, c, e, a], skin);
    }
  }
  if (!back) {
    b.box(0, 0.055, 0.181, 0.055, 0.011, 0.032, steel("#483e49"), 0.004);
    b.box(0, 0.061, 0.188, 0.043, 0.004, 0.018, web, 0.001);
    b.box(0, 0.064, 0.195, 0.024, 0.001, 0.003, { color: "#68ede6", glow: 1.35 }, 0);
  }
  return b.done();
}

export const HAVING: Record<string, Make> = {
  radio(b, k) {
    b.box(0, 0.01, 0, 0.7, 0.17, 0.25, plastic(k.color), 0.016);
    for (const s of [-1, 1]) {
      b.at(
        s * 0.23,
        -0.075,
        0.125,
        () => {
          b.drum(0, 0, 0, 0.098, 0.012, chrome, { sides: 24 });
          b.drum(0, 0, 0.008, 0.084, 0.01, black, { sides: 24 });
          b.lathe(
            0,
            0,
            0.012,
            [
              [0.07, 0.004],
              [0.03, -0.002],
              [0.026, 0.012],
              [0, 0.016],
            ],
            steel("#8d959d"),
            20,
          );
        },
        { tip: 90 },
      );
    }
    b.box(0, -0.08, 0.03, 0.2, 0.012, 0.1, { color: "#121418", gloss: 0.8 });
    b.box(0, -0.08, 0.155, 0.21, 0.01, 0.05, lit(k, 2.6));
    for (let i = 0; i < 6; i++)
      b.box(-0.075 + i * 0.03, -0.06, 0.25, 0.022, 0.026, 0.01, chrome, 0.003);
    b.tube(
      curve(
        [
          [-0.3, 0.02, 0.24],
          [-0.28, 0.02, 0.33],
          [0.28, 0.02, 0.33],
          [0.3, 0.02, 0.24],
        ],
        false,
        4,
      ),
      0.01,
      chrome,
    );
    b.tube(
      [
        [0.28, 0.07, 0.24],
        [0.42, 0.07, 0.56],
      ],
      0.003,
      chrome,
      { sides: 4 },
    );
  },
  tv(b, k) {
    b.box(0, 0.05, 0.03, 0.68, 0.34, 0.5, plastic(k.color), 0.03);
    b.box(0, -0.12, 0.02, 0.72, 0.05, 0.54, plastic(shaded(k.color, 0.8)), 0.02);
    b.cushion(-0.05, -0.14, 0.06, 0.55, 0.05, 0.45, { color: "#0a0d12", gloss: 0.95 }, 7);
    if (k.on)
      k.screen([
        [-0.305, -0.172, 0.085],
        [0.205, -0.172, 0.085],
        [0.205, -0.172, 0.485],
        [-0.305, -0.172, 0.485],
      ]);
    for (const z of [0.4, 0.31])
      b.at(0.29, -0.14, z, () => b.drum(0, 0, 0, 0.027, 0.022, chrome, { sides: 16 }), { tip: 90 });
    for (let i = 0; i < 6; i++)
      b.box(0.29, -0.147, 0.08 + i * 0.027, 0.075, 0.006, 0.012, black, 0.002);
    for (const s of [-1, 1]) {
      b.tube(
        [
          [s * 0.02, 0.06, 0.53],
          [s * 0.26, 0.09, 0.86],
        ],
        0.004,
        chrome,
        { sides: 5 },
      );
      b.box(s * 0.24, 0.02, 0, 0.05, 0.2, 0.03, black);
    }
    b.ball(0, 0.06, 0.535, 0.032, black, 0.6);
  },
  wallscreen(b, k) {
    b.box(0, 0.015, -0.56, 1.98, 0.06, 1.12, { color: k.color, gloss: 0.7 }, 0.014);
    b.box(0, -0.018, -0.53, 1.93, 0.008, 1.06, { color: "#07090d", gloss: 0.95 }, 0.003);
    if (k.on)
      k.screen(
        [
          [-0.95, -0.026, -0.515],
          [0.95, -0.026, -0.515],
          [0.95, -0.026, 0.515],
          [-0.95, -0.026, 0.515],
        ],
        1.1,
      );
    b.box(0, -0.01, -0.62, 0.9, 0.07, 0.06, black, 0.016);
    b.box(0, -0.046, -0.612, 0.736, 0.006, 0.033, steel("#3b4554"), 0);
    for (let i = 0; i < 15; i++)
      b.box(-0.325 + i * 0.046, -0.051, -0.609, 0.021, 0.004, 0.024, black, 0);
    b.box(0.87, -0.018, -0.555, 0.061, 0.012, 0.013, k.on ? lit(k, 2.5) : black, 0);
  },
  guitar(b, k) {
    for (const s of [-1, 1])
      b.tube(
        [
          [0, 0.12, 0.5],
          [s * 0.16, -0.12, 0.02],
        ],
        0.011,
        black,
        { sides: 6 },
      );
    b.tube(
      [
        [0, 0.12, 0.5],
        [0, 0.22, 0.02],
      ],
      0.011,
      black,
      { sides: 6 },
    );
    for (const s of [-1, 1])
      b.tube(
        [
          [s * 0.09, 0.0, 0.2],
          [s * 0.09, -0.12, 0.2],
        ],
        0.01,
        black,
        { sides: 6 },
      );
    b.at(0, -0.04, 0.42, () => guitarShape(b, k.color), { tip: -9 });
  },
  amp(b, k) {
    b.box(0, 0, 0.03, 0.74, 0.42, 0.84, leather(k.color), 0.025);
    b.box(0, 0, 0.9, 0.74, 0.36, 0.38, leather(k.color), 0.025);
    b.box(0, -0.208, 0.09, 0.66, 0.012, 0.72, cloth("#3a3833"));
    for (const sx of [-1, 1])
      for (const z of [0.27, 0.62])
        b.at(
          sx * 0.165,
          -0.214,
          z,
          () =>
            b.lathe(
              0,
              0,
              0,
              [
                [0.15, 0],
                [0.153, 0.006],
                [0.14, 0.008],
              ],
              matt("#55524a"),
              24,
            ),
          { tip: 90 },
        );
    b.box(0, -0.178, 0.94, 0.66, 0.012, 0.16, cloth("#3a3833"));
    b.box(0, -0.18, 1.12, 0.68, 0.014, 0.12, steel("#c9a24a"));
    for (let i = 0; i < 7; i++)
      b.at(
        -0.27 + i * 0.075,
        -0.186,
        1.18,
        () => b.drum(0, 0, 0, 0.018, 0.022, black, { sides: 12 }),
        { tip: 90 },
      );
    b.ball(0.3, -0.192, 1.18, 0.013, lit(k, 6));
    b.box(0, 0, 1.28, 0.26, 0.05, 0.03, leather("#17191d"), 0.012);
    for (const [x, z] of [
      [-1, 0.03],
      [1, 0.03],
      [-1, 0.84],
      [1, 0.84],
    ] as const)
      b.box(x * 0.355, -0.195, z, 0.05, 0.05, 0.05, chrome, 0.008);
    for (const s of [-1, 1])
      for (const y of [-0.14, 0.14]) b.ball(s * 0.32, y, 0.025, 0.028, rubber);
  },
  bag(b, k) {
    b.drum(0, 0, HOME_TALL - 0.03, 0.07, 0.03, steel("#4a5058"));
    for (let i = 0; i < 12; i++)
      b.at(
        0,
        0,
        HOME_TALL - 0.06 - i * 0.034,
        () =>
          b.tube(
            [
              [-0.009, 0, -0.014],
              [-0.009, 0, 0.014],
              [0.009, 0, 0.014],
              [0.009, 0, -0.014],
            ],
            0.0035,
            chrome,
            { shut: true, sides: 4 },
          ),
        { spin: i % 2 ? 90 : 0 },
      );
    for (const a of [0, 1, 2, 3])
      b.tube(
        [
          [0, 0, 2.15],
          [Math.cos(a * 1.571) * 0.15, Math.sin(a * 1.571) * 0.15, 1.92],
        ],
        0.006,
        chrome,
        { sides: 5 },
      );
    b.lathe(
      0,
      0,
      0.72,
      [
        [0, 0],
        [0.13, 0.0],
        [0.172, 0.04],
        [0.178, 0.5],
        [0.17, 1.14],
        [0.15, 1.18],
        [0, 1.18],
      ],
      leather(k.color),
      28,
    );
    for (const z of [0.98, 1.6])
      b.lathe(
        0,
        0,
        z,
        [
          [0.178, 0],
          [0.183, 0.008],
          [0.183, 0.1],
          [0.178, 0.108],
        ],
        leather("#17191d"),
        28,
      );
    b.lathe(
      0,
      0,
      1.28,
      [
        [0.179, 0],
        [0.183, 0.006],
        [0.183, 0.17],
        [0.179, 0.176],
      ],
      matt("#b9b2a0"),
      28,
    );
  },
  arcade(b, k) {
    const c = enamel(k.color);
    for (const s of [-1, 1]) {
      b.box(s * 0.335, 0.1, 0, 0.03, 0.72, 0.94, c);
      b.box(s * 0.335, 0.2, 0.94, 0.03, 0.52, 0.9, c);
      b.box(s * 0.335, -0.14, 0.86, 0.03, 0.26, 0.09, c);
      b.box(s * 0.335, 0.02, 1.62, 0.03, 0.6, 0.22, c);
      b.box(s * 0.352, 0.2, 0.96, 0.006, 0.02, 0.86, lit(k, 4));
    }
    b.box(0, 0.42, 0, 0.66, 0.04, 1.8, black);
    b.box(0, -0.24, 0.04, 0.64, 0.03, 0.8, plastic("#17191d"));
    b.box(0, -0.258, 0.42, 0.13, 0.012, 0.2, steel("#6b7480"));
    for (const s of [-1, 1])
      b.box(s * 0.03, -0.268, 0.54, 0.02, 0.01, 0.03, lit({ glow: "#ff4a3a", on: k.on }, 3));
    b.at(
      0,
      -0.12,
      0.88,
      () => {
        b.box(0, 0, 0, 0.64, 0.32, 0.03, plastic("#23272f"));
        for (const s of [-1, 1]) {
          b.tube(
            [
              [s * 0.2, 0, 0.03],
              [s * 0.2, 0, 0.1],
            ],
            0.007,
            chrome,
            { sides: 6 },
          );
          b.ball(s * 0.2, 0, 0.115, 0.022, enamel("#c8452f"));
        }
        for (let i = 0; i < 6; i++)
          b.drum(
            -0.07 + (i % 3) * 0.05 + 0.02,
            -0.03 + Math.floor(i / 3) * 0.055,
            0.03,
            0.017,
            0.012,
            enamel(["#e0a32e", "#35c0e0", "#5dff9b"][i % 3]!),
            { sides: 12 },
          );
      },
      { tip: 9 },
    );
    b.at(
      0,
      0.13,
      0.98,
      () => {
        b.box(0, 0, 0, 0.64, 0.03, 0.62, black);
        b.box(0, -0.018, 0.05, 0.54, 0.012, 0.5, { color: "#07090d", gloss: 0.9 });
      },
      { tip: -16 },
    );
    // The same slope again, for the picture on it.
    const [s, c0] = [Math.sin((16 * Math.PI) / 180), Math.cos((16 * Math.PI) / 180)];
    const p = (x: number, up: number): V3 => [
      x,
      0.13 + up * s - 0.027 * c0,
      0.98 + up * c0 + 0.027 * s,
    ];
    if (k.on) k.screen([p(-0.25, 0.07), p(0.25, 0.07), p(0.25, 0.53), p(-0.25, 0.53)], 1.2);
    b.box(
      0,
      -0.245,
      1.64,
      0.64,
      0.03,
      0.18,
      k.on ? { ...lit(k, 2.6), gloss: 0.6 } : enamel("#8d959d"),
    );
    b.box(0, 0.05, 1.82, 0.7, 0.64, 0.03, black);
    b.box(0, 0.03, 1.62, 0.64, 0.54, 0.02, black);
  },
  aquarium(b, k) {
    b.box(0, 0, 0, 1.22, 0.46, 0.62, wood(k.color), 0.012);
    for (const s of [-1, 1]) {
      b.box(s * 0.3, -0.236, 0.06, 0.58, 0.014, 0.5, wood(shaded(k.color, 1.15)));
      b.box(s * 0.04, -0.25, 0.34, 0.014, 0.014, 0.09, chrome);
    }
    b.box(0, 0, 0.62, 1.2, 0.44, 0.04, black);
    b.box(0, 0, 0.66, 1.15, 0.4, 0.05, matt("#c9a56a"));
    const water = k.on
      ? { color: mixed(k.glow, "#0a2a40", 0.45), gloss: 0.9, clear: 0.24, glow: 0.7 }
      : glass("#24424c", 0.3);
    b.box(0, 0.01, 0.7, 1.14, 0.38, 0.5, water, 0.004);
    for (const y of [-0.215, 0.215])
      b.box(0, y, 0.66, 1.2, 0.008, 0.6, glass("#cfe3e6", 0.08), 0.001);
    for (const x of [-0.598, 0.598])
      b.box(x, 0, 0.66, 0.008, 0.44, 0.6, glass("#cfe3e6", 0.08), 0.001);
    for (const [x, h, n] of [
      [-0.45, 0.36, 5],
      [-0.3, 0.24, 4],
      [0.42, 0.4, 6],
      [0.24, 0.2, 3],
    ] as const)
      for (let i = 0; i < n; i++) {
        const a = i * 1.9 + x * 9;
        b.leaf(
          [x, 0.03, 0.7],
          [Math.cos(a) * 0.3, Math.sin(a) * 0.2, 1],
          h * (0.7 + some(i + x) * 0.4),
          0.05,
          0.25,
          matt(LEAF[i % 4]!),
        );
      }
    b.cushion(0.02, 0.05, 0.69, 0.24, 0.18, 0.16, matt("#5a5f66"), 2.6);
    b.cushion(-0.12, -0.04, 0.69, 0.13, 0.12, 0.08, matt("#7a6a58"), 2.6);
    for (const [x, y, z, turn, hue] of [
      [-0.22, -0.1, 0.98, 0, "#ff8a2e"],
      [0.12, -0.06, 1.05, 180, "#ffd23a"],
      [0.3, -0.12, 0.86, 0, "#ff4a6a"],
      [-0.02, -0.13, 0.9, 180, "#ff8a2e"],
      [-0.4, -0.05, 1.08, 180, "#e8f0ff"],
    ] as const)
      b.at(
        x,
        y,
        z,
        () => {
          b.cushion(0, 0, -0.022, 0.085, 0.022, 0.044, { ...enamel(hue), glow: k.on ? 0.5 : 0 }, 2);
          b.card(
            [
              [-0.035, 0, 0],
              [-0.075, 0, -0.026],
              [-0.062, 0, 0],
              [-0.075, 0, 0.026],
            ],
            { ...enamel(hue), glow: k.on ? 0.5 : 0 },
          );
          b.ball(0.026, -0.009, 0.006, 0.004, black);
        },
        { spin: turn },
      );
    b.box(0, 0, 1.24, 1.21, 0.45, 0.06, plastic("#17191d"), 0.012);
    b.box(0, 0, 1.232, 1.0, 0.1, 0.008, lit(k, 5));
  },
  holo(b, k) {
    b.drum(0, 0, 0, 0.46, 0.09, steel(k.color), { sides: 34 });
    b.drum(0, 0, 0.09, 0.36, 0.05, black, { top: 0.33, sides: 34 });
    b.lathe(
      0,
      0,
      0.09,
      [
        [0.4, 0],
        [0.41, 0.006],
        [0.4, 0.012],
      ],
      lit(k, 6),
      34,
    );
    b.lathe(
      0,
      0,
      0.14,
      [
        [0.2, 0],
        [0.21, 0.005],
        [0.2, 0.01],
      ],
      lit(k, 5),
      26,
    );
    if (!k.on) return;
    // Two fish, going round each other, drawn in light.
    for (const s of [-1, 1]) {
      const other = s < 0 ? k.glow : k.glow === "#ff3d7f" ? "#35e0ff" : "#ff3d7f";
      const skin = { color: other, gloss: 0.3, clear: 0.5, glow: 2.4 };
      const line = (t: number): V3 => {
        const a = t * 3.1 + (s < 0 ? 0 : Math.PI);
        return [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.62 + t * 0.95];
      };
      const n = 13;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const [x, y, z] = line(t);
        const r = 0.014 + 0.085 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)) ** 1.2;
        b.ball(x, y, z, r, skin, 1.1);
      }
      const [tx, ty, tz] = line(0);
      for (const a of [-0.7, 0, 0.7])
        b.leaf([tx, ty, tz], [Math.sin(a) + s * 0.4, -s * 0.8, -1], 0.36, 0.13, -0.3, {
          ...skin,
          clear: 0.4,
        });
      const [fx, fy, fz] = line(0.62);
      for (const w of [-1, 1])
        b.leaf([fx, fy, fz], [fx * 3 * w, fy * 3 * w, -0.4], 0.24, 0.11, 0.3, {
          ...skin,
          clear: 0.4,
        });
      const [hx, hy, hz] = line(0.97);
      b.ball(hx * 1.16, hy * 1.16, hz + 0.02, 0.014, { color: "#ffffff", glow: 7 });
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 0.1 + some(i) * 0.3;
      b.ball(Math.cos(a) * r, Math.sin(a) * r, 0.25 + some(i + 4) * 1.6, 0.006, lit(k, 5));
    }
  },
  rug_plain: rug("plain"),
  rug_persian: rug("persian"),
  rug_round: rug("round"),
  poster_band: pinned,
  poster_film: pinned,
  poster_city: pinned,
  poster_corp: pinned,
  flag: pinned,
  print(b, k) {
    const [w, , h] = k.good.size;
    for (const s of [-1, 1]) {
      b.box(s * (w / 2 - 0.018), 0, -h / 2, 0.036, 0.045, h, wood(k.color, "woodZ"), 0.006);
      b.box(0, 0, s < 0 ? -h / 2 : h / 2 - 0.036, w, 0.045, 0.036, wood(k.color), 0.006);
    }
    picture(b, k, 0.03, 0.005);
    b.box(0, -0.006, -h / 2 + 0.03, w - 0.07, 0.002, h - 0.06, glass("#dfeaf0", 0.07), 0.0005);
  },
  katana(b, k) {
    for (const s of [-1, 1]) {
      b.box(s * 0.36, 0.03, -0.14, 0.03, 0.05, 0.28, wood("#3a2a20", "woodZ"));
      for (const z of [-0.1, 0.05]) b.box(s * 0.36, -0.01, z, 0.03, 0.09, 0.022, wood("#3a2a20"));
    }
    const arc = (x0: number, x1: number, z: number, bow: number, y = -0.028): V3[] =>
      Array.from({ length: 9 }, (_, i) => {
        const t = i / 8,
          x = x0 + (x1 - x0) * t;
        return [x, y, z + bow * (1 - (2 * t - 1) ** 2)];
      });
    // The scabbard above, and the blade under it.
    b.tube(arc(-0.56, 0.24, 0.085, 0.03), 0.017, enamel(k.color));
    b.drum(0.26, -0.028, 0.068, 0.03, 0.034, steel("#c9a24a"), { sides: 14 });
    b.tube(arc(0.28, 0.56, 0.085, 0.006), 0.016, cloth(shaded(k.color, 1.2)));
    b.tube(
      arc(-0.54, 0.3, -0.066, 0.034),
      0.009,
      { color: "#e4ebf0", gloss: 0.95, metal: 1 },
      { sides: 4 },
    );
    b.at(0.3, -0.028, -0.066, () => b.drum(0, 0, 0, 0.034, 0.01, steel("#c9a24a"), { sides: 14 }), {
      roll: 90,
    });
    b.tube(arc(0.31, 0.56, -0.066, 0.006), 0.015, cloth("#e2d8c4"));
    b.tube(
      curve(
        [
          [0.2, -0.045, 0.09],
          [0.16, -0.05, 0.0],
          [0.22, -0.05, -0.1],
          [0.18, -0.05, -0.17],
        ],
        false,
        5,
      ),
      0.006,
      cloth("#b3262e"),
      { sides: 5 },
    );
  },
  mirror(b, k) {
    b.box(0, 0.01, -0.65, 0.6, 0.035, 1.3, steel(k.color), 0.012);
    b.box(0, -0.01, -0.6, 0.52, 0.006, 1.2, { color: "#c4d2da", gloss: 1, metal: 1 }, 0.002);
  },
  clock(b, k) {
    b.at(
      0,
      0.03,
      0,
      () => {
        b.drum(0, 0, 0, 0.245, 0.06, enamel(k.color), { sides: 34, soft: 0.02 });
        b.drum(
          0,
          0,
          0.056,
          0.212,
          0.008,
          { color: "#f4efe0", gloss: 0.5, glow: 0.25 },
          { sides: 34 },
        );
        for (let i = 0; i < 12; i++)
          b.at(
            0,
            0,
            0.064,
            () => b.box(0, 0.178, 0, i % 3 ? 0.008 : 0.016, 0.036, 0.002, black, 0.001),
            { spin: i * 30 },
          );
        b.at(0, 0, 0.067, () => b.box(0, 0.05, 0, 0.014, 0.12, 0.003, black, 0.001), {
          spin: -118,
        });
        b.at(0, 0, 0.071, () => b.box(0, 0.075, 0, 0.01, 0.17, 0.003, black, 0.001), { spin: 24 });
        b.at(0, 0, 0.075, () => b.box(0, 0.07, 0, 0.004, 0.2, 0.002, enamel("#c8452f"), 0.0005), {
          spin: 200,
        });
        b.drum(0, 0, 0.066, 0.014, 0.014, black, { sides: 12 });
      },
      { tip: 90 },
    );
  },
  plant_small(b, k) {
    pot(b, 0.085, 0.13, k.color);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        up = 0.6 + (i / 15) * 1.6;
      b.leaf([0, 0, 0.11], [Math.cos(a), Math.sin(a), up], 0.16 + some(i) * 0.1, 0.06, 1.1, {
        ...matt(LEAF[i % 4]!),
        gloss: 0.42,
      });
    }
  },
  plant_big(b, k) {
    pot(b, 0.21, 0.36, k.color);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7;
      b.tube(
        curve(
          [
            [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.3],
            [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.6],
            [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.82 + i * 0.09],
          ],
          false,
          5,
        ),
        0.013,
        matt("#5a4a30"),
        { sides: 6 },
      );
    }
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4,
        t = i / 34;
      const z = 0.5 + t * 0.72;
      b.leaf(
        [Math.cos(a) * 0.09, Math.sin(a) * 0.09, z],
        [Math.cos(a), Math.sin(a), 0.5 + t * 1.6],
        0.36 + some(i) * 0.16 - t * 0.08,
        0.17 - t * 0.05,
        1.5 - t * 0.6,
        { ...matt(LEAF[(i * 7) % 4]!), gloss: 0.5 },
      );
    }
  },
  bonsai(b, k) {
    b.box(0, 0, 0.012, 0.38, 0.2, 0.07, enamel(k.color), 0.012);
    for (const s of [-1, 1]) b.box(s * 0.13, 0, 0, 0.05, 0.16, 0.014, enamel(shaded(k.color, 0.8)));
    b.cushion(0, 0, 0.066, 0.34, 0.16, 0.035, matt("#4a5a32"), 3);
    const bark = matt("#5a4030");
    b.tube(
      curve(
        [
          [-0.02, 0, 0.08],
          [0.05, 0, 0.14],
          [0, 0.01, 0.2],
          [0.05, 0, 0.27],
        ],
        false,
        6,
      ),
      0.017,
      bark,
    );
    b.tube(
      curve(
        [
          [0.02, 0, 0.17],
          [-0.08, 0, 0.21],
          [-0.13, 0, 0.23],
        ],
        false,
        5,
      ),
      0.009,
      bark,
    );
    b.tube(
      curve(
        [
          [0.03, 0, 0.21],
          [0.11, 0, 0.24],
          [0.15, 0, 0.25],
        ],
        false,
        5,
      ),
      0.008,
      bark,
    );
    for (const [x, z, r] of [
      [0.05, 0.32, 0.085],
      [-0.13, 0.25, 0.068],
      [0.15, 0.275, 0.056],
      [-0.02, 0.35, 0.05],
    ] as const)
      for (let i = 0; i < 6; i++)
        b.ball(
          x + Math.cos(i * 1.05) * r * 0.55,
          Math.sin(i * 1.05) * r * 0.42,
          z + some(i + x * 9) * 0.02,
          r * 0.55,
          { ...matt(LEAF[(i + 1) % 4]!), pattern: "leather" },
          0.62,
        );
  },
  books(b, k) {
    const n = 6;
    let z = 0;
    for (let i = 0; i < n; i++) {
      const h = 0.022 + some(i + 2) * 0.022;
      b.at(
        0,
        0,
        z,
        () => {
          b.box(
            0,
            0,
            0,
            0.2,
            0.15,
            h,
            matt([k.color, "#d8d2c4", "#3a4668", "#8a6a3c", "#23272f", "#7a2f2a"][i]!),
            0.003,
          );
          b.box(0.004, -0.004, 0.003, 0.196, 0.148, h - 0.006, matt("#e6dcc4"), 0.001);
        },
        { spin: (some(i * 3) - 0.5) * 34 },
      );
      z += h;
    }
  },
  bottles(b, k) {
    const list: [number, number, string, number][] = [
      [-0.17, 0.03, k.color, 0.27],
      [-0.07, -0.04, "#6b4528", 0.24],
      [0.02, 0.05, k.color, 0.3],
      [0.1, -0.03, "#d8d2c4", 0.22],
      [0.18, 0.04, "#2f5a68", 0.26],
    ];
    for (const [x, y, color, h] of list) {
      b.lathe(
        x,
        y,
        0,
        [
          [0, 0],
          [0.033, 0],
          [0.036, 0.008],
          [0.036, h * 0.55],
          [0.014, h * 0.74],
          [0.013, h * 0.96],
          [0.016, h * 0.965],
          [0.016, h],
        ],
        glass(color, 0.82),
        16,
      );
      b.lathe(
        x,
        y,
        h * 0.16,
        [
          [0.0364, 0],
          [0.0372, 0.002],
          [0.0372, h * 0.26],
          [0.0364, h * 0.265],
        ],
        matt("#e2d8c4"),
        16,
      );
    }
  },
  arm(b, k) {
    b.drum(0, 0, 0, 0.1, 0.02, black);
    b.tube(
      [
        [0, 0.03, 0.02],
        [0, 0.03, 0.16],
      ],
      0.01,
      chrome,
    );
    const m: ReturnType<typeof steel> = { color: k.color, gloss: 0.85, metal: 1 };
    b.at(
      0,
      0.03,
      0.12,
      () => {
        b.lathe(
          0,
          0,
          0,
          [
            [0, 0],
            [0.05, 0.005],
            [0.055, 0.05],
            [0.042, 0.15],
            [0.03, 0.22],
          ],
          m,
          16,
        );
        for (const s of [-1, 1])
          b.tube(
            curve(
              [
                [s * 0.045, -0.02, 0.02],
                [s * 0.05, -0.022, 0.1],
                [s * 0.028, -0.016, 0.21],
              ],
              false,
              5,
            ),
            0.006,
            black,
            { sides: 5 },
          );
        b.tube(
          curve(
            [
              [0, -0.054, 0.03],
              [0, -0.05, 0.13],
              [0, -0.032, 0.2],
            ],
            false,
            5,
          ),
          0.004,
          lit(k, 5),
          { sides: 5 },
        );
        b.ball(0, 0, 0.235, 0.028, black);
        b.at(0, 0, 0.24, () => {
          b.box(0, 0, 0.01, 0.085, 0.032, 0.09, m, 0.012);
          [-0.033, -0.011, 0.011, 0.033].forEach((x, i) => {
            const bend = [0.5, 0.2, 0.12, 0.35][i]!;
            let [y, z] = [0, 0.1];
            for (let j = 0; j < 3; j++) {
              const a = bend * (j + 0.6);
              const [ny, nz] = [y - Math.sin(a) * 0.032, z + Math.cos(a) * 0.032];
              b.tube(
                [
                  [x, y, z],
                  [x, ny, nz],
                ],
                0.0085,
                m,
                { sides: 7 },
              );
              b.ball(x, ny, nz, 0.0095, black);
              [y, z] = [ny, nz];
            }
          });
          b.tube(
            [
              [0.045, 0, 0.03],
              [0.075, -0.02, 0.075],
            ],
            0.0095,
            m,
            { sides: 7 },
          );
          b.tube(
            [
              [0.075, -0.02, 0.075],
              [0.07, -0.035, 0.105],
            ],
            0.0085,
            m,
            { sides: 7 },
          );
        });
      },
      { tip: -6 },
    );
  },
};
