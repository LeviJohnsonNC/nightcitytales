import { set } from "./acting";
import { plate, sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Light } from "./stage";

// Keep the framing of each painting (including the bar, beer font
// or the vinyl upholstery) except behind the moving upper silhouette.
function alongTheTrack(left: number, right: number) {
  return {
    ...set(plate("booth"), (x, y, t) => {
      const reflection = spot(x, y, 396, 117, 63, 27) * bell(t - 0.61, 0.31);
      return [41 * reflection, 5 * reflection, 22 * reflection];
    }),
    reveal: (x: number, y: number) =>
      ease(left - 16, left, x) * ease(right + 16, right, x) * ease(178, 133, y),
  };
}

const riff = (t: number) =>
  0.92 * bell(t - 0.29, 0.122) + 0.71 * bell(t - 0.58, 0.118) + bell(t - 1.14, 0.14);
const brass = (x: number, y: number, t: number): Light => {
  const beam = bell(x - 0.4 * y - 7 - 198 * t, 25);
  return [59 * beam, 39 * beam, 16 * beam];
};
export function olin(alt = false) {
  const wait = (t: number) => ease(0.54, 1.73, t) - 0.25 * ease(2.09, 3.92, t);
  return sitting({
    source: "life-pilot-v1/olin-soto" + (alt ? "-alternate" : ""),
    seconds: alt ? 4.62 : 4.29,
    face: alt
      ? {
          head: `M211 108 L198 98 L185 93 L188 88 L177 79 L178 66 L173 54 L182 32 L198 13
        L222 -2 L284 -2 L302 14 L311 38 L320 59 L315 74 L325 86 L316 93 L321 106
        L313 113 L299 106 L292 110 Q289 133 266 138 Q235 138 220 111Z`,
          eyes: [
            [231.8, 74.5, 10.2],
            [268.1, 65.5, 10.1],
          ],
          jaw: 138,
          centre: [259, 63],
          nose: [254, 88],
          lip: [281, 104],
          croppedHair: true,
          blinks: [0.98, 3.79],
          fringe: (x, y) => Math.max(ease(215, 195, x), ease(37, 22, y), ease(302, 314, x)),
        }
      : {
          head: `M222 107 L208 103 L210 97 L205 92 L201 81 L195 71 L184 63 L190 59 L182 56 L190 36
        L202 26 L202 21 L222 8 L253 3 L279 12 L290 25 L288 34 L295 47 L291 57 L296 73
        L289 79 L297 88 L294 103 L282 107 L278 88 Q264 109 240 105 L228 100 L220 90 Z`,
          eyes: [
            [228.1, 57.1, 7.2],
            [255.9, 52.4, 7.8],
          ],
          jaw: 105,
          centre: [253, 56],
          nose: [244, 68],
          lip: [263, 76],
          blinks: [0.46, 2.84],
          fringe: (x, y) => Math.max(ease(215, 198, x), ease(33, 21, y), ease(278, 292, x)),
        },
    shape: alt
      ? `M146 345 L167 298 L149 268 L89 262 L69 252 L72 224 L91 198 L116 158 L147 119
      L165 105 L197 100 L211 100 L223 78 L312 83 L312 101 L340 115 L398 132 L418 156
      L426 187 L470 254 L475 287 L439 311 L368 317 L365 345 Z`
      : `M134 345 L156 249 L108 231 L82 224 L84 206 L114 168 L144 144 L155 128 L174 107
      L191 109 L201 104 L223 106 L229 85 L280 69 L289 107 L314 117 L361 133 L379 170
      L394 213 L421 248 L414 265 L344 306 L313 345Z`,
    throat: alt ? [262, 184] : [253, 144],
    body: (t) =>
      joint(
        [245, 281, 17],
        [(alt ? 2.7 : -3.3) * wait(t), 1.1 * wait(t), (alt ? 1.56 : -1.79) * wait(t)],
        [0, 1.72 * riff(t - 0.04) - 1.13 * Math.sin(t * 1.63), 3.6 * wait(t)],
      ),
    weight: (x, y) =>
      ease(alt ? 261 : 231, alt ? 171 : 148, y) *
      ease(alt ? 89 : 100, alt ? 187 : 168, x) *
      ease(alt ? 421 : 394, alt ? 346 : 327, x),
    perform: (t) => ({
      turn: alt
        ? [3.88 * wait(t) - 1.47 * riff(t), 2.93 * wait(t), 3.68 * wait(t)]
        : [-3.12 * wait(t) - 2.99 * riff(t), 3.53 * wait(t), 6.37 * wait(t)],
      mouth: (alt ? 0.78 : 1.23) * bell(t - (alt ? 1.37 : 0.73), 0.35),
      gaze: alt ? 0 : 0.66 * ease(0.47, 0.15, t),
      light: ([x, y]) => {
        const line = alt ? spot(x, y, 300, 93, 6, 10) : spot(x, y, 282, 77, 5, 6);
        const inside = spot(x, y, 202, 55, 18, 55);
        return add([0, 0, 0], brass(x, y, t), line + 0.23 * inside);
      },
    }),
    back: alongTheTrack(182, 325),
    lining: alt
      ? undefined
      : {
          plate: plate("taps"),
          reveal: (x, y) => ease(204, 231, y) * ease(234, 214, x) * ease(135, 159, x),
        },
    bounce: (x, y, t) => {
      const towel = alt ? spot(x, y, 210, 168, 25, 80) : spot(x, y, 211, 154, 22, 61);
      const chain = alt ? spot(x, y, 278, 204, 8, 10) : spot(x, y, 270, 171, 8, 9);
      const tap = spot(x, y, 111, 188, 12, 16) * riff(t + 0.01);
      const shadow = alt ? 0 : spot(x, y, 188 + 6 * riff(t), 275, 21, 51);
      return add(
        [29 * tap - 55 * shadow, 16 * tap - 54 * shadow, 6 * tap - 48 * shadow],
        brass(x, y, t),
        0.09 + 0.31 * towel + chain,
      );
    },
    foreground: alt
      ? []
      : [
          {
            name: "fingertips at the drip tray",
            path: `M86 204 L97 192 L111 191 L153 215 L171 221 L182 226 L203 253 L208 262
        L212 284 Q210 300 206 309 Q204 317 199 311 Q197 309 201 299 L203 286 L200 269 L199 279
        L200 290 L190 311 Q185 318 182 311 L189 291 L189 271 L188 288 Q185 302 178 308
        Q171 314 172 306 L179 289 L179 270 L175 286 L171 301 Q168 301 166.9 296.9 L168 280 L167 269 Q162 261 161 253
        L157 239 L106 231 L88 225Z`,
            depth: (x, y) => 85 + 7 * arc((x - 181) / 24) + 4 * arc((y - 218) / 24),
            step: 1,
            rig(t) {
              // Rest is contact. Lift away and let gravity return the
              // pinky to the brass lip. The knuckles follow the wrist.
              const flex = joint([166, 236, 91], [4 * riff(t), 0.8 * riff(t), -5.29 * riff(t)]);
              const fingers = joint(
                [181, 263, 97],
                [2.87 * riff(t - 0.043), 0, -1.76 * riff(t - 0.043)],
              );
              return {
                move: (p) => fingers(flex(p, ease(218, 243, p[1])), ease(261, 287, p[1])),
                light: ([x, y]) =>
                  add(
                    add([0, 0, 0], [-74, -71, -63], spot(x, y, 168, 300, 5, 2)),
                    brass(x, y, t),
                    0.42 * spot(x, y, 169, 292, 9, 21),
                  ),
              };
            },
          },
        ],
  });
}

// The outer wheel rolls on its bearing. Project the round tread into
// the oblique plane in her palm. The inner race and the fingers in front
// of the rim stay put. The whole assembly can tilt with her wrist.
const roll = (t: number) => ease(0.09, 0.73, t) - 0.49 * ease(0.85, 1.32, t);
const radius = 21.38,
  foreshorten = 0.569;
const a = -0.568,
  co = Math.cos(a),
  si = Math.sin(a);
const centreX = 288.21,
  centreY = 255.47;
function rollTread(texture: Buffer, width: number, t: number) {
  const start = Buffer.from(texture);
  const theta = 1.45 * roll(t);
  for (let py = 472; py <= 548; py++)
    for (let px = 529; px <= 624; px++) {
      const x = (px + 0.5) / 2,
        y = (py + 0.5) / 2;
      if (y > 264 && x < 278 + 0.8 * (y - 264)) continue;
      const dx = x - centreX,
        dy = y - centreY;
      const u = dx * co + dy * si,
        v = (dy * co - dx * si) / foreshorten;
      const rho = Math.hypot(u, v) / radius;
      if (rho >= 1 || rho < 0.44) continue;
      const k = ease(0.47, 0.62, rho) * ease(1, 0.87, rho);
      const p = u * Math.cos(theta) + v * Math.sin(theta),
        q = (v * Math.cos(theta) - u * Math.sin(theta)) * foreshorten;
      const xx = (centreX + co * p - si * q) * 2 - 0.5,
        yy = (centreY + si * p + co * q) * 2 - 0.5;
      if (xx < 558 && yy > 526) continue;
      const x0 = Math.floor(xx),
        y0 = Math.floor(yy);
      const fx = xx - x0,
        fy = yy - y0;
      for (let c = 0; c < 3; c++) {
        const idx = (py * width + px) * 3 + c;
        const j = (y0 * width + x0) * 3 + c;
        const rgb =
          (1 - fy) * (start[j] * (1 - fx) + start[j + 3] * fx) +
          fy * (start[j + width * 3] * (1 - fx) + start[j + width * 3 + 3] * fx);
        texture[idx] = texture[idx] * (1 - k) + rgb * k;
      }
    }
}
const squeeze = (t: number) => bell(t - 0.22, 0.15) + 0.63 * bell(t - 0.89, 0.19);
export function zuzu(alt = false) {
  const sit = (t: number) =>
    ease(alt ? 0.18 : 0.59, alt ? 1.05 : 1.73, t) - 0.23 * ease(2.43, 4.08, t);
  const gild = (x: number, y: number, t: number): Light => {
    const lamp = bell(x + 0.41 * y - 151 - 176 * t, 18);
    const pink = bell(x - 0.21 * y - 489 + 114 * t, 26);
    return [63 * lamp + 34 * pink, 41 * lamp - 3 * pink, 12 * lamp + 22 * pink];
  };
  return sitting({
    source: "life-wave-two-v1/venue-t10-zuzu-" + (alt ? "alternate" : "primary"),
    seconds: alt ? 4.04 : 4.54,
    face: alt
      ? {
          head: `M200 135 L193 115 L179 108 L184 99 L173 87 L179 77 L172 61 L186 50 L181 42
        L203 22 L211 11 L227 -3 L281 -3 L300 14 L315 33 L322 54 L316 68 L324 83 L320 104
        L325 116 L322 128 L314 125 L309 108 Q287 149 261 149 Q247 149 239 138 L229 143 L221 136 L210 145Z`,
          eyes: [
            [240.6, 90.1, 9],
            [274.9, 78.7, 9.9],
          ],
          jaw: 149,
          centre: [266, 87],
          nose: [255.2, 106.6],
          blinks: [1.83],
          croppedHair: true,
          fringe: (x, y) =>
            Math.max(ease(218, 194, x), ease(44, 21, y), ease(306, 321, x) * ease(80, 54, y)),
        }
      : {
          head: `M189 108 L177 101 L185 86 L179 77 L186 69 L179 56 L196 42 L193 32 L208 24
       L219 10 L241 2 L272 -3 L295 11 L309 26 L317 53 L312 62 L320 77 L316 91 L321 106
       L319 115 L310 117 L307 104 Q290 120 264 126 Q250 129 240 116 L224 106Z`,
          eyes: [
            [242.3, 76.1, 8.9],
            [274.1, 65.7, 9.4],
          ],
          jaw: 125,
          centre: [266, 77],
          nose: [257, 84.6],
          blinks: [0.86, 3.81],
          croppedHair: true,
          fringe: (x, y) =>
            Math.max(ease(219, 193, x), ease(40, 20, y), ease(303, 317, x) * ease(71, 59, y)),
        },
    shape: alt
      ? `M141 344 L137 298 L112 281 L108 214 L54 178 L53 158 L80 132 L111 126 L145 132 L175 125
      L208 123 L238 98 L313 84 L336 112 L345 132 L376 137 L414 149 L444 179 L479 252 L495 277 L486 342Z`
      : `M144 343 L194 239 L112 217 L137 182 L162 162 L202 145 L220 145 L241 132 L242 84
        L309 91 L321 112 L343 121 L368 139 L397 145 L423 157 L469 258 L460 346Z`,
    body: (t) =>
      joint(
        [274, 292, 21],
        [(alt ? -4.61 : 1.96) * sit(t), -0.6 * sit(t), (alt ? 1.8 : -0.41) * sit(t)],
        [-1.9 * sit(t), 2.57 * sit(t) - 1.32 * Math.sin(t * 1.57), 2.26 * sit(t)],
      ),
    throat: alt ? [280, 201] : [278, 175],
    weight: (x, y) =>
      ease(alt ? 109 : 182, alt ? 219 : 244, x) *
      ease(alt ? 452 : 428, alt ? 346 : 355, x) *
      ease(269, 167, y),
    perform: (t) => ({
      turn: alt
        ? [-2.86 * sit(t), 3.23 * sit(t), 6.62 * sit(t)]
        : [-3.72 * sit(t), 2.23 * sit(t), 3.41 * sit(t)],
      free: alt ? undefined : ([x, y]) => ease(225, 263, x + 0.26 * (93 - y)),
      gaze: alt ? 0 : 0.76 * ease(0.88, 0.59, t),
      glance: alt ? 0 : 5.42 * ease(0.86, 0.64, t),
      light: ([x, y]) => {
        const rim = alt ? spot(x, y, 318, 112, 7.1, 13) : spot(x, y, 315, 102, 6.5, 14);
        return add([0, 0, 0], gild(x, y, t), rim + 0.17 * ease(285, 315, x));
      },
    }),
    back: alongTheTrack(174, 335),
    lining: alt
      ? undefined
      : {
          plate: plate("liner"),
          reveal: (x, y) =>
            ease(219, 235, y) * ease(328, 316, y) * ease(351, 328, x) * ease(227, 254, x),
        },
    bounce: (x, y, t) => {
      const folds = spot(x, y, 209, 195, 45, 64) + spot(x, y, 384, 205, 47, 66);
      const shade = alt ? 0 : spot(x, y, 299 - 3 * roll(t), 283 - 4 * roll(t), 39, 29);
      return add(
        [-69 * shade, -63 * shade, -63 * shade],
        gild(x, y, t),
        0.11 + folds * (0.62 + 0.25 * Math.cos(x * 0.48 + y * 0.23)),
      );
    },
    foreground: alt
      ? []
      : [
          {
            name: "cheek resting on knuckles",
            path: `M84 196 L101 162 L127 145 L135 136 L162 126 L179 113 L208 95 L223 88 L229 91 L243 111 L243 134 L236 144
        L230 142 L230 131 L211 135 L197 130 L176 151 L166 184 L186 177 L191 236 L96 228Z`,
            depth: () => 142,
            rig: (t) => ({
              light: ([x, y]) => add([0, 0, 0], gild(x, y, t), spot(x, y, 131, 183, 36, 38)),
            }),
          },
          {
            name: "loose wheel in left hand",
            path: `M256 268 L260 260 L263 259 L269 260 Q273 246 288 241 Q307 234 316 256
        L327 261 L334 276 L333 285 L357 285 L398 271 L415 296 L404 316 L322 318
        L282 315 L259 298 L254 283Z`,
            depth: (x, y) =>
              89 +
              10 * arc((y - 296) / 27) +
              18 * arc(Math.hypot(x - 293, y - 261) / 25) +
              22 * spot(x, y, 317, 266, 12, 15),
            step: 0.5,
            rig(t) {
              const lift = roll(t);
              const hand = joint(
                [332, 304, 98],
                [7.92 * lift, -6.3 * lift, 8.2 * lift],
                [1.8 * lift, -0.7 * lift, 1.3 * lift],
              );
              const thumb = joint(
                [327, 281, 113],
                [1.34 * squeeze(t), -5.2 * squeeze(t), -6.3 * squeeze(t)],
              );
              return {
                move: (p) =>
                  hand(thumb(p, ease(309, 315, p[0]) * ease(282, 264, p[1])), ease(355, 325, p[0])),
                detail: (texture, w) => rollTread(texture, w, t),
                light: ([x, y]) => {
                  const flash =
                    spot(x, y, 278 + 19 * lift, 259 - 12 * lift, 4.4, 3.6) * bell(t - 0.36, 0.19);
                  return add(
                    [67 * flash, 75 * flash, 77 * flash],
                    gild(x, y, t),
                    0.21 * spot(x, y, 301, 249, 19, 22),
                  );
                },
              };
            },
          },
        ],
  });
}
