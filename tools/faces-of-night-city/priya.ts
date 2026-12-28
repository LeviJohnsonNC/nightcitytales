import { type Features, set } from "./acting";
import { beat, brow, localMotion, patch } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Joint, type Surface } from "./stage";

const faces: Features[] = [
  {
    head: "M113 215 L111 137 Q126 83 189 55 L217 10 L288 -5 L355 27 L378 117 Q374 149 359 170 Q366 199 358 219 Q352 259 332 273 L312 217 L306 246 L252 277 Q204 294 185 254 L166 229 L172 264 L170 298 L178 322 L146 307 L143 272 L131 253Z",
    centre: [234, 176],
    eyes: [
      [182, 179.8, 12.8],
      [240.5, 159.7, 15.2],
    ],
    nose: [206, 200],
    lip: [244, 224],
    jaw: 282,
    blinks: [0.49, 1.07, 3.41],
    croppedHair: true,
    fringe: (x, y) => Math.max(ease(186, 140, x), ease(311, 350, x), ease(104, 63, y)),
  },
  {
    head: "M183 104 L188 53 L217 28 L233 7 L266 1 L301 14 L310 46 L317 83 L308 120 L294 121 L288 102 L267 122 L238 137 L222 125 L211 103 L192 120Z",
    centre: [244, 88],
    eyes: [
      [222.6, 89.1, 6.3],
      [250, 77.9, 7.2],
    ],
    nose: [234, 98],
    lip: [254, 109],
    jaw: 138,
    blinks: [0.62, 1.37, 3.17],
    croppedHair: true,
    fringe: (x, y) => Math.max(ease(215, 191, x), ease(290, 309, x), ease(46, 15, y)),
  },
  {
    head: "M184 109 Q185 43 219 42 L231 10 L266 -6 L313 5 L322 49 L323 68 L329 111 L312 128 L303 113 L287 131 L253 152 Q236 147 222 110 L220 132 L228 169 L207 142Z",
    centre: [259, 94],
    eyes: [
      [229, 102, 7.4],
      [259, 89, 8.4],
    ],
    nose: [244, 111],
    lip: [266, 120],
    jaw: 152,
    blinks: [0.43, 0.94, 3.21],
    croppedHair: true,
    fringe: (x, y) => Math.max(ease(223, 200, x), ease(304, 323, x), ease(49, 27, y)),
  },
];

// A glance out to the street, another flick back to the person speaking.
// Let the amusement arrive only once her eyes are back on the patient.
const street = (t: number) => ease(0.05, 0.16, t) - ease(0.76, 0.93, t);
const check = (t: number) =>
  ease(0.13, 0.43, t) - ease(0.81, 1.18, t) + 0.15 * beat(t, 1.28, 1.43, 1.68);
const inside = (t: number) => ease(0.79, 1.29, t) - 0.63 * ease(2.36, 3.44, t);
const smile = (t: number) => beat(t, 0.99, 1.75, 3.29) + 0.39 * ease(2.97, 3.84, t);
const pressure = (t: number) => beat(t, 0.19, 0.73, 1.51) - 0.6 * beat(t, 1.41, 1.9, 2.43);

function clasp(t: number): Joint {
  const hold = pressure(t),
    palm = joint(
      [191, 565, 35],
      [-5.8 * hold, 4.13 * hold, 1.37 * hold],
      [1.72 * hold, 1.9 * hold, 0],
    );
  const thumb = joint(
    [124, 513, 35],
    [4.72 * hold, 5.61 * hold, -3.22 * hold],
    [0.61 * hold, -1.74 * hold, 0],
  );
  return (p) => {
    const [x, y] = p,
      wrap = ease(28, 76, x) * ease(271, 164, x) * ease(447, 488, y) * ease(604, 542, y);
    const pad = spot(x, y, 86, 490, 37, 24);
    return thumb(palm(p, wrap), pad);
  };
}

const cloth: Surface = {
  name: "rings and cloth",
  path: "M201 307 L207 283 L234 261 L273 258 L337 249 L344 284 L287 289 L272 301 L240 314Z",
  depth: (x, y) => 69 + 11 * arc((x - 258) / 44) + 4 * bell(y - 275, 6),
  step: 1,
  rig(t) {
    const press = pressure(t - 0.16);
    const arm = joint(
      [322, 271, 79],
      [-1.45 * press, 1.33 * press, 1.09 * press],
      [-3.26 * press, 2.42 * press, 0],
    );
    return {
      move: (point) =>
        arm(point, ease(331, 267, point[0]) * ease(313, 289, point[1]) * ease(203, 221, point[0])),
      light: ([x, y]) => {
        const ring = spot(x, y, 250, 276, 9, 5) * Math.abs(press);
        return [62 * ring, 37 * ring, 24 * ring];
      },
    };
  },
};

// Replace the narrow strip behind the loose hair with paint from the
// street at that height. Keep the fixed reflections on the chair back.
function streetlight(i: number) {
  if (i === 0)
    return patch([92, 0, 404, 322], (u, v) => {
      const left = ease(97, 126, u) * ease(213, 168, u) * ease(89, 163, v) * ease(328, 291, v);
      const rim = ease(305, 336, u) * ease(404, 377, u) * ease(9, 62, v) * ease(296, 251, v);
      const crown = ease(110, 154, u) * ease(257, 210, u) * ease(139, 79, v) * ease(4, 39, v);
      return u < 280
        ? [91 + 0.33 * (u - 126), v, Math.max(left, crown), 0.84]
        : [408 + 0.65 * (u - 352), v, rim, 0.72];
    });
  const [cx, limit] = i === 1 ? [249, 112] : [256, 120];
  return patch([169, 0, 344, 147], (x, y) => {
    const mix = ease(limit + 5, limit - 11, y) * ease(6, 35, y);
    return x < cx
      ? [158 + 0.47 * (x - 172), y, ease(168, 192, x) * ease(225, 208, x) * mix, 0.93]
      : [332 + (x - 287) * 0.56, y, ease(280, 297, x) * ease(343, 323, x) * mix, 0.96];
  });
}

function priya(i: number) {
  const first = i === 0,
    last = i === 2,
    face = faces[i]!,
    scale = first ? 1 : last ? 0.55 : 0.46;
  const [x, y] = face.eyes[1];
  const offset = (t: number) => t - (first ? 0 : last ? -0.063 : 0.18);
  const [chainX, chainY] = first ? [279, 222] : last ? [284, 115] : [270, 107];
  const [coilX, coilY] = first ? [161, 282] : last ? [216, 144] : [194, 97];
  return sitting({
    source: first
      ? "cast/priya-raghunathan"
      : "life-wave-three-v1/cast-priya-raghunathan-" + (i + 1),
    seconds: first ? 4.48 : last ? 4.38 : 4.6,
    face,
    back: { ...set(), clearance: 8, underpaint: streetlight(i) },
    lining: { clearance: 6 },
    shape: first
      ? "M-3 684 L-3 503 L49 465 L86 403 L109 354 L188 326 L229 295 L215 241 L314 188 L331 273 L351 291 L368 315 L459 355 Q506 372 511 490 L515 680Z"
      : last
        ? "M44 208 L61 163 L105 154 L138 163 L207 147 L230 161 L251 156 L228 110 L294 85 L320 130 L343 161 L376 162 L476 218 L481 277 L230 327 L146 306 L155 222Z"
        : "M136 253 L146 204 L168 156 L191 143 L209 142 L197 120 L210 106 L242 126 L279 89 L302 126 L350 132 L389 178 L427 242 L416 284 L239 282 L196 291Z",
    throat: first ? [274, 357] : last ? [282, 187] : [267, 177],
    weight: (u, v) =>
      ease(first ? 452 : last ? 237 : 234, first ? 334 : 156, v) *
      ease(first ? 77 : last ? 135 : 195, first ? 192 : 244, u) *
      ease(first ? 482 : 421, first ? 374 : 345, u),
    body: (s) => {
      const t = offset(s),
        look = check(t),
        back = inside(t);
      // On the stool her cheek bears on her hand. The whole skull
      // pivots around the contact while the wrist stays planted.
      if (i === 1)
        return joint(
          [231, 124, 78],
          [0.79 * look - 1.87 * back, -3.71 * look + 1.21 * back, -2.99 * look + 2.53 * smile(t)],
        );
      const posture = joint(
        first ? [260, 471, 23] : [268, 252, 26],
        [-0.5 * look - 1.31 * back, -1.32 * look, -0.39 * look + 0.42 * back],
        [
          scale * (-2.39 * look + 1.4 * back),
          -scale * (2.72 * look + 2.17 * Math.sin(t * 1.75)),
          6 * scale * back,
        ],
      );
      if (!first) return posture;
      const hand = clasp(t);
      return (p, w) => hand(posture(p, w));
    },
    perform: (s) => {
      const t = offset(s),
        look = check(t),
        held = inside(t);
      return {
        turn:
          i === 1
            ? [0, 0, 0]
            : [
                1.19 * look - 1.7 * held,
                -3.58 * look + 1.28 * held,
                -1.92 * look + 2.13 * smile(t),
              ],
        shift:
          i === 1
            ? undefined
            : [
                scale * (-1.33 * look + 2.36 * held),
                scale * (-1.94 * look + 3.29 * held),
                scale * 7.1 * held,
              ],
        glance: -13.3 * street(t) + 3.46 * beat(t, 0.91, 1.11, 1.28),
        gaze: -0.22 * street(t),
        mouth: smile(t),
        lid: 0.11 * smile(t),
        light: ([u, v]) => {
          const gold = spot(u, v, chainX, chainY, scale * 5, scale * 5) * look;
          const strut =
            spot(
              u,
              v,
              chainX + 23 * scale,
              chainY - (23 + 38 * look) * scale,
              4 * scale,
              9 * scale,
            ) * look;
          const blue = spot(u, v, x - scale * 68, y + scale * 36, 17 * scale, 37 * scale) * look;
          const rose =
            spot(u, v, chainX + 54 * scale, chainY - 35 * scale, scale * 26, scale * 106) * held;
          return [
            130 * gold + 75 * strut + 2 * blue + 35 * rose,
            88 * gold + 68 * strut + 17 * blue + 3 * rose,
            22 * gold + 33 * strut + 34 * blue + 17 * rose,
          ];
        },
      };
    },
    finishHead: (skull) =>
      localMotion(
        brow(
          skull,
          x,
          y - 21 * scale,
          17 * scale,
          (t) => 3.83 * scale * beat(offset(t), 0, 0.48, 1.67),
        ),
        (s) => {
          const t = offset(s);
          const swing =
            beat(t, 0.19, 0.52, 0.92) -
            0.94 * beat(t, 0.92, 1.41, 1.83) +
            0.55 * beat(t, 1.83, 2.24, 2.74) -
            0.22 * beat(t, 2.74, 3.08, 3.48);
          const pivot = joint(
            [coilX - 10, coilY - 87 * scale, 88],
            [2 * swing, 0, (first ? -6 : last ? -3.5 : -1.25) * swing],
          );
          return (p, q) => {
            const strand = spot(p[0], p[1], coilX, coilY, first ? 19 : 9, first ? 62 : 36);
            return add(q, add(pivot(p), p, -1), strand);
          };
        },
      ),
    bounce: (u, v, t) => {
      const nails = first
        ? spot(u, v, 105, 519 + pressure(t) * 22, 26, 7)
        : last
          ? spot(u, v, 123, 262, 22, 5)
          : 0;
      const glint = nails * beat(t, 0.36, 0.72, 1.07);
      return [55 * glint, 37 * glint, 16 * glint];
    },
    foreground: i === 1 ? [cloth] : [],
  });
}
export const priyaTakes = { priya: priya(0), "priya-2": priya(1), "priya-3": priya(2) };
