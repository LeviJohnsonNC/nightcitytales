import { head, set } from "./acting";
import { add, arc, bell, ease, joint, spot, type Take, type Surface } from "./stage";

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

// Only the existing lens, on her left. The aperture is in eye space,
// under the lids. Preserve the original white catchlight above the blades.
function optic(layer: Surface, x: number, y: number, radius: number): Surface {
  return {
    ...layer,
    rig(t) {
      const pose = layer.rig(t);
      const stop = bell(t - 0.49, 0.15) - 0.25 * bell(t - 0.81, 0.14);
      return {
        ...pose,
        detail(pixels, w) {
          const r = radius * 2;
          for (let j = -r; j <= r; j++)
            for (let i = -r; i <= r; i++) {
              const u = i / r,
                v = (j / r) * 1.24;
              const a = Math.atan2(v, u) + 0.26 * stop;
              const d = Math.hypot(u, v) * Math.cos(Math.asin(Math.sin(a * 4)) / 4);
              if (d > 1) continue;
              const hole = 0.34 - 0.17 * stop;
              const rim = bell(d - hole - 0.08, 0.086);
              const blades =
                (1 - ease(hole, hole + 0.07, d)) * (1 - spot(u, v, -0.3, -0.25, 0.17, 0.16));
              const sheen =
                bell(u + 0.72 - 1.16 * ease(0.21, 0.71, t), 0.08) * bell(d - 0.67, 0.27);
              const k = (Math.round(y * 2 + j) * w + Math.round(x * 2 + i)) * 3;
              for (let c = 0; c < 3; c++) {
                const pigment = pixels[k + c];
                const light = [16, 34, 45][c] * rim + [35, 36, 42][c] * sheen;
                pixels[k + c] = Math.max(0, Math.min(255, pigment * (1 - 0.68 * blades) + light));
              }
            }
          pose.detail?.(pixels, w);
        },
      };
    },
  };
}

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
