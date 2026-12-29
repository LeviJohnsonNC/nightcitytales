import { set, type Features } from "./acting";
import { beat, brow, neon } from "./movement";
import { plate, sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Surface } from "./stage";

// Tally keeps count in threes. Two quick contacts, a space long enough
// for an answer, then one more. The eye and the knuckle lead the chin.
function count(t: number) {
  return (
    beat(t, 0.08, 0.29, 0.401) +
    0.78 * beat(t, 0.42, 0.578, 0.678) +
    0.94 * beat(t, 1.06, 1.34, 1.47)
  );
}

function finger(second: boolean): Surface {
  const x = second ? 304 : 294;
  return {
    name: second ? "middle knuckle" : "leading knuckle",
    path: second
      ? "M300 257 Q305 248 308 258 L305 266 L296 278 L287 300 Q279 304 280 298 L285 273 Z"
      : "M286 259 L290 253 Q296 249 299 257 L295 264 L284 274 L272 298 Q264 302 265 295 L275 269Z",
    step: 0.75,
    depth: (u, v) => 112 + 6 * arc((u - x + 0.69 * (v - 255)) / 6),
    rig(t) {
      const up = (s: number) =>
        second
          ? beat(s, 0.425, 0.57, 0.68)
          : beat(s, 0.08, 0.292, 0.4) +
            1.08 * beat(s, 0.418, 0.55, 0.691) +
            0.91 * beat(s, 1.08, 1.33, 1.47);
      const top = joint([x, 255, 112], [-15 * up(t), -1.1 * up(t), 12.5 * up(t)]);
      const tip = joint(
        [second ? 291 : 278, 273, 115],
        [9 * up(t - 0.018), 0, -6.5 * up(t - 0.018)],
      );
      return {
        move: (p) => top(tip(p, ease(267, 278, p[1])), ease(254, 262, p[1])),
        light: ([, y]) => add([0, 0, 0], [39, 24, 10], up(t) * ease(259, 292, y)),
      };
    },
  };
}
// Continue the dark trouser crease and straight edge of the table under
// the two lifting fingers. Both materials come from the adjoining paint.
const tableEdge: Surface = {
  name: "table and lap",
  path: "M282 259 L304 259 L298 273 L290 303 L255 303 L265 272Z",
  depth: () => 62,
  rig(t) {
    return {
      detail(texture, width) {
        for (let y = 518; y < 606; y++) {
          const v = y / 2;
          for (let x = 522; x < 606; x++) {
            const u = x / 2;
            const across = u + 0.44 * (v - 271);
            const cover =
              ease(269, 277, across) *
              ease(302, 297, across) *
              ease(260, 268, v) *
              ease(303, 300, v);
            if (!cover) continue;
            const table = v > 292 + 0.032 * (u - 264);
            const from = 3 * (width * y + (table ? x - 79 : x - 124));
            const to = 3 * (width * y + x);
            const finger = bell(u - 271 + 6 * count(t), 6) + bell(u - 282, 5);
            const shadow = table ? 0.86 - 0.5 * finger : 0.61;
            for (let c = 0; c < 3; c++)
              texture[to + c] = texture[to + c] * (1 - cover) + texture[from + c] * shadow * cover;
          }
        }
      },
    };
  },
};
const faces: Features[] = [
  {
    eyes: [
      [194, 139, 14.5],
      [260, 117, 15.7],
    ],
    centre: [234, 135],
    jaw: 280,
    nose: [229, 162],
    lip: [275, 183],
    head: "M149 167 Q152 161 160 168 L151 136 Q132 65 195 32 Q269 7 303 66 L319 116 Q332 104 337 125 L338 159 Q347 162 342 179 L336 180 L333 190 L326 186 L327 210 Q307 272 251 278 Q195 283 170 215 Q150 195 150 167Z",
    fringe: (x, y) => Math.max(ease(79, 33, y), ease(184, 153, x) * ease(167, 124, y)),
    blinks: [0.74, 3.46],
  },
  {
    eyes: [
      [236.8, 61.7, 6.6],
      [262.9, 51.6, 7],
    ],
    centre: [255, 59],
    jaw: 114,
    nose: [251, 69],
    lip: [271, 76],
    head: "M219 72 L214 51 Q210 26 233 16 Q273 1 288 49 Q295 42 298 63 L296 77 L293 77 Q290 107 265 114 Q240 117 228 87 Q219 85 219 72Z",
    fringe: (_, y) => ease(41, 15, y),
    blinks: [0.415, 2.92],
  },
  {
    eyes: [
      [241.5, 80, 9.1],
      [279, 65.6, 9.6],
    ],
    centre: [256, 80],
    jaw: 152,
    nose: [262, 90],
    lip: [288, 99],
    head: "M206 86 L216 89 L200 68 Q180 34 220 13 Q278 -10 301 45 L303 53 Q312 50 318 69 L319 88 L311 94 Q304 140 273 150 Q243 157 218 114 Q208 111 206 86Z",
    fringe: (_, y) => ease(48, 15, y),
    blinks: [1.48, 3.79],
  },
];
function tally(index: number) {
  const first = index === 0,
    table = index === 1;
  const face = faces[index]!;
  const [x, y, size] = first ? [256, 74, 1] : table ? [261, 34, 0.39] : [271, 42, 0.57];
  const reply = (t: number) =>
    ease(table ? 0.66 : 0.22, table ? 1.46 : 0.93, t) - 0.24 * ease(1.7, 2.45, t);
  const tilt = (t: number) => beat(t, 0.08, 0.5, 1.21) - 0.44 * beat(t, 1.13, 1.62, 2.15);
  const arm: Surface = {
    name: "wrist on the book",
    path: first
      ? "M72 685 L83 631 L120 598 L161 585 L269 554 L420 525 L453 546 L469 598 L465 638 L349 627 L255 629 L212 647 L175 653 L144 685Z"
      : "M214 328 L218 314 L231 288 L283 266 L384 234 L410 236 L423 263 L368 271 L297 291 L265 319Z",
    depth: (u, v) =>
      82 + 14 * arc((v + (first ? 0.25 : 0.38) * u - (first ? 670 : 391)) / (first ? 33 : 19)),
    rig(t) {
      const flex = 0.72 * count(t) + 0.41 * beat(t, 1.49, 1.93, 2.58);
      const wrist = joint(first ? [263, 585, 84] : [304, 276, 81], [
        3.8 * flex,
        2.1 * flex,
        3.1 * flex,
      ]);
      return {
        move: (p) =>
          wrist(
            p,
            ease(first ? 278 : 311, first ? 232 : 285, p[0]) *
              (first ? ease(683, 646, p[1]) : ease(325, 307, p[1])),
          ),
        light: ([u, v]) =>
          add([0, 0, 0], neon(-1, (u - x - v * 0.04) / size + 139 - 199 * t, 13), 0.51),
      };
    },
  };
  return sitting({
    source: first
      ? "cast/marcus-tally-oyelaran"
      : "life-wave-three-v1/cast-marcus-tally-oyelaran-" + (index + 1),
    back: first
      ? {
          ...set(plate("city")),
          reveal: (u, v) => ease(74, 132, u) * ease(411, 343, u) * ease(287, 222, v),
        }
      : { ...set(), clearance: 6 },
    lining: { clearance: 4 },
    seconds: [4.46, 4.54, 4.21][index]!,
    face,
    finishHead: (s) =>
      brow(
        s,
        x - 46 * size,
        y + 43 * size,
        21 * size,
        (t) => size * (3.96 * beat(t, 0.18, 0.66, 1.35) + 1.67 * beat(t, 1.41, 1.62, 1.95)),
      ),
    throat: first ? [245, 342] : table ? [261, 143] : [270, 175],
    shape: first
      ? "M-2 685 L-2 343 L32 313 L96 291 L156 250 L195 200 L326 190 Q372 202 434 281 L419 291 L515 329 L515 685Z"
      : table
        ? "M47 344 L53 149 Q61 102 151 112 L188 101 L196 107 L233 96 L284 60 L357 117 L406 137 L463 223 L453 344Z"
        : "M-1 344 L-1 188 L30 150 L127 143 L166 111 L184 112 L210 105 L229 88 L305 81 L386 126 L372 142 L421 140 L497 235 L492 344Z",
    body: (t) =>
      joint(
        first ? [252, 486, 20] : [263, 229, 20],
        [-0.48 * tilt(t), 1.13 * reply(t), -0.85 * reply(t)],
        [1.88 * size * reply(t), -2.43 * size * Math.sin(t * 1.62), 6.12 * size * reply(t)],
      ),
    weight: (u, v) =>
      ease(first ? 520 : 228, first ? 313 : 137, v) * ease(56, 175, u) * ease(457, 346, u),
    perform: (t) => ({
      turn: [
        -4.33 * tilt(t) + 1.63 * reply(t),
        (index === 2 ? -6.12 : 4.56) * reply(t),
        (first ? 6.5 : 4.93) * reply(t) - 1.7 * tilt(t),
      ],
      // The tilt already carries his beard across the collar.
      shift: [-1.04 * size * reply(t), 0, 0],
      gaze: table ? 1.1 * beat(t, 0, 0.24, 0.94) : 0.41 * beat(t, 0.1, 0.31, 0.75),
      glance: (index === 2 ? -8 : 4.37) * ease(0.18, 0.42, t),
      mouth: 0.83 * beat(t, 0.61, 1.38, 2.31) + 0.22 * reply(t),
      light: ([u, v]) => {
        const a = (u - x) / size,
          b = (v - y) / size + a * 0.15;
        const plate = spot(a, b, 0, 0, 21, 9);
        const gold = spot(a, b, 76, 110, 8, 14);
        const rim = spot(a, b, -93, 42, 19, 94);
        return add(
          add([0, 0, 0], neon(-1, a + 40 - 81 * t, 14), 1.45 * plate + 0.45 * rim),
          [92, 48, 15],
          gold * beat(t, 0.53, 0.83, 1.23) + 0.64 * plate * count(t) * bell(b - 4, 1.6),
        );
      },
    }),
    bounce: (u, v, t) => {
      const shade = table ? beat(t, 0, 0.61, 1.87) * spot(u, v, 297, 295, 35, 11) : 0;
      const chain = spot(
        u,
        v,
        first ? 243 : 260,
        first ? 379 : table ? 140 : 175,
        41 * size,
        35 * size,
      );
      const forearm = table ? spot(u, v, 356, 237, 64, 18) : 0;
      return add(
        [8 * shade, 7 * shade, 6 * shade],
        neon(1, u - 248 + 0.34 * v - 245 + 121 * t, 28),
        0.11 + 0.53 * chain + 0.61 * forearm,
      );
    },
    foreground: table ? [tableEdge, finger(false), finger(true)] : [arm],
  });
}
export const tallyTakes = { tally: tally(0), "tally-2": tally(1), "tally-3": tally(2) };
