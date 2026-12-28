import { set, type Features } from "./acting";
import { beat, neon, patch } from "./movement";
import { plate, sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Surface, type Vec } from "./stage";

// The long pause is in the hand. The warm reflection doesn't cross both
// lenses until the last fraction of the turn.
const faces: Features[] = [
  {
    eyes: [
      [174, 186, 14.3],
      [247, 164, 15],
    ],
    centre: [246, 179],
    jaw: 322,
    nose: [211, 219],
    head: "M142 178 L128 143 Q121 79 164 50 Q227 4 301 46 Q346 64 349 145 Q370 145 366 188 L359 226 L345 242 L332 232 Q318 309 249 320 Q189 334 173 273 Q165 244 147 217 L136 217 L134 202 L126 200 L124 188Z",
    fringe: (x, y) => Math.max(ease(104, 54, y), ease(154, 129, x) * ease(177, 128, y)),
    blinks: [1.14, 3.95],
  },
  {
    eyes: [
      [234.5, 81.6, 5.8],
      [266, 73.4, 6.6],
    ],
    centre: [263, 78],
    jaw: 134,
    nose: [249, 96],
    head: "M218 79 Q199 43 230 26 Q267 4 291 28 Q306 38 307 62 Q319 63 315 81 L310 105 L302 99 L297 115 Q276 135 259 134 Q242 138 226 107 L221 97 L216 97 L212 83Z",
    fringe: (_, y) => ease(54, 19, y),
    blinks: [0.72, 3.77],
  },
  {
    eyes: [
      [225.8, 95, 7.1],
      [264.8, 79.5, 8],
    ],
    centre: [230, 82],
    jaw: 160,
    nose: [249, 112],
    head: "M181 103 L168 79 Q152 31 207 9 Q269 -7 289 65 Q306 57 306 99 L299 110 L297 135 Q280 173 242 157 L219 148 L207 137 Q188 133 183 104Z",
    fringe: (x, y) => Math.max(ease(44, 14, y), ease(186, 166, x) * ease(90, 65, y)),
    blinks: [1.24, 3.39],
  },
];
const tap = (s: number) => beat(s, 0.13, 0.64, 0.91) - 0.25 * beat(s, 0.89, 1.07, 1.71);
const hand = (i: number, t: number) => {
  const roll =
    i === 0
      ? -6.7 * beat(t, 0.14, 0.58, 1.48)
      : i === 1
        ? 5.86 * beat(t, 0.23, 1.15, 2.43)
        : 10.75 * tap(t);
  return joint(i === 0 ? [123, 636, 161] : i === 1 ? [140, 177, 162] : [66, 239, 162], [
    0.42 * roll,
    -0.28 * roll,
    roll,
  ]);
};

// Let a single cooled fleck separate on the short upward flick. Its
// trajectory ends behind the lip of the tray rather than on the hand.
const ash: Surface = {
  name: "falling ash",
  depth: () => 0,
  rig: () => ({}),
  prop: {
    columns: 6,
    rows: 4,
    frame(t) {
      const dt = t - 0.73;
      const [x, y] = hand(2, 0.73)([136, 242, 175]);
      const drop = dt * (dt * 389 - 24),
        a = dt * 17;
      return (u, v) => {
        const r = dt >= 0 && y + drop < 301 ? 1.74 * (0.88 + Math.cos(7 * u + 13 * v) * 0.12) : 0;
        const h = (u * 2 - 1) * r,
          k = (v - 0.5) * r;
        const glow = 75 + 80 * u + 15 * Math.sin(a);
        return [
          [
            x + h * Math.cos(a) - k * Math.sin(a) - dt * 29,
            y + h * Math.sin(a) + k * Math.cos(a) + drop,
            204,
          ],
          [glow + 27, glow, glow - 13],
        ];
      };
    },
  },
};

// Rebuild only the strip of dark sleeve behind the old plume. Keep
// the smouldering butt and its reflection in the far rim of the tray.
const cloth = patch([97, 254, 135, 298], (x, y) => {
  const centre = 111 + 10 * ease(286, 268, y);
  const opacity = ease(16, 7, Math.abs(x - centre)) * ease(254, 263, y) * ease(297, 293, y);
  return [x + 27, y, opacity, 1.13];
});

// The slow curl in the tray starts below his hand. Its denser strand
// follows the air displaced by the wrist. The fleck passes in front.
const smoke: Surface = {
  name: "smoke in the tray",
  depth: () => 68,
  rig: () => ({}),
  prop: {
    columns: 23,
    rows: 57,
    frame: (t) => (u, v) => {
      const age = 1.8 * v + 0.62 * v * v;
      const eddy = Math.sin(7.3 * (age - t) + 1.3 * v);
      const phase = 1.2 + 4.13 * (age - t) + 0.54 * eddy;
      const spread = 5.2 + 10 * v + 1.7 * eddy;
      const curl = (2.2 + 5.6 * v) * Math.sin(phase) + 1.15 * Math.cos(phase * 2.3 + age);
      const wake = beat(t - 0.25 * v, 0.48, 0.98, 1.62);
      const x = 112 + ease(0, 0.2, v) * (v * (9 - 6 * Math.sin(1.97 * t)) + curl - 10 * wake * v);
      const across = 2 * u - 1;
      const thread = across - 0.34 * Math.sin(1.22 * phase + v);
      const split = across + 0.41 * Math.cos(phase + 1.54 * v);
      const alpha =
        (0.152 * bell(across, 0.65) + 0.142 * bell(thread, 0.17) + 0.128 * bell(split, 0.12)) *
        (0.9 + 0.26 * Math.cos(1.39 * phase) + 0.13 * Math.sin(11 * across + 11.7 * (age - t))) *
        ease(0, 0.1, v) *
        ease(1, 0.42, v);
      return [
        [
          x + spread * across,
          298.5 - (47 + 4.1 * Math.sin(1.87 * t)) * v,
          68 + 5 * Math.cos(phase),
        ],
        [161, 165, 175],
        alpha,
      ];
    },
  },
};

const gesture = (i: number): Surface => {
  const first = i === 0,
    raised = i === 1;
  const [cx, cy] = first ? [169, 572] : raised ? [184, 106] : [136, 242];
  return {
    name: "fingers around paper",
    path: first
      ? "M68 680 L86 621 L84 588 L90 547 L111 524 L134 511 Q142 492 180 510 Q202 495 208 533 L196 553 L210 571 Q211 594 185 576 L174 584 Q207 621 192 626 L181 626 Q180 651 154 629 L143 681Z"
      : raised
        ? "M124 193 L131 159 L143 144 L157 122 L166 117 L184 113 L180 104 L186 102 L196 112 Q218 114 212 126 L204 126 L213 137 Q216 152 196 143 L196 160 Q194 166 186 158 L162 167 L149 193Z"
        : "M54 259 L69 214 L78 197 L90 188 Q98 175 131 196 L145 211 Q148 223 134 219 L141 244 L134 245 L125 224 Q136 260 116 249 Q106 265 99 245 L88 243 L72 266Z",
    step: 1,
    depth: (x, y) => 165 + 13 * arc((x - cx + 7) / (first ? 63 : 42)) + 7 * bell(y - cy, 27),
    rig(t) {
      const hinge = hand(i, t);
      return {
        move: (p) =>
          hinge(
            p,
            first ? ease(654, 584, p[1]) : raised ? ease(181, 147, p[1]) : ease(64, 97, p[0]),
          ),
        light: ([x, y]) => {
          const tip = spot(x, y, cx, cy, first ? 5 : 2.5, first ? 4 : 2.5);
          const coal = tip * (17 + 93 * beat(t, 0.3, 0.64, 1.05));
          return [coal, 0.33 * coal, 0.12 * coal];
        },
      };
    },
  };
};

function dinh(i: number) {
  const first = i === 0,
    raised = i === 1,
    face = faces[i]!;
  const scale = first ? 1 : raised ? 0.42 : 0.54;
  const [cx, cy] = first ? [213, 177] : raised ? [250, 78] : [245, 88];
  const level = (t: number) =>
    ease(first ? 0.34 : raised ? 0.31 : 0.91, first ? 1.38 : raised ? 1.84 : 1.86, t);
  const follow = (t: number) => 0.39 * level(t) + 0.61 * ease(1.32, 2.24, t);
  const down = (t: number) => beat(t, 0.08, raised ? 0.82 : 0.72, raised ? 1.65 : 1.34);
  const backdrop: Surface = {
    ...(first
      ? {
          ...set(plate("city")),
          reveal: (x: number, y: number) =>
            ease(73, 118, x) * ease(422, 365, x) * ease(362, 315, y),
        }
      : { ...set(), clearance: 8 }),
    rig(t) {
      // The existing wisp at the filter bends with the wrist, with a
      // progressively longer delay for the smoke further above the tip.
      if (!raised) return {};
      const drift = hand(i, t);
      return {
        move: (p: Vec) => {
          const height = 106 - p[1];
          const weight = ease(49, 11, Math.abs(p[0] - 181)) * ease(58, 9, Math.abs(height));
          const phase = height * 0.13 - 4.3 * t;
          return add(
            drift(p, weight),
            [2.2 * Math.sin(phase), -2.4 * Math.sin(t * 2.7), 1],
            weight * ease(1, 22, height) * beat(t, 0, 0.63, 3.92),
          );
        },
      };
    },
  };
  return sitting({
    source: first ? "cast/dinh-bao-tran" : "life-wave-three-v1/cast-dinh-bao-tran-" + (i + 1),
    seconds: first ? 4.92 : raised ? 4.75 : 4.49,
    face,
    back: backdrop,
    lining: { clearance: 5, underpaint: i === 2 ? cloth : undefined },
    throat: first ? [246, 387] : raised ? [268, 164] : [259, 186],
    shape: first
      ? "M6 688 L55 553 L98 455 L143 410 L129 390 L202 323 L225 277 L338 214 L368 257 L387 312 L488 342 L514 355 L514 690Z"
      : raised
        ? "M88 338 L100 254 L114 194 L153 173 L154 214 L182 185 L217 161 L215 154 L256 126 L295 76 L320 103 L330 122 L337 132 Q388 117 418 154 L481 221 L343 344Z"
        : "M65 303 L132 189 L162 154 L210 137 L261 128 L293 94 L314 95 L331 122 L361 126 Q395 120 428 171 L478 325 L162 325Z",
    weight: (x, y) =>
      ease(first ? 579 : 258, first ? 383 : 172, y) *
      ease(first ? 107 : 151, first ? 201 : 222, x) *
      ease(first ? 480 : 416, first ? 345 : 340, x),
    body: (t) =>
      joint(
        first ? [245, 530, 17] : [257, 246, 22],
        [0.56 * follow(t), 0.48 * level(t), 1.48 * follow(t)],
        [-2.45 * scale * follow(t), -1.77 * scale * Math.sin(t * 1.39), 6.5 * scale * follow(t)],
      ),
    perform: (t) => ({
      turn: [
        1.53 * level(t) - 3.32 * down(t) - 1.88 * follow(t),
        4.68 * level(t),
        (raised ? 2.61 : 5.4) * level(t),
      ],
      gaze: (raised ? 0.42 : 0.87) * beat(t, 0.065, 0.27, 1.08),
      glance: -4.48 * down(t) + 4.01 * level(t),
      light: ([x, y]) => {
        const u = (x - cx) / scale,
          v = (y - cy) / scale + (raised ? 0.21 : first ? 0.31 : 0.39) * u;
        const lens = spot(u, v, -41, 1, 19, 13) + spot(u, v, 32, -2, 26, 13);
        const temple = spot(u, v, 85, -7, 24, 5);
        const reflected = bell(u + v * 0.56 + 79 - 134 * level(t), 5) * lens;
        return add(
          [76 * reflected, 44 * reflected, 9 * reflected],
          neon(-1, u - 130 + 110 * t, 15),
          temple + 0.34 * spot(u, v, -67, -65, 48, 54),
        );
      },
    }),
    bounce: (x, y, t) => {
      const clip = first
        ? spot(x, y, 354, 501, 3.8, 22)
        : raised
          ? spot(x, y, 338, 202, 2, 10)
          : spot(x, y, 327, 243, 2, 8);
      const pin = beat(t, 0.8, 1.09, 1.47) * clip;
      return [66 * pin, 52 * pin, 21 * pin];
    },
    foreground: i === 2 ? [gesture(i), smoke, ash] : [gesture(i)],
  });
}
export const dinhTakes = { dinh: dinh(0), "dinh-2": dinh(1), "dinh-3": dinh(2) };
