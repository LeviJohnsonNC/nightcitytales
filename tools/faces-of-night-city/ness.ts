import { type Features, set } from "./acting";
import { beat, localMotion, patch } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Light, type Surface } from "./stage";

// Lens centres, not pupils. The turn is legible entirely in two
// curved reflections and the angle at which he stops his chin.
const frames: Features[] = [
  {
    head: "M162 202 L158 162 Q153 68 199 51 Q246 16 301 52 Q337 67 355 154 L356 218 L369 285 L342 276 L323 233 L319 202 L307 240 Q260 286 231 273 L213 293 L203 300 L175 310 L186 259Z",
    centre: [244, 154],
    eyes: [
      [195.5, 156, 18.1],
      [260, 143.3, 18.5],
    ],
    jaw: 273,
    nose: [233, 182],
    blinks: [],
    fringe: (x, y) =>
      Math.max(ease(94, 34, y), ease(337, 357, x), ease(243, 203, x) * ease(193, 272, y)),
  },
  {
    head: "M201 59 Q202 14 234 13 Q280 5 295 53 L301 109 L307 125 L290 116 L282 86 L270 108 Q249 132 236 112 L219 96 L219 127 L206 114Z",
    centre: [252, 66],
    eyes: [
      [225.5, 68.5, 8.1],
      [255, 58.8, 8.7],
    ],
    jaw: 119,
    nose: [243, 82],
    blinks: [],
    fringe: (x, y) => Math.max(ease(279, 304, x), ease(223, 201, x) * ease(75, 122, y)),
  },
  {
    head: "M184 58 Q186 21 212 14 Q259 -6 292 41 L310 87 L321 130 L301 123 L293 96 L282 114 Q257 149 233 129 L217 150 L216 115Z",
    centre: [250, 77],
    eyes: [
      [219, 81.1, 9.3],
      [253, 67.9, 9.9],
    ],
    jaw: 136,
    nose: [244, 94],
    blinks: [],
    fringe: (x, y) => Math.max(ease(299, 314, x), ease(219, 195, x) * ease(47, 115, y)),
  },
];
const pivot = (t: number) =>
  ease(0.32, 0.67, t) - 0.08 * beat(t, 0.67, 0.83, 1.01) - 0.76 * ease(1.98, 2.51, t);
const assess = (t: number) => beat(t, 0.78, 1.19, 2.47);
const wait = (t: number) => ease(0.81, 1.28, t) - 0.87 * ease(2.21, 2.84, t);

function lenses(face: Features, t: number) {
  const azimuth = pivot(t),
    dip = assess(t);
  return ([x, y]: number[]): Light => {
    const side = x < (face.eyes[0][0] + face.eyes[1][0]) * 0.5 ? 0 : 1;
    const [cx, cy, r] = face.eyes[side]!;
    const u = (x - cx) / r,
      v = (y - cy) / r;
    const radius = Math.hypot(u, v);
    const edge = ease(1.03, 0.86, radius);
    const bend = v - u * 0.18 + 0.23 * u * u + 0.12 * radius * radius;
    const across = u - 1.28 + 1.81 * azimuth + 0.17 * side;
    const bar = bell(bend + 0.46 - 0.26 * dip, 0.126) * bell(across, 0.51);
    const second = bell(bend + 0.28 - 0.26 * dip, 0.074) * bell(across + 0.08, 0.29);
    const reflection =
      (bar + 0.51 * second + 0.105 * bell(bend + 0.4, 0.33)) * edge * ease(0, 0.37, azimuth);
    const frame = bell(radius - 1.14, 0.108) * bell(v + 0.72, 0.27) * bell(across, 0.38) * azimuth;
    return [
      119 * reflection + 92 * frame,
      228 * reflection + 108 * frame,
      273 * reflection + 127 * frame,
    ];
  };
}

// The steel index straightens to the distal joint and stops there.
// The opposing thumb remains behind it on the black cloth.
const index: Surface = {
  name: "raised index",
  path: "M143 451 L151 437 L193 411 L201 409 L239 419 L263 436 L270 450 L241 436 L232 435 L203 425 L158 450Z",
  step: 0.86,
  depth: (x, y) => 109 + 4 * arc((x - 208) / 73) + bell(y - 420, 5),
  rig(t) {
    const unfold = wait(t),
      late = wait(t - 0.12);
    const knuckle = joint([156, 443, 111], [-6 * unfold, 1.03 * unfold, -2.7 * unfold]);
    const phalanx = joint([201, 417, 113], [9 * unfold, 3 * unfold, -6.3 * unfold]);
    const point = joint([235, 427, 112], [0, 0, -11.62 * late]);
    return {
      move: (p) =>
        knuckle(
          phalanx(point(p, ease(231, 240, p[0])), ease(196, 206, p[0])),
          ease(150, 177, p[0]),
        ),
      light: ([x]) => {
        const metal = bell(x - 184 - 84 * late, 4.9) * late;
        return [106 * metal, 121 * metal, 140 * metal];
      },
    };
  },
};

function flex(n: number): Surface {
  const x = 198 - n * 13;
  return {
    name: n === 0 ? "index over rail" : "fingers over rail",
    path: [
      "M190 236 L201 235 L214 259 L215 282 L209 299 L201 300 L204 272Z",
      "M177 238 L189 234 L203 261 L201 278 L184 301 L176 300 L189 272Z",
      "M166 238 L175 238 L190 272 L174 298 L168 298 L178 270Z",
    ][n],
    step: 0.8,
    depth: (u, v) => 88 + 5 * arc((u - x) / 15) + 5 * bell(v - 267, 7) - n * 3,
    rig(t) {
      const fold = wait(t - n * 0.084);
      const base = joint([x, 241, 90], [-16 * fold, 1.14 * fold, 4.2 * fold]);
      const nail = joint([x + 10, 270, 90], [-8 * fold, 0, 10.1 * fold]);
      return {
        move: (p) => base(nail(p, ease(264, 274, p[1])), ease(236, 249, p[1])),
        light: ([, y]) => {
          const shine = bell(y - 253 - 22 * fold, 3) * fold;
          return [59 * shine, 51 * shine, 50 * shine];
        },
      };
    },
  };
}

function ness(i: number) {
  const first = i === 0,
    last = i === 2,
    s = first ? 1 : last ? 0.54 : 0.47;
  const original = frames[i]!;
  const face: Features = {
    ...original,
    profile: (x, y, z) => {
      const lens = original.eyes.find(([u, v, r]) => Math.hypot(x - u, y - v) < r * 1.21);
      if (!lens) return z;
      const [u, v, r] = lens,
        dist = Math.hypot(x - u, y - v) / r;
      return z + s * (22 + 9 * arc(dist)) * ease(1.21, 0.88, dist);
    },
  };
  const lining = first
    ? patch([149, 397, 278, 454], (x, y) => {
        const line = 417 + Math.max((x - 201) * 0.27, (x - 233) * 0.61 + 8);
        return [
          x + 14,
          y - 36,
          ease(150, 201, x) * ease(271, 262, x) * ease(13, 6, Math.abs(y - line)),
          0.81,
        ];
      })
    : last
      ? patch([154, 242, 223, 306], (x, y) => {
          const fabric = y > 301 - 0.28 * (x - 196);
          const shade =
            ease(154, 171, x) * ease(220, 212, x) * ease(249, 268, y) * ease(303, 299, y);
          if (x < 181) return [x - 27, y - 4, shade, 0.82];
          return fabric
            ? [222 + (x - 203) * 0.41, y - 5, shade, 0.7]
            : [223 + 0.51 * (x - 181), y - 31, shade, 0.15 + 0.29 * ease(181, 213, x)];
        })
      : undefined;
  return sitting({
    source: first ? "cast/dr-halvor-ness" : "life-wave-three-v1/cast-dr-halvor-ness-" + (i + 1),
    face,
    seconds: first ? 4.4 : last ? 4.47 : 4.08,
    back: { ...set(), clearance: 9 },
    lining: { clearance: 7, underpaint: lining },
    shape: first
      ? "M-3 686 L-3 589 L75 406 L185 351 L213 324 L206 296 L216 290 L201 232 L322 178 L344 279 L371 331 L502 393 L514 441 L515 687Z"
      : last
        ? "M61 231 L66 182 L105 169 L140 168 L190 141 L211 140 L234 123 L279 82 L305 125 L329 145 L395 149 L459 190 L480 266 L401 305 L127 311Z"
        : "M92 244 L126 168 L186 151 L213 143 L237 125 L235 105 L287 70 L304 118 L339 131 L387 138 L453 185 L484 222 L451 264 L206 276Z",
    weight: (x, y) =>
      ease(first ? 458 : last ? 252 : 231, first ? 304 : 155, y) *
      ease(first ? 95 : 149, first ? 193 : 222, x) *
      ease(first ? 495 : 428, first ? 373 : 338, x),
    throat: first ? [279, 334] : last ? [270, 174] : [263, 158],
    body: (t) =>
      joint(
        first ? [258, 462, 25] : [264, 218, 23],
        [-0.7 * assess(t), 0.4 * pivot(t), 0.37 * pivot(t)],
        [0, -1.93 * s * Math.sin(t * 1.46), 2.31 * assess(t)],
      ),
    perform: (t) => {
      const stop = pivot(t),
        d = assess(t);
      return {
        turn: [0.88 * stop - 3.84 * d, (last ? 3.42 : -4.52) * stop, (last ? -1 : 1) * 1.77 * stop],
        shift: [(last ? 1.3 : -1) * s * stop, 3.01 * s * d, 3.3 * d],
        free: first
          ? ([x, y]) => Math.max(ease(203, 250, x), ease(308, 218, y))
          : i === 1
            ? ([x, y]) => Math.max(ease(216, 262, x), ease(79, 43, y))
            : undefined,
        light: lenses(face, t),
      };
    },
    finishHead: (skull) =>
      localMotion(skull, (t) => {
        const rest =
          beat(t, 0.5, 0.89, 1.29) -
          0.41 * beat(t, 1.29, 1.48, 1.92) -
          0.47 * beat(t, 2.18, 2.67, 3.24);
        return ([x, y], q) => {
          const hair = first
            ? spot(x, y, 343, 255, 27, 51)
            : last
              ? spot(x, y, 305, 111, 16, 24)
              : spot(x, y, 294, 111, 13, 21);
          return add(q, [s * 4.8 * rest, 1.09 * s * rest, 0], hair);
        };
      }),
    foreground: first ? [index] : last ? [flex(2), flex(1), flex(0)] : [],
  });
}
export const nessTakes = { ness: ness(0), "ness-2": ness(1), "ness-3": ness(2) };
