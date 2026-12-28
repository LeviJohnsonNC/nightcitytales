import { type Features, set } from "./acting";
import { beat, brow, localMotion, patch, pendant } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Surface } from "./stage";

const faces: Features[] = [
  {
    head: "M130 227 Q113 96 178 54 Q221 20 276 34 Q360 23 388 169 Q440 258 364 284 L334 282 L336 223 L314 241 L255 281 L233 286 L237 309 L175 330 L143 276Z",
    eyes: [
      [190, 171.5, 14.1],
      [261.2, 145.4, 16.7],
    ],
    centre: [257, 165],
    nose: [223, 192],
    lip: [260, 227],
    jaw: 284,
    blinks: [0.99, 3.82],
    fringe: (x, y) => Math.max(ease(211, 312, y) * ease(244, 211, x), ease(338, 391, x)),
  },
  {
    head: "M165 123 Q160 48 198 18 Q240 -17 292 15 Q339 29 358 122 Q361 146 329 158 L310 159 L311 129 L272 162 L249 169 L239 180 L208 191 L175 175Z",
    eyes: [
      [215, 94.8, 9.2],
      [263.5, 77.8, 10.7],
    ],
    centre: [257, 94],
    nose: [241, 112],
    lip: [265, 131],
    jaw: 169,
    blinks: [1.38, 3.55],
    fringe: (x, y) => Math.max(ease(140, 179, y) * ease(234, 201, x), ease(321, 360, x)),
    croppedHair: true,
  },
  {
    head: "M155 133 L153 88 Q166 -19 256 -6 Q326 -5 351 87 Q376 131 338 163 L325 152 L317 127 L292 153 L256 170 L217 163 L217 142 L193 104 L189 142Z",
    eyes: [
      [218.5, 95, 9],
      [265, 78.9, 10.2],
    ],
    centre: [263, 93],
    nose: [246, 111],
    lip: [275, 128],
    jaw: 169,
    blinks: [0.84, 3.83],
    fringe: (x, y) => ease(333, 367, x),
    croppedHair: true,
  },
];

// Her eye picks out the point before her fingers turn the tool. The
// wrist stops exactly as the tip catches the blue strip over the bench.
const choose = (t: number) => ease(0.13, 0.82, t) - 0.74 * ease(1.46, 2.19, t);
const turn = (t: number) => beat(t, 0.52, 1.49, 3.01);
const trace = (t: number) => ease(0.07, 0.22, t) - ease(0.85, 1.02, t);

function stylus(resting: boolean): Surface {
  return {
    name: resting ? "tip beyond the resting hand" : "instrument and manicured grip",
    path: resting
      ? "M121 37 L125 38 L139 52 L145 56 L162 82 L156 87 L136 60Z"
      : "M74 513 L84 446 L51 363 L66 320 L70 298 L80 287 L79 266 L91 279 L105 270 L92 249 L77 225 L65 202 L71 205 L84 224 L100 244 L113 265 L144 252 L136 265 Q133 276 122 282 L146 317 L172 335 L153 340 L130 332 L107 329 L107 334 L133 341 L152 348 L170 368 L141 365 L143 373 L151 398 L148 417 L134 457 L126 517Z",
    depth: (x, y) =>
      resting
        ? 178 + 4 * bell(x - 147, 10)
        : 108 + 9 * arc((x - 103) / 51) + 8 * spot(x, y, 102, 363, 47, 63),
    step: 0.72,
    rig(t) {
      const lift = choose(t),
        roll = beat(t, 0.11, 0.67, 1.58) - 0.42 * beat(t, 1.54, 2.07, 2.47);
      const wrist = joint(
        [109, 457, 113],
        [3.5 * lift, -3.4 * lift, -1.9 * lift],
        [1.7 * lift, -3.3 * lift, 2.7 * lift],
      );
      const nib = joint(resting ? [159, 84, 179] : [112, 276, 114], [
        5.8 * roll,
        0,
        (resting ? -6.6 : -3.25) * roll,
      ]);
      const lamp = beat(t, 0.15, 0.73, 1.13);
      return {
        move: (p) =>
          resting
            ? nib(p, ease(85, 74, p[1]))
            : wrist(nib(p, ease(389, 319, p[1])), ease(509, 405, p[1])),
        light: ([u, v]) => {
          const blade = resting ? spot(u, v, 134, 52, 13, 9) : spot(u, v, 84, 230, 23, 32);
          const glint =
            blade * lamp * bell(v - (resting ? 78 : 265) + (resting ? 32 : 55) * lift, 4);
          const nail = resting
            ? 0
            : (spot(u, v, 133, 259, 6, 4) + spot(u, v, 155, 330, 5, 3)) * lamp;
          return [76 * glint + 85 * nail, 152 * glint + 24 * nail, 190 * glint + 52 * nail];
        },
      };
    },
  };
}

function meiling(i: number) {
  const first = i === 0,
    rest = i === 2,
    scale = first ? 1 : 0.66;
  const face = faces[i]!,
    [x, y] = face.eyes[1];
  const pause = (t: number) => t - (first ? 0 : rest ? -0.15 : 0.32);
  const eye = (t: number) => trace(pause(t));
  const breath = (t: number) => beat(t, 0, 1.63, 3.35);
  const [crystal, stem] = first ? [287, 165] : rest ? [286, 98] : [284, 95];
  const enamel = patch([80, 246, 173, 377], (x, y) => {
    const index =
      ease(100, 120, x) * ease(140, 127, x) * ease(16, 9, Math.abs(y - 271 + 0.71 * (x - 126)));
    const middle =
      ease(82, 105, x) * ease(174, 168, x) * ease(14, 7, Math.abs(y - 329 - 0.19 * (x - 135)));
    const pinkie =
      ease(140, 146, x) * ease(170, 164, x) * ease(12, 6, Math.abs(y - 360 - 0.52 * (x - 155)));
    const satin = y > 368 - (x - 146) * 0.38;
    return satin
      ? [x + 24, y - 9, pinkie]
      : [115 + 0.25 * (x - 122), 223 + (y - 272) * 0.25, Math.max(index, middle, pinkie), 1.06];
  });
  const studio = first
    ? patch([53, 196, 141, 288], (x, y) => [
        x + 19,
        y - 23,
        ease(14, 6, Math.abs(x - 68 - (y - 205) * 0.64)) * ease(288, 264, y) * ease(198, 205, y),
        0.84,
      ])
    : rest
      ? patch([109, 33, 168, 89], (x, y) => [
          x - 5,
          y + 13,
          ease(8, 3, Math.abs(x - 123 - 0.77 * (y - 39))) * ease(88, 76, y) * ease(36, 42, y),
        ])
      : undefined;
  const wall: Surface["underpaint"] = first
    ? (...args) => {
        studio?.(...args);
        enamel(...args);
      }
    : studio;
  return sitting({
    source: first ? "cast/meiling-zhou" : "life-wave-two-v1/cast-meiling-zhou-" + (i + 1),
    face,
    seconds: first ? 4.71 : rest ? 4.56 : 4.89,
    back: { ...set(), clearance: 9, underpaint: wall },
    lining: { clearance: 6, underpaint: first ? enamel : undefined },
    shape: first
      ? "M-2 688 L-2 592 L50 484 L72 388 L136 367 L199 346 L231 327 L233 250 L337 175 L348 290 L375 335 L497 390 L515 456 L515 690Z"
      : rest
        ? "M69 320 L64 292 L102 213 L145 165 L155 148 L146 89 L183 74 L197 109 L235 147 L299 89 L329 154 L417 136 Q453 148 454 218 L505 290 L499 345 L139 346Z"
        : "M46 344 L91 282 L152 193 L216 184 L242 170 L242 139 L309 107 L325 158 L348 182 L407 183 Q433 181 454 264 L479 344Z",
    weight: (x, y) =>
      ease(first ? 603 : 304, first ? 350 : 190, y) *
      ease(rest ? 173 : first ? 110 : 60, rest ? 248 : 202, x) *
      ease(first ? 480 : 455, first ? 371 : 351, x),
    throat: first ? [287, 363] : rest ? [296, 203] : [279, 218],
    body: (t) =>
      joint(
        first ? [287, 522, 24] : [289, 265, 27],
        [0.9 * breath(t), -1.4 * turn(t), 0.42 * turn(t)],
        [scale * 1.3 * turn(t), -2.53 * scale * breath(t), scale * 3.58 * breath(t)],
      ),
    perform: (t) => {
      const phase = pause(t),
        take = choose(phase),
        pivot = turn(phase),
        returnLook = beat(phase, 1, 1.37, 2.49);
      return {
        turn: [
          -1.12 * take + 2.07 * returnLook + 0.63 * pivot,
          -2.84 * take + 2.21 * pivot,
          1.67 * pivot - 1.2 * take,
        ],
        shift: [scale * 1.44 * pivot, scale * 0.8 * take, 5.5 * scale * take],
        free: rest ? ([u, v]) => Math.max(ease(212, 282, u), ease(97, 23, v)) : undefined,
        glance: (rest ? -8 : -11.2) * eye(t),
        gaze: (first ? 0.51 : rest ? -0.46 : 0.19) * eye(t),
        mouth: 0.51 * beat(phase, 1.67, 2.26, 3.45),
        lid: 0.14 * pivot,
        light: ([u, v]) => {
          const a = (u - crystal) / scale,
            b = (v - stem) / scale;
          const pin = spot(a, b, 0, 0, 3.7, 2.6) * beat(phase, 0.87, 1.2, 1.72);
          const fine =
            bell(a + 0.82 * b - (0.51 * b * b) / 30, 2.6) *
            bell(b + 15 * (phase - 1.16), 9) *
            returnLook;
          const rose = spot(u, v, first ? 371 : 333, first ? 181 : 78, 19, 73) * pivot;
          return [
            123 * pin + 55 * fine + 39 * rose,
            95 * pin + 21 * fine + 2 * rose,
            51 * pin + 9 * fine + 19 * rose,
          ];
        },
      };
    },
    finishHead: (skull) => {
      const lid = brow(
        skull,
        x,
        y - 25 * scale,
        16 * scale,
        (t) => 2.9 * scale * beat(pause(t), 0.76, 1.17, 2.16),
      );
      const [ex, ey] = first ? [346, 203] : rest ? [319, 104] : [314, 110];
      const swing = (t: number) =>
        beat(t, 0.46, 0.98, 1.38) -
        0.95 * beat(t, 1.38, 1.72, 2.11) +
        0.51 * beat(t, 2.12, 2.45, 2.8);
      const earring = pendant(
        lid,
        [ex, ey, 87],
        first ? 36 : 24,
        first ? 10 : 6,
        (t) => 6.31 * swing(pause(t)),
      );
      return localMotion(earring, (t) => ([u, v], q) => {
        const ends = spot(u, v, first ? 372 : 336, first ? 255 : 143, 32, first ? 75 : 42);
        return add(q, [3.4 * scale * swing(pause(t)), 0, 0], ends);
      });
    },
    bounce: (x, y, t) => {
      const side = first
        ? spot(x, y, 416, 596, 90, 42)
        : rest
          ? spot(x, y, 406, 288, 77, 48)
          : spot(x, y, 387, 305, 72, 37);
      const plastic =
        bell(y + 0.31 * x - (first ? 756 : 456) + 44 * breath(t), 8) * side * breath(t);
      return [35 * plastic, 14 * plastic, 34 * plastic];
    },
    foreground: i === 1 ? [] : [stylus(rest)],
  });
}
export const meilingTakes = {
  meiling: meiling(0),
  "meiling-2": meiling(1),
  "meiling-3": meiling(2),
};
