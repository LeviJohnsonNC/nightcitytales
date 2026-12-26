/** What came off a ride at Playland, and what came off a car. */
import type { Builder } from "../build";
import type { V3 } from "../view";
import { LEAF } from "./having";
import {
  black,
  chrome,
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
  type Make,
} from "./kit";

const GOLD = steel("#d8b04a", 0.8);
const TWICE = [-1, 1] as const;
/** Flat on something that faces the front: across, up, and how thick. */
const facing = (b: Builder, x: number, y: number, z: number, make: () => void, spin = 0) =>
  b.at(x, y, z, make, { tip: 90, spin });
const wheel = (b: Builder, r: number, wide: number) => {
  b.lathe(
    0,
    0,
    0,
    [
      [r * 0.6, 0],
      [r * 0.92, 0],
      [r, wide * 0.22],
      [r, wide * 0.78],
      [r * 0.92, wide],
      [r * 0.6, wide],
    ],
    rubber,
    28,
  );
  b.drum(0, 0, wide * 0.18, r * 0.62, wide * 0.64, steel("#7d858d"), { sides: 22 });
  b.drum(0, 0, wide * 0.1, r * 0.16, wide * 0.8, chrome, { sides: 14 });
};
/** A soft toy, about so big, in whatever color. */
const toy = (b: Builder, r: number, n: number) => {
  const c = cloth(["#e85a8a", "#4ab0d8", "#f0c040", "#7ac46a", "#a06ad8", "#f08a3a"][n % 6]!);
  b.ball(0, 0, r, r, c);
  b.ball(0, -r * 0.2, r * 2.2, r * 0.75, c);
  for (const s of TWICE) {
    b.ball(s * r * 0.5, -r * 0.1, r * 2.85, r * 0.3, c);
    b.ball(s * r * 0.26, -r * 0.88, r * 2.35, r * 0.11, black);
  }
};

export const ROLLING: Record<string, Make> = {
  teddy(b, k) {
    const fur = cloth(k.color);
    const pale = cloth(mixed(k.color, "#f4e8d2", 0.55));
    b.cushion(0, 0.16, 0, 0.66, 0.56, 0.72, fur, 2.3);
    b.cushion(0, -0.06, 0.12, 0.42, 0.2, 0.46, pale, 2.2);
    for (const s of TWICE) {
      b.at(
        s * 0.27,
        -0.18,
        0,
        () => {
          b.cushion(0, 0, 0, 0.29, 0.62, 0.27, fur, 2.3);
          b.cushion(0, -0.27, -0.0, 0.25, 0.13, 0.31, fur, 2.3);
          b.cushion(0, -0.335, 0.05, 0.17, 0.03, 0.2, pale, 2.2);
        },
        { spin: s * 16 },
      );
      b.at(s * 0.33, 0.06, 0.55, () => b.cushion(0, 0, -0.42, 0.22, 0.24, 0.48, fur, 2.3), {
        roll: s * -28,
        tip: -24,
      });
      b.ball(s * 0.2, 0.17, 1.12, 0.105, fur);
      b.ball(s * 0.2, 0.09, 1.12, 0.068, pale);
      b.ball(s * 0.095, -0.075, 0.99, 0.024, { color: "#140e0a", gloss: 0.95 });
    }
    b.ball(0, 0.13, 0.93, 0.255, fur, 0.95);
    b.cushion(0, -0.09, 0.79, 0.23, 0.16, 0.17, pale, 2.2);
    b.cushion(0, -0.17, 0.89, 0.07, 0.04, 0.045, { color: "#140e0a", gloss: 0.8 }, 2.2);
    b.tube(
      curve([
        [-0.05, -0.165, 0.845],
        [0, -0.172, 0.828],
        [0.05, -0.165, 0.845],
      ]),
      0.005,
      black,
      { sides: 4 },
    );
    // Somebody has mended him.
    b.at(
      -0.24,
      -0.06,
      0.5,
      () => {
        b.box(0, 0, 0, 0.13, 0.02, 0.12, cloth("#c8452f"), 0.006);
        for (let i = 0; i < 4; i++)
          b.box(-0.05 + i * 0.033, -0.013, 0.112, 0.004, 0.004, 0.022, matt("#f0e8d2"));
      },
      { spin: -34, roll: 8 },
    );
    for (const s of TWICE)
      b.at(
        0,
        -0.04,
        0.745,
        () => b.cushion(s * 0.085, 0, 0, 0.15, 0.06, 0.1, cloth("#c8452f"), 2.4),
        { roll: s * 9 },
      );
    b.ball(0, -0.07, 0.79, 0.032, cloth("#a8323a"));
  },
  funhouse(b, k) {
    const frame = enamel(k.color);
    // Glass that goes in and out as it goes up.
    const n = 26;
    for (let i = 0; i < n; i++) {
      const [z0, z1] = [-0.78 + (i / n) * 1.56, -0.78 + ((i + 1) / n) * 1.56];
      const deep = (z: number) => -0.005 + Math.sin(z * 7.2) * 0.022;
      const half = (z: number) => 0.32 + Math.sin(((z + 0.82) / 0.205) * 1.57) * 0.022;
      b.card(
        [
          [-half(z0), deep(z0), z0],
          [half(z0), deep(z0), z0],
          [half(z1), deep(z1), z1],
          [-half(z1), deep(z1), z1],
        ],
        {
          color: mixed("#6f8494", "#eef8fb", 0.5 + Math.sin(z0 * 7.2) * 0.5),
          gloss: 0.98,
          metal: 0.7,
        },
      );
    }
    b.box(0, 0.032, -0.82, 0.68, 0.01, 1.64, black);
    const edge = (side: number) =>
      curve(
        Array.from({ length: 9 }, (_, i): V3 => [
          side * (0.325 + Math.sin(i * 1.57) * 0.022),
          0,
          -0.82 + i * 0.205,
        ]),
        false,
        4,
      );
    for (const s of TWICE) {
      b.tube(edge(s), 0.032, frame);
      for (let i = 0; i < 9; i++)
        b.ball(s * (0.325 + Math.sin(i * 1.57) * 0.022), -0.034, -0.82 + i * 0.205, 0.018, GOLD);
    }
    b.tube(
      curve([
        [-0.325, 0, 0.8],
        [-0.17, 0, 0.84],
        [0, 0, 0.8],
        [0.17, 0, 0.84],
        [0.325, 0, 0.8],
      ]),
      0.034,
      frame,
    );
    b.tube(
      [
        [-0.33, 0, -0.82],
        [0.33, 0, -0.82],
      ],
      0.034,
      frame,
    );
    b.ball(0, -0.025, 0.81, 0.04, GOLD);
  },
  popcorn(b, k) {
    const c = enamel(k.color);
    b.box(0, 0, 0.3, 0.66, 0.42, 0.44, c, 0.02);
    for (let i = 0; i < 5; i++)
      b.box(-0.24 + i * 0.12, -0.213, 0.33, 0.05, 0.006, 0.38, enamel("#f0e8d2"));
    b.box(0, 0, 0.74, 0.72, 0.48, 0.04, GOLD, 0.01);
    for (const sx of TWICE)
      for (const sy of TWICE) b.box(sx * 0.32, sy * 0.2, 0.78, 0.026, 0.026, 0.66, GOLD);
    for (const s of TWICE) {
      b.box(0, s * 0.2, 0.78, 0.62, 0.006, 0.64, glass("#dfeef0", 0.12), 0.001);
      b.box(s * 0.32, 0, 0.78, 0.006, 0.38, 0.64, glass("#dfeef0", 0.12), 0.001);
    }
    const corn = { color: "#f6e3a4", gloss: 0.3, glow: k.on ? 0.35 : 0 };
    b.cushion(0.04, 0, 0.74, 0.52, 0.34, 0.24, corn, 2.4);
    for (let i = 0; i < 60; i++) {
      const [x, y] = [(some(i) - 0.5) * 0.54, (some(i + 70) - 0.5) * 0.33];
      const z = 0.84 + 0.13 * (1 - (x / 0.34) ** 2 - (y / 0.24) ** 2);
      b.ball(x + 0.02, y, Math.max(0.8, z), 0.016 + some(i + 4) * 0.008, corn);
    }
    b.lathe(
      -0.04,
      0.02,
      1.16,
      [
        [0.06, 0],
        [0.1, 0.02],
        [0.105, 0.11],
        [0.08, 0.12],
        [0, 0.125],
      ],
      steel("#b8bec6"),
      20,
    );
    b.tube(
      [
        [-0.04, 0.02, 1.28],
        [-0.04, 0.02, 1.42],
      ],
      0.01,
      chrome,
    );
    for (let i = 0; i < 9; i++)
      b.ball(
        -0.02 + (some(i) - 0.5) * 0.2,
        (some(i + 5) - 0.5) * 0.2,
        1.0 + some(i + 2) * 0.16,
        0.014,
        corn,
      );
    b.box(0, 0, 1.4, 0.64, 0.4, 0.02, lit(k, 2.6));
    b.box(0, 0, 1.42, 0.74, 0.49, 0.05, c, 0.014);
    // A little striped roof.
    const up: V3 = [0, 0, 1.68];
    const eave = (t: number): V3 => {
      const [x, y] = [0.36, 0.235];
      const u = (t % 1) * 2 - 1;
      const side = Math.floor(t) % 4;
      if (side === 0) return [u * x, -y, 1.47];
      if (side === 1) return [x, u * y, 1.47];
      return side === 2 ? [-u * x, y, 1.47] : [-x, -u * y, 1.47];
    };
    for (let i = 0; i < 24; i++)
      b.card([eave(i / 6), eave((i + 1) / 6), up, up], i % 2 ? c : enamel("#f0e8d2"));
    b.ball(0, 0, 1.69, 0.036, GOLD);
    for (let i = 0; i < 6; i++) b.ball(-0.3 + i * 0.12, -0.248, 1.445, 0.017, lit(k, 5));
    for (const s of TWICE) {
      b.at(
        s * 0.345,
        0.03,
        0.27,
        () =>
          b.at(0, 0, 0, () => {
            b.lathe(
              0,
              0,
              -0.012,
              [
                [0.235, 0],
                [0.265, 0],
                [0.265, 0.024],
                [0.235, 0.024],
                [0.235, 0],
              ],
              c,
              30,
            );
            for (let i = 0; i < 6; i++)
              b.at(0, 0, 0, () => b.box(0, 0, -0.006, 0.48, 0.014, 0.012, c), { spin: i * 30 });
            b.drum(0, 0, -0.02, 0.04, 0.04, GOLD, { sides: 14 });
          }),
        { roll: 90 },
      );
    }
    b.tube(
      curve([
        [-0.28, -0.21, 0.7],
        [-0.28, -0.25, 0.5],
        [-0.28, -0.22, 0.0],
      ]),
      0.012,
      GOLD,
    );
    for (let i = 0; i < 4; i++)
      b.lathe(
        0.18 + (i % 2) * 0.09,
        -0.16,
        0.78 + i * 0.0,
        [
          [0.026, 0],
          [0.036, 0.09],
        ],
        enamel(i % 2 ? "#c8452f" : "#f0e8d2"),
        12,
      );
  },
  marquee(b, k) {
    // Tail, then a head that turns down and points into the room.
    const line: [number, number][] = [
      [-0.72, 0.12],
      [0.18, 0.12],
      [0.18, 0.42],
      [0.72, -0.02],
      [0.18, -0.44],
      [0.18, -0.16],
      [-0.72, -0.16],
    ];
    b.box(-0.27, 0.02, -0.15, 0.88, 0.06, 0.26, enamel(k.color), 0.006);
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12;
      const x = 0.18 + t * 0.52;
      b.box(x, 0.02, -0.02 - 0.41 * (1 - t), 0.0445, 0.06, 0.82 * (1 - t), enamel(k.color), 0.002);
    }
    const edge = line.map(([x, z]): V3 => [x, -0.01, z]);
    for (let i = 0; i < edge.length; i++)
      b.tube([edge[i]!, edge[(i + 1) % edge.length]!], 0.022, GOLD, { sides: 6 });
    // A bulb every hand's width, right round it.
    for (let i = 0; i < line.length; i++) {
      const [[x0, z0], [x1, z1]] = [line[i]!, line[(i + 1) % line.length]!];
      const far = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.round(far / 0.115));
      for (let j = 0; j < n; j++) {
        const t = j / n;
        const [cx, cz] = [
          x0 + (x1 - x0) * t + ((z1 - z0) / far) * 0.055,
          z0 + (z1 - z0) * t - ((x1 - x0) / far) * 0.055,
        ];
        b.ball(cx, -0.03, cz, 0.024, lit(k, 5));
      }
    }
    for (let i = 0; i < 5; i++)
      b.ball(-0.56 + i * 0.2, -0.03, -0.02, 0.03, lit({ glow: "#fff0d8", on: k.on }, 5));
  },
  claw(b, k) {
    const c = enamel(k.color);
    b.box(0, 0, 0.03, 0.72, 0.7, 0.72, c, 0.02);
    b.box(0, 0, 0, 0.66, 0.64, 0.04, black);
    b.box(-0.16, -0.355, 0.14, 0.28, 0.012, 0.26, black, 0.01);
    b.box(-0.16, -0.362, 0.17, 0.22, 0.01, 0.2, glass("#30343a", 0.75));
    b.box(0.2, -0.355, 0.2, 0.12, 0.012, 0.2, steel("#7d858d"), 0.006);
    b.box(0.2, -0.364, 0.3, 0.02, 0.01, 0.05, lit({ glow: "#5dff9b", on: k.on }, 3));
    b.box(0, -0.36, 0.72, 0.7, 0.09, 0.05, plastic("#23272f"), 0.012);
    b.tube(
      [
        [-0.12, -0.37, 0.77],
        [-0.12, -0.37, 0.85],
      ],
      0.008,
      chrome,
    );
    b.ball(-0.12, -0.37, 0.865, 0.024, enamel("#c8452f"));
    b.drum(0.1, -0.37, 0.77, 0.026, 0.02, lit({ glow: "#ffb02e", on: k.on }, 3), { sides: 16 });
    for (const sx of TWICE)
      for (const sy of TWICE) b.box(sx * 0.335, sy * 0.325, 0.75, 0.04, 0.04, 0.84, c, 0.008);
    for (const s of TWICE) {
      b.box(0, s * 0.335, 0.76, 0.64, 0.006, 0.82, glass("#dcecf0", 0.1), 0.001);
      b.box(s * 0.345, 0, 0.76, 0.006, 0.62, 0.82, glass("#dcecf0", 0.1), 0.001);
      b.box(s * 0.335, -0.35, 0.78, 0.014, 0.012, 0.78, lit(k, 4));
    }
    for (let i = 0; i < 15; i++)
      b.at(
        (some(i) - 0.5) * 0.46,
        (some(i + 21) - 0.5) * 0.44,
        0.76 + (i > 9 ? 0.1 : 0) + some(i + 3) * 0.03,
        () => toy(b, 0.05 + some(i + 8) * 0.018, i),
        { spin: some(i + 5) * 360 - 180, tip: some(i + 6) * 80 - 40 },
      );
    b.box(0, 0.02, 1.53, 0.6, 0.03, 0.025, chrome);
    b.box(0.04, 0.02, 1.49, 0.09, 0.09, 0.05, steel("#7d858d"));
    b.tube(
      [
        [0.04, 0.02, 1.49],
        [0.04, 0.02, 1.3],
      ],
      0.005,
      chrome,
      { sides: 5 },
    );
    b.drum(0.04, 0.02, 1.25, 0.035, 0.06, chrome, { sides: 14 });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      b.tube(
        [
          [0.04 + cx * 0.03, 0.02 + cy * 0.03, 1.27],
          [0.04 + cx * 0.1, 0.02 + cy * 0.1, 1.22],
          [0.04 + cx * 0.055, 0.02 + cy * 0.055, 1.12],
        ],
        0.007,
        chrome,
        { sides: 6 },
      );
    }
    b.box(0, 0, 1.59, 0.74, 0.72, 0.28, c, 0.03);
    b.box(
      0,
      -0.365,
      1.63,
      0.6,
      0.012,
      0.2,
      lit({ glow: mixed(k.glow, "#ffffff", 0.2), on: k.on }, 1.7),
      0.01,
    );
    for (let i = 0; i < 5; i++)
      facing(b, -0.22 + i * 0.11, -0.372, 1.73, () =>
        b.drum(
          0,
          0,
          0,
          i % 2 ? 0.028 : 0.04,
          0.01,
          enamel(["#f0c040", "#4ab0d8", "#e85a8a"][i % 3]!),
          { sides: 5 },
        ),
      );
    b.box(0, 0, 1.575, 0.62, 0.62, 0.014, lit({ glow: "#fff0d8", on: k.on }, 3));
  },
  fortune(b, k) {
    const c = wood(k.color, "woodZ");
    b.box(0, 0, 0, 0.72, 0.7, 0.1, wood(shaded(k.color, 0.7)), 0.014);
    b.box(0, 0, 0.1, 0.66, 0.64, 0.82, c, 0.012);
    b.box(0, -0.325, 0.2, 0.44, 0.012, 0.56, wood(shaded(k.color, 1.25), "woodZ"), 0.02);
    b.box(0.02, -0.335, 0.62, 0.05, 0.01, 0.09, GOLD, 0.006);
    b.box(0, 0, 0.92, 0.72, 0.7, 0.05, GOLD, 0.012);
    for (const sx of TWICE)
      for (const sy of TWICE)
        b.lathe(
          sx * 0.31,
          sy * 0.3,
          0.97,
          [
            [0.028, 0],
            [0.018, 0.06],
            [0.026, 0.3],
            [0.016, 0.6],
            [0.028, 0.74],
          ],
          GOLD,
          12,
        );
    b.box(0, -0.3, 0.97, 0.6, 0.005, 0.74, glass("#dcecf0", 0.1), 0.001);
    for (const s of TWICE)
      b.box(s * 0.31, 0, 0.97, 0.005, 0.58, 0.74, glass("#dcecf0", 0.1), 0.001);
    b.box(0, 0.29, 0.97, 0.62, 0.02, 0.74, cloth("#4a1f5a"));
    for (let i = 0; i < 7; i++)
      b.tube(
        [
          [-0.27 + i * 0.09, 0.265, 0.97],
          [-0.27 + i * 0.09, 0.265, 1.7],
        ],
        0.024,
        cloth(i % 2 ? "#5a2670" : "#431a54"),
        { sides: 6 },
      );
    // Madame herself, from the waist.
    const skin = { color: "#c99a76", gloss: 0.5 };
    b.cushion(0, 0.1, 0.94, 0.36, 0.2, 0.3, cloth("#8a2f4a"), 2.6);
    b.cushion(0, 0.09, 1.16, 0.3, 0.17, 0.09, cloth("#2f8f86"), 2.4);
    b.tube(
      [
        [0, 0.1, 1.2],
        [0, 0.1, 1.3],
      ],
      0.034,
      skin,
    );
    b.ball(0, 0.09, 1.36, 0.085, skin, 1.2);
    b.cushion(0, 0.115, 1.35, 0.2, 0.18, 0.15, cloth("#c8452f"), 2.2);
    b.box(0, 0.02, 1.41, 0.13, 0.02, 0.018, GOLD, 0.006);
    for (let i = 0; i < 5; i++) b.ball(-0.05 + i * 0.025, 0.005, 1.4, 0.009, GOLD);
    for (const s of TWICE) {
      b.ball(s * 0.032, 0.012, 1.37, 0.012, lit(k, 2.4));
      b.tube(
        curve([
          [s * 0.09, 0.09, 1.34],
          [s * 0.115, 0.09, 1.31],
          [s * 0.09, 0.08, 1.285],
        ]),
        0.005,
        GOLD,
        { sides: 5, shut: true },
      );
      b.tube(
        curve([
          [s * 0.15, 0.08, 1.18],
          [s * 0.22, -0.02, 1.08],
          [s * 0.11, -0.13, 1.06],
        ]),
        0.034,
        cloth("#8a2f4a"),
      );
      b.cushion(s * 0.09, -0.155, 1.04, 0.05, 0.08, 0.03, skin, 2.4);
    }
    b.box(0, 0.008, 1.323, 0.036, 0.012, 0.01, enamel("#b3262e"), 0.004);
    b.drum(0, -0.13, 0.97, 0.05, 0.03, GOLD, { sides: 18 });
    b.ball(0, -0.13, 1.07, 0.075, { ...lit(k, 1.6), clear: 0.75 });
    for (let i = 0; i < 4; i++)
      b.at(
        -0.2 + i * 0.05,
        -0.24,
        0.972,
        () => b.box(0, 0, 0, 0.05, 0.08, 0.002, matt(i % 2 ? "#efe6d2" : "#e0a32e")),
        { spin: -20 + i * 14 },
      );
    b.box(0, 0, 1.71, 0.74, 0.72, 0.05, GOLD, 0.012);
    b.box(0, 0, 1.76, 0.68, 0.66, 0.2, c, 0.014);
    b.box(0, -0.335, 1.785, 0.56, 0.012, 0.15, lit(k, 1.3), 0.02);
    // An eye, and a few stars.
    facing(b, 0, -0.344, 1.86, () => {
      b.cushion(0, 0, 0, 0.17, 0.08, 0.012, enamel("#f0e8d2"), 2);
      b.drum(0, 0, 0.008, 0.028, 0.01, black, { sides: 16 });
      for (const s of TWICE) b.drum(s * 0.18, 0, 0, 0.03, 0.01, GOLD, { sides: 5 });
    });
    b.lathe(
      0,
      0,
      1.96,
      [
        [0.36, 0],
        [0.24, 0.03],
        [0.08, 0.05],
        [0, 0.055],
      ],
      c,
      24,
    );
  },
  horse(b, k) {
    const coat = enamel(k.color);
    const mane = { color: mixed(k.second, "#f4e8d2", 0.25), gloss: 0.5 };
    const tack = enamel(k.second);
    b.box(0, 0, 0, 0.48, 1.3, 0.06, wood("#7a2f2a", "woodY"), 0.02);
    b.tube(
      [
        [0, -0.12, 0.06],
        [0, -0.12, 2.08],
      ],
      0.02,
      GOLD,
      { sides: 10 },
    );
    for (let i = 0; i < 22; i++) {
      const a = i * 0.95;
      const z = 0.2 + i * 0.085;
      if (z < 0.68 || z > 1.04)
        b.tube(
          [
            [Math.cos(a) * 0.022, -0.12 + Math.sin(a) * 0.022, z],
            [Math.cos(a + 0.95) * 0.022, -0.12 + Math.sin(a + 0.95) * 0.022, z + 0.085],
          ],
          0.007,
          GOLD,
          { sides: 5 },
        );
    }
    b.ball(0, -0.12, 2.07, 0.03, GOLD);
    // A body, a neck, a head thrown up.
    b.cushion(0, 0.02, 0.66, 0.31, 0.92, 0.35, coat, 2.4);
    b.cushion(0, 0.36, 0.67, 0.32, 0.36, 0.36, coat, 2.2);
    b.cushion(0, -0.34, 0.66, 0.29, 0.34, 0.38, coat, 2.2);
    b.at(
      0,
      -0.4,
      0.92,
      () =>
        b.lathe(
          0,
          0,
          -0.08,
          [
            [0.12, 0],
            [0.13, 0.1],
            [0.1, 0.3],
            [0.08, 0.46],
            [0, 0.5],
          ],
          coat,
          18,
        ),
      { tip: 26 },
    );
    b.at(
      0,
      -0.62,
      1.34,
      () => {
        b.cushion(0, -0.02, -0.08, 0.135, 0.19, 0.18, coat, 2.4);
        b.cushion(0, -0.16, -0.09, 0.095, 0.24, 0.12, coat, 2.6);
        b.cushion(
          0,
          -0.27,
          -0.09,
          0.09,
          0.05,
          0.09,
          { color: mixed(k.color, "#c98f8a", 0.5), gloss: 0.5 },
          2.4,
        );
        for (const s of TWICE) {
          b.ball(s * 0.062, -0.07, 0.045, 0.016, { color: "#120c08", gloss: 0.95 });
          b.at(
            s * 0.04,
            0.04,
            0.08,
            () =>
              b.lathe(
                0,
                0,
                0,
                [
                  [0.024, 0],
                  [0.026, 0.03],
                  [0, 0.09],
                ],
                coat,
                8,
              ),
            { roll: s * 12 },
          );
          b.ball(s * 0.052, -0.2, 0.0, 0.016, GOLD);
          b.tube(
            curve([
              [s * 0.052, -0.2, 0],
              [s * 0.1, 0.02, -0.12],
              [s * 0.13, 0.13, -0.36],
            ]),
            0.007,
            tack,
            { sides: 5 },
          );
        }
        b.tube(
          [
            [-0.052, -0.2, 0.02],
            [0, -0.2, 0.05],
            [0.052, -0.2, 0.02],
          ],
          0.009,
          tack,
          { sides: 5 },
        );
        b.tube(
          [
            [-0.07, 0.0, 0.0],
            [0, -0.03, 0.105],
            [0.07, 0.0, 0.0],
          ],
          0.009,
          tack,
          { sides: 5 },
        );
      },
      { tip: 34 },
    );
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      b.tube(
        curve([
          [0, -0.52 + t * 0.26, 1.44 - t * 0.42],
          [0.045, -0.44 + t * 0.27, 1.42 - t * 0.43],
          [0.085 + some(i) * 0.03, -0.42 + t * 0.3, 1.29 - t * 0.4],
          [0.1, -0.46 + t * 0.32, 1.2 - t * 0.38],
        ]),
        0.028,
        mane,
        { sides: 6 },
      );
    }
    // Legs in the middle of a leap.
    const leg = (x: number, points: V3[]) => {
      const line = curve(
        points.map(([, y, z]): V3 => [x, y, z]),
        false,
        4,
      );
      b.tube(line.slice(0, 7), 0.052, coat);
      b.tube(line.slice(5), 0.034, coat);
      const foot = points[points.length - 1]!;
      b.drum(x, foot[1], foot[2] - 0.05, 0.05, 0.07, GOLD, { top: 0.036, sides: 12 });
    };
    leg(-0.09, [
      [0, -0.4, 0.76],
      [0, -0.58, 0.68],
      [0, -0.52, 0.42],
    ]);
    leg(0.09, [
      [0, -0.38, 0.74],
      [0, -0.5, 0.56],
      [0, -0.38, 0.36],
    ]);
    leg(-0.1, [
      [0, 0.42, 0.78],
      [0, 0.44, 0.52],
      [0, 0.6, 0.26],
    ]);
    leg(0.1, [
      [0, 0.4, 0.78],
      [0, 0.4, 0.5],
      [0, 0.52, 0.2],
    ]);
    b.tube(
      curve([
        [0, 0.53, 0.92],
        [0, 0.66, 0.96],
        [0, 0.71, 0.76],
        [0, 0.66, 0.52],
      ]),
      0.05,
      mane,
    );
    // The saddle, and more gold than any horse needs.
    b.cushion(0, 0.05, 0.93, 0.33, 0.5, 0.1, tack, 3);
    b.cushion(0, 0.05, 0.99, 0.25, 0.37, 0.055, leather("#5a2f1c"), 3);
    b.cushion(0, 0.25, 0.97, 0.24, 0.07, 0.13, tack, 2.6);
    b.tube(
      curve([
        [-0.165, 0.06, 0.96],
        [-0.17, 0.05, 0.8],
        [0, 0.04, 0.655],
        [0.17, 0.05, 0.8],
        [0.165, 0.06, 0.96],
      ]),
      0.016,
      GOLD,
    );
    for (const s of TWICE)
      for (let i = 0; i < 6; i++)
        b.ball(s * 0.162, -0.15 + i * 0.08, 0.93, 0.017, i % 2 ? GOLD : enamel("#35c0e0"));
    for (let i = 0; i < 7; i++) {
      const a = (-60 + i * 20) * (Math.PI / 180);
      b.ball(
        Math.sin(a) * 0.145,
        -0.44 - Math.cos(a) * 0.065,
        0.86 - Math.cos(a) * 0.05,
        0.022,
        i % 2 ? GOLD : tack,
      );
    }
  },
  tires(b, k) {
    for (let i = 0; i < 3; i++)
      b.at((some(i) - 0.5) * 0.05, (some(i + 2) - 0.5) * 0.05, i * 0.19, () => {
        const tint =
          i === 1 ? enamel(k.color) : i === 2 ? enamel(mixed(k.color, "#f0e8d2", 0.55)) : rubber;
        b.lathe(
          0,
          0,
          0,
          [
            [0.2, 0.01],
            [0.32, 0],
            [0.355, 0.05],
            [0.355, 0.14],
            [0.32, 0.19],
            [0.2, 0.18],
          ],
          tint,
          30,
        );
        for (let j = 0; j < 20; j++)
          b.at(
            Math.cos(j * 0.314) * 0.352,
            Math.sin(j * 0.314) * 0.352,
            0.05,
            () => b.box(0, 0, 0, 0.012, 0.05, 0.09, tint, 0.003),
            { spin: j * 18 },
          );
      });
    b.drum(0, 0, 0.5, 0.24, 0.04, matt("#2a1d14"));
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const up = 0.8 + some(i) * 1.6;
      b.leaf(
        [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.53],
        [Math.cos(a) * 0.55, Math.sin(a) * 0.55, up],
        0.42 + some(i + 4) * 0.24,
        0.075,
        0.9,
        matt(LEAF[i % 4]!),
      );
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.9;
      const [x, y, z] = [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.98 + some(i) * 0.16];
      b.tube(
        curve([
          [x * 0.3, y * 0.3, 0.53],
          [x * 0.7, y * 0.7, 0.8],
          [x, y, z],
        ]),
        0.007,
        matt("#3f7a45"),
        { sides: 5 },
      );
      for (let j = 0; j < 7; j++)
        b.leaf(
          [x, y, z],
          [Math.cos(j * 0.9), Math.sin(j * 0.9), 0.4],
          0.07,
          0.04,
          0.6,
          matt("#f08a3a"),
        );
      b.ball(x, y, z + 0.01, 0.018, matt("#f0d040"));
    }
  },
  hood(b, k) {
    const paint = { color: k.color, gloss: 0.94, metal: 0.25 };
    // Wider at the windshield, and with a crown to it.
    const n = 9;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const at = (u: number, v: number): V3 => {
          const half = 0.5 + v * 0.1;
          const x = (u * 2 - 1) * half;
          const crown = (1 - (u * 2 - 1) ** 4) * 0.05 * (0.4 + Math.sin(v * Math.PI) * 0.6);
          return [x, 0.03 - crown, -0.53 + v * 1.06];
        };
        const [u0, u1, v0, v1] = [i / n, (i + 1) / n, j / n, (j + 1) / n];
        b.card([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], paint);
      }
    b.tube(
      [
        [-0.5, 0.03, -0.53],
        [0.5, 0.03, -0.53],
        [0.6, 0.03, 0.53],
        [-0.6, 0.03, 0.53],
      ],
      0.012,
      paint,
      { shut: true, sides: 6 },
    );
    // Flames, licking back from the grille.
    for (const [x, long, wide, bend] of [
      [-0.4, 0.62, 0.1, -0.05],
      [-0.26, 0.84, 0.13, 0.03],
      [-0.1, 0.66, 0.12, -0.03],
      [0.05, 0.92, 0.14, 0.05],
      [0.21, 0.7, 0.12, -0.04],
      [0.36, 0.78, 0.12, 0.05],
    ] as const) {
      for (const [wider, c, y] of [
        [1, k.second, -0.024],
        [0.55, mixed(k.second, "#fff0a0", 0.65), -0.028],
      ] as const) {
        const steps = 8;
        for (let i = 0; i < steps; i++) {
          const w = (t: number) =>
            (wide * wider * (1 - t) ** 0.8 * (1 + Math.sin(t * 9) * 0.18)) / 2;
          const mid = (t: number) => x + Math.sin(t * 5) * bend;
          const high = (t: number) => -0.51 + t * long * (wider === 1 ? 1 : 0.66);
          const [p, q] = [i / steps, (i + 1) / steps];
          b.card(
            [
              [mid(p) - w(p), y, high(p)],
              [mid(p) + w(p), y, high(p)],
              [mid(q) + w(q), y, high(q)],
              [mid(q) - w(q), y, high(q)],
            ],
            enamel(c),
          );
        }
      }
    }
    b.box(0, -0.035, 0.34, 0.34, 0.05, 0.1, paint, 0.02);
    b.box(0, -0.062, 0.36, 0.3, 0.006, 0.06, black);
    b.box(0, -0.03, -0.47, 0.12, 0.016, 0.035, chrome, 0.008);
  },
  toolchest(b, k) {
    const c = enamel(k.color);
    for (const sx of TWICE)
      for (const sy of TWICE) {
        b.at(
          sx * 0.3,
          sy * 0.17,
          0.045,
          () => b.drum(0, 0, -0.016, 0.045, 0.032, rubber, { sides: 14 }),
          { roll: 90 },
        );
        b.box(sx * 0.3, sy * 0.17, 0.07, 0.05, 0.06, 0.03, steel("#6b7480"));
      }
    b.box(0, 0, 0.1, 0.72, 0.45, 0.88, c, 0.014);
    b.box(0, 0, 0.97, 0.74, 0.47, 0.03, matt("#1b1d22"), 0.008);
    let z = 0.13;
    for (const h of [0.24, 0.18, 0.13, 0.09, 0.07, 0.07]) {
      b.box(0, -0.226, z, 0.66, 0.02, h - 0.012, enamel(shaded(k.color, 1.12)), 0.006);
      b.box(0, -0.243, z + h - 0.034, 0.62, 0.016, 0.014, chrome, 0.004);
      z += h;
    }
    b.drum(0.28, -0.226, 0.94, 0.012, 0.02, chrome, { sides: 10 });
    b.tube(
      [
        [-0.36, -0.16, 0.88],
        [-0.4, -0.16, 0.88],
        [-0.4, 0.16, 0.88],
        [-0.36, 0.16, 0.88],
      ],
      0.012,
      chrome,
    );
    b.at(0.17, -0.24, 0.42, () => b.box(0, 0, 0, 0.13, 0.002, 0.07, matt("#e0a32e")), { roll: -9 });
    b.at(-0.2, -0.24, 0.2, () => b.box(0, 0, 0, 0.1, 0.002, 0.1, matt("#d8d2c4")), { roll: 7 });
  },
  traffic(b, k) {
    const c = enamel(k.color);
    b.drum(0, 0, 0, 0.23, 0.05, steel("#5b6470"), { sides: 24 });
    b.tube(
      [
        [0, 0, 0.05],
        [0, 0, 1.12],
      ],
      0.035,
      steel("#7d858d"),
    );
    b.box(0, 0, 1.08, 0.3, 0.22, 0.84, c, 0.03);
    b.box(0, 0.115, 1.05, 0.4, 0.014, 0.9, black, 0.02);
    const which = Math.max(0, k.good.glow!.indexOf(k.glow));
    k.good.glow!.forEach((glow, i) => {
      const z = 1.78 - i * 0.26;
      facing(b, 0, -0.112, z, () => {
        b.drum(0, 0, 0, 0.1, 0.014, black, { sides: 26 });
        b.cushion(0, 0, 0.002, 0.17, 0.17, 0.05, lit({ glow, on: k.on && i === which }, 2.2), 2.2);
      });
      // A hood over each.
      const n = 9;
      for (let j = 0; j < n; j++) {
        const p = (t: number, y: number): V3 => [Math.cos(t) * 0.108, y, z + Math.sin(t) * 0.108];
        const [a, d] = [(j / n) * Math.PI, ((j + 1) / n) * Math.PI];
        b.card([p(d, -0.11), p(d, -0.21), p(a, -0.21), p(a, -0.11)], c);
        b.card([p(a, -0.11), p(a, -0.21), p(d, -0.21), p(d, -0.11)], black);
      }
    });
  },
  backseat(b, k) {
    const hide = leather(k.color);
    const pipe = leather(k.second);
    for (const s of TWICE) {
      b.box(s * 0.62, 0.05, 0, 0.06, 0.7, 0.05, steel("#5b6470"), 0.01);
      for (const y of [-0.24, 0.32]) b.box(s * 0.62, y, 0.04, 0.05, 0.05, 0.12, steel("#5b6470"));
    }
    b.box(0, 0.04, 0.14, 1.66, 0.82, 0.07, steel("#3a3f48"), 0.012);
    for (const s of TWICE) {
      b.cushion(s * 0.42, -0.08, 0.19, 0.84, 0.74, 0.25, hide, 5);
      b.at(s * 0.42, 0.33, 0.34, () => b.cushion(0, 0, 0, 0.84, 0.21, 0.56, hide, 5), { tip: -13 });
      for (let i = 0; i < 4; i++) {
        const x = s * 0.42 + (i - 1.5) * 0.17;
        b.tube(
          curve([
            [x, -0.43, 0.32],
            [x, -0.36, 0.425],
            [x, -0.05, 0.446],
            [x, 0.2, 0.44],
          ]),
          0.008,
          pipe,
          { sides: 5 },
        );
        b.tube(
          [
            [x, 0.21, 0.45],
            [x, 0.3, 0.86],
          ],
          0.008,
          pipe,
          { sides: 5 },
        );
      }
      // Belts, still in it.
      b.at(s * 0.18, -0.05, 0.44, () => b.box(0, 0, 0, 0.05, 0.42, 0.01, cloth("#2a2d33")), {
        spin: s * 24,
      });
      b.box(s * 0.1, -0.23, 0.44, 0.06, 0.05, 0.025, enamel("#c8452f"), 0.006);
    }
    b.cushion(0, 0.27, 0.42, 0.24, 0.14, 0.3, pipe, 4);
    for (const s of TWICE) {
      // A slice of door at each end, with its handle.
      b.box(s * 0.85, 0.08, 0.2, 0.045, 0.78, 0.4, enamel(shaded(k.color, 0.75)), 0.02);
      b.box(s * 0.85, 0.08, 0.59, 0.06, 0.8, 0.045, pipe, 0.02);
      b.box(s * 0.82, -0.1, 0.46, 0.014, 0.13, 0.022, chrome, 0.006);
      b.drum(s * 0.8, 0.12, 0.4, 0.02, 0.015, chrome, { sides: 10 });
    }
  },
  engine(b, k) {
    const c = { color: k.color, gloss: 0.6, metal: 0.35 };
    b.box(0, 0, 0.05, 0.52, 0.26, 0.2, c, 0.02);
    b.box(0, 0, 0, 0.44, 0.2, 0.06, black, 0.02);
    for (const s of TWICE) {
      b.at(
        0,
        s * 0.1,
        0.2,
        () => {
          b.box(0, 0, 0, 0.56, 0.17, 0.16, c, 0.014);
          b.box(0, 0, 0.16, 0.54, 0.16, 0.05, chrome, 0.02);
          for (let i = 0; i < 4; i++) b.box(-0.19 + i * 0.127, 0, 0.21, 0.016, 0.13, 0.012, black);
        },
        { tip: s * -32 },
      );
      for (let i = 0; i < 4; i++) {
        const x = -0.2 + i * 0.133;
        b.tube(
          curve([
            [x, s * 0.24, 0.24],
            [x, s * 0.3, 0.22],
            [x + 0.03, s * 0.29, 0.1],
            [0.28, s * 0.26, 0.06],
          ]),
          0.017,
          chrome,
        );
        b.tube(
          curve([
            [x, s * 0.17, 0.36],
            [x, s * 0.1, 0.42],
            [0.0, s * 0.03, 0.4],
          ]),
          0.006,
          rubber,
          { sides: 5 },
        );
      }
    }
    b.drum(0, 0, 0.3, 0.09, 0.09, steel("#8d959d"), { sides: 20 });
    b.at(
      -0.28,
      0,
      0.18,
      () => {
        b.drum(0, 0, 0, 0.09, 0.04, steel("#6b7480"), { sides: 22 });
        b.drum(0, 0, 0.03, 0.04, 0.03, chrome, { sides: 14 });
      },
      { roll: -90 },
    );
    for (const sx of TWICE)
      for (const sy of TWICE)
        b.tube(
          [
            [sx * 0.24, sy * 0.12, 0.24],
            [sx * 0.48, sy * 0.26, 0.475],
          ],
          0.012,
          chrome,
        );
    b.box(0, 0, 0.476, 1.22, 0.72, 0.022, { ...glass("#a9d0cc", 0.3), gloss: 0.97 }, 0.008);
  },
  motorbike(b, k) {
    const paint = { color: k.color, gloss: 0.92, metal: 0.2 };
    // The front half of one, on a stand where the back wheel was.
    b.at(0, -0.72, 0.33, () => wheel(b, 0.32, 0.13), { roll: 90 });
    for (const s of TWICE) {
      b.tube(
        [
          [s * 0.1, -0.72, 0.33],
          [s * 0.1, -0.42, 0.97],
        ],
        0.024,
        chrome,
      );
      b.tube(
        [
          [s * 0.1, -0.56, 0.68],
          [s * 0.1, -0.41, 0.99],
        ],
        0.032,
        black,
      );
      b.at(
        s * 0.075,
        -0.72,
        0.33,
        () => b.drum(0, 0, -0.004, 0.13, 0.008, steel("#a9b2ba"), { sides: 24 }),
        { roll: 90 },
      );
      b.tube(
        curve([
          [0, -0.4, 1.02],
          [s * 0.14, -0.38, 1.04],
          [s * 0.26, -0.28, 1.03],
          [s * 0.35, -0.2, 1.01],
        ]),
        0.014,
        chrome,
      );
      b.tube(
        [
          [s * 0.26, -0.27, 1.028],
          [s * 0.36, -0.19, 1.008],
        ],
        0.021,
        rubber,
      );
      b.tube(
        curve([
          [s * 0.2, -0.36, 1.05],
          [s * 0.26, -0.42, 1.16],
          [s * 0.3, -0.4, 1.2],
        ]),
        0.007,
        chrome,
        { sides: 5 },
      );
      b.cushion(s * 0.3, -0.39, 1.17, 0.11, 0.02, 0.07, black, 2.8);
      b.box(s * 0.24, 0.28, 0.27, 0.1, 0.035, 0.02, rubber, 0.006);
      b.tube(
        curve([
          [s * 0.11, -0.2, 0.5],
          [s * 0.19, -0.3, 0.34],
          [s * 0.19, 0.0, 0.2],
          [s * 0.19, 0.62, 0.22],
        ]),
        0.03,
        chrome,
      );
      b.tube(
        curve([
          [s * 0.05, -0.4, 0.9],
          [s * 0.1, 0.0, 0.5],
          [s * 0.1, 0.5, 0.42],
        ]),
        0.02,
        black,
      );
    }
    b.box(0, -0.42, 0.9, 0.27, 0.07, 0.04, chrome, 0.012);
    // A mudguard, a nose and a lamp.
    const guard = Array.from({ length: 9 }, (_, i): V3 => {
      const a = ((20 + i * 16) * Math.PI) / 180;
      return [0, -0.72 + Math.cos(a) * 0.36, 0.33 + Math.sin(a) * 0.36];
    });
    b.tube(guard, 0.05, paint, { sides: 8 });
    b.cushion(0, -0.55, 0.82, 0.3, 0.26, 0.28, paint, 2.8);
    facing(b, 0, -0.69, 0.95, () => {
      b.drum(0, 0, -0.03, 0.095, 0.05, chrome, { sides: 24 });
      b.cushion(0, 0, 0.0, 0.16, 0.16, 0.04, { color: "#f4ecd2", gloss: 0.95, glow: 0.5 }, 2.2);
    });
    b.at(0, -0.56, 1.07, () => b.cushion(0, 0, 0, 0.27, 0.02, 0.2, glass("#2a3440", 0.55), 2.8), {
      tip: -34,
    });
    // Tank, seat, tail.
    b.cushion(0, -0.1, 0.72, 0.31, 0.5, 0.25, paint, 2.6);
    b.drum(0, -0.16, 0.955, 0.03, 0.015, chrome, { sides: 14 });
    for (const s of TWICE)
      b.at(
        s * 0.152,
        -0.12,
        0.81,
        () => b.box(0, 0, 0, 0.006, 0.2, 0.04, enamel("#f0e8d2"), 0.003),
        { tip: -8 },
      );
    b.cushion(0, 0.36, 0.68, 0.28, 0.5, 0.12, leather("#1b1d22"), 3.4);
    b.cushion(0, 0.7, 0.7, 0.22, 0.34, 0.15, paint, 2.6);
    b.box(0, 0.87, 0.75, 0.13, 0.02, 0.04, lit({ glow: "#ff4a3a", on: true }, 1.6), 0.008);
    b.box(0, 0.02, 0.3, 0.24, 0.42, 0.34, steel("#6b7480"), 0.03);
    for (let i = 0; i < 6; i++)
      b.box(0, -0.06, 0.44 + i * 0.036, 0.29, 0.26, 0.014, steel("#8d959d"), 0.004);
    for (const s of TWICE)
      b.at(s * 0.13, 0.1, 0.42, () => b.drum(0, 0, -0.03, 0.1, 0.06, chrome, { sides: 22 }), {
        roll: 90,
      });
    b.box(0, 0.62, 0.05, 0.05, 0.05, 0.6, steel("#3a3f48"));
    b.box(0, 0.62, 0, 0.5, 0.34, 0.05, steel("#3a3f48"), 0.012);
    b.box(0, -0.72, 0, 0.3, 0.3, 0.03, steel("#3a3f48"), 0.008);
  },
};
