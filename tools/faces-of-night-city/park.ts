import { set } from "./acting";
import { plate, sitting } from "./sitting";
import { add, bell, ease, joint, spot, type Light } from "./stage";

// On the second visit his hand hangs well clear of the brass bells.
// A short glance at the bike, then the same quick lift, with his wrist
// still draped over the grip. Only the light moves on the chrome.
export function harlanAlt(day = false) {
  const up = (t: number) => ease(0.32, 1.08, t) - 0.21 * ease(1.33, 3.19, t);
  return sitting({
    source: "life-pilot-v1/harlan-poe-alternate",
    seconds: 4.17,
    face: {
      eyes: [
        [234.6, 64.8, 9.4],
        [270.2, 72.4, 8.7],
      ],
      centre: [221, 68],
      nose: [252.3, 90.6],
      jaw: 136,
      head: `M186 110 L184 101 L189 91 L185 88 L186 77 L176 76 L180 66 L171 62 L187 54 L176 49
        L183 43 L178 39 L191 29 L181 19 L201 19 L204 5 L230 -2 L274 -2 L286 10 L290 23
        L302 32 L313 54 L306 54 L319 62 L313 72 L316 83 L301 93 L290 109 L281 111 L282 105
        Q265 145 234 132 Q214 124 207 97 L204 102 L194 109Z`,
      blinks: [0.39, 2.82],
      croppedHair: true,
      fringe: (x, y) => Math.max(ease(205, 181, x), ease(39, 22, y), ease(284, 305, x)),
    },
    shape: `M-2 343 L-2 319 L31 251 L54 208 L77 168 L98 151 L99 138 L111 126 L142 102 L161 95
      L188 96 L206 78 L276 86 L283 109 L303 124 L327 132 L347 141 L382 144 L390 154 L426 164
      L452 191 L443 218 L434 224 L513 205 L513 345Z`,
    throat: [235, 174],
    weight: (x, y) =>
      ease(282, 166, y) * ease(7, 125, x) * ease(379, 272, x) * (1 - spot(x, y, 307, 225, 61, 45)),
    body: (t) =>
      joint(
        [206, 251, 24],
        [1.77 * up(t), -1.43 * up(t), -1.29 * up(t)],
        [-1.11 * up(t), -1.87 * up(t) - 1.3 * Math.sin(t * 1.48), 1.71 * up(t)],
      ),
    perform: (t) => ({
      turn: [5.24 * up(t) - 1.36 * bell(t - 1.31, 0.29), -3.12 * up(t), -3.9 * up(t)],
      gaze: 0.84 * ease(0.41, 0.2, t),
      glance: 5.6 + 6.8 * ease(0.41, 0.18, t),
      light: ([x, y]) =>
        add(
          day ? [4, 5, 7] : [-1, -1, 0],
          [11, 24, 39],
          spot(x, y, 291, 45, 21, 55) * (day ? 0.83 : 0.37),
        ),
    }),
    back: {
      ...set(plate(day ? "shopfront" : "stoop"), (x, y, t) => {
        const car = spot(x, y, 456 + 36 * t, 80, 8, 6);
        const wet = spot(x, y, 486, 158, 21, 37) * bell(t - 0.64, 0.24);
        return add([4 * wet, 15 * wet, 23 * wet], [39, 36, 32], car);
      }),
      reveal: (x, y) =>
        day
          ? Math.max(ease(213, 192, y), ease(445, 466, x) * ease(221, 208, y))
          : ease(155, 119, y) * ease(344, 324, x) * ease(141, 172, x),
      focus: (x, y) => ease(131, 65, y) + ease(451, 505, x) * ease(221, 146, y),
    },
    bounce: (x, y, t) => {
      const wet = spot(x, y, 68, 199, 46, 86) + spot(x, y, 342, 147, 55, 32);
      const skim = wet * bell(x - 0.49 * y - 294 + 97 * t, 33);
      const chrome = spot(x, y, 284 - 0.48 * (y - 236), 249, 3.91, 17) * bell(t - 0.44, 0.15);
      const brass =
        (spot(x, y, 370, 293, 6, 7) + spot(x, y, 389, 291, 5, 8)) * bell(t - 0.72, 0.22);
      const cloth = add(day ? [5, 9, 14] : [0, 0, 0], day ? [18, 24, 35] : [9, 15, 21], skim);
      return add(add(cloth, day ? [122, 141, 171] : [82, 97, 139], chrome), [69, 44, 11], brass);
    },
  });
}

// First through the purple readers, then over them. Their upper rims
// occlude the lower edge of each lid, even in the double blink.
export function inez(alt = false) {
  const look = (t: number) => ease(0.17, 0.94, t) - 0.14 * ease(2.47, 3.95, t);
  const tilt = (t: number) => ease(0.35, 1.52, t) - 0.21 * ease(2.36, 3.91, t);
  const lamps = (x: number, y: number, t: number): Light => {
    const shine = bell(x + 0.22 * y - 399 + 169 * t, 24);
    return [69 * shine, 45 * shine, 21 * shine];
  };
  return sitting({
    source: "life-pilot-v1/inez-solano" + (alt ? "-alternate" : ""),
    seconds: alt ? 4.58 : 4.33,
    face: alt
      ? {
          head: `M205 120 L202 109 L195 97 L198 89 L188 83 L197 79 L191 63 L198 52 L206 49 L202 34
        L215 21 L221 9 L246 -3 L268 1 L283 8 L307 17 L324 27 L323 41 L334 47 L337 52
        L332 63 L342 74 L332 87 L342 105 L325 118 L315 122 L310 141 Q302 159 279 159 Q255 158 242 142
        L231 144 L225 139 L221 124 L213 134Z`,
          eyes: [
            [249.6, 96.5, 10.7],
            [287.6, 88.5, 10.4],
          ],
          jaw: 158,
          centre: [254, 94],
          nose: [270, 114.7],
          lip: [286, 128],
          occluded: (x, y) =>
            x < 267 ? y >= 100.1 - 0.09 * (x - 250) : y >= 91.3 - 0.22 * (x - 287),
          blinks: [0.74, 2.82],
          fringe: (x, y) =>
            Math.max(ease(231, 211, x), ease(52, 32, y), ease(323, 337, x) * ease(83, 66, y)),
          croppedHair: true,
        }
      : {
          head: `M211 129 L202 117 L204 105 L193 102 L193 91 L200 85 L186 67 L194 54 L194 46 L190 37 L206 30
       L207 15 L220 9 L225 4 L249 -2 L276 5 L293 13 L309 34 L309 41 L316 53 L312 66 L321 87 L314 92
       L318 103 L308 104 L303 117 L295 113 Q287 134 267 139 Q239 142 229 119 L224 126 L218 124 L218 115Z`,
          eyes: [
            [235.6, 82.7, 8.8],
            [269.1, 75.9, 8.8],
          ],
          jaw: 139,
          centre: [239, 82],
          nose: [254, 99.9],
          lip: [274, 109],
          occluded: (x, y) =>
            x < 251 ? y >= 85.1 - 0.08 * (x - 235) : y >= 77.86 - 0.19 * (x - 269),
          blinks: [0.29, 0.56, 3.24],
          fringe: (x, y) =>
            Math.max(ease(221, 207, x), ease(48, 24, y), ease(306, 320, x) * ease(80, 60, y)),
          croppedHair: true,
        },
    shape: alt
      ? `M60 345 L92 302 L64 195 L74 181 L91 151 L165 119 L190 116 L211 120
      L226 102 L316 104 L346 130 L373 138 L390 149 L407 180 L408 200 L430 230 L426 279 L336 279 L324 345Z`
      : `M91 345 L52 243 L50 222 L61 209 L57 198 L75 179 L151 137 L172 131 L209 134 L230 132
        L230 94 L291 90 L295 140 L316 148 L342 150 L389 173 L404 189 L441 210 L464 243 L451 270 L375 297 L377 345Z`,
    throat: alt ? [278, 209] : [254, 186],
    weight: (x, y) =>
      ease(284, 183, y) * ease(68, 178, x) * ease(alt ? 364 : 431, alt ? 300 : 329, x),
    body: (t) =>
      joint(
        [231, 292, 20],
        [(alt ? 1.3 : -3.89) * tilt(t), 0, (alt ? 0.48 : 1.7) * tilt(t)],
        [0, 1.84 * tilt(t) - 1.37 * Math.sin(1.72 * t), 2.68 * tilt(t)],
      ),
    perform: (t) => ({
      free: alt ? ([x]) => ease(318, 277, x) : undefined,
      turn: alt
        ? [2.89 * look(t) - 2.24 * bell(t - 1.37, 0.31), -2.3 * look(t), 3.21 * tilt(t)]
        : [-3.61 * look(t) + 1.64 * bell(t - 1.59, 0.45), -4.1 * look(t), 4.32 * tilt(t)],
      gaze: (alt ? 0.62 : 0.9) * ease(alt ? 0.76 : 0.59, 0.19, t) - 0.22 * look(t),
      mouth: 1.09 * bell(t - 1.38, 0.47),
      light: ([x, y]) => {
        const wood = alt ? spot(x, y, 328, 55, 5, 15) : spot(x, y, 302, 56, 6, 17);
        const hoop = alt ? spot(x, y, 231, 133, 7, 11) : spot(x, y, 302, 104, 6, 10);
        const edge = alt
          ? spot(x, y, 247, 110, 15, 6) + spot(x, y, 293, 100, 15, 6)
          : spot(x, y, 233, 94, 13, 5) + spot(x, y, 271, 87, 13, 5);
        const image = bell(x - 0.21 * y - 318 + 120 * t, 4.4) * edge;
        return add([42 * image, 36 * image, 75 * image], lamps(x, y, t), wood + hoop);
      },
    }),
    back: {
      ...set(plate("bodega"), (x, y, t) =>
        add([0, 0, 0], lamps(x, y, t), spot(x, y, 385, 120, 20, 50)),
      ),
      reveal: (x, y) => ease(132, 189, x) * ease(384, 338, x) * ease(189, 146, y),
    },
    bounce: (x, y, t) => {
      const flour = alt ? spot(x, y, 254, 271, 38, 22) : spot(x, y, 259, 228, 36, 19);
      const buckle = alt ? spot(x, y, 230, 196, 10, 8) : spot(x, y, 221, 181, 9, 8);
      return add([0, 0, 0], lamps(x, y, t), 0.08 + 0.29 * flour + buckle);
    },
    foreground: alt
      ? [
          {
            name: "elbow on the counter",
            path: `M316 103 L324 105 L336 117 L345 122 L364 171 L416 231 L420 255
         Q418 288 393 293 L384 293 L361 279 L349 222 L331 165 L315 149 L309 156
         L307 152 L311 135 L314 125 L321 121Z`,
            depth: () => 144,
            rig: (t) => ({ light: ([x, y]) => add([0, 0, 0], lamps(x, y, t), 0.17) }),
          },
        ]
      : [],
  });
}

// Under the palms the brim turns with her head. Its front edge sits
// closer to the camera. Dappled light catches each painted cloud and
// falls under the hat as she changes the angle of her chin.
export function ayu(alt = false, day = false) {
  const pause = (t: number) => ease(0.28, 1.56, t) - 0.21 * ease(1.97, 4.34, t);
  const nod = (t: number) => bell(t - 1.13, 0.37) - 0.45 * bell(t - 1.83, 0.49);
  const straw = (x: number) =>
    (alt ? 52 : 40) - 0.319 * (x - 225) - (alt ? 6 : 4) * Math.sin((x - 222) * 0.051);
  const leaves = (x: number, y: number, t: number) => {
    const wind = 7 * Math.sin(2.53 * t) + 2.9 * Math.sin(4.7 * t + 0.29);
    const line = x + 0.59 * y + wind;
    return 0.5 + 0.33 * Math.sin(line * 0.13 + y * 0.043) + 0.17 * Math.cos(line * 0.29 - y * 0.08);
  };
  return sitting({
    source: "life-wave-two-v1/venue-t9-ayu-" + (alt ? "alternate" : "primary"),
    seconds: alt ? 4.78 : 4.54,
    face: {
      head: alt
        ? `M125 167 L132 134 L127 121 L110 123 L123 111 L132 93 L152 73 L171 71 L186 59 L184 31
        L190 11 L204 -2 L287 -2 L298 12 L344 8 L366 20 L375 38 L386 59 L375 74 L360 100
        L336 119 L319 126 L333 151 L315 139 L301 134 Q294 149 277 150 Q254 152 234 133 L229 147 L199 145
        L175 139 L142 128 L138 149 Z`
        : `M148 145 L158 124 L156 102 L143 94 L150 85 L162 69 L178 54 L201 53 L206 36 L216 14
          L238 1 L255 -2 L276 4 L289 18 L311 16 L336 30 L350 51 L366 67 L354 72 L347 102 L331 111
          L312 124 L299 119 L295 108 Q273 124 253 119 L232 109 L221 126 L210 131
          L180 120 L165 111 L162 130Z`,
      eyes: alt
        ? [
            [242.8, 81.6, 10.4],
            [285.1, 69.1, 10.4],
          ]
        : [
            [236.9, 66.8, 8.1],
            [270.2, 60.1, 8.1],
          ],
      nose: alt ? [267, 101.5] : [257, 81],
      jaw: alt ? 150 : 119,
      centre: alt ? [251, 82] : [248, 72],
      lip: alt ? [293, 114] : [276, 91],
      profile: (x, y, z) => z + 37 * bell(y - straw(x), 18) * bell(x - 238, 78),
      blinks: alt ? [1.04, 3.55] : [1.2, 3.62],
      croppedHair: true,
      fringe: (x, y) => Math.max(ease(202, 170, x), ease(34, 18, y), ease(317, 341, x)),
    },
    shape: alt
      ? `M61 344 L69 335 L70 327 L74 318 L64 309 L58 292 L62 278 L59 264 L65 252 L78 246 L81 223 L93 215 L99 205 L109 199 L117 186 L134 165 L147 146
      L165 140 L194 142 L216 122 L278 109 L310 134 L331 150 L345 145 L373 152 L415 177
      L444 182 L484 194 L504 218 L498 244 L480 262 L381 267 L379 343 Z`
      : `M117 344 L126 333 Q108 326 91 296 L74 274 L61 274 L55 269 L45 239 L42 213 L62 190 L88 172 L115 163 L143 146 L171 136
        L197 136 L212 141 L234 93 L284 85 L302 140 L311 149 L347 153 L370 167 L383 174 L397 190
        L424 186 L452 212 L455 244 L444 261 L369 269 L365 273 L354 345 Z
         M111 243 L108 260 Q117 281 133 305 L138 305 L153 297 L157 295 L157 285 L141 275 L141 263 L147 257 L141 237 L132 236 L117 242 Z`,
    body: (t) =>
      joint(
        alt ? [271, 282, 19] : [230, 274, 21],
        [(alt ? 2.3 : -3.81) * pause(t), 1.55 * pause(t), (alt ? -1.63 : 0.92) * pause(t)],
        [
          0,
          (alt ? -1.3 : 1.3) * pause(t) + 1.21 * nod(t - 0.08) - 1.63 * Math.sin(1.61 * t),
          3.1 * pause(t),
        ],
      ),
    throat: alt ? [275, 200] : [259, 160],
    weight: (x, y) =>
      ease(alt ? 278 : 287, alt ? 182 : 161, y) *
      ease(79, 175, x) *
      ease(alt ? 432 : 389, alt ? 352 : 326, x),
    perform: (t) => ({
      turn: alt
        ? [3.17 * pause(t) - 2.4 * nod(t), -3.1 * pause(t), 4.6 * pause(t)]
        : [-3.87 * pause(t) - 3.9 * nod(t), -3.31 * pause(t), 2.76 * pause(t)],
      mouth: 0.71 * bell(t - 1.86, 0.65),
      glance: -3.6 * ease(0.36, 0.71, t),
      light: ([x, y]) => {
        const brim = bell(y - straw(x), 11);
        const reflected = leaves(x, y, t) * brim;
        const cast = bell(y - straw(x) - 20 - 3.4 * nod(t), 13) * bell(x - 256, 51);
        const eyeLine = alt ? spot(x, y, 258, 75, 58, 8) : spot(x, y, 252, 65, 46, 8);
        const shadow = (1 - eyeLine) * cast * (0.77 + 0.23 * nod(t));
        return add(
          add(day ? [3, 4, 4] : [-7, -8, -4], [-16, -14, -8], shadow),
          day ? [33, 30, 20] : [13, 26, 51],
          reflected,
        );
      },
    }),
    back: {
      ...set(plate(day ? "palms-day" : "palms"), (x, y, t) => {
        const lamps = spot(x, y, 162, 62, 23, 27) + spot(x, y, 441, 52, 21, 31);
        return add([0, 0, 0], day ? [19, 15, 6] : [11, 14, 24], leaves(x, y, t) * lamps);
      }),
      focus: (_, y) => ease(279, 132, y),
    },
    bounce: (x, y, t) => {
      const clouds = alt
        ? spot(x, y, 136, 282, 28, 21) + spot(x, y, 440, 217, 35, 24)
        : spot(x, y, 77, 237, 37, 21) + spot(x, y, 407, 218, 39, 11);
      const strap = alt ? spot(x, y, 238, 233, 18, 37) : spot(x, y, 230, 196, 17, 38);
      const rim = spot(x, y, 143, 159, 55, 21) + spot(x, y, 354, 168, 43, 18);
      const breeze = leaves(x, y, t - 0.21) * (0.21 + clouds + 0.64 * strap + rim);
      return add(day ? [4, 6, 9] : [-21, -20, -9], day ? [33, 28, 16] : [22, 18, 12], breeze);
    },
  });
}
