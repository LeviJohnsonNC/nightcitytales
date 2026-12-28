import { set, type Features } from "./acting";
import { beat, brow, localMotion, patch } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Surface } from "./stage";

const faces: Features[] = [
  {
    head: "M166 124 Q161 72 189 51 Q211 26 253 34 Q318 38 324 105 C339 100 347 137 336 153 L330 165 L318 168 L317 192 Q314 214 261 245 Q224 264 203 237 L175 183Z",
    eyes: [
      [196, 131, 12.4],
      [255.5, 111, 14.6],
    ],
    centre: [244, 134],
    jaw: 249,
    nose: [227, 148],
    lip: [260, 174],
    blinks: [0.51, 2.69, 3.04],
    fringe: (x, y) => Math.max(ease(197, 250, y) * ease(324, 260, x), ease(80, 38, y)),
  },
  {
    head: "M228 53 Q234 13 270 19 Q297 22 299 49 L307 51 Q310 70 303 75 L298 74 Q293 94 277 104 Q252 126 239 92 L231 79Z",
    eyes: [
      [244, 62, 5.6],
      [271, 52.5, 6.5],
    ],
    centre: [264, 63],
    jaw: 111,
    nose: [257, 69],
    lip: [273, 82],
    blinks: [0.68, 2.92],
  },
  {
    head: "M193 60 Q186 23 217 11 Q268 -8 286 44 Q300 39 299 64 Q294 80 289 79 L284 103 Q278 124 247 136 Q225 136 214 110Z",
    eyes: [
      [212, 70.5, 7.3],
      [245, 55.5, 8.8],
    ],
    centre: [245, 68],
    jaw: 133,
    nose: [230, 78],
    lip: [257, 93.5],
    blinks: [0.33, 2.53],
    fringe: (x, y) => Math.max(ease(105, 135, y) * ease(294, 260, x), ease(28, 4, y)),
  },
];

// A quick agreement, a shorter follow-up, then leave the other person
// room to answer. Reg is already leaning in before the chin comes up.
const answer = (t: number) =>
  beat(t, 0.09, 0.43, 0.74) + 0.66 * beat(t, 0.74, 0.95, 1.35) - 0.42 * beat(t, 1.39, 1.92, 2.63);
const lean = (t: number) => ease(0.02, 0.79, t) - 0.71 * ease(1.54, 2.78, t);
const greet = (t: number) => beat(t, 0.1, 1.01, 2.6) + 0.37 * ease(2.35, 3.13, t);

// A moving reflection across the glass of the existing forearm display.
// The small marks and trace remain exactly as printed in the painting.
function glass(i: number, u: number, v: number, t: number) {
  const [x, y, w, h, angle] =
    i === 0 ? [208, 545, 19, 13, 0.28] : i === 1 ? [299, 244, 11, 7, 0] : [282, 265, 10, 7, -0.08];
  const a = (u - x + (v - y) * angle) / w,
    b = (v - y - (u - x) * angle) / h;
  const mask = ease(1.05, 0.82, Math.max(Math.abs(a), Math.abs(b)));
  const pass = bell(a + 1.4 - 2.8 * ease(0.28, 1.3, t) + 0.19 * b, 0.24);
  return mask * (0.83 * pass + 0.27 * lean(t));
}

const hands: Surface = {
  name: "joined hands",
  path: "M138 238 L183 218 L194 215 L207 201 L212 202 L217 204 L237 214 L268 236 L267 269 L212 278 L156 266Z",
  depth: (x, y) => 69 + 14 * arc((x - 208) / 66) + 3.5 * bell(y - 216, 4),
  step: 1,
  rig(t) {
    const tap = answer(t - 0.14),
      lift = lean(t);
    const cradle = joint([210, 262, 77], [4 * lift, 2 * tap, -1.3 * tap], [0, -1.37 * lift, 0]);
    const thumbs = joint([212, 231, 78], [-11 * tap, 0, 2.3 * tap], [0, 6.73 * tap, 0]);
    return {
      move: (p) =>
        cradle(thumbs(p, ease(230, 210, p[1])), ease(138, 189, p[0]) * ease(265, 231, p[0])),
    };
  },
};

// Curl translucent vapor out of the existing cup. It rises quickly
// at the lip and spreads as it cools. Each bend reaches the top a
// moment after the column below it changes direction.
const vapor: Surface = {
  name: "steam",
  depth: () => 34,
  rig: () => ({}),
  prop: {
    columns: 17,
    rows: 67,
    frame: (t) => (u, v) => {
      const phase = (t - 1.44 * v - 0.6 * v * v) * 4.23,
        swirl = Math.sin(phase);
      const across = u * 2 - 1,
        width = 4.34 + 8.32 * v;
      const x = 52 - 9 * v + swirl * (1.6 + 7.6 * v) + 3 * v * Math.cos(phase * 2.1);
      const z = 34 + 6.3 * v * Math.cos(phase);
      const fine = bell(across - 0.3 * Math.sin(phase * 1.1), 0.2);
      const alpha =
        (0.137 * bell(across, 0.62) + 0.153 * fine) *
        (0.91 + 0.22 * Math.sin(1.67 * phase)) *
        ease(0, 0.08, v) *
        ease(1, 0.3, v) *
        ease(0, 0.6, t);
      return [[x + width * across, 242.3 - 76 * v, z], [154, 167, 198], alpha];
    },
  },
};
function room(first: boolean, last: boolean): Surface {
  const cabinet = last
    ? patch([26, 179, 68, 242], (x, y) => {
        const center = 48 + 6 * Math.sin((y - 217) / 7);
        return [
          x - 21,
          y,
          0.82 * ease(17, 5, Math.abs(x - center)) * ease(181, 202, y) * ease(242, 235, y),
        ];
      })
    : undefined;
  const collar = first
    ? patch([132, 98, 370, 286], (x, y) => {
        const left =
          ease(136, 184, x) * ease(225, 206, x) * ease(25, 6, Math.abs(y - 241 + 0.76 * (x - 191)));
        const right = ease(305, 321, x) * ease(369, 343, x) * ease(95, 121, y) * ease(210, 196, y);
        return x < 250 ? [x - 18, y - 18, left] : [x + 27, y - 16, right];
      })
    : undefined;
  return { ...set(), clearance: 8, underpaint: cabinet ?? collar };
}

function reg(i: number) {
  const first = i === 0,
    last = i === 2,
    s = first ? 1 : last ? 0.57 : 0.45;
  const face = faces[i]!,
    [eyeX, eyeY] = face.eyes[0];
  const time = (t: number) => t - (first ? 0 : last ? -0.076 : 0.16);
  const posture = (t: number) =>
    joint(
      first ? [266, 498, 23] : last ? [234, 231, 26] : [254, 240, 26],
      [-1.32 * lean(t), 1.5 * answer(t), -0.97 * lean(t)],
      [
        s * 4.8 * lean(t),
        s * (1.86 * answer(t) - 2.45 * Math.sin(1.61 * t)),
        (last ? 5 : 13) * lean(t),
      ],
    );
  return sitting({
    source: first ? "cast/reg-amankwah" : "life-wave-three-v1/cast-reg-amankwah-" + (i + 1),
    seconds: first ? 4.34 : last ? 4.22 : 4.59,
    face,
    back: room(first, last),
    lining: { clearance: 6 },
    shape: first
      ? "M-2 685 L-2 521 L38 414 L54 349 Q75 322 161 262 L211 224 L318 159 L333 196 Q369 193 398 247 L514 305 L514 573 L478 684Z"
      : last
        ? "M79 287 L89 211 L111 174 L129 160 Q146 108 196 104 L219 98 L273 66 L314 71 L362 94 Q425 101 444 188 L442 244 L420 283 L233 306Z"
        : "M90 238 L93 207 L166 152 L182 134 L221 118 L250 106 L294 65 L311 93 L359 116 L397 133 L429 190 L423 258 L178 280Z",
    throat: first ? [270, 322] : last ? [250, 174] : [266, 148],
    weight: (x, y) =>
      ease(first ? 474 : last ? 235 : 214, first ? 278 : last ? 128 : 117, y) *
      ease(first ? 45 : 110, first ? 188 : 182, x) *
      ease(first ? 475 : 425, first ? 354 : 331, x),
    body: (t) => posture(time(t)),
    perform: (seconds) => {
      const t = time(seconds),
        tap = answer(t),
        inward = lean(t),
        cheek = greet(t);
      return {
        turn: [
          -4.13 * tap + 0.67 * inward,
          (last ? -1.91 : 2.82) * inward - 1.52 * tap,
          (last ? 2.89 : -2.16) * cheek + 1.37 * tap,
        ],
        shift: [(last ? -3.42 : 2.21) * s * cheek, 3.36 * s * tap, s * 9.2 * inward],
        mouth: 1.25 * cheek,
        lid: 0.18 * cheek,
        gaze: 0.44 * tap,
        glance: 3.81 * beat(t, 0, 0.21, 0.48),
        light: ([x, y]) => {
          const warmth = spot(x, y, eyeX + 39 * s, eyeY + 22 * s, 49 * s, 48 * s) * cheek;
          const rim = spot(x, y, eyeX + 125 * s, eyeY - 3 * s, 17 * s, 63 * s) * inward;
          return [11 * warmth + 29 * rim, 5.2 * warmth + 4.4 * rim, 3.1 * warmth + 19 * rim];
        },
      };
    },
    finishHead: (skull) =>
      localMotion(
        brow(skull, eyeX, eyeY - 18 * s, 17 * s, (t) => 3.5 * s * beat(time(t), 0, 0.21, 0.84)),
        (t) => {
          const smile = greet(time(t));
          return ([x, y], q) => {
            const cheek = spot(x, y, eyeX + 4 * s, eyeY + 51 * s, 14 * s, 23 * s);
            return add(q, [-1.54 * s * smile, -3.22 * s * smile, 0], cheek);
          };
        },
      ),
    bounce: (u, v, t) => {
      const scan = glass(i, u, v, t);
      const strap =
        spot(u, v, first ? 344 : 294, first ? 358 : 162, first ? 16 : 11, first ? 36 : 19) *
        lean(t);
      return [41 * scan + 11 * strap, 118 * scan + 17 * strap, 141 * scan + 25 * strap];
    },
    foreground: i === 1 ? [hands] : last ? [vapor] : [],
  });
}

export const regTakes = { reg: reg(0), "reg-2": reg(1), "reg-3": reg(2) };
