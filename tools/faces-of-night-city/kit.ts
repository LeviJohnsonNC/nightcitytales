import { set } from "./acting";
import { plate, sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Light } from "./stage";

// Wrist on the viewer's left. A small hitch of the orange jacket. Finger
// segments and stickers stay together on the same side of the zip.
const hitch = (t: number) =>
  0.88 * bell(t - 0.56, 0.243) + 0.27 * bell(t - 0.89, 0.27) - 0.14 * bell(t - 1.16, 0.19);
const chin = (t: number) => ease(0.17, 1.09, t) - 0.2 * ease(1.39, 3.06, t);
const breathe = (t: number) => Math.sin(t * 1.86);
const turn = (t: number) =>
  joint(
    [240, 480, 28],
    [-1.34 * chin(t), 0.61 * chin(t), -0.45 * chin(t)],
    [-0.8 * chin(t), -2.93 * hitch(t) - 1.24 * breathe(t), 3.6 * chin(t)],
  );
const shade = (x: number, y: number, t: number): Light => {
  const cold = bell(x + 0.4 * y - 69 - 391 * t, 26);
  const warm = bell(x - 0.26 * y - 428 + 248 * t, 33);
  return [36 * warm - 3 * cold, 19 * cold + 2 * warm, 37 * cold + 27 * warm];
};

export const kit = sitting({
  source: "cast/kit-mwangi",
  seconds: 4.17,
  face: {
    eyes: [
      [189.1, 180.8, 15.9],
      [252.6, 152.9, 17.2],
    ],
    centre: [251, 168],
    nose: [224, 199],
    lip: [264.1, 223],
    jaw: 284,
    head: `M144 216 L138 208 L142 196 L132 186 L124 186 L116 167 L108 162 L102 142 L98 137 L106 125
      L104 105 L100 90 L111 74 L119 73 L123 60 L139 51 L136 40 L152 33 L160 20 L179 13 L200 8
      L235 16 L267 13 L279 29 L300 30 L302 43 L314 47 L311 56 L325 73 L324 86 L335 130 L341 130
      Q357 159 335 193 L335 212 L330 214 L328 194 L320 195 Q318 220 311 231 Q281 269 252 282
      Q236 291 219 275 Q177 239 174 212 L169 188 L157 203 L149 199 L154 213 Z`,
    fringe: (x, y) =>
      Math.max(ease(170, 137, x), ease(86, 36, y), ease(303, 321, x) * ease(125, 81, y)),
    blinks: [0.73, 3.31],
  },
  shape: `M-1 686 L-1 489 L28 468 L40 442 L55 428 L59 402 L91 351 L116 331 L152 312 L144 303
    L155 283 L160 259 L170 247 L187 236 L217 200 L334 175 L333 201 L370 206 L406 224 L419 266
    L437 288 L441 308 L485 333 L515 391 L515 688Z`,
  throat: [256, 338],
  weight: (x, y) => ease(544, 338, y) * ease(27, 132, x) * ease(512, 387, x),
  body: turn,
  perform: (t) => ({
    turn: [4.67 * chin(t) - 1.83 * bell(t - 1.39, 0.3), 4.28 * chin(t), 5.67 * chin(t)],
    glance: 5.54 * ease(0.18, 0.39, t),
    mouth: 0.89 * bell(t - 1.13, 0.38),
    light: ([x, y]) => {
      const fittings =
        spot(x, y, 314, 129, 9, 18) + spot(x, y, 282, 107, 3, 4) + spot(x, y, 332, 201, 4, 13);
      const soft = spot(x, y, 123, 141, 41, 104);
      return add([0, 0, 0], shade(x, y, t), 1.87 * fittings + 0.6 * soft);
    },
  }),
  back: {
    ...set(plate("city")),
    reveal: (x, y) => ease(79, 104, x) * ease(438, 369, x) * ease(386, 264, y),
  },
  lining: {
    plate: plate("hoodie"),
    reveal: (x, y) => ease(386, 428, y) * ease(611, 574, y) * ease(279, 256, x) * ease(69, 110, x),
  },
  bounce: (x, y, t) => {
    const tag = spot(x, y, 348, 456, 16, 33);
    const edge = spot(x, y, 145, 321, 48, 32) + spot(x, y, 385, 279, 38, 34);
    const shadow = spot(x, y, 204, 509 - hitch(t) * 9, 67, 44);
    return add(
      [-53 * shadow, -49 * shadow, -43 * shadow],
      shade(x, y, t),
      0.14 + 0.33 * edge + 1.51 * tag,
    );
  },
  foreground: [
    {
      name: "stickered gauntlet",
      path: `M24 552 L53 532 L83 523 L107 506 L122 510 L130 496 L152 473 L174 452 L205 434 L233 438
      L251 450 L257 468 L249 473 L252 484 L247 495 L248 509 L236 519 Q246 539 227 545
      L201 544 L178 555 L149 563 L141 571 L109 589 L95 612 L68 627 L41 622 L27 607 Z`,
      depth: (x, y) => 71 + 22 * arc((x - 190) / 72) + 11 * arc((y - 486) / 48),
      rig(t) {
        const lift = joint(
          [58, 573, 69],
          [5.12 * hitch(t), -2.15 * hitch(t), -2.2 * hitch(t)],
          [0, -1.4 * breathe(t), 0],
        );
        const wrist = joint(
          [124, 525, 82],
          [3.86 * hitch(t - 0.073), 2.11 * hitch(t), -1.85 * hitch(t - 0.064)],
        );
        return {
          move: (p) => wrist(lift(p, ease(79, 138, p[0])), ease(109, 145, p[0])),
          light: ([x, y]) => {
            const knuckles = spot(x, y, 194, 495, 12, 64) + spot(x, y, 240, 486, 11, 51);
            const mirror = bell(x - 0.29 * y - 247 + 248 * t, 12) * knuckles;
            return add(
              [87 * mirror, 98 * mirror, 113 * mirror],
              shade(x, y, t),
              0.47 + 0.54 * knuckles,
            );
          },
        };
      },
    },
  ],
});

// In the two seated views her head is supported on the same fist.
// Keep that contact point and turn from the ear on the other side.
export function kitSeated(third = false) {
  const rise = (t: number) => ease(0.23, 1.17, t) - 0.28 * ease(1.79, 3.96, t);
  const beat = (t: number) => bell(t - 0.37, 0.17) - 0.38 * bell(t - 0.67, 0.17);
  return sitting({
    source: "life-wave-three-v1/cast-kit-mwangi-" + (third ? 3 : 2),
    seconds: third ? 4.29 : 4.08,
    face: third
      ? {
          head: `M179 115 L164 113 L153 107 L147 100 L139 91 L140 79 L129 72 L132 63 L126 58
        L135 46 L135 34 L151 23 L157 12 L184 2 L212 -2 L248 10 L266 49 L267 60
        Q284 73 271 97 L275 107 L267 108 L261 127 Q243 156 225 151 L207 142 L192 125Z`,
          eyes: [
            [195.1, 96.2, 9.2],
            [231.8, 79.7, 10.8],
          ],
          jaw: 152,
          centre: [228, 92],
          nose: [217, 109],
          lip: [241.4, 117],
          croppedHair: true,
          blinks: [0.67, 3.08],
          fringe: (x, y) =>
            Math.max(ease(185, 154, x), ease(44, 20, y), ease(251, 266, x) * ease(52, 34, y)),
        }
      : {
          head: `M224 97 L206 93 L198 77 L191 67 L193 54 L197 36 L207 26 L226 15 L258 11 L279 18
        L291 36 L299 57 L308 65 L308 77 L304 95 L297 95 L296 100 L283 119 Q257 140 239 105 Z`,
          eyes: [
            [238.2, 85.5, 7.3],
            [267.7, 73.4, 8.7],
          ],
          jaw: 128,
          centre: [265, 78],
          nose: [255.6, 93.8],
          lip: [274.6, 103.3],
          blinks: [0.48, 2.32],
          fringe: (x, y) =>
            Math.max(ease(221, 203, x), ease(63, 37, y), ease(282, 300, x) * ease(56, 42, y)),
        },
    shape: third
      ? `M-1 344 L-1 290 L53 292 L48 255 L126 205 L155 169 L183 152 L211 113 L267 83 L312 84
        L325 99 L348 120 L371 124 L402 154 L420 192 L447 223 L467 278 L514 271 L513 345Z`
      : `M65 344 L63 287 L132 213 L173 178 L192 167 L202 151 L225 142 L233 97 L290 75
        L305 87 L331 90 L347 99 L370 125 L393 131 L421 175 L449 219 L457 242 L512 279 L512 346 Z`,
    throat: third ? [234, 177] : [263, 153],
    weight: (x, y) =>
      ease(third ? 243 : 216, third ? 158 : 133, y) *
      ease(third ? 181 : 214, third ? 222 : 250, x) *
      ease(third ? 407 : 436, third ? 339 : 352, x),
    body: (t) =>
      joint(
        third ? [246, 218, 22] : [267, 201, 19],
        [1.27 * rise(t), 0.51 * rise(t), (third ? 0.54 : -0.45) * rise(t)],
        [0, -1.57 * breathe(t) + 1.34 * rise(t), 0],
      ),
    perform: (t) => ({
      free: ([x, y]) =>
        third ? ease(192, 242, x + 0.31 * (121 - y)) : ease(231, 277, x + 0.31 * (107 - y)),
      turn: third
        ? [3.58 * rise(t), 3.16 * rise(t), 3.91 * rise(t)]
        : [-3.41 * rise(t), 3.6 * rise(t), 4.8 * rise(t)],
      glance: third ? -12.73 * ease(0.19, 0.46, t) : 2.29 * rise(t),
      mouth: 0.87 * bell(t - (third ? 1.43 : 0.95), 0.37),
      light: ([x, y]) => {
        const rim = third ? spot(x, y, 260, 61, 6, 11) : spot(x, y, 294, 61, 6, 11);
        const stud = third ? spot(x, y, 242, 54, 2.8, 3) : spot(x, y, 278, 53, 2.6, 3);
        return add([0, 0, 0], shade(x, y, t), rim + 1.7 * stud);
      },
    }),
    back: {
      ...set(plate("den")),
      reveal: (x, y) =>
        ease(third ? 104 : 181, third ? 151 : 201, x) *
        ease(third ? 337 : 363, third ? 287 : 320, x) *
        ease(150, 106, y),
    },
    bounce: (x, y, t) => {
      const hand = third ? spot(x, y, 241, 288, 37, 15) : spot(x, y, 291, 273, 31, 13);
      const chip = third ? spot(x, y, 318, 208, 9, 16) : spot(x, y, 341, 188, 9, 15);
      const bar = hand * bell(x - 69 * t - (third ? 196 : 245), 3.6);
      return add([47 * bar, 56 * bar, 69 * bar], shade(x, y, t), 0.063 + hand + chip);
    },
    foreground: [
      {
        name: "propped on the heel of the hand",
        path: third
          ? `M85 201 L96 179 L103 170 L110 154 L124 134 L136 125 L176 113 Q189 110 197 126 L206 142
        L201 156 L188 169 L183 164 L190 155 L188 147 L160 150 L147 152 L123 210Z`
          : `M137 163 L154 146 L180 117 L199 101 L215 90 L237 103 L243 119 L234 130 L229 129 L231 116
          L217 120 L193 135 L176 177 L143 170Z`,
        depth: () => 142,
        rig: (t) => ({
          light: ([x, y]) => {
            const rivet = third ? spot(x, y, 183, 133, 7, 10) : spot(x, y, 218, 103, 7, 9);
            return add(
              [17 * beat(t) * rivet, 26 * beat(t) * rivet, 41 * beat(t) * rivet],
              shade(x, y, t),
              0.46,
            );
          },
        }),
      },
    ],
  });
}
