/** What each Role has at home that nobody else does. There are four of each: every one has all
 * that the one before it had, and something more, over the same bit of floor. */
import type { Builder, Skin } from "../build";
import type { V3 } from "../view";
import { benchPiece } from "./guns";
import { guitarShape } from "./having";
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
  plastic,
  rubber,
  rusty,
  shaded,
  some,
  steel,
  wood,
  type Kit,
  type Make,
} from "./kit";

const BRASS = steel("#c9a24a", 0.78);
const TWICE = [-1, 1] as const;
const pipe = (b: Builder, points: V3[], r: number, skin: Skin, sides = 6) =>
  b.tube(curve(points, false, 4), r, skin, { sides });
const rod = (b: Builder, from: V3, to: V3, r: number, skin: Skin, sides = 6) =>
  b.tube([from, to], r, skin, { sides });
/** A screen, that is on when the thing is, facing forward or the other way. */
const monitor = (
  b: Builder,
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  way: 1 | -1 = 1,
) => {
  b.box(x, y, z, w, 0.04, h, black, 0.008);
  const [l, r, f] = [x - way * (w / 2 - 0.015), x + way * (w / 2 - 0.015), y - way * 0.0215];
  if (k.on)
    k.screen(
      [
        [l, f, z + 0.015],
        [r, f, z + 0.015],
        [r, f, z + h - 0.015],
        [l, f, z + h - 0.015],
      ],
      1.1,
    );
};
const speaker = (b: Builder, x: number, y: number, z: number, r: number) =>
  b.at(
    x,
    y,
    z,
    () =>
      b.lathe(
        0,
        0,
        0,
        [
          [r, 0],
          [r, 0.012],
          [r * 0.9, 0.012],
          [r * 0.4, -0.012],
          [r * 0.3, 0.004],
          [0, 0.01],
        ],
        rubber,
        14,
      ),
    { tip: 90 },
  );
/** Up one side and curled over the top of it, with a light on the end. */
const lamp = (b: Builder, k: Kit, x: number, y: number, z: number, tall: number, reach: number) => {
  b.drum(x, y, z, 0.05, 0.016, black, { sides: 14 });
  pipe(
    b,
    [
      [x, y, z],
      [x, y, z + tall * 0.7],
      [x + reach * 0.4, y - 0.05, z + tall],
      [x + reach, y - 0.1, z + tall * 0.94],
    ],
    0.007,
    chrome,
  );
  b.lathe(
    x + reach,
    y - 0.1,
    z + tall * 0.94 - 0.06,
    [
      [0.07, 0],
      [0.03, 0.06],
      [0, 0.066],
    ],
    enamel(shaded(k.color, 1.2)),
    14,
  );
  b.drum(x + reach, y - 0.1, z + tall * 0.94 - 0.058, 0.055, 0.012, lit(k, 6), { sides: 12 });
};

export const TRADES: Record<string, Make> = {
  r_rockerboy(b, k) {
    const hide = leather(k.color);
    const cab = (z: number, h: number) => {
      b.box(-0.35, 0.12, z, 0.78, 0.4, h, hide, 0.02);
      b.box(-0.35, -0.085, z + 0.05, 0.7, 0.012, h - 0.1, cloth("#33312d"), 0.004);
      for (const sx of TWICE) speaker(b, -0.35 + sx * 0.17, -0.094, z + h / 2, 0.135);
      for (const sx of TWICE)
        for (const t of [0.01, h - 0.05])
          b.box(-0.35 + sx * 0.375, -0.07, z + t, 0.04, 0.03, 0.04, chrome, 0.008);
    };
    b.box(0, 0, 0, 1.72, 0.72, 0.06, matt("#1b1c20"), 0.008);
    b.box(0, -0.362, 0.03, 1.68, 0.006, 0.012, lit(k, 3.2), 0.001);
    cab(0.06, 0.52);
    const top = k.kind > 0 ? 1.1 : 0.58;
    if (k.kind > 0) cab(0.58, 0.52);
    b.box(-0.35, 0.12, top, 0.78, 0.32, 0.22, hide, 0.016);
    b.box(-0.35, -0.045, top + 0.09, 0.68, 0.006, 0.08, BRASS, 0.002);
    for (let i = 0; i < 7; i++)
      b.at(
        -0.6 + i * 0.075,
        -0.05,
        top + 0.13,
        () => b.drum(0, 0, 0, 0.016, 0.02, black, { sides: 10 }),
        { tip: 90 },
      );
    b.ball(-0.03, -0.052, top + 0.13, 0.012, lit(k, 7));
    // The guitar, and somebody else's microphone.
    b.at(0.33, 0.16, 0.56, () => guitarShape(b, mixed(k.color, "#c8452f", 0.8)), { tip: -10 });
    for (const s of TWICE) rod(b, [0.33, 0.24, 0.6], [0.33 + s * 0.16, 0.0, 0.06], 0.01, black);
    b.drum(0.68, -0.18, 0.06, 0.13, 0.02, black, { sides: 18 });
    rod(b, [0.68, -0.18, 0.07], [0.68, -0.18, 1.35], 0.01, chrome);
    rod(b, [0.68, -0.18, 1.35], [0.6, -0.26, 1.45], 0.014, black);
    b.ball(0.59, -0.27, 1.47, 0.032, steel("#6a7078"));
    pipe(
      b,
      [
        [0.68, -0.18, 0.09],
        [0.5, -0.28, 0.066],
        [0.2, -0.2, 0.066],
        [-0.1, -0.1, 0.07],
      ],
      0.006,
      black,
      5,
    );
    if (k.kind > 1) {
      for (const s of TWICE) rod(b, [s * 0.83, 0.3, 0.06], [s * 0.83, 0.3, 1.82], 0.02, black);
      rod(b, [-0.83, 0.3, 1.8], [0.83, 0.3, 1.8], 0.02, black);
      for (let i = 0; i < 4; i++) {
        const x = -0.6 + i * 0.4;
        b.at(
          x,
          0.22,
          1.68,
          () => {
            b.lathe(
              0,
              0,
              0,
              [
                [0.07, 0],
                [0.06, 0.12],
                [0.03, 0.15],
                [0, 0.15],
              ],
              black,
              12,
            );
            b.drum(
              0,
              0,
              -0.004,
              0.058,
              0.01,
              lit({ glow: i % 2 ? k.glow : "#ffcb94", on: k.on }, 6.5),
              { sides: 12 },
            );
          },
          { tip: -28 },
        );
      }
    }
    if (k.kind > 2) {
      const star = Array.from({ length: 10 }, (_, i): V3 => {
        const [r, a] = [i % 2 ? 0.085 : 0.2, (i / 10) * Math.PI * 2 + Math.PI / 2];
        return [0.33 + Math.cos(a) * r, 0.285, 1.5 + Math.sin(a) * r];
      });
      b.tube(star, 0.012, lit(k, 6.5), { sides: 6, shut: true });
      b.at(
        -0.35,
        -0.098,
        0.84,
        () => {
          b.drum(0, 0, 0, 0.13, 0.008, BRASS, { sides: 26 });
          b.drum(0, 0, 0.007, 0.045, 0.004, enamel("#c8452f"), { sides: 16 });
        },
        { tip: 90 },
      );
    }
  },
  r_solo(b, k) {
    const hide = leather(k.color);
    b.drum(0, 0, 0, 0.3, 0.09, rubber, { sides: 24, soft: 0.02 });
    b.tube(
      Array.from({ length: 40 }, (_, i): V3 => [
        Math.cos(i * 0.8) * 0.055,
        Math.sin(i * 0.8) * 0.055,
        0.09 + i * 0.013,
      ]),
      0.011,
      chrome,
      { sides: 5 },
    );
    b.cushion(0, 0, 0.6, 0.34, 0.25, 0.3, hide, 3);
    b.cushion(0, 0, 0.84, 0.46, 0.27, 0.4, hide, 2.8);
    b.drum(0, 0, 1.2, 0.055, 0.12, rubber, { sides: 12 });
    b.cushion(0, 0, 1.29, 0.2, 0.23, 0.29, hide, 2.3);
    for (const [x, z, s] of [
      [0.09, 1.06, 0.09],
      [-0.08, 0.76, 0.08],
      [0.0, 1.4, 0.05],
    ] as const)
      for (const r of TWICE)
        b.at(
          x,
          z > 1.3 ? -0.118 : z > 1 ? -0.137 : -0.126,
          z,
          () => b.box(0, 0, -s, 0.022, 0.006, s * 2, enamel("#c8452f"), 0.001),
          { roll: r * 45 },
        );
    for (const z of [0.72, 0.96])
      b.tube(
        Array.from({ length: 16 }, (_, i): V3 => [
          Math.cos((i / 16) * 6.283) * (z > 0.8 ? 0.235 : 0.176),
          Math.sin((i / 16) * 6.283) * (z > 0.8 ? 0.139 : 0.129),
          z,
        ]),
        0.008,
        matt("#c9c2b0"),
        { sides: 4, shut: true },
      );
    if (k.kind > 0)
      for (const s of TWICE) {
        b.ball(s * 0.25, 0, 1.13, 0.085, hide);
        pipe(
          b,
          [
            [s * 0.27, 0, 1.12],
            [s * 0.34, -0.09, 0.98],
            [s * 0.24, -0.33, 1.06 + s * 0.08],
          ],
          0.045,
          rubber,
          9,
        );
        b.cushion(s * 0.23, -0.37, 1.0 + s * 0.08, 0.13, 0.15, 0.13, enamel("#c8452f"), 2.4, 7);
      }
    if (k.kind > 1) {
      const plate = steel(mixed(k.color, "#6a727a", 0.75), 0.6);
      for (const s of TWICE) {
        b.at(s * 0.1, -0.13, 0.98, () => b.cushion(0, 0, 0, 0.19, 0.05, 0.21, plate, 4, 6), {
          spin: s * 14,
        });
        b.cushion(s * 0.28, 0, 1.13, 0.2, 0.22, 0.12, plate, 2.8, 7);
      }
      b.cushion(0, -0.115, 0.68, 0.24, 0.05, 0.24, plate, 4, 6);
      b.cushion(0, 0.02, 1.42, 0.24, 0.26, 0.2, plate, 2.4, 8);
      b.box(0, -0.13, 1.2, 0.012, 0.01, 0.012, black, 0.002);
    }
    if (k.kind > 2) {
      for (const s of TWICE) b.ball(s * 0.045, -0.112, 1.45, 0.02, lit(k, 8), 0.6);
      b.tube(
        Array.from({ length: 24 }, (_, i): V3 => [
          Math.cos((i / 24) * 6.283) * 0.305,
          Math.sin((i / 24) * 6.283) * 0.305,
          0.06,
        ]),
        0.012,
        lit(k, 5),
        { sides: 5, shut: true },
      );
      b.at(0, -0.16, 1.1, () => b.drum(0, 0, 0, 0.04, 0.012, lit(k, 6), { sides: 14 }), {
        tip: 90,
      });
      for (const s of TWICE)
        pipe(
          b,
          [
            [s * 0.06, 0.1, 1.3],
            [s * 0.14, 0.17, 1.1],
            [s * 0.05, 0.13, 0.7],
          ],
          0.01,
          black,
          5,
        );
    }
  },
  r_netrunner(b, k) {
    const hide = leather(k.color);
    const shell = plastic("#d8d2c4");
    b.box(0, 0.1, 0, 0.62, 0.9, 0.07, black, 0.03);
    b.box(0, 0.12, 0.07, 0.22, 0.5, 0.26, steel("#3a3f47"), 0.02);
    b.cushion(0, -0.02, 0.32, 0.56, 0.6, 0.15, hide, 4);
    b.at(
      0,
      0.24,
      0.42,
      () => {
        b.cushion(0, 0.06, -0.02, 0.54, 0.16, 0.8, hide, 4);
        b.cushion(0, -0.02, 0.62, 0.3, 0.12, 0.17, hide, 3.4, 7);
        b.box(0, 0.15, 0.02, 0.58, 0.04, 0.8, shell, 0.018);
      },
      { tip: -32 },
    );
    b.at(0, -0.3, 0.38, () => b.cushion(0, -0.2, -0.05, 0.48, 0.44, 0.1, hide, 4, 8), { tip: 24 });
    for (const s of TWICE) {
      b.box(s * 0.34, 0.02, 0.5, 0.09, 0.5, 0.045, shell, 0.018);
      rod(b, [s * 0.34, 0.1, 0.5], [s * 0.24, 0.1, 0.3], 0.02, chrome);
      b.box(s * 0.34, -0.16, 0.546, 0.05, 0.12, 0.006, lit(k, 3.4), 0.002);
    }
    const arm = (x: number, y: number) =>
      pipe(
        b,
        [
          [x * 0.6, 0.6, 0.07],
          [x * 0.8, 0.62, 0.9],
          [x, y + 0.24, 1.36],
          [x, y, 1.28],
        ],
        0.016,
        steel("#3a3f47"),
      );
    arm(0.38, -0.12);
    monitor(b, k, 0.24, -0.16, 1.08, 0.46, 0.3);
    if (k.kind > 0) {
      for (const s of TWICE) {
        b.drum(s * 0.34, 0.56, 0.05, 0.085, 0.66, glass(mixed(k.glow, "#ffffff", 0.4), 0.42), {
          sides: 14,
        });
        b.drum(s * 0.34, 0.56, 0.05, 0.05, 0.6, lit(k, 1.8), { sides: 10 });
        for (const z of [0.03, 0.69])
          b.drum(s * 0.34, 0.56, z, 0.092, 0.035, chrome, { sides: 14 });
        pipe(
          b,
          [
            [s * 0.34, 0.56, 0.72],
            [s * 0.3, 0.5, 0.95],
            [s * 0.16, 0.44, 0.86],
          ],
          0.018,
          rubber,
        );
      }
    }
    if (k.kind > 1) {
      for (const s of TWICE)
        pipe(
          b,
          [
            [s * 0.24, 0.62, 0.07],
            [s * 0.42, 0.6, 0.9],
            [s * 0.52, 0.3, 1.34],
            [s * 0.46, -0.03, 1.4],
          ],
          0.014,
          steel("#3a3f47"),
        );
      for (const s of TWICE)
        b.at(
          s * 0.44,
          -0.05,
          1.12,
          () => {
            monitor(b, { ...k, screen: () => {} }, 0, 0, 0, 0.26, 0.34);
            b.box(0, -0.022, 0.015, 0.23, 0.004, 0.31, lit(k, 1.7), 0.001);
            for (let i = 0; i < 7; i++)
              b.box(
                -0.03 + some(i) * 0.04,
                -0.026,
                0.04 + i * 0.04,
                0.08 + some(i + 4) * 0.08,
                0.002,
                0.012,
                black,
                0,
              );
          },
          { spin: s * 62 },
        );
    }
    if (k.kind > 2) {
      b.at(
        0,
        0.6,
        1.24,
        () => {
          b.tube(
            Array.from({ length: 26 }, (_, i): V3 => [
              Math.cos((i / 26) * 6.283) * 0.23,
              Math.sin((i / 26) * 6.283) * 0.23,
              0,
            ]),
            0.018,
            lit(k, 6),
            { sides: 6, shut: true },
          );
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * 6.283;
            pipe(
              b,
              [
                [Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0.02],
                [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.18],
                [0, 0, 0.26],
              ],
              0.008,
              chrome,
              5,
            );
          }
          b.ball(0, 0, 0.27, 0.036, black);
        },
        { tip: 26 },
      );
      pipe(
        b,
        [
          [0, 0.72, 1.48],
          [0, 0.74, 1.1],
          [0, 0.66, 0.6],
        ],
        0.024,
        rubber,
        8,
      );
    }
  },
  r_tech(b, k) {
    const top = wood(k.color);
    legs(b, 1.72, 0.7, 0.84, steel("#4a5058"), { thick: 0.06, inset: 0.02 });
    b.box(0, 0, 0.84, 1.75, 0.74, 0.06, top, 0.008);
    b.box(0, 0.02, 0.2, 1.6, 0.6, 0.03, steel("#4a5058"), 0.006);
    for (const [x, w, c] of [
      [-0.55, 0.36, "#c8452f"],
      [0.02, 0.44, "#3a3f47"],
      [0.55, 0.32, "#d8b02e"],
    ] as const) {
      b.box(x, 0, 0.23, w, 0.4, 0.24, enamel(c), 0.012);
      b.box(x, -0.204, 0.4, w * 0.4, 0.014, 0.02, chrome, 0.004);
    }
    // Insulated mat, parts trays and a cable coiled round the driver.
    b.box(-0.106, -0.025, 0.9, 0.874, 0.51, 0.009, plastic("#224248"), 0);
    for (const y of [-0.26, 0.205]) b.box(-0.106, y, 0.909, 0.83, 0.007, 0.002, matt("#568c8e"), 0);
    for (let i = 0; i < 13; i++)
      b.box(
        -0.495 + i * 0.063,
        -0.244,
        0.909,
        0.004,
        i % 3 ? 0.018 : 0.03,
        0.002,
        matt("#a5d6c8"),
        0,
      );
    b.box(-0.688, -0.046, 0.9, 0.155, 0.46, 0.023, steel("#475961"));
    for (let i = 0; i < 5; i++) {
      const y = -0.208 + i * 0.08;
      b.box(-0.688, y, 0.921, 0.128, 0.063, 0.007, black, 0);
      for (let j = 0; j < 2; j++)
        b.drum(-0.716 + j * 0.048, y, 0.927, 0.018, 0.013, i % 2 ? chrome : BRASS, { sides: 7 });
    }
    b.box(0.49, 0.123, 0.9, 0.228, 0.22, 0.074, steel("#343848"));
    b.box(0.49, 0.123, 0.974, 0.189, 0.132, 0.01, black, 0);
    for (let i = 0; i < 6; i++)
      b.box(
        0.423 + i * 0.026,
        0.107,
        0.984,
        0.014,
        0.026 + some(i) * 0.056,
        0.003,
        lit(k, 1.43),
        0,
      );
    b.tube(
      curve(
        [
          [0.53, 0.01, 0.937],
          [0.568, -0.042, 0.914],
          [0.493, -0.234, 0.919],
          [0.389, -0.136, 0.919],
          [0.459, -0.088, 0.919],
        ],
        false,
        4,
      ),
      0.008,
      rubber,
      { sides: 5 },
    );
    b.box(0.458, -0.052, 0.919, 0.038, 0.141, 0.043, enamel("#cf581e"));
    rod(b, [0.457, -0.121, 0.932], [0.457, -0.237, 0.932], 0.007, chrome);
    // The vise, the lamp and whatever it was going to be.
    b.box(0.68, -0.22, 0.9, 0.12, 0.2, 0.09, steel("#3a5a6a"), 0.012);
    b.box(0.68, -0.36, 0.91, 0.14, 0.03, 0.12, steel("#3a5a6a"), 0.008);
    rod(b, [0.68, -0.38, 0.95], [0.68, -0.44, 0.95], 0.014, chrome);
    rod(b, [0.62, -0.43, 0.95], [0.74, -0.43, 0.95], 0.007, chrome);
    lamp(b, k, -0.34, 0.24, 0.9, 0.52, 0.26);
    for (let i = 0; i < 9; i++)
      b.at(
        -0.449 + some(i) * 0.624,
        i % 2 ? -0.222 + some(i + 20) * 0.042 : 0.164 + some(i + 20) * 0.027,
        0.911,
        () =>
          i % 3
            ? b.box(0, 0, 0, 0.05 + some(i) * 0.05, 0.03, 0.018, i % 2 ? BRASS : black, 0.003)
            : b.drum(0, 0, 0, 0.022, 0.02, chrome, { sides: 8 }),
        { spin: some(i + 3) * 180 },
      );
    const piece = benchPiece(k.arms);
    if (piece) b.at(-0.12, -0.06, 0.943, () => piece.draw(b), { tip: 90, spin: 12 });
    else {
      // No compact weapon to maintain. Leave an open chassis on the mat.
      b.box(-0.12, -0.032, 0.91, 0.354, 0.196, 0.025, steel("#51656b"));
      b.box(-0.12, -0.032, 0.934, 0.328, 0.178, 0.019, plastic("#254240"), 0);
      for (let i = 0; i < 6; i++)
        b.box(-0.253 + i * 0.029, 0.014, 0.954, 0.017, 0.055, 0.012, BRASS, 0);
      b.box(-0.047, -0.039, 0.954, 0.113, 0.129, 0.019, black, 0);
      b.box(-0.047, -0.039, 0.972, 0.082, 0.089, 0.005, chrome, 0);
    }
    if (k.kind > 0) {
      b.box(0, 0.35, 0.9, 1.75, 0.03, 0.78, steel(mixed(k.color, "#3a5a6a", 0.6), 0.4), 0.006);
      const hang = (x: number, z: number, long: number, skin: Skin, head: () => void) => {
        rod(b, [x, 0.325, z], [x, 0.325, z - long], 0.011, skin);
        b.at(x, 0.325, z, head);
      };
      for (let i = 0; i < 5; i++)
        hang(-0.74 + i * 0.1, 1.58, 0.2 - i * 0.022, chrome, () =>
          b.tube(
            Array.from({ length: 9 }, (_, j): V3 => [
              Math.cos((j / 9) * 6.283) * (0.028 - i * 0.003),
              0,
              Math.sin((j / 9) * 6.283) * (0.028 - i * 0.003),
            ]),
            0.008,
            chrome,
            { sides: 5, shut: true },
          ),
        );
      for (let i = 0; i < 4; i++)
        hang(-0.74 + i * 0.09, 1.2, 0.17, chrome, () =>
          b.drum(
            0,
            0,
            -0.02,
            0.016,
            0.1,
            plastic(["#c8452f", "#d8b02e", "#3d5fa8", "#23262b"][i]!),
            { sides: 8 },
          ),
        );
      hang(0.02, 1.58, 0.3, wood("#a67c4e", "woodZ"), () =>
        b.box(0, 0, -0.01, 0.13, 0.036, 0.05, steel("#6a727a"), 0.008),
      );
      b.at(
        0.3,
        0.325,
        1.46,
        () => {
          b.box(0, 0, 0, 0.3, 0.004, 0.09, chrome, 0.001);
          b.box(-0.18, 0, -0.01, 0.09, 0.022, 0.11, wood("#6b4528"), 0.01);
        },
        { roll: 24 },
      );
      for (let i = 0; i < 3; i++)
        b.at(
          0.66,
          0.325,
          1.5 - i * 0.16,
          () =>
            b.drum(0, 0, 0, 0.055, 0.035, enamel(["#c8452f", "#d8b02e", "#2f8f86"][i]!), {
              sides: 14,
            }),
          { tip: 90 },
        );
    }
    if (k.kind > 1) {
      const y = enamel("#e0a32e");
      b.drum(0.36, 0.12, 0.9, 0.085, 0.07, black, { sides: 16 });
      rod(b, [0.36, 0.12, 0.96], [0.42, 0.1, 1.28], 0.036, y, 9);
      b.ball(0.42, 0.1, 1.29, 0.052, black);
      rod(b, [0.42, 0.1, 1.29], [0.2, -0.04, 1.42], 0.03, y, 9);
      b.ball(0.2, -0.04, 1.42, 0.042, black);
      rod(b, [0.2, -0.04, 1.42], [0.1, -0.1, 1.2], 0.022, y, 8);
      for (const s of TWICE)
        pipe(
          b,
          [
            [0.1, -0.1, 1.2],
            [0.1 + s * 0.045, -0.11, 1.16],
            [0.1 + s * 0.02, -0.12, 1.1],
          ],
          0.009,
          chrome,
          5,
        );
      b.ball(0.42, 0.046, 1.29, 0.014, lit(k, 7));
    }
    if (k.kind > 2) {
      const x = -0.63;
      for (const s of TWICE)
        for (const t of TWICE)
          rod(
            b,
            [x + s * 0.17, 0.06 + t * 0.15, 0.9],
            [x + s * 0.17, 0.06 + t * 0.15, 1.3],
            0.012,
            black,
          );
      for (const z of [0.9, 1.28]) b.box(x, 0.06, z, 0.38, 0.34, 0.028, black, 0.006);
      b.box(x, 0.06, 0.93, 0.28, 0.24, 0.01, lit(k, 2.2), 0.002);
      b.lathe(
        x,
        0.06,
        0.94,
        [
          [0.07, 0],
          [0.09, 0.05],
          [0.05, 0.1],
          [0.04, 0.14],
          [0, 0.14],
        ],
        lit(k, 1.4),
        12,
      );
      rod(b, [x - 0.17, 0.06, 1.14], [x + 0.17, 0.06, 1.14], 0.01, chrome);
      b.lathe(
        x,
        0.06,
        1.085,
        [
          [0, 0],
          [0.012, 0.02],
          [0.024, 0.025],
          [0.024, 0.08],
          [0, 0.08],
        ],
        BRASS,
        9,
      );
    }
  },
  r_medtech(b, k) {
    const white = enamel(k.color);
    b.box(0, 0.02, 0.06, 1.46, 0.66, 0.8, white, 0.014);
    b.box(0, 0.05, 0, 1.4, 0.56, 0.06, black, 0.004);
    b.box(0, 0, 0.86, 1.5, 0.74, 0.03, steel("#aab2ba", 0.74), 0.006);
    for (const x of [-0.48, 0, 0.48]) {
      b.box(x, -0.315, 0.12, 0.44, 0.014, 0.7, enamel(shaded(k.color, 1.08)), 0.008);
      b.box(x + 0.14, -0.332, 0.66, 0.1, 0.016, 0.014, chrome, 0.004);
    }
    const flask = (x: number, y: number, r: number, color: string, full = 0.6) => {
      b.lathe(
        x,
        y,
        0.892,
        [
          [0, 0],
          [r * 0.95, 0],
          [r, 0.01],
          [r * (1 - full * 0.72), r * 1.7 * full],
          [0, r * 1.7 * full],
        ],
        { color, gloss: 0.8, glow: k.on ? 0.9 : 0 },
        12,
      );
      b.lathe(
        x,
        y,
        0.89,
        [
          [0, 0],
          [r * 1.03, 0],
          [r * 1.05, 0.012],
          [r * 0.3, r * 1.75],
          [r * 0.3, r * 2.5],
          [r * 0.38, r * 2.55],
        ],
        glass("#d8ecf0", 0.26),
        14,
      );
    };
    // Over the burner.
    b.drum(-0.5, -0.12, 0.89, 0.05, 0.02, black, { sides: 14 });
    b.drum(-0.5, -0.12, 0.91, 0.013, 0.08, chrome, { sides: 9 });
    if (k.on)
      b.lathe(
        -0.5,
        -0.12,
        0.99,
        [
          [0, 0],
          [0.013, 0.012],
          [0.009, 0.035],
          [0, 0.06],
        ],
        lit({ glow: "#5aa8ff", on: true }, 5),
        7,
      );
    rod(b, [-0.62, 0.02, 0.89], [-0.62, 0.02, 1.34], 0.007, chrome);
    b.at(0, 0, 0.17, () => flask(-0.5, -0.12, 0.075, k.glow, 0.7));
    rod(b, [-0.62, 0.02, 1.2], [-0.5, -0.12, 1.2], 0.006, chrome);
    flask(-0.28, -0.18, 0.055, "#c8452f");
    b.box(-0.1, -0.16, 0.89, 0.2, 0.06, 0.05, wood("#a67c4e"), 0.004);
    for (let i = 0; i < 5; i++)
      b.lathe(
        -0.18 + i * 0.04,
        -0.16,
        0.9,
        [
          [0, 0],
          [0.013, 0.006],
          [0.013, 0.13],
        ],
        { color: [k.glow, "#ffcb4a", "#ff5a7a", "#8a5cff", "#5dff9b"][i]!, gloss: 0.9, clear: 0.6 },
        8,
      );
    if (k.kind > 0) {
      const gl = glass("#d8ecf0", 0.34);
      rod(b, [0.1, 0.12, 0.89], [0.1, 0.12, 1.5], 0.008, chrome);
      rod(b, [0.52, 0.12, 0.89], [0.52, 0.12, 1.5], 0.008, chrome);
      rod(b, [0.1, 0.12, 1.42], [0.52, 0.12, 1.42], 0.006, chrome);
      b.ball(0.18, 0.04, 1.26, 0.075, gl);
      b.ball(0.18, 0.04, 1.235, 0.05, { color: k.glow, gloss: 0.8, glow: k.on ? 1.4 : 0 }, 0.7);
      b.tube(
        Array.from({ length: 46 }, (_, i): V3 => [
          0.34 + Math.cos(i * 0.8) * 0.032,
          0.05 + Math.sin(i * 0.8) * 0.032,
          1.36 - i * 0.0072,
        ]),
        0.007,
        gl,
        { sides: 5 },
      );
      pipe(
        b,
        [
          [0.18, 0.04, 1.33],
          [0.24, 0.04, 1.42],
          [0.34, 0.05, 1.4],
          [0.36, 0.05, 1.36],
        ],
        0.009,
        gl,
      );
      pipe(
        b,
        [
          [0.36, 0.05, 1.03],
          [0.42, 0.02, 0.99],
          [0.48, -0.04, 1.06],
        ],
        0.009,
        gl,
      );
      flask(0.48, -0.06, 0.065, "#8a5cff", 0.5);
      flask(0.2, -0.2, 0.045, "#ffcb4a", 0.8);
    }
    if (k.kind > 1) {
      b.box(-0.42, 0.22, 0.89, 0.5, 0.26, 0.76, steel("#aab2ba", 0.7), 0.014);
      b.box(-0.42, 0.088, 0.93, 0.44, 0.008, 0.68, lit({ glow: "#a8dcff", on: k.on }, 1.4), 0.002);
      for (let s = 0; s < 3; s++) {
        b.box(-0.42, 0.078, 0.98 + s * 0.21, 0.43, 0.02, 0.008, chrome, 0.001);
        for (let i = 0; i < 6; i++)
          b.box(
            -0.59 + i * 0.066,
            0.076,
            0.988 + s * 0.21,
            0.045,
            0.014,
            0.07 + some(i + s * 6) * 0.07,
            enamel(["#c8452f", "#e8e2d4", "#8a3d7c", "#d8b02e"][(i + s) % 4]!),
            0.006,
          );
      }
      b.box(-0.42, 0.072, 0.92, 0.46, 0.004, 0.7, glass("#dfeef4", 0.14), 0);
      b.box(-0.17, 0.066, 1.2, 0.014, 0.022, 0.2, chrome, 0.004);
    }
    if (k.kind > 2) {
      const [x, y] = [0.62, 0.14];
      for (const z of [0.89, 1.66]) b.drum(x, y, z, 0.118, 0.055, black, { sides: 18 });
      b.drum(
        x,
        y,
        0.94,
        0.108,
        0.73,
        { color: mixed(k.glow, "#ffffff", 0.35), gloss: 0.92, clear: 0.34, glow: k.on ? 1 : 0 },
        { sides: 18 },
      );
      // Whatever it is, it has a spine.
      b.cushion(x, y, 1.3, 0.09, 0.085, 0.12, matt("#e8b8a8"), 2.2, 7);
      pipe(
        b,
        [
          [x, y, 1.32],
          [x + 0.03, y, 1.2],
          [x - 0.02, y, 1.08],
          [x + 0.02, y, 1.0],
        ],
        0.02,
        matt("#d89a90"),
        7,
      );
      for (const s of TWICE)
        pipe(
          b,
          [
            [x, y, 1.24],
            [x + s * 0.05, y - 0.03, 1.2],
            [x + s * 0.035, y - 0.05, 1.13],
          ],
          0.009,
          matt("#e8b8a8"),
          5,
        );
    }
  },
  r_media(b, k) {
    const shell = plastic(k.color);
    // The camera, looking at where they stand.
    const [cx, cy] = [-0.42, -0.02];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283 + 0.5;
      rod(
        b,
        [cx, cy, 1.18],
        [cx + Math.cos(a) * 0.28, cy + Math.sin(a) * 0.28, 0.02],
        0.014,
        black,
      );
      b.ball(cx + Math.cos(a) * 0.28, cy + Math.sin(a) * 0.28, 0.018, 0.018, rubber);
    }
    b.drum(cx, cy, 1.16, 0.05, 0.05, black, { sides: 12 });
    b.box(cx, cy + 0.04, 1.21, 0.2, 0.42, 0.24, shell, 0.018);
    b.at(
      cx,
      cy - 0.16,
      1.34,
      () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0.07, 0],
            [0.066, 0.09],
            [0.084, 0.11],
            [0.084, 0.15],
            [0.07, 0.15],
            [0.055, 0.1],
            [0, 0.1],
          ],
          black,
          16,
        ),
      { tip: 90 },
    );
    b.at(
      cx,
      cy - 0.264,
      1.34,
      () => b.drum(0, 0, 0, 0.052, 0.004, { color: "#2a4a7a", gloss: 0.98 }, { sides: 14 }),
      { tip: 90 },
    );
    b.box(cx, cy + 0.12, 1.45, 0.05, 0.22, 0.03, black, 0.008);
    b.ball(cx + 0.075, cy - 0.17, 1.43, 0.012, lit({ glow: "#ff3a2a", on: k.on }, 7));
    b.box(cx - 0.13, cy + 0.02, 1.28, 0.05, 0.16, 0.11, black, 0.01);
    // What goes behind them.
    for (const s of TWICE)
      rod(b, [0.36 + s * 0.36, 0.42, 0.02], [0.36 + s * 0.36, 0.42, 1.62], 0.013, black);
    b.box(0.36, 0.42, 0.3, 0.7, 0.012, 1.3, matt(mixed(k.color, "#2f4a68", 0.7)), 0.002);
    for (let i = 0; i < 26; i++) {
      const x = 0.05 + (i % 13) * 0.05;
      const h = 0.14 + some(i + 3) * 0.4;
      if (i < 13) b.box(x, 0.411, 0.34, 0.042, 0.006, h, matt("#101820"), 0);
      else
        b.box(
          x,
          0.407,
          0.36 + some(i) * (h + 0.05),
          0.01,
          0.002,
          0.014,
          lit({ glow: "#ffcb94", on: k.on }, 2.4),
          0,
        );
    }
    b.drum(0.36, 0.08, 0.0, 0.17, 0.02, black, { sides: 18 });
    rod(b, [0.36, 0.08, 0.02], [0.36, 0.08, 0.62], 0.02, chrome, 8);
    b.drum(0.36, 0.08, 0.6, 0.17, 0.06, leather(k.color), { sides: 18, soft: 0.02 });
    if (k.kind > 0) {
      const [x, y, z] = [cx, 0.28, 1.5];
      rod(b, [x, y + 0.05, 0.02], [x, y + 0.05, z - 0.2], 0.012, black);
      for (const [r, skin] of [
        [0.2, black],
        [0.2, lit(k, 7)],
      ] as const)
        b.tube(
          Array.from({ length: 28 }, (_, i): V3 => [
            x + Math.cos((i / 28) * 6.283) * r,
            y - (skin === black ? -0.012 : 0.014),
            z + Math.sin((i / 28) * 6.283) * r,
          ]),
          skin === black ? 0.028 : 0.021,
          skin,
          { sides: 7, shut: true },
        );
    }
    if (k.kind > 1) {
      legs(b, 0.6, 0.34, 0.74, black, { thick: 0.03 });
      b.at(
        -0.02,
        -0.28,
        0.72,
        () => {
          b.box(0, 0, 0, 0.62, 0.36, 0.05, shell, 0.012);
          for (let i = 0; i < 9; i++) {
            b.box(-0.25 + i * 0.0625, -0.06, 0.05, 0.01, 0.16, 0.003, black, 0);
            b.box(
              -0.25 + i * 0.0625,
              -0.12 + some(i) * 0.11,
              0.05,
              0.028,
              0.022,
              0.02,
              i % 3 ? chrome : enamel("#c8452f"),
              0.004,
            );
            b.drum(-0.25 + i * 0.0625, 0.06, 0.05, 0.012, 0.016, chrome, { sides: 8 });
            b.box(
              -0.25 + i * 0.0625,
              0.13,
              0.05,
              0.03,
              0.03,
              0.005,
              lit({ glow: some(i) > 0.5 ? "#5dff9b" : k.glow, on: k.on }, 3),
              0.001,
            );
          }
        },
        { tip: 9 },
      );
      for (const s of TWICE)
        rod(b, [s * 0.26 - 0.02, -0.28, 0.02], [s * 0.26 - 0.02, -0.28, 0.74], 0.016, black);
    }
    if (k.kind > 2) {
      b.box(0.36, 0.4, 1.66, 0.52, 0.08, 0.2, black, 0.014);
      b.box(0.36, 0.356, 1.68, 0.47, 0.008, 0.16, lit({ glow: "#ff3a2a", on: k.on }, 2.6), 0.003);
      // The sign everybody knows: a dot, and what comes off it.
      b.at(0.36, 0.35, 1.76, () => b.drum(0, 0, 0, 0.02, 0.004, matt("#fff4e8"), { sides: 12 }), {
        tip: 90,
      });
      for (const s of TWICE)
        for (const r of [0.045, 0.075, 0.105])
          b.tube(
            Array.from({ length: 7 }, (_, i): V3 => [
              0.36 + s * Math.cos((i / 6 - 0.5) * 1.5) * r,
              0.349,
              1.76 + Math.sin((i / 6 - 0.5) * 1.5) * r,
            ]),
            0.005,
            matt("#fff4e8"),
            { sides: 4 },
          );
    }
  },
  r_exec(b, k) {
    const dark: Skin = { ...wood(k.color), gloss: 0.8 };
    const trim = k.kind > 2 ? BRASS : chrome;
    const y = -0.34;
    for (const s of TWICE) {
      b.box(s * 0.62, y, 0.03, 0.46, 0.72, 0.68, dark, 0.01);
      for (let i = 0; i < 3; i++) {
        b.box(
          s * 0.62,
          y + 0.364,
          0.08 + i * 0.21,
          0.38,
          0.01,
          0.18,
          wood(shaded(k.color, 1.14)),
          0.004,
        );
        b.box(s * 0.62, y + 0.376, 0.16 + i * 0.21, 0.12, 0.014, 0.014, trim, 0.004);
      }
    }
    b.box(0, y - 0.3, 0.12, 1.2, 0.03, 0.59, wood(shaded(k.color, 1.14)), 0.004);
    b.box(0, y, 0.71, 1.75, 0.8, 0.05, dark, 0.012);
    b.box(0, y, 0.76, 1.3, 0.5, 0.004, leather(mixed(k.color, "#1f3a34", 0.6)), 0.001);
    // The better chair.
    const hide = leather("#1b1d22");
    b.at(0, 0.42, 0, () => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.283 + 0.3;
        rod(b, [0, 0, 0.09], [Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.05], 0.018, trim);
        b.ball(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.03, 0.028, black);
      }
      rod(b, [0, 0, 0.08], [0, 0, 0.4], 0.028, trim, 9);
      b.cushion(0, 0, 0.38, 0.56, 0.52, 0.13, hide, 3.4);
      b.at(
        0,
        0.23,
        0.46,
        () => {
          b.cushion(0, 0.03, 0, 0.54, 0.13, 0.78, hide, 3.2);
          for (const z of [0.22, 0.42]) b.box(0, -0.04, z, 0.42, 0.012, 0.01, black, 0.002);
        },
        { tip: -9 },
      );
      for (const s of TWICE)
        pipe(
          b,
          [
            [s * 0.26, 0.2, 0.42],
            [s * 0.32, 0.12, 0.66],
            [s * 0.31, -0.16, 0.67],
            [s * 0.26, -0.14, 0.44],
          ],
          0.022,
          hide,
          7,
        );
    });
    monitor(b, k, 0.42, y - 0.1, 0.84, 0.44, 0.27, -1);
    b.box(0.42, y - 0.1, 0.764, 0.16, 0.12, 0.012, trim, 0.004);
    rod(b, [0.42, y - 0.1, 0.77], [0.42, y - 0.1, 0.86], 0.014, trim);
    b.box(0.0, y - 0.26, 0.765, 0.24, 0.05, 0.05, BRASS, 0.006);
    if (k.kind > 0) {
      const x = -0.66;
      b.drum(x, y - 0.14, 0.76, 0.075, 0.018, BRASS, { sides: 18 });
      rod(b, [x, y - 0.14, 0.77], [x, y - 0.14, 1.1], 0.01, BRASS);
      b.at(x, y - 0.14, 1.1, () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0.09, 0],
            [0.085, 0.035],
            [0.05, 0.065],
            [0, 0.07],
          ],
          glass("#2f8f5a", 0.9),
          16,
        ),
      );
      b.drum(x, y - 0.14, 1.085, 0.06, 0.02, lit(k, 6), { sides: 12 });
      b.box(-0.3, y + 0.14, 0.764, 0.28, 0.2, 0.05, dark, 0.006);
      b.box(-0.3, y + 0.14, 0.8, 0.22, 0.16, 0.022, matt("#e8e2d0"), 0.002);
      b.box(0.02, y + 0.02, 0.764, 0.16, 0.07, 0.016, black, 0.004);
      for (const s of TWICE)
        rod(
          b,
          [s * 0.04 + 0.02, y + 0.03, 0.775],
          [s * 0.07 + 0.02, y - 0.02, 0.9],
          0.005,
          BRASS,
          5,
        );
    }
    if (k.kind > 1)
      for (let i = 0; i < 3; i++)
        b.at(
          0.72,
          y + 0.24 - i * 0.2,
          0.764,
          () => {
            const c = enamel(["#c8452f", "#1b1d22", "#d8d2c4"][i]!);
            b.box(0, 0, 0, 0.18, 0.13, 0.05, c, 0.014);
            b.cushion(0, 0.02, 0.055, 0.21, 0.04, 0.035, c, 3, 5);
            for (const s of TWICE) b.ball(s * 0.085, 0.02, 0.065, 0.026, c, 0.8);
            b.drum(0, -0.03, 0.05, 0.028, 0.006, chrome, { sides: 12 });
          },
          { spin: 80 },
        );
    if (k.kind > 2) {
      for (const s of TWICE) {
        b.box(0, y + s * 0.4, 0.722, 1.76, 0.012, 0.026, BRASS, 0.003);
        b.box(s * 0.876, y, 0.722, 0.012, 0.8, 0.026, BRASS, 0.003);
        b.box(s * 0.62, y - 0.366, 0.03, 0.46, 0.012, 0.04, BRASS, 0.003);
      }
      // Their own tower, to scale. Nobody has built it yet.
      b.box(-0.05, y - 0.06, 0.764, 0.16, 0.16, 0.018, black, 0.003);
      for (const [x, dy, w, h] of [
        [-0.05, -0.06, 0.085, 0.44],
        [-0.01, -0.09, 0.05, 0.3],
        [-0.095, -0.03, 0.045, 0.22],
      ] as const) {
        b.box(x, y + dy, 0.782, w, w, h, { color: "#20303c", gloss: 0.95 }, 0.003);
        for (let i = 0; i < h / 0.045 - 1; i++)
          b.box(x, y + dy, 0.8 + i * 0.045, w + 0.003, w + 0.003, 0.012, lit(k, 2.4), 0.001);
      }
      rod(b, [-0.05, y - 0.06, 1.22], [-0.05, y - 0.06, 1.32], 0.003, BRASS, 4);
    }
  },
  r_lawman(b, k) {
    const frame = wood(k.color);
    const [w, z0, h] = [1.44, 0.86, 0.86];
    for (const s of TWICE) {
      rod(b, [s * 0.7, 0.05, 0.05], [s * 0.7, 0.05, z0 + h], 0.022, steel("#4a5058"), 8);
      rod(b, [s * 0.7, -0.2, 0.05], [s * 0.7, 0.22, 0.05], 0.022, steel("#4a5058"), 8);
      for (const t of TWICE) b.ball(s * 0.7, t * 0.2, 0.03, 0.03, black);
    }
    b.box(0, 0.04, z0, w, 0.03, h, matt("#a67c4e"), 0.003);
    for (const s of TWICE) {
      b.box(s * (w / 2 - 0.02), 0.03, z0, 0.04, 0.05, h, wood(k.color, "woodZ"), 0.006);
      b.box(0, 0.03, s < 0 ? z0 : z0 + h - 0.04, w, 0.05, 0.04, frame, 0.006);
    }
    const f = 0.02;
    const card = (
      x: number,
      z: number,
      cw: number,
      ch: number,
      color: string,
      tilt: number,
      who = false,
    ) =>
      b.at(
        x,
        f,
        z,
        () => {
          b.box(0, 0, -ch / 2, cw, 0.004, ch, matt(color), 0);
          if (who) {
            b.box(0, -0.003, -ch * 0.36, cw * 0.84, 0.002, ch * 0.8, matt("#59626c"), 0);
            b.cushion(0, -0.005, -ch * 0.34, cw * 0.6, 0.004, ch * 0.3, matt("#20242a"), 2.6, 5);
            b.cushion(0, -0.006, -ch * 0.08, cw * 0.32, 0.004, ch * 0.36, matt("#d0a88a"), 2.2, 5);
          } else
            for (let i = 0; i < 5; i++)
              b.box(
                -cw * 0.03,
                -0.003,
                ch * (0.32 - i * 0.14),
                cw * (0.6 + some(i) * 0.24),
                0.001,
                ch * 0.05,
                matt("#3a3a3a"),
                0,
              );
          b.ball(0, -0.008, ch * 0.42, 0.009, enamel("#d4322b"));
        },
        { roll: tilt },
      );
    // A map of somewhere, and the few they are sure about.
    b.at(
      -0.36,
      f,
      z0 + 0.42,
      () => {
        b.box(0, 0, -0.24, 0.5, 0.004, 0.48, matt("#cfd6c4"), 0);
        for (let i = 0; i < 6; i++)
          b.box(
            -0.2 + i * 0.08,
            -0.003,
            -0.22,
            0.006 + (i % 3) * 0.004,
            0.001,
            0.44,
            matt("#7a8a94"),
            0,
          );
        for (let i = 0; i < 5; i++)
          b.box(
            0,
            -0.003,
            -0.17 + i * 0.09,
            0.47,
            0.001,
            0.006 + (i % 2) * 0.006,
            matt("#7a8a94"),
            0,
          );
        b.at(-0.1, 0, 0, () => b.box(0, -0.0035, -0.24, 0.05, 0.001, 0.48, matt("#6aa0c0"), 0), {
          roll: 12,
        });
      },
      { roll: 1.5 },
    );
    const at: [number, number][] = [
      [0.06, z0 + 0.66],
      [0.33, z0 + 0.68],
      [0.57, z0 + 0.62],
      [0.1, z0 + 0.32],
      [0.36, z0 + 0.34],
      [0.58, z0 + 0.26],
      [-0.44, z0 + 0.52],
      [-0.24, z0 + 0.3],
    ];
    at.slice(0, 6).forEach(([x, z], i) =>
      card(x, z, 0.15, 0.19, ["#ece6d6", "#e6d9b0"][i % 2]!, (some(i) - 0.5) * 12, i % 3 !== 2),
    );
    if (k.kind > 0) {
      const red = enamel("#c8201c");
      for (const [p, q] of [
        [0, 1],
        [1, 2],
        [0, 6],
        [3, 7],
        [1, 4],
        [4, 5],
        [3, 0],
        [2, 4],
      ] as const)
        rod(
          b,
          [at[p]![0], f - 0.012, at[p]![1] + 0.08],
          [at[q]![0], f - 0.012, at[q]![1] + 0.08],
          0.0028,
          red,
          4,
        );
      for (const i of [6, 7])
        b.ball(at[i]![0], f - 0.01, at[i]![1] + 0.08, 0.011, enamel("#d4322b"));
    }
    if (k.kind > 1) {
      for (const s of TWICE)
        pipe(
          b,
          [
            [s * 0.42, 0.06, z0 + h],
            [s * 0.42, 0.0, z0 + h + 0.1],
            [s * 0.42, -0.17, z0 + h + 0.09],
          ],
          0.009,
          BRASS,
        );
      b.at(0, -0.18, z0 + h + 0.05, () => {
        rod(b, [-0.52, 0, 0.03], [0.52, 0, 0.03], 0.03, BRASS, 9);
        b.box(0, 0, -0.004, 0.98, 0.03, 0.01, lit(k, 6), 0.002);
      });
    }
    if (k.kind > 2) {
      b.box(0, -0.02, 0.3, 1.36, 0.34, 0.025, frame, 0.005);
      for (let i = 0; i < 7; i++) {
        const [x, bh] = [-0.57 + i * 0.19, 0.24 + some(i) * 0.05];
        b.box(
          x,
          -0.02,
          0.325,
          0.17,
          0.28,
          bh,
          matt(["#b8955e", "#a68450", "#c2a06a"][i % 3]!),
          0.004,
        );
        b.box(x, -0.162, 0.4, 0.09, 0.003, 0.06, matt("#ece6d6"), 0);
        b.at(x, -0.165, 0.43, () => b.box(0, 0, -0.008, 0.08, 0.002, 0.016, enamel("#c8201c"), 0), {
          roll: -18,
        });
      }
      b.at(0, 0.0, z0 + h - 0.02, () => {
        const pts = Array.from({ length: 14 }, (_, i): V3 => {
          const [r, a] = [i % 2 ? 0.045 : 0.085, (i / 14) * 6.283 + Math.PI / 2];
          return [Math.cos(a) * r, 0, Math.sin(a) * r];
        });
        b.tube(pts, 0.012, BRASS, { sides: 5, shut: true });
        b.at(0, 0.006, 0, () => b.drum(0, 0, 0, 0.055, 0.014, BRASS, { sides: 18 }), { tip: 90 });
      });
    }
  },
  r_fixer(b, k) {
    const shell = enamel(k.color);
    // On a post of its own, until there is a booth to put it in.
    b.box(0, 0.28, 0, 0.34, 0.3, 0.03, steel("#4a5058"), 0.006);
    b.box(0, 0.32, 0.03, 0.14, 0.1, 1.55, steel("#4a5058"), 0.01);
    const phone = (x: number, w = 0.3) => {
      b.box(x, 0.2, 1.02, w, 0.15, 0.52, steel(mixed(k.color, "#3a3f47", 0.75)), 0.016);
      b.box(x, 0.121, 1.4, w * 0.82, 0.008, 0.09, lit(k, 2.2), 0.002);
      for (let i = 0; i < 12; i++)
        b.box(
          x + 0.055 + ((i % 3) - 1) * 0.036,
          0.121,
          1.19 + Math.floor(i / 3) * 0.042,
          0.027,
          0.012,
          0.03,
          chrome,
          0.004,
        );
      b.box(x + 0.055, 0.121, 1.08, 0.09, 0.02, 0.05, black, 0.006);
      rod(b, [x - 0.09, 0.09, 1.14], [x - 0.09, 0.09, 1.36], 0.017, black, 8);
      for (const z of [1.14, 1.36]) b.ball(x - 0.09, 0.085, z, 0.034, black, 0.7);
      pipe(
        b,
        [
          [x - 0.09, 0.09, 1.12],
          [x - 0.11, 0.05, 0.92],
          [x - 0.02, 0.06, 0.82],
          [x + 0.04, 0.14, 1.02],
        ],
        0.009,
        chrome,
      );
    };
    if (k.kind < 2) phone(0);
    else for (const s of TWICE) phone(s * 0.175, 0.29);
    // Numbers, on whatever was to hand.
    b.box(0, 0.14, 0.86, 0.44, 0.26, 0.022, steel("#aab2ba"), 0.005);
    b.at(0.08, 0.1, 0.883, () => b.box(0, 0, 0, 0.17, 0.12, 0.03, matt("#d8c24a"), 0.004), {
      spin: 12,
    });
    b.at(-0.14, 0.08, 0.883, () => b.box(0, 0, 0, 0.07, 0.1, 0.003, matt("#ece6d6"), 0), {
      spin: -20,
    });
    if (k.kind > 0) {
      for (const s of TWICE) {
        b.box(s * 0.39, 0.13, 1.0, 0.02, 0.5, 0.72, shell, 0.008);
        b.box(s * 0.376, 0.13, 1.08, 0.008, 0.38, 0.5, glass("#bcd6da", 0.3), 0.001);
      }
      b.box(0, 0.13, 1.72, 0.8, 0.52, 0.05, shell, 0.012);
      b.box(0, 0.08, 1.708, 0.62, 0.12, 0.012, lit(k, 5), 0.002);
    }
    if (k.kind > 2) {
      for (const x of TWICE)
        for (const y of TWICE) b.box(x * 0.42, y * 0.42, 0, 0.05, 0.05, 2.0, shell, 0.008);
      b.box(0, 0, 0, 0.88, 0.88, 0.035, steel("#4a5058"), 0.006);
      b.box(0, 0, 1.98, 0.92, 0.92, 0.2, shell, 0.018);
      for (const s of TWICE) {
        b.box(0, s * 0.462, 2.02, 0.76, 0.008, 0.12, lit(k, 3.4), 0.002);
        b.box(s * 0.462, 0, 2.02, 0.008, 0.76, 0.12, lit(k, 3.4), 0.002);
        b.box(s * 0.43, 0, 0.1, 0.008, 0.78, 1.86, glass("#cfe2e6", 0.12), 0.001);
        for (const z of [0.72, 1.35]) b.box(s * 0.43, 0, z, 0.024, 0.8, 0.03, shell, 0.004);
        // A handset, on every side of it, so nobody has to ask what it is.
        for (const [x, y] of [[0, s * 0.468]] as const) {
          rod(b, [x - 0.06, y, 2.08], [x + 0.06, y, 2.08], 0.012, black);
          for (const t of TWICE) b.ball(x + t * 0.066, y, 2.066, 0.022, black, 0.8);
        }
      }
      b.box(0, 0.43, 0.1, 0.78, 0.008, 1.86, glass("#cfe2e6", 0.12), 0.001);
    }
  },
  r_nomad(b, k) {
    const iron = rusty(shaded(k.color, 0.9));
    const block = steel(k.color, 0.55);
    for (const s of TWICE) {
      b.box(s * 0.46, 0, 0.05, 0.06, 0.72, 0.05, iron, 0.008);
      for (const t of TWICE)
        b.at(
          s * 0.46,
          t * 0.32,
          0.028,
          () => b.drum(0, 0, -0.016, 0.028, 0.032, rubber, { sides: 12 }),
          { roll: 90 },
        );
      for (const t of TWICE)
        rod(b, [s * 0.46, t * 0.24, 0.09], [s * 0.36, t * 0.1, 0.52], 0.02, iron);
    }
    b.box(0, 0, 0.05, 0.92, 0.06, 0.05, iron, 0.008);
    // The block, its two banks and the fan on the front.
    b.box(0, 0.02, 0.44, 0.74, 0.34, 0.26, block, 0.02);
    b.box(0, 0.02, 0.33, 0.6, 0.28, 0.12, black, 0.018);
    for (const s of TWICE)
      b.at(
        0,
        0.02 + s * 0.08,
        0.66,
        () => {
          b.box(0, 0, 0, 0.7, 0.17, 0.17, block, 0.014);
          b.box(
            0,
            0,
            0.17,
            0.66,
            0.15,
            0.07,
            k.kind > 1 ? chrome : enamel(mixed(k.color, "#c8452f", 0.75)),
            0.024,
          );
          for (let i = 0; i < 4; i++)
            b.drum(-0.24 + i * 0.16, 0, 0.235, 0.018, 0.03, black, { sides: 8 });
        },
        { tip: s * -38 },
      );
    b.at(
      -0.385,
      0.0,
      0.56,
      () => {
        b.drum(0, 0, 0, 0.13, 0.03, black, { sides: 18 });
        for (let i = 0; i < 6; i++)
          b.at(
            0,
            0,
            0.045,
            () =>
              b.at(0.09, 0, 0, () => b.box(0, 0, 0, 0.13, 0.055, 0.006, steel("#8a929a"), 0.002), {
                tip: 24,
              }),
            { spin: i * 60 },
          );
        b.drum(0, 0, 0.03, 0.036, 0.03, chrome, { sides: 12 });
      },
      { roll: -90 },
    );
    b.tube(
      curve(
        [
          [-0.42, 0.13, 0.56],
          [-0.42, 0.02, 0.44],
          [-0.42, -0.16, 0.5],
          [-0.42, -0.1, 0.72],
          [-0.42, 0.06, 0.7],
        ],
        true,
        4,
      ),
      0.01,
      rubber,
      { sides: 5, shut: true },
    );
    if (k.kind < 2)
      for (let i = 0; i < 4; i++)
        pipe(
          b,
          [
            [-0.24 + i * 0.16, -0.17, 0.66],
            [-0.24 + i * 0.16, -0.26, 0.6],
            [-0.2 + i * 0.12, -0.27, 0.46],
          ],
          0.024,
          iron,
          7,
        );
    // An oil can, and a rag that was a shirt.
    b.drum(0.56, -0.3, 0, 0.06, 0.13, enamel("#c8452f"), { sides: 14 });
    b.lathe(
      0.56,
      -0.3,
      0.13,
      [
        [0.06, 0],
        [0.012, 0.05],
        [0.006, 0.13],
      ],
      enamel("#c8452f"),
      10,
    );
    b.cushion(0.36, -0.36, 0, 0.18, 0.13, 0.035, cloth("#6a5a4a"), 2.2, 7);
    if (k.kind > 0) {
      const y = enamel("#e0a32e");
      for (const s of TWICE) b.box(0.5, s * 0.36, 0, 0.09, 0.09, 0.03, black, 0.006);
      for (const s of TWICE) rod(b, [0.5, s * 0.36, 0.02], [0.5, s * 0.06, 1.5], 0.024, y, 8);
      rod(b, [0.52, 0, 1.5], [-0.06, 0, 1.62], 0.032, y, 9);
      for (let i = 0; i < 9; i++)
        b.at(
          -0.02,
          0,
          1.56 - i * 0.045,
          () =>
            b.tube(
              Array.from({ length: 8 }, (_, j): V3 => [
                Math.cos((j / 8) * 6.283) * 0.012,
                0,
                Math.sin((j / 8) * 6.283) * 0.02,
              ]),
              0.0045,
              chrome,
              { sides: 4, shut: true },
            ),
          { spin: (i % 2) * 90 },
        );
      pipe(
        b,
        [
          [-0.02, 0, 1.16],
          [0.02, 0, 1.12],
          [0.0, 0, 1.07],
          [-0.03, 0, 1.09],
        ],
        0.009,
        chrome,
      );
    }
    if (k.kind > 1)
      for (const s of TWICE)
        for (let i = 0; i < 4; i++) {
          const x = -0.24 + i * 0.16;
          pipe(
            b,
            [
              [x, 0.02 + s * 0.2, 0.7],
              [x, 0.02 + s * 0.32, 0.72],
              [x + 0.03, 0.02 + s * 0.37, 0.84],
              [x + 0.09, 0.02 + s * 0.37, 1.0 + i * 0.03],
            ],
            0.026,
            chrome,
            9,
          );
        }
    if (k.kind > 2) {
      b.box(0.03, 0.02, 0.92, 0.5, 0.17, 0.05, block, 0.01);
      b.box(0.03, 0.02, 0.96, 0.44, 0.2, 0.12, chrome, 0.05);
      for (let i = 0; i < 8; i++)
        b.box(-0.15 + i * 0.052, 0.02, 0.965, 0.012, 0.206, 0.112, steel("#6a727a"), 0.004);
      b.box(0.06, 0.02, 1.075, 0.32, 0.16, 0.03, black, 0.008);
      for (const s of TWICE)
        b.at(
          0.06 + s * 0.08,
          -0.02,
          1.1,
          () => {
            b.drum(0, 0, 0, 0.06, 0.05, chrome, { sides: 16 });
            b.drum(0, 0, 0.044, 0.05, 0.008, lit(k, 4), { sides: 14 });
          },
          { tip: 18 },
        );
    }
  },
};
