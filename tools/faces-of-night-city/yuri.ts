import { set, type Features } from "./acting";
import { beat, brow, localMotion, neon, optic, pendant } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Joint, type Surface } from "./stage";

const faces: Features[] = [
  {
    head: "M94 154 L114 126 L91 119 L145 65 L116 67 L178 30 Q263 -9 321 48 L351 53 L338 56 L365 101 L355 96 L365 128 Q382 148 366 176 L363 207 L361 244 L350 242 L343 199 L335 209 L333 235 L297 264 L244 282 L216 266 L196 242 L201 286 L188 285 L185 236 L174 203 L173 230 L155 193 L159 241 L143 210 L153 264 L133 234 L121 182 L111 225Z",
    eyes: [
      [193.5, 161, 13.6],
      [261.5, 135.3, 15.8],
    ],
    centre: [254, 155],
    jaw: 281,
    nose: [227, 177],
    lip: [271, 204],
    fringe: (x, y) =>
      Math.max(
        ease(91, 29, y),
        ease(202, 155, x) * ease(272, 231, y),
        ease(319, 362, x) * ease(128, 86, y),
      ),
    blinks: [0.38, 2.37],
  },
  {
    head: "M131 62 L153 47 L129 45 L173 22 L167 12 L197 -3 L274 -3 Q301 23 308 63 Q324 67 320 94 L314 113 L315 139 L306 139 L303 111 L294 140 L261 167 Q237 169 216 146 L214 165 L205 159 L202 144 L184 133 L178 158 L154 127 L149 88Z",
    eyes: [
      [213.5, 97, 8.3],
      [257.6, 80.5, 9.5],
    ],
    centre: [251, 92],
    jaw: 166,
    nose: [239, 110],
    lip: [270, 123],
    fringe: (x, y) => Math.max(ease(190, 140, x), ease(41, 6, y)),
    croppedHair: true,
    blinks: [0.23, 2.91],
  },
  {
    head: "M127 82 L164 45 L131 40 L194 -8 L292 -6 Q338 17 349 63 L357 87 L352 116 L352 158 L339 156 L336 111 L331 148 Q304 188 264 189 L239 174 L228 152 L235 183 L223 180 L219 151 L202 141 L190 173 L182 146 L159 156 L150 88Z",
    eyes: [
      [227.3, 108.3, 9.2],
      [274.7, 87.1, 11.3],
    ],
    centre: [269, 108],
    jaw: 187,
    nose: [252, 124],
    lip: [289, 138],
    fringe: (x, y) => Math.max(ease(204, 144, x), ease(42, 7, y)),
    croppedHair: true,
    blinks: [0.54, 2.86, 3.14],
  },
];
// A short, off-axis dip. The loose hair, earring and lanyard arrive
// separately, each on the way back from a different length of arc.
const dip = (t: number) => beat(t, 0.11, 0.47, 0.83) - 0.26 * beat(t, 0.79, 0.944, 1.17);
const swivel = (t: number) => ease(0.15, 0.69, t) - 0.27 * ease(1.16, 1.8, t);
const ring = (t: number) =>
  beat(t, 0.2, 0.55, 0.83) -
  0.67 * beat(t, 0.83, 1.12, 1.4) +
  0.37 * beat(t, 1.4, 1.64, 1.93) -
  0.19 * beat(t, 1.93, 2.15, 2.37);
const hook = (t: number) => beat(t, 0, 0.36, 1.05);

function jewellery(i: number): Surface {
  const first = i === 0;
  const [cx, cy] = first ? [347, 375] : i === 1 ? [333, 231] : [361, 247];
  return {
    name: "hanging tags",
    step: 1.3,
    path: first
      ? "M288 551 L320 403 L341 335 L367 352 L364 414 L400 430 L410 484 L362 483 L362 602 L336 602 L331 519 L319 569Z"
      : i === 1
        ? "M300 255 L322 206 L347 210 L345 247 L374 250 L374 282 L355 289 L345 337 L309 337 L307 307 L321 258Z"
        : "M326 307 L351 220 L371 220 L374 269 L404 270 L408 300 L379 314 L373 344 L338 344 L343 300Z",
    depth: (x, y) => 70 + 7 * arc((x - cx) / 28) + 6 * bell(y - cy, 21),
    rig(t) {
      const clasp = joint(
        [cx, cy - 24, 73],
        [1.4 * ring(t), 3.6 * ring(t), (first ? 2.1 : 3.5) * ring(t - 0.15)],
      );
      return {
        move: (p) => clasp(p, ease(cy - 21, cy + 22, p[1]) * (i === 2 ? ease(340, 303, p[1]) : 1)),
        light: ([x, y]) => {
          const tube = spot(x, y, cx, cy, first ? 7 : 4, first ? 26 : 15) * bell(t - 0.59, 0.19);
          const pass = bell(y - cy - 161 * (t - 0.35), 11) * bell(x - cx, first ? 27 : 15);
          return [73 * tube + 24 * pass, 18 * tube + 47 * pass, 64 * tube + 87 * pass];
        },
      };
    },
  };
}
// The chain hooks over a tattooed finger. Constrain the necklace and
// the finger to the same wrist joint and taper into the open mesh shirt.
function hooked(shoulders: Joint, t: number): Joint {
  const tug = hook(t);
  const wrist = joint(
    [100, 602, 36],
    [-4.4 * tug, 2.18 * tug, 3.12 * tug],
    [0.35 * tug, 0.69 * tug, 0],
  );
  return (p, weight) => {
    const [x, y] = p;
    const hand = ease(83, 158, x) * ease(356, 258, x) * ease(376, 442, y) * ease(644, 558, y);
    return wrist(shoulders(p, weight), hand);
  };
}
function yuri(i: number) {
  const first = i === 0,
    third = i === 2,
    size = first ? 1 : third ? 0.72 : 0.63;
  const face = faces[i]!,
    [x, y] = face.eyes[1];
  const [earX, earY] = first ? [355, 193] : third ? [346, 111] : [310, 107];
  const wind = (t: number) => t - (first ? 0 : third ? 0.13 : -0.08);
  const push = (t: number) => beat(t, 0, 0.74, 2.52);
  return sitting({
    source: first ? "cast/yuri-pastrana" : "life-wave-two-v1/cast-yuri-pastrana-" + (i + 1),
    seconds: first ? 4.17 : third ? 4.34 : 3.96,
    face,
    back: { ...set(), clearance: first ? 12 : 8 },
    lining: { clearance: 5 },
    shape: first
      ? "M-3 690 L-3 515 L29 491 L63 391 L139 352 L134 307 L224 256 L326 164 L338 202 L341 237 L382 236 L402 303 L515 345 L515 687Z"
      : third
        ? "M-2 342 L-2 176 Q44 146 121 174 L154 144 L187 156 L218 137 L326 103 L392 119 L402 155 L482 177 L515 235 L515 342Z"
        : "M42 344 L85 235 L116 181 L161 169 L202 135 L292 93 L339 123 L361 151 L432 171 L505 345Z",
    throat: first ? [273, 343] : third ? [291, 214] : [266, 206],
    weight: (u, v) =>
      ease(first ? 508 : 284, first ? 320 : 188, v) *
      ease(first ? 36 : 112, first ? 170 : 218, u) *
      ease(455, 372, u),
    body: (t) => {
      const chest = joint(
        first ? [283, 471, 24] : [271, 304, 25],
        [-2.05 * push(t), 2.2 * swivel(t), -1.5 * push(t)],
        [
          2.01 * size * swivel(t),
          size * (4.4 * dip(t) - 2.3 * Math.sin(t * 2.11)),
          (third ? 5 : 13) * push(t),
        ],
      );
      return first ? hooked(chest, t) : chest;
    },
    perform: (t) => {
      const s = wind(t);
      return {
        turn: [
          -4.57 * dip(s) - 1.18 * swivel(s),
          (third ? -1 : 1) * 4.12 * swivel(s),
          5.24 * swivel(s) + 1.48 * dip(s),
        ],
        shift: [size * 1.35 * push(t), 0, 0],
        gaze: 0.5 * dip(s),
        glance: -5.2 * beat(s, 0.01, 0.18, 0.43) + 3.18 * swivel(s),
        mouth: 1.15 * beat(s, 0.36, 0.84, 1.78) + 0.21 * swivel(s),
        light: ([u, v]) => {
          const a = (u - x) / size,
            b = (v - y) / size;
          const trace =
            (spot(a, b, 44, -34, 11, 22) + spot(a, b, 69, -25, 11, 25)) *
            bell(a - b * 0.32 + 10 - 192 * t, 11);
          const edge = spot(a, b, 41, 32, 18, 26) + spot(a, b, 92, 52, 13, 22);
          return add(
            [83 * trace, 18 * trace, 65 * trace],
            neon(1, a + b * 0.33 - 143 + 93 * t, 18),
            1.1 * edge,
          );
        },
      };
    },
    finishHead(skull) {
      const swept = localMotion(skull, (t) => {
        const toss = ring(wind(t));
        const root = joint([x - 58 * size, y - 37 * size, 138], [1.17 * toss, 0, 3.58 * toss]);
        return (p, q) =>
          root(q, ease(x - 73 * size, x - 132 * size, p[0]) * ease(y - 103 * size, y, p[1]));
      });
      const dart = brow(
        swept,
        x,
        y - 27 * size,
        18 * size,
        (t) => size * 3.87 * beat(wind(t), 0.42, 0.66, 1.23),
      );
      const chain = pendant(
        dart,
        [earX, earY, skull.depth(earX, earY)],
        57,
        14,
        (t) => -6.4 * ring(wind(t) - 0.12),
      );
      return optic(chain, x, y, first ? 6 : 4, 0.51, 1.76);
    },
    bounce: (u, v, t) => {
      const ring = first
        ? spot(u, v, 210, 490, 6, 9) + spot(u, v, 162, 393, 19, 31)
        : third
          ? spot(u, v, 126, 315, 37, 24)
          : spot(u, v, 177, 236, 16, 21);
      return add([0, 0, 0], neon(-1, u - 37 - 156 * t, 18), 0.09 + 1.56 * ring);
    },
    foreground: [jewellery(i)],
  });
}
export const yuriTakes = { yuri: yuri(0), "yuri-2": yuri(1), "yuri-3": yuri(2) };
