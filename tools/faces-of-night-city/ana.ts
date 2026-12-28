import { type Features, set } from "./acting";
import { beat, brow, localMotion, patch } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Joint, type Surface } from "./stage";

const faces: Features[] = [
  {
    head: "M124 207 Q137 62 180 49 Q214 12 278 36 Q335 48 376 172 Q394 236 347 261 L320 258 L318 224 L304 235 L243 268 Q220 275 202 264 L189 282 L176 282 L175 307 Q154 297 141 279 L128 254Z",
    eyes: [
      [191, 162, 13.1],
      [257.5, 145.3, 16.4],
    ],
    centre: [255, 166],
    nose: [225, 187],
    lip: [259, 216],
    jaw: 267,
    blinks: [0.63, 3.01],
    fringe: (x, y) => Math.max(ease(239, 180, x) * ease(175, 272, y), ease(331, 370, x)),
  },
  {
    head: "M158 139 Q161 33 213 13 Q286 -26 331 66 C349 98 354 144 324 155 L318 156 L313 116 L295 146 L252 168 Q230 180 207 124 L190 162 L209 198 L181 177Z",
    eyes: [
      [217.5, 98.2, 8.9],
      [262, 83.6, 11.5],
    ],
    centre: [254, 96],
    nose: [239, 113],
    lip: [269, 133],
    jaw: 170,
    blinks: [0.79, 3.24],
    fringe: (x, y) => Math.max(ease(200, 165, x) * ease(122, 178, y), ease(316, 346, x)),
    croppedHair: true,
  },
  {
    head: "M148 106 Q160 13 212 0 Q286 -17 329 58 Q366 118 333 147 L327 149 L319 115 L294 148 L255 171 Q227 180 198 134 L191 170 L208 205 L181 190 L157 157Z",
    eyes: [
      [209, 98.5, 9.6],
      [256, 82.5, 11.6],
    ],
    centre: [255, 96],
    nose: [233, 114],
    lip: [267, 132],
    jaw: 171,
    blinks: [0.46, 2.78],
    fringe: (x, y) => Math.max(ease(210, 160, x) * ease(71, 159, y), ease(317, 343, x)),
    croppedHair: true,
  },
];

// First take a measurement. Recheck it against the patient a moment
// later, with a little less distance between you.
const check = (t: number) => beat(t, 0.12, 0.61, 1.13) + 0.46 * beat(t, 1.22, 1.49, 1.94);
const closer = (t: number) => ease(0.65, 1.46, t) - 0.65 * ease(2.13, 3.33, t);
const settle = (t: number) =>
  beat(t, 0.38, 0.82, 1.27) - 0.42 * beat(t, 1.27, 1.65, 2.07) + 0.15 * beat(t, 2.07, 2.44, 2.81);

// Her loupes are one rigid instrument suspended by two straps. They
// swing forward as she slows, then come to rest against the coat.
function loupes(i: number, body: (t: number) => Joint): Surface {
  const [x, y, scale] = i === 0 ? [220, 400, 1] : i === 1 ? [262, 258, 0.73] : [272, 237, 0.8];
  return {
    name: "binocular loupes",
    path: [
      "M162 393 L279 398 L279 427 L258 436 L236 462 L205 465 L222 421 L202 421 L179 462 L152 453 L164 426Z",
      "M221 255 L305 256 L297 276 L285 280 L272 300 L254 299 L264 269 L250 270 L236 298 L221 297 L225 276 L219 271Z",
      "M230 236 L319 232 L317 257 L306 264 L299 285 L277 282 L284 251 L267 250 L254 284 L233 281 L239 258 L229 255Z",
    ][i]!,
    step: 1.3,
    depth: (u, v) => 54 + 24 * ease(y, y + 49 * scale, v) + 9 * arc((u - x) / 60),
    rig(t) {
      const coat = body(t),
        nod = settle(t - 0.21);
      const swing = joint([x, y, 58], [12 * nod, -2 * nod, 3.9 * nod]);
      return {
        move: (p) => coat(swing(p, ease(y - 4, y + 12 * scale, p[1]))),
        light: ([u, v]) => {
          const a = (u - x) / scale,
            b = (v - y) / scale;
          const spec =
            (spot(a, b, -51 + 4 * nod, 51, 6, 4) + spot(a, b, 7 + 5 * nod, 55, 7, 5)) *
            bell(t - 1.13, 0.19);
          const blue =
            (bell(a + 26 + 0.54 * b, 7) + bell(a - 29 + 0.5 * b, 6)) *
            bell(b - 28 - 21 * nod, 7) *
            Math.abs(nod);
          return [120 * spec + 17 * blue, 126 * spec + 51 * blue, 135 * spec + 74 * blue];
        },
      };
    },
  };
}

// She parts two fingers, then holds one still. Keep the hand planted
// in the last sitting, only freeing the distal part of the index.
function index(first: boolean): Surface {
  const base = first ? ([204, 506, 86] as const) : ([154, 267, 84] as const);
  return {
    name: "ceramic index",
    path: first
      ? "M49 516 L59 509 L76 500 L95 488 L132 475 L142 474 L185 485 L204 490 L216 500 L207 513 L182 507 L138 496 L124 499 L104 505 L83 513 L67 518 L50 521Z"
      : "M76 303 L87 284 L106 269 L116 264 L148 259 L160 267 L145 275 L118 280 L98 293 L79 306Z",
    depth: (x, y) => base[2] + 8 * arc((x - base[0]) / 167) + 6 * bell(y - base[1], 14),
    step: 0.95,
    rig(t) {
      const flex = beat(t, 0.08, 0.48, 1.84) + 0.29 * ease(1.24, 1.6, t);
      const finger = joint([...base], [2.3 * flex, -2.6 * flex, (first ? 5 : 3.4) * flex]);
      const tip = joint(first ? [128, 485, 96] : [115, 270, 91], [
        0,
        2 * flex,
        -4 * check(t - 0.12),
      ]);
      return {
        move: (p) => finger(tip(p, ease(137, 109, p[0])), ease(base[0], base[0] - 25, p[0])),
        light: ([x]) => {
          const lamp = bell(x - (first ? 133 : 114) + 9 * flex, 4) * flex;
          return [53 * lamp, 93 * lamp, 112 * lamp];
        },
      };
    },
  };
}

// Follow the lapel grain into the narrow strip under the moving finger.
// On the sleeve leave the reflected light on the neighbouring digit.
function fabric(first: boolean) {
  return patch(first ? [45, 470.5, 199, 529] : [72, 255, 152.5, 311], (x, y) => {
    const line = first
      ? Math.max(518 - (x - 54) * 0.38, 487 + (x - 133) * 0.25)
      : Math.max(300 - (x - 82) * 0.98, 271 - (x - 113) * 0.134);
    const weight = first
      ? ease(46, 54, x) * ease(195, 165, x) * ease(12, 6, Math.abs(y - line))
      : ease(73, 80, x) * ease(147, 131, x) * ease(9, 4, Math.abs(y - line));
    return [x + (first ? 5.5 : 0), y - (first ? 31 : 18.5), weight, 0.63];
  });
}

function ana(i: number) {
  const first = i === 0,
    last = i === 2,
    face = faces[i]!,
    scale = first ? 1 : 0.67;
  const [x, y] = face.eyes[1];
  const time = (t: number) => t + (i === 0 ? 0 : last ? 0.09 : -0.11);
  const body = (t: number) =>
    joint(
      first ? [246, 475, 26] : [258, 306, 26],
      [-1.52 * closer(t), 1.21 * check(t), -0.62 * check(t)],
      [1.5 * scale * check(t), -1.82 * scale * Math.sin(2.13 * t), 6.4 * scale * closer(t)],
    );
  return sitting({
    source: first ? "cast/dr-ana-srenson" : "life-wave-two-v1/cast-dr-ana-srenson-" + (i + 1),
    seconds: first ? 4.58 : last ? 4.21 : 4.7,
    face,
    back: { ...set(), clearance: 10 },
    lining: { clearance: 7, underpaint: i === 1 ? undefined : fabric(first) },
    shape: first
      ? "M-2 686 L14 581 L74 410 Q74 377 141 356 L204 315 L197 299 L227 281 L216 243 L323 196 L328 266 L356 287 L385 322 L480 367 L515 482 L515 685Z"
      : last
        ? "M5 344 L20 287 L118 191 L152 154 L213 163 L242 150 L318 112 L334 144 L373 153 Q459 150 454 213 L481 345Z"
        : "M28 344 L90 289 L137 207 L178 184 L219 193 L244 162 L309 112 L330 156 L361 180 Q432 170 451 203 L488 344Z",
    throat: first ? [270, 334] : [279, 207],
    weight: (x, y) =>
      ease(first ? 500 : 290, first ? 336 : 175, y) * ease(42, 159, x) * ease(477, 392, x),
    body,
    perform: (s) => {
      const t = time(s),
        tilt = check(t),
        inward = closer(t);
      const look = beat(t, 0, 0.22, 0.87) + 0.5 * beat(t, 1.18, 1.31, 1.62);
      const [cx, cy] = first ? [275, 176] : last ? [273, 102] : [276, 103];
      return {
        turn: [
          -3.85 * tilt + 0.45 * inward,
          (last ? -3.4 : 3.47) * tilt - 1.05 * inward,
          1.89 * inward + 0.78 * tilt,
        ],
        shift: [
          scale * (0.81 * tilt - 1.1 * inward),
          scale * (4.36 * tilt - 0.65 * inward),
          13 * scale * inward,
        ],
        gaze: 0.81 * look,
        glance: (last ? -7.8 : 6.6) * look,
        mouth: (last ? 0.39 : 0.2) * beat(t, 1.88, 2.29, 3.19),
        lid: 0.17 * tilt + 0.13 * beat(t, 0.45, 0.69, 1.18),
        light: ([x, y]) => {
          const a = (x - cx) / scale,
            b = (y - cy) / scale,
            strip =
              bell(a + Math.min(b * 1.11, -0.1 * b), 3.2) * bell(b - 27 + 47 * tilt, 10) * tilt;
          const edge = spot(a, b, 74, 13, 21, 74) * inward;
          return [62 * strip + 46 * edge, 121 * strip + 8 * edge, 138 * strip + 11 * edge];
        },
      };
    },
    finishHead: (skull) =>
      localMotion(
        brow(skull, x, y - 18 * scale, 17 * scale, (t) => 2 * closer(t) * scale),
        (s) => {
          const swing = settle(time(s));
          return ([u, v], q) => {
            const tip = spot(
              u,
              v,
              first ? 161 : 182,
              first ? 281 : 180,
              first ? 33 : 22,
              first ? 82 : 49,
            );
            return add(q, [-4.7 * scale * swing, 1.9 * scale * swing, 3.5 * swing], tip);
          };
        },
      ),
    bounce: (u, v, t) => {
      const blue = spot(u, v, first ? 137 : 194, first ? 370 : 204, 44, 72) * closer(t);
      return [1.9 * blue, 11 * blue, 19 * blue];
    },
    foreground: i === 1 ? [loupes(i, body)] : [loupes(i, body), index(first)],
  });
}
export const anaTakes = { ana: ana(0), "ana-2": ana(1), "ana-3": ana(2) };
