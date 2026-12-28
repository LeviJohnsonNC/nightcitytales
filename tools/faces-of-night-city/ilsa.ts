import { head, set } from "./acting";
import { optic } from "./movement";
import { plate, sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Take } from "./stage";

const coat = `M-3 392 L11 363 Q17 344 46 344 L131 336 L151 293 Q164 272 182 268
 L190 212 L315 218 L310 288 L341 309 L358 357 L424 379 Q448 382 450 408 L517 594 L518 688 L-3 688Z`;
const hair = `M177 272 L165 231 Q150 222 153 191 L147 178 Q135 119 159 81 L157 71 L176 47
 L197 27 L219 16 L238 18 L261 10 L277 6 L299 16 L310 27 L333 33 L352 68
 Q382 141 354 189 L349 229 L339 240 Q325 277 288 283 Q238 289 205 266 L186 239 L185 270Z`;
const air = (t: number) => Math.sin(t * 1.64);
const level = (t: number) => ease(0.31, 1.09, t) - 0.18 * ease(1.69, 3.4, t);
const posture = (t: number) =>
  joint(
    [223, 456, 20],
    [-1.25 * level(t), 0, 0.33 * level(t)],
    [-1.66 * level(t), 1.84 * level(t) - 1.27 * air(t), 2.3 * air(t)],
  );

export const ilsa: Take = {
  source: "public/images/cast/ilsa-braun.webp",
  seconds: 3.92,
  surfaces: [
    set("tools/faces-of-night-city/plates/city.webp", (x, y, t) => {
      const splash = spot(x, y, 101, 235, 46, 90) * bell(t - 0.32, 0.6);
      return [0, 11 * splash, 23 * splash];
    }),
    {
      name: "collar",
      path: coat,
      depth: (x, y) => 3 + 24 * arc((x - 251) / 204) + 11 * bell(y - 360, 90),
      rig(t) {
        const pose = posture(t);
        return {
          move: (p) => pose(p, ease(532, 322, p[1]) * ease(0, 72, p[0])),
          light: ([x, y]) => {
            const blue = spot(x, y, 65, 344, 87, 11) * bell(t - 0.63, 0.47);
            const watch = spot(x, y, 230, 609, 12, 6) * bell(t - 0.75, 0.27);
            return add([0, 14 * blue, 31 * blue], [44, 49, 57], watch);
          },
        };
      },
    },
    optic(
      head(
        {
          eyes: [
            [231.5, 148, 19.4],
            [309, 153, 17.9],
          ],
          jaw: 283,
          nose: [271, 184],
          centre: [247, 157],
          head: hair,
          fringe: (x, y) => Math.max(ease(184, 163, x), ease(91, 46, y), ease(339, 366, x)),
          blinks: [1.67],
        },
        (t) => {
          const set = level(t);
          return {
            neck: posture(t),
            turn: [-2.92 * set, -3.15 * set, -2.15 * set],
            shift: [-1 * set, 1.85 * set, 0],
            light: ([x, y]) => {
              const silver = spot(x, y, 187, 179, 8, 36) * bell(t - 0.58, 0.31);
              const lamp = spot(x, y, 309, 153, 8, 6) * bell(t - 0.48, 0.16);
              return add([20 * silver, 31 * silver, 41 * silver], [11, 33, 29], lamp);
            },
          };
        },
      ),
      309,
      153,
      6,
    ),
  ],
};

export function ilsaSeated(third = false) {
  const [cx, cy] = third ? [320.5, 95] : [303.5, 98.5];
  const still = (t: number) => ease(0.34, 1.04, t) - 0.14 * ease(1.76, 3.56, t);
  return sitting({
    source: "life-wave-two-v1/cast-ilsa-braun-" + (third ? 3 : 2),
    seconds: third ? 4.17 : 3.96,
    face: third
      ? {
          eyes: [
            [269, 101.7, 13.5],
            [cx, cy, 12.4],
          ],
          nose: [302, 125],
          jaw: 185,
          centre: [265, 100],
          head: `M234 152 L222 137 L210 117 L197 84 L194 62 L205 38 L231 15 L254 3 L276 -2
        L309 6 L336 22 L352 51 L356 84 L352 118 L352 134 L348 136 L347 156 Q325 203 265 177 L248 153Z`,
          blinks: [2.37],
          fringe: (x, y) =>
            Math.max(ease(229, 206, x), ease(68, 33, y), ease(337, 355, x) * ease(117, 83, y)),
          croppedHair: true,
        }
      : {
          eyes: [
            [250.9, 94.9, 12.7],
            [cx, cy, 12.1],
          ],
          nose: [277, 120],
          jaw: 181,
          centre: [254, 98],
          head: `M220 151 L204 134 L196 117 L196 93 L187 84 L193 73 L193 49 L210 21 L245 2 L279 -3
        L309 9 L319 18 L341 40 L347 69 L344 104 L331 135 L325 145 L310 170 Q284 197 238 166 L221 136Z`,
          blinks: [1.43],
          fringe: (x, y) => Math.max(ease(218, 197, x), ease(64, 22, y), ease(323, 340, x)),
          croppedHair: true,
        },
    shape: third
      ? `M-2 344 L-2 221 L13 209 L66 201 L105 205 L138 192 L164 164 L225 176 L239 155
      L241 115 L343 130 L349 161 L373 176 L398 209 L459 217 L482 258 L515 297 L518 345Z`
      : `M20 344 L29 276 L45 253 L71 202 L96 171 L166 168 L180 164 L210 138 L224 119 L309 129
        L312 167 L329 183 L337 204 L402 225 L414 243 L426 278 L465 328 L507 344Z`,
    throat: third ? [296, 221] : [270, 205],
    body: (t) =>
      joint(
        [257, 293, 17],
        [-1.67 * still(t), 0.31 * still(t), 0.51 * still(t)],
        [0, 1.13 * still(t) - 1.15 * air(t), 1.5 * still(t)],
      ),
    weight: (x, y) => ease(304, 205, y) * ease(70, 201, x) * ease(459, 375, x),
    perform: (t) => ({
      turn: third
        ? [-1.95 * still(t), -4.42 * still(t), 3.1 * still(t)]
        : [2.71 * still(t), -2.63 * still(t), -1.71 * still(t)],
      light: ([x, y]) => {
        const chrome = third ? spot(x, y, 239, 109, 10, 26) : spot(x, y, 219, 99, 9, 26);
        const silver = chrome * bell(t - 0.54, 0.26);
        return add(
          [22 * silver, 39 * silver, 51 * silver],
          [14, 36, 40],
          spot(x, y, cx, cy, 6, 4) * bell(t - 0.44, 0.13),
        );
      },
    }),
    finishHead: (skull) => optic(skull, cx, cy, 4),
    back: {
      ...set(plate("city")),
      reveal: (x, y) => ease(145, 196, x) * ease(395, 344, x) * ease(220, 149, y),
    },
    bounce: (x, y, t) => {
      const metal = third ? spot(x, y, 128, 248, 13, 6) : spot(x, y, 166, 322, 10, 6);
      const watch = metal * bell(t - 0.83, 0.22);
      const seam = spot(x, y, 138, 173, 68, 16) * bell(t - 0.69, 0.51);
      return add([31 * watch, 42 * watch, 49 * watch], [0, 11, 26], seam);
    },
  });
}
