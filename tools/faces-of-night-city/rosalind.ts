import { set, type Features } from "./acting";
import { beat, localMotion, neon, optic, pendant } from "./movement";
import { plate, sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Surface } from "./stage";

// Rosalind lets the room come to her. A small adjustment in the left
// optic, an unhurried change of bearing, a much later blink.
const faces: Features[] = [
  {
    eyes: [
      [222, 144.5, 16.2],
      [296.5, 137, 16.7],
    ],
    centre: [250, 148],
    jaw: 267,
    nose: [267, 173],
    lip: [293, 212],
    head: "M126 265 Q127 118 161 71 Q182 14 248 15 Q332 16 344 80 L356 140 Q368 163 349 202 L348 266 L341 266 L339 204 Q323 245 295 265 L252 267 Q219 262 204 228 L204 287 L220 304 Q213 385 165 453 L106 561 L48 530 L65 444 Q129 362 126 265Z",
    fringe: (x, y) => Math.max(ease(210, 145, x) * ease(300, 159, y), ease(74, 23, y)),
    blinks: [2.83],
  },
  {
    eyes: [
      [252.3, 69, 7.6],
      [284.1, 63.2, 7.5],
    ],
    centre: [268, 69],
    jaw: 119,
    nose: [269, 80],
    lip: [288, 92],
    head: "M195 153 Q214 42 223 35 Q236 9 265 12 Q306 12 310 62 Q321 70 311 89 L308.5 92 L309 123 L305.5 123 L305.5 92 L301 94 Q287 122 262 119 L253 119 L268 167 L220 260 L190 245Z",
    fringe: (x, y) => Math.max(ease(223, 205, x), ease(32, 11, y)),
    blinks: [2.22],
  },
  {
    eyes: [
      [212, 79, 8.5],
      [248.4, 67.7, 9],
    ],
    centre: [221, 72],
    jaw: 136,
    nose: [233, 93],
    lip: [254, 102],
    head: "M138 133 L150 69 Q153 1 207 0 Q256 -3 271 55 Q281 57 277 80 L279 125 L273 125 L271 89 Q269 133 239 138 Q213 136 200 113 L214 232 L216 245 L143 249 L132 216Z",
    croppedHair: true,
    fringe: (x, y) => Math.max(ease(204, 153, x) * ease(180, 100, y), ease(22, 5, y)),
    blinks: [2.62, 3.01],
  },
];
const lift = (t: number) => beat(t, 0.08, 0.76, 1.88);
const release = (t: number) => ease(0.41, 1.28, t) - 0.16 * ease(1.46, 2.57, t);
function touch(i: number): Surface {
  const chin = i === 1;
  return {
    name: !i
      ? "a braid through the nails"
      : chin
        ? "chin resting on index finger"
        : "rings against the back of the hand",
    path: !i
      ? "M14 442 L39 354 L59 298 Q68 281 92 284 L115 268 Q130 260 148 267 L169 277 Q192 289 193 302 L175 294 L160 289 L153 310 L175 341 L179 364 L161 348 L167 380 L128 355 L105 381 L70 409 L60 452Z"
      : chin
        ? "M184 160 Q197 130 232 114 L250 108 L273 124 L257 120 L262 145 L254 140 L252 155 L241 141 L199 169Z"
        : "M186 282 L200 255 L224 261 Q259 242 287 249 L303 260 L322 291 L315 288 L318 304 L311 301 L309 312 L295 308 Q278 288 245 286 L211 294Z",
    depth: (x, y) => 221 + 15 * arc((y - (!i ? 318 : chin ? 127 : 272)) / (!i ? 73 : 29)),
    step: 1,
    rig(t) {
      const gesture = !i ? lift(t) : chin ? beat(t, 1.07, 1.51, 2.44) : beat(t, 0.12, 0.46, 1.52);
      const move = joint(!i ? [56, 387, 230] : chin ? [216, 145, 224] : [216, 273, 222], [
        2.27 * gesture,
        2.2 * gesture,
        (!i ? 1.36 : chin ? 0.94 : 1.78) * gesture,
      ]);
      return {
        move: (p) => move(p, !i ? ease(411, 335, p[1]) : ease(205, 245, p[0])),
        light: ([x, y]) => {
          const nails = !i
            ? spot(x, y, 165, 338, 15, 39)
            : chin
              ? spot(x, y, 252, 141, 6, 12)
              : spot(x, y, 304, 290, 12, 17);
          const ring = !i
            ? spot(x, y, 109, 307, 7, 6)
            : chin
              ? spot(x, y, 244, 117, 6, 7)
              : spot(x, y, 270, 263, 5, 12);
          return add(
            [54 * ring * gesture, 36 * ring * gesture, 16 * ring * gesture],
            neon(-1, x - (!i ? 104 : chin ? 207 : 248) - 129 * t, 8),
            1.41 * nails,
          );
        },
      };
    },
  };
}
function rosalind(i: number) {
  const first = i === 0,
    seated = i === 1;
  const face = faces[i]!;
  const size = first ? 1 : seated ? 0.43 : 0.53;
  const [cx, cy] = face.eyes[1];
  const [ex, ey] = first ? [344, 204] : seated ? [307, 88] : [275, 86];
  const drift = (t: number) => beat(t, 0.28, 1.25, 2.88) - 0.23 * beat(t, 2.41, 3.15, 3.89);
  return sitting({
    source: first ? "cast/rosalind-achebe" : "life-wave-three-v1/cast-rosalind-achebe-" + (i + 1),
    seconds: first ? 4.87 : seated ? 4.5 : 4.76,
    face,
    back: first
      ? {
          ...set(plate("city")),
          reveal: (x, y) => ease(278, 324, x) * ease(442, 354, x) * ease(341, 254, y),
        }
      : seated
        ? {
            ...set(plate("den")),
            reveal: (x, y) => ease(265, 288, x) * ease(340, 315, x) * ease(156, 124, y),
          }
        : { ...set(), clearance: 9 },
    lining: { clearance: 5 },
    throat: first ? [264, 338] : seated ? [282, 156] : [245, 167],
    shape: first
      ? "M-3 688 L-3 414 L74 379 L126 300 L176 212 L338 176 L335 267 L381 307 L411 329 L511 352 L515 686Z"
      : seated
        ? "M118 278 L174 147 L219 136 L275 72 L303 84 L305 122 L329 128 L351 128 L384 117 L410 144 L475 171 L505 255 L340 305Z"
        : "M44 274 L119 122 L174 115 L271 69 L328 134 L375 135 L430 211 L472 315 L73 312Z",
    body: (t) =>
      joint(
        first ? [268, 505, 25] : [254, 239, 22],
        [-1.66 * release(t), -2.85 * release(t), 0.82 * drift(t)],
        [2.62 * size * drift(t), -2.15 * size * Math.sin(t * 1.16), 6.7 * size * release(t)],
      ),
    weight: (x, y) =>
      ease(first ? 513 : 221, first ? 321 : 159, y) *
      ease(first ? 80 : 163, first ? 220 : 233, x) *
      ease(first ? 491 : 414, first ? 348 : 317, x),
    perform: (t) => ({
      turn: [
        (seated ? 2.39 : 3.38) * drift(t) - 1.4 * release(t),
        (i === 2 ? 3.44 : -4.65) * release(t),
        (first ? -4.6 : seated ? 3.14 : 5.85) * drift(t),
      ],
      glance: (first ? 5 : -4) * beat(t, 0.22, 0.34, 0.78),
      mouth: i === 2 ? 0.89 * beat(t, 1.4, 2.47, 3.89) : 0,
      ...(seated && { free: ([x, y]) => Math.max(ease(122, 79, y), ease(275, 302, x)) }),
      light: ([x, y]) => {
        const brass = first
          ? spot(x, y, 175, 137, 7, 75) + spot(x, y, 154, 439, 8, 20)
          : seated
            ? spot(x, y, 232, 72, 5, 36)
            : spot(x, y, 180, 94, 5, 43) + spot(x, y, 188, 208, 7, 11);
        const drop = spot(x, y, ex, ey + 23 * size, 2.15 * size, 32 * size);
        const reflection = bell((y - ey) / size - 20 - 90 * (t - 1.18), 9);
        const gold = brass * bell((y - cy) / size + 114 - 219 * t, 16) + drop * reflection;
        const pupil = spot(x, y, cx, cy, 5 * size, 3.6 * size) * bell(t - 0.46, 0.09);
        return [98 * gold, 68 * gold + 23 * pupil, 26 * gold + 36 * pupil];
      },
    }),
    finishHead(skull) {
      // Feed the long plaits through the fingers. The tips are already
      // resting on coat fabric, only the suspended part can swing freely.
      const braid = localMotion({ ...skull, clearance: 4 }, (t) => {
        const root = first ? 139 : seated ? 68 : 77;
        const length = first ? 143 : seated ? 57 : 114;
        return (p, q) => {
          const [x, y] = p;
          const contour = first ? 208 : seated ? 255 : 215;
          const k = ease(contour, contour - 25 * size, x) * ease(root, root + length, y);
          if (!k) return q;
          const lag = t - 0.0027 * Math.max(0, y - root);
          const pull = beat(lag, 0.16, 1.07, 1.77) - 0.48 * beat(lag, 1.75, 2.25, 3.18);
          const strength = first ? ease(347, 419, y) * ease(538, 469, y) : seated ? 0.2 : 0.84;
          return add(
            q,
            [
              x + (4.7 * pull * strength + 1.18 * lift(t)) * size - q[0],
              y + (2.1 * pull * strength + 2.4 * lift(t)) * size - q[1],
              0,
            ],
            k,
          );
        };
      });
      const clipped = pendant(
        braid,
        [ex, ey, skull.depth(ex, ey)],
        first ? 67 : 44,
        first ? 7 : 5.8,
        (t) =>
          6.92 * beat(t, 0.61, 1.18, 1.61) -
          3.6 * beat(t, 1.61, 1.93, 2.29) +
          1.74 * beat(t, 2.29, 2.59, 2.9),
      );
      return optic(clipped, cx, cy, first ? 7 : seated ? 3 : 3.5, 0.11, 1.42);
    },
    bounce: (x, y, t) => {
      const seam = spot(
        x,
        y,
        first ? 367 : seated ? 370 : 340,
        first ? 365 : seated ? 146 : 165,
        34 * size,
        35 * size,
      );
      return add([0, 0, 0], neon(1, (x - 320) / size + 96 - 160 * t, 47), 0.21 + 0.86 * seam);
    },
    foreground: [touch(i)],
  });
}
export const rosalindTakes = {
  rosalind: rosalind(0),
  "rosalind-2": rosalind(1),
  "rosalind-3": rosalind(2),
};
