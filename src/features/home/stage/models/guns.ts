/** The rack, and every weapon there is to hang on it. Each is drawn side on, its muzzle towards
 * +x and its grip at the middle, and laid out by how long it is. */
import type { Hex } from "@/engine/homeRoom";
import type { Builder, Skin } from "../build";
import type { V3 } from "../view";
import {
  black,
  chrome,
  cloth,
  curve,
  enamel,
  leather,
  lit,
  matt,
  mixed,
  plastic,
  rubber,
  steel,
  wood,
  type Make,
} from "./kit";

const GUN = steel("#4a5058", 0.7);
const DARK = steel("#2c3036", 0.66);
const EDGE: Skin = { color: "#e2e9ee", gloss: 0.94, metal: 1 };
const on = (glow: Hex) => lit({ glow, on: true }, 4);
type Shape = { long: number; high: number; draw: (b: Builder) => void };

const barrel = (b: Builder, x0: number, x1: number, z: number, r: number, skin: Skin = DARK) =>
  b.tube(
    [
      [x0, 0, z],
      [x1, 0, z],
    ],
    r,
    skin,
    { sides: 8 },
  );
const grip = (b: Builder, x: number, z: number, skin: Skin, long = 0.1) =>
  b.at(x, 0, z, () => b.box(0, 0, -long, 0.04, 0.028, long, skin, 0.008), { roll: 14 });
const guard = (b: Builder, x: number, z: number) =>
  b.tube(
    curve(
      [
        [x, 0, z],
        [x + 0.01, 0, z - 0.035],
        [x + 0.045, 0, z - 0.032],
        [x + 0.05, 0, z],
      ],
      false,
      3,
    ),
    0.003,
    DARK,
    { sides: 4 },
  );
const block = (
  b: Builder,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  skin: Skin,
  deep = 0.034,
) => b.box((x0 + x1) / 2, 0, z0, x1 - x0, deep, z1 - z0, skin, 0.005);
const stock = (b: Builder, x0: number, x1: number, z: number, skin: Skin, drop = 0.05) => {
  b.at(x1, 0, z, () => b.box((x0 - x1) / 2, 0, -0.018, x1 - x0, 0.032, 0.045, skin, 0.01), {
    roll: -6,
  });
  block(b, x0 - 0.012, x0 + 0.02, z - drop - 0.05, z + 0.028, rubber);
  b.at(
    x1,
    0,
    z - 0.01,
    () => b.box((x0 - x1) / 2, 0, -0.03, (x1 - x0) * 0.95, 0.026, 0.022, skin, 0.006),
    { roll: -16 },
  );
};
const mag = (b: Builder, x: number, z: number, long: number, wide = 0.045) =>
  b.at(x, 0, z, () => b.box(0, 0, -long, wide, 0.024, long, black, 0.005), { roll: -10 });
const pistol = (long: number, tall: number, skin: Skin, hold: Skin, light?: Hex): Shape => ({
  long: long + 0.04,
  high: 0.17,
  draw(b) {
    block(b, -long * 0.28, long * 0.72, 0, tall, skin, 0.03);
    block(b, -long * 0.24, long * 0.5, -0.018, 0.002, DARK, 0.026);
    barrel(b, long * 0.7, long * 0.76, tall * 0.6, 0.008, black);
    for (let i = 0; i < 4; i++)
      block(
        b,
        -long * 0.25 + i * 0.011,
        -long * 0.25 + i * 0.011 + 0.004,
        tall * 0.2,
        tall * 0.85,
        black,
        0.032,
      );
    grip(b, -long * 0.16, -0.01, hold);
    guard(b, -long * 0.02, -0.014);
    if (light) block(b, long * 0.05, long * 0.6, tall * 0.42, tall * 0.55, on(light), 0.033);
  },
});
const rifle = (
  long: number,
  {
    body = GUN,
    hold = plastic("#22252b"),
    clip = 0.13,
    fat = 0.009,
    scope = false,
    light = undefined as Hex | undefined,
  },
): Shape => ({
  long,
  high: 0.24,
  draw(b) {
    const [l, r] = [-long * 0.42, long * 0.58];
    stock(b, l, l + long * 0.26, 0.02, hold);
    block(b, l + long * 0.24, l + long * 0.56, -0.012, 0.052, body, 0.042);
    block(b, l + long * 0.54, l + long * 0.78, -0.002, 0.042, hold, 0.044);
    barrel(b, l + long * 0.76, r, 0.022, fat);
    barrel(b, r - 0.05, r - 0.005, 0.022, fat * 1.7, black);
    grip(b, l + long * 0.3, -0.008, hold);
    guard(b, l + long * 0.34, -0.01);
    if (clip) mag(b, l + long * 0.48, -0.006, clip);
    block(b, l + long * 0.28, l + long * 0.7, 0.05, 0.06, black, 0.018);
    if (scope) {
      barrel(b, l + long * 0.3, l + long * 0.52, 0.092, 0.017, black);
      barrel(b, l + long * 0.5, l + long * 0.56, 0.092, 0.023, black);
      for (const x of [0.36, 0.48])
        block(b, l + long * x, l + long * x + 0.014, 0.055, 0.082, black, 0.014);
    }
    if (light) block(b, l + long * 0.3, l + long * 0.52, 0.018, 0.026, on(light), 0.045);
  },
});
const tubeGun = (
  long: number,
  r: number,
  skin: Skin,
  more: (b: Builder) => void = () => {},
): Shape => ({
  long,
  high: 0.28,
  draw(b) {
    barrel(b, -long / 2, long / 2, 0.03, r, skin);
    barrel(b, long / 2 - 0.05, long / 2, 0.03, r * 1.16, black);
    grip(b, -0.02, 0.03 - r, black);
    grip(b, 0.16, 0.03 - r, black, 0.08);
    guard(b, 0.01, 0.03 - r);
    more(b);
  },
});
const blade = (b: Builder, points: readonly V3[], r: number, skin: Skin = EDGE) =>
  b.tube(points, r, skin, { sides: 4 });

/** A shape for every weapon in the catalogue. */
export const WEAPON_SHAPES: Record<string, Shape> = {
  medium_pistol: pistol(0.19, 0.04, GUN, black),
  heavy_pistol: pistol(0.24, 0.05, steel("#8a929a", 0.75), wood("#5a3a24", "woodZ")),
  very_heavy_pistol: pistol(0.3, 0.06, DARK, leather("#6b2a24"), "#ff4a3a"),
  malorian_3516: pistol(0.36, 0.062, steel("#c9ced4", 0.86), leather("#1b1d22"), "#ffb02e"),
  air_pistol: pistol(0.22, 0.05, plastic("#d86a2a"), plastic("#2a2d33"), "#5dff9b"),
  stun_gun: pistol(0.18, 0.055, plastic("#d8b02e"), plastic("#23262b"), "#35e0ff"),
  dartgun: {
    long: 0.3,
    high: 0.17,
    draw(b) {
      pistol(0.2, 0.038, plastic("#e4e6e8"), black).draw(b);
      barrel(b, 0.13, 0.24, 0.022, 0.006, chrome);
      b.at(0.02, 0, 0.055, () => barrel(b, -0.05, 0.05, 0, 0.012, on("#5dff9b")));
    },
  },
  smg: {
    long: 0.42,
    high: 0.22,
    draw(b) {
      block(b, -0.12, 0.13, 0, 0.06, GUN, 0.04);
      barrel(b, 0.12, 0.22, 0.03, 0.01);
      grip(b, -0.02, 0, black);
      guard(b, 0.01, 0);
      mag(b, 0.09, 0, 0.13, 0.034);
      b.tube(
        [
          [-0.12, 0, 0.05],
          [-0.2, 0, 0.045],
          [-0.2, 0, -0.03],
        ],
        0.006,
        DARK,
        { sides: 5 },
      );
    },
  },
  heavy_smg: rifle(0.6, { clip: 0.16, body: DARK, fat: 0.013 }),
  shotgun: {
    long: 0.95,
    high: 0.2,
    draw(b) {
      const w = wood("#7a4a2a");
      stock(b, -0.42, -0.16, 0.02, w);
      block(b, -0.18, 0.06, -0.008, 0.05, GUN, 0.042);
      for (const z of [0.012, 0.038]) barrel(b, 0.05, 0.53, z, 0.013);
      block(b, 0.14, 0.32, -0.014, 0.024, w, 0.05);
      guard(b, -0.11, -0.006);
    },
  },
  assault_rifle: rifle(0.9, { light: "#35e0ff" }),
  sniper_rifle: rifle(1.18, { clip: 0.07, scope: true, hold: plastic("#4a4f3a"), fat: 0.011 }),
  hurricane_assault: rifle(0.98, {
    clip: 0.2,
    fat: 0.02,
    body: enamel("#7a2f2a"),
    light: "#ffb02e",
  }),
  rhinemetall_railgun: {
    long: 1.2,
    high: 0.26,
    draw(b) {
      stock(b, -0.5, -0.2, 0.02, plastic("#d8d2c4"));
      block(b, -0.24, 0.1, -0.02, 0.07, plastic("#d8d2c4"), 0.05);
      for (const z of [0.0, 0.048]) block(b, 0.08, 0.68, z, z + 0.018, DARK, 0.03);
      block(b, 0.1, 0.66, 0.026, 0.038, on("#35e0ff"), 0.014);
      for (let i = 0; i < 5; i++)
        block(b, 0.14 + i * 0.11, 0.165 + i * 0.11, -0.008, 0.074, plastic("#d8d2c4"), 0.046);
      grip(b, -0.14, -0.016, black);
      guard(b, -0.11, -0.018);
    },
  },
  tsunami_helix: {
    long: 0.9,
    high: 0.26,
    draw(b) {
      rifle(0.84, { clip: 0, body: enamel("#2f4a68"), light: "#8a5cff" }).draw(b);
      b.tube(
        Array.from({ length: 40 }, (_, i): V3 => [
          0.12 + i * 0.008,
          Math.cos(i * 0.75) * 0.024,
          0.022 + Math.sin(i * 0.75) * 0.024,
        ]),
        0.005,
        chrome,
        { sides: 4 },
      );
      b.at(0.02, 0.014, -0.05, () => b.drum(0, 0, 0, 0.055, 0.03, black, { sides: 14 }), {
        tip: 90,
      });
    },
  },
  shrieker: {
    ...tubeGun(0.6, 0.026, plastic("#23262b"), (b) =>
      b.at(
        0.3,
        0,
        0.03,
        () =>
          b.lathe(
            0,
            0,
            0,
            [
              [0.026, 0],
              [0.04, 0.03],
              [0.075, 0.07],
              [0.07, 0.07],
              [0.03, 0.02],
              [0, 0.02],
            ],
            enamel("#d8b02e"),
            14,
          ),
        { roll: 90 },
      ),
    ),
    long: 0.76,
  },
  microwaver: tubeGun(0.55, 0.028, plastic("#d8d2c4"), (b) => {
    block(b, 0.2, 0.34, -0.03, 0.09, DARK, 0.05);
    for (const z of [-0.012, 0.022, 0.056])
      block(b, 0.335, 0.345, z, z + 0.018, on("#ff7a4a"), 0.04);
  }),
  grenade_launcher: {
    long: 0.72,
    high: 0.24,
    draw(b) {
      stock(b, -0.36, -0.12, 0.02, wood("#6b4528"));
      b.at(0, 0, 0.02, () => b.drum(0, 0, -0.05, 0.062, 0.11, DARK, { sides: 12 }), { roll: 90 });
      barrel(b, 0.05, 0.36, 0.03, 0.03, GUN);
      grip(b, -0.12, 0.0, black);
      guard(b, -0.09, -0.004);
      grip(b, 0.18, 0.0, black, 0.07);
    },
  },
  cowboy_u56: {
    long: 0.84,
    high: 0.26,
    draw(b) {
      stock(b, -0.42, -0.14, 0.02, leather("#6b4528"));
      b.at(
        0,
        0,
        0.024,
        () => b.drum(0, 0, -0.07, 0.078, 0.14, steel("#c9a24a", 0.8), { sides: 14 }),
        { roll: 90 },
      );
      barrel(b, 0.06, 0.42, 0.036, 0.034, DARK);
      barrel(b, 0.37, 0.42, 0.036, 0.041, steel("#c9a24a", 0.8));
      grip(b, -0.14, 0.0, leather("#6b4528"));
      guard(b, -0.11, -0.006);
    },
  },
  rocket_launcher: tubeGun(1.15, 0.052, matt("#55603f"), (b) => {
    b.at(
      0.57,
      0,
      0.03,
      () =>
        b.lathe(
          0,
          0,
          0,
          [
            [0.05, 0],
            [0.05, 0.03],
            [0.03, 0.08],
            [0, 0.11],
          ],
          enamel("#c8452f"),
          12,
        ),
      { roll: 90 },
    );
    block(b, -0.06, 0.04, 0.078, 0.12, black, 0.03);
  }),
  flamethrower: tubeGun(0.8, 0.02, DARK, (b) => {
    for (const y of [-0.02, 0.02])
      b.at(-0.24, y, -0.08, () => barrel(b, -0.13, 0.13, 0, 0.034, enamel("#c8452f")));
    b.tube(
      curve(
        [
          [-0.1, 0, -0.08],
          [-0.02, -0.02, -0.12],
          [0.06, 0, 0.0],
        ],
        false,
        4,
      ),
      0.008,
      rubber,
      { sides: 6 },
    );
    b.ball(0.42, 0, 0.012, 0.012, on("#ff7a2a"));
  }),
  bows_crossbows: {
    long: 1.05,
    high: 0.32,
    draw(b) {
      const limb = curve(
        [
          [-0.5, 0, -0.06],
          [-0.34, 0, 0.09],
          [-0.09, 0, 0.13],
          [0, 0, 0.1],
          [0.09, 0, 0.13],
          [0.34, 0, 0.09],
          [0.5, 0, -0.06],
        ],
        false,
        4,
      );
      b.tube(limb, 0.012, enamel("#2f6f73"), { sides: 6 });
      block(b, -0.06, 0.06, 0.082, 0.13, leather("#3a2a20"), 0.034);
      b.tube(
        [
          [-0.5, 0, -0.06],
          [0.5, 0, -0.06],
        ],
        0.0016,
        matt("#e8e0cc"),
        { sides: 3 },
      );
      for (const s of [-1, 1])
        b.at(s * 0.49, 0, -0.05, () => b.drum(0, 0, -0.008, 0.026, 0.016, DARK, { sides: 12 }), {
          tip: 90,
        });
    },
  },
  light_melee: {
    long: 0.34,
    high: 0.07,
    draw(b) {
      blade(
        b,
        [
          [0.0, 0, 0],
          [0.13, 0, 0.004],
          [0.2, 0, 0.012],
        ],
        0.013,
      );
      block(b, -0.012, 0.0, -0.026, 0.026, DARK, 0.018);
      barrel(b, -0.13, -0.01, 0, 0.012, leather("#3a2a20"));
    },
  },
  medium_melee: {
    long: 0.6,
    high: 0.1,
    draw(b) {
      b.at(0.04, 0, 0, () => block(b, 0, 0.36, -0.022, 0.034, EDGE, 0.007));
      block(b, 0.06, 0.38, 0.03, 0.036, black, 0.009);
      block(b, 0.026, 0.044, -0.036, 0.042, DARK, 0.022);
      barrel(b, -0.16, 0.03, 0, 0.014, cloth("#7a2f2a"));
    },
  },
  heavy_melee: {
    long: 0.95,
    high: 0.1,
    draw(b) {
      b.tube(
        Array.from({ length: 9 }, (_, i): V3 => [
          -0.06 + i * 0.078,
          0,
          0.04 * Math.sin((i / 8) * Math.PI) - 0.01,
        ]),
        0.012,
        EDGE,
        { sides: 4 },
      );
      b.at(-0.07, 0, -0.01, () => b.drum(0, 0, 0, 0.034, 0.01, steel("#c9a24a"), { sides: 12 }), {
        roll: 90,
      });
      barrel(b, -0.36, -0.07, -0.01, 0.015, cloth("#23272f"));
    },
  },
  very_heavy_melee: {
    long: 1.05,
    high: 0.24,
    draw(b) {
      // A chainsaw on a pole, near enough.
      barrel(b, -0.5, 0.06, 0, 0.017, wood("#5a3a24"));
      block(b, -0.02, 0.14, -0.05, 0.05, enamel("#c8452f"), 0.06);
      block(b, 0.12, 0.52, -0.034, 0.034, GUN, 0.014);
      for (let i = 0; i < 13; i++)
        for (const z of [-0.042, 0.034])
          block(b, 0.13 + i * 0.029, 0.148 + i * 0.029, z, z + 0.01, EDGE, 0.01);
    },
  },
  kendachi_mono_three: {
    long: 1.0,
    high: 0.12,
    draw(b) {
      b.tube(
        Array.from({ length: 9 }, (_, i): V3 => [
          -0.06 + i * 0.082,
          0,
          0.045 * Math.sin((i / 8) * Math.PI) - 0.01,
        ]),
        0.011,
        EDGE,
        { sides: 4 },
      );
      b.tube(
        Array.from({ length: 9 }, (_, i): V3 => [
          -0.06 + i * 0.081,
          -0.004,
          0.045 * Math.sin((i / 8) * Math.PI) - 0.02,
        ]),
        0.004,
        on("#ff3d7f"),
        { sides: 4 },
      );
      block(b, -0.09, -0.06, -0.036, 0.02, black, 0.034);
      barrel(b, -0.38, -0.08, -0.01, 0.016, plastic("#d8d2c4"));
    },
  },
  stun_baton: {
    long: 0.6,
    high: 0.07,
    draw(b) {
      barrel(b, -0.26, -0.06, 0, 0.018, rubber);
      barrel(b, -0.06, 0.28, 0, 0.014, black);
      for (let i = 0; i < 4; i++)
        barrel(b, 0.06 + i * 0.055, 0.08 + i * 0.055, 0, 0.018, on("#35e0ff"));
    },
  },
  battleglove: {
    long: 0.36,
    high: 0.16,
    draw(b) {
      b.at(
        -0.16,
        0,
        0,
        () =>
          b.lathe(
            0,
            0,
            0,
            [
              [0, 0],
              [0.058, 0],
              [0.05, 0.16],
              [0, 0.16],
            ],
            enamel("#7a2f2a"),
            12,
          ),
        { roll: 90 },
      );
      b.box(0.06, 0, -0.05, 0.12, 0.06, 0.1, steel("#8a929a", 0.75), 0.014);
      for (let i = 0; i < 4; i++)
        b.box(0.135, 0, -0.05 + i * 0.026, 0.05, 0.056, 0.022, DARK, 0.006);
      block(b, -0.12, 0.0, 0.04, 0.052, on("#ffb02e"), 0.02);
    },
  },
};
/** A compact piece that fits between the vise and the lamp. */
export function benchPiece(arms: readonly string[]) {
  for (const id of arms) {
    const shape = WEAPON_SHAPES[id];
    if (shape && shape.long <= 0.62 && shape.high <= 0.26) return shape;
  }
  return undefined;
}
/** How many go up. Whatever else they own is in the drawer. */
export const ON_THE_RACK = 7;

export const RACK: Record<string, Make> = {
  gun_rack(b, k) {
    const [w, , h] = k.good.size;
    const mesh = steel(k.color, 0.5);
    b.box(0, 0.035, -h / 2, w, 0.02, h, matt(mixed(k.color, "#8f9499", 0.42)), 0.004);
    for (const s of [-1, 1]) {
      b.box(s * (w / 2 - 0.02), 0.01, -h / 2, 0.04, 0.05, h, mesh, 0.006);
      b.box(0, 0.01, s < 0 ? -h / 2 : h / 2 - 0.04, w, 0.05, 0.04, mesh, 0.006);
    }
    for (let i = 1; i < 7; i++)
      b.box(0, 0.022, -h / 2 + (i * h) / 7, w - 0.08, 0.01, 0.016, mesh, 0.002);
    for (const s of [-1, 1]) {
      const x = s * (w * 0.5 - 0.028);
      for (const z of [-0.33, 0.28]) {
        b.box(x, -0.021, h * z, 0.047, 0.019, 0.127, black, 0);
        b.box(x, -0.032, h * z + 0.03, 0.026, 0.005, 0.061, lit(k, 1.6), 0);
      }
      b.box(x, -0.016, -h * 0.5, 0.094, 0.051, 0.063, steel("#84919a"), 0.004);
      b.box(x, -0.016, h * 0.5 - 0.066, 0.094, 0.051, 0.063, steel("#84919a"), 0.004);
    }
    const unit = w * 0.5 - 0.185;
    b.box(unit, -0.017, -h * 0.5 - 0.017, 0.248, 0.092, 0.092, black, 0.008);
    for (let i = 0; i < 7; i++)
      b.box(
        unit - 0.084 + i * 0.026,
        -0.066,
        -h * 0.5 + 0.01,
        0.016,
        0.006,
        0.027,
        i < Math.min(ON_THE_RACK, k.arms.length) ? lit(k, 2.1) : steel("#55545c"),
        0,
      );
    b.box(0, -0.03, h / 2 - 0.02, w * 0.9, 0.05, 0.02, black, 0.004);
    b.box(0, -0.034, h / 2 - 0.024, w * 0.86, 0.028, 0.006, lit(k, 3.4), 0.001);
    // Long ones across the middle one above another, short ones two to a row under them.
    const up = k.arms.flatMap((id) => WEAPON_SHAPES[id] ?? []).slice(0, ON_THE_RACK);
    const hang = (g: Shape, x: number, z: number) => {
      b.at(x, -0.034, z, () => g.draw(b));
      for (const s of [-1, 1])
        b.tube(
          [
            [x + s * g.long * 0.26, 0.03, z - 0.018],
            [x + s * g.long * 0.26, -0.054, z - 0.018],
            [x + s * g.long * 0.26, -0.058, z + 0.004],
          ],
          0.005,
          chrome,
          { sides: 5 },
        );
    };
    const rows: Shape[][] = [];
    for (const g of [...up].sort((p, q) => q.long - p.long)) {
      const row = rows.find(
        (r) => r.length < 3 && r.reduce((n, o) => n + o.long + 0.09, g.long) < w - 0.12,
      );
      if (row) row.push(g);
      else rows.push([g]);
    }
    const tall = rows.map((row) => Math.max(...row.map((g) => g.high)));
    const spare = h - 0.16 - tall.reduce((n, v) => n + v, 0);
    let z = h / 2 - 0.08;
    rows.forEach((row, i) => {
      const gap = spare / (rows.length + 1);
      z -= gap + tall[i]! * 0.42;
      const wide = row.reduce((n, g) => n + g.long, 0) + 0.09 * (row.length - 1);
      let x = -wide / 2;
      for (const g of row) {
        hang(g, x + g.long / 2, z);
        x += g.long + 0.09;
      }
      z -= tall[i]! * 0.58;
    });
  },
};
