import { blink, set } from "./acting";
import { sitting, plate } from "./sitting";
import { add, arc, bell, ease, joint, mix, spot, type Light, type Vec } from "./stage";

// Closer, arms folded. The elbow of her jacket and the crossed hands
// stay planted while she shifts her weight against the padded barrier.
const settle = (t: number) => ease(0.18, 1.52, t) - 0.21 * ease(2.1, 4.59, t);
const overArms = (t: number) => {
  const w = settle(t);
  return joint(
    [248, 292, 24],
    [-6.2 * w, 0, 1.86 * w],
    [-1 * w, 4.05 * w - 1.1 * Math.sin(t * 1.41), 3.2 * w],
  );
};
const level = (t: number): Vec => {
  const w = ease(0.23, 1.3, t) - 0.22 * ease(2.1, 4.3, t);
  return [3.1 * w - 1.3 * bell(t - 1.52, 0.32), -2.73 * w, -5.04 * w];
};
const stripe = (x: number, y: number, t: number) => bell(y + 0.37 * x - 9 - 135 * t, 22);
const spill = (x: number, y: number, t: number): Light => {
  const k = stripe(x, y, t);
  return [25 * k, -3 * k, 19 * k];
};

export const merleAlt = sitting({
  source: "life-pilot-v1/merle-cade-alternate",
  seconds: 5.08,
  face: {
    eyes: [
      [235.8, 65.8, 9.7],
      [273.8, 74.5, 8.6],
    ],
    nose: [257, 91.7],
    lip: [231, 106],
    jaw: 139,
    centre: [220, 71],
    head: `M155 129 L148 123 L154 107 L152 99 L154 87 L151 83 L160 75 L159 66 L165 46 L171 39
       L187 23 L197 10 L223 -5 L267 -3 L281 2 L299 25 L307 58 L301 63 L304 85 L299 102
       L294 114 L296 95 L291 106 L290 124 L283 134 L286 116 L287 101 Q277 130 260 138
       Q247 143 219 130 L195 122 L193 126 L183 127 L170 132Z`,
    croppedHair: true,
    fringe: (x, y) => Math.max(ease(192, 160, x), ease(42, 18, y), ease(280, 296, x)),
    blinks: [],
  },
  shape: `M105 344 L92 293 L77 277 L74 250 L81 234 L89 191 Q101 153 145 148 L171 131 L179 116
     L193 89 L274 98 L265 134 L279 142 L309 161 L308 167 L331 171 L360 215 L382 236 L399 245
     L415 265 L433 291 L420 345Z`,
  throat: [233, 190],
  body: overArms,
  weight: (x, y) => ease(280, 161, y) * ease(88, 176, x) * ease(397, 304, x),
  back: {
    ...set(plate("rink"), (x, y, t) =>
      add([0, 0, 0], [38, 7, 24], spot(x, y, 415, 172, 41, 60) * bell(t - 1.26, 0.44)),
    ),
    reveal: (_, y) => ease(228, 178, y),
  },
  lining: {
    plate: plate("lapel"),
    reveal: (x, y) =>
      ease(106, 132, y) * ease(282, 265, y) * ease(41, 24, Math.abs(x - 168 - 0.41 * (y - 112))),
  },
  bounce: (x, y, t) => {
    const shine = spot(x, y, 318, 207, 15, 27) + spot(x, y, 151, 233, 28, 13);
    const shade = bell(x - 172 - 0.41 * (y - 105), 19) * ease(100, 146, y) * ease(289, 264, y);
    return add(
      add(spill(x, y, t), [43, 26, 12], shine * bell(t - 1.74, 0.36)),
      [-56, -54, -52],
      shade,
    );
  },
  perform: (t) => ({
    turn: level(t),
    mouth: 0.71 * bell(t - 1.61, 0.62),
    lid: blink(t * 0.78, [2.11]),
    light: ([x, y]) => add([0, 0, 0], spill(x, y, t), 0.35 * ease(211, 302, x)),
  }),
  foreground: [
    {
      name: "plait over the lapel",
      path: `M154 136 L160 121 L171 114 L186 117 L183 129 L177 136 Q193 138 191 158
       Q207 161 205 180 Q223 183 221 204 Q235 212 229 230 Q237 250 252 259 L240 256
       L245 269 L239 260 L241 280 L235 278 L234 269 L219 278 L228 264 L217 268 L222 247
       L218 238 L219 229 Q207 224 205 212 Q194 208 191 194 Q176 188 177 174
       Q163 168 165 152 Q154 147 154 136Z`,
      depth: (x, y) => 72 + 11 * arc((x - 168 - 0.39 * (y - 126)) / 23),
      fringe: (_, y) => 0.32 + 0.57 * ease(232, 254, y),
      step: 1,
      rig(t) {
        const base = overArms(t),
          follow = overArms(t - 0.21);
        const root = joint([220, 71, 54], level(t));
        const swing =
          2.61 * bell(t - 1.68, 0.38) - 2.48 * bell(t - 0.76, 0.38) - 0.92 * bell(t - 2.41, 0.37);
        const sway = joint([170, 122, 72], [-0.26 * swing, 0, -swing]);
        return {
          move(p) {
            const k = ease(128, 262, p[1]);
            return sway(mix(root(base(p), ease(149, 109, p[1])), follow(p), k), k);
          },
          light: ([x, y], q) =>
            add(
              spill(q[0], q[1], t),
              [47, 41, 29],
              bell(y + 62 - 160 * t, 17) * (0.54 + 0.39 * Math.cos(0.31 * y - 0.23 * x)),
            ),
        };
      },
    },
    {
      name: "crossed arms",
      path: `M115 285 Q182 246 215 289 L267 279 L269 273 L286 276 L289 282 L329 284 L339 268
       Q362 243 367 251 L379 251 L385 260 L389 266 L397 288 L417 343 L134 343Z`,
      depth: () => 111,
      rig: (t) => ({
        light: ([x, y]) => add([0, 0, 0], spill(x, y, t), spot(x, y, 277, 293, 13, 25)),
      }),
    },
  ],
});

// An uneven pickup, two clear beats, then silence. The elbow cups
// stay on their supports. The dangling glove can mark time from the wrist.
const count = (t: number) =>
  0.57 * bell(t - 0.25, 0.118) + bell(t - 0.61, 0.158) + 0.8 * bell(t - 1.09, 0.15);
export function winnie(alt = false) {
  const meet = (t: number) => ease(0.29, 1.38, t) - 0.17 * ease(1.74, 3.67, t);
  const lash = (t: number) => blink(t, alt ? [0.55, 2.93] : [1.08, 3.32]);
  const high = (t: number) => 0.58 * bell(t - 0.7, 0.14) + bell(t - 1.18, 0.17);
  return sitting({
    source: "life-wave-two-v1/venue-t10-winnie-" + (alt ? "alternate" : "primary"),
    seconds: alt ? 3.83 : 4.12,
    face: alt
      ? {
          eyes: [
            [242.6, 72.8, 10.7],
            [278.6, 68.7, 7.8],
          ],
          nose: [267, 90],
          jaw: 131,
          centre: [225, 72],
          head: `M155 109 L143 100 L147 89 L141 83 L153 77 L152 60 L159 46 L171 29 L177 17 L187 15 L198 -3
        L263 -3 L275 4 L296 11 L311 22 L320 43 L317 53 L327 65 L318 79 L323 94 L315 119
        L306 127 L299 122 L293 135 L282 134 L287 113 Q284 137 247 131 L221 124 L211 113
        L213 124 L209 133 L202 130 L201 110 L189 119 L174 115 L166 110 L165 118Z`,
          croppedHair: true,
          blinks: [],
          fringe: (x, y) => Math.max(ease(188, 164, x), ease(41, 22, y), ease(286, 311, x)),
        }
      : {
          eyes: [
            [226.5, 52.6, 10.3],
            [258.4, 60.7, 7.1],
          ],
          nose: [247.1, 68.3],
          jaw: 108,
          centre: [204, 58],
          lip: [228, 77],
          head: `M151 110 L154 102 L148 94 L154 90 L144 85 L158 80 L150 64 L159 58 L165 34 L185 23
        L197 8 L216 -3 L252 1 L269 9 L283 26 L285 38 L297 54 L292 64 L297 88 L289 110
        L279 117 L273 112 L270 128 L259 140 L257 119 L245 111 L247 109 Q229 106 205 99
        L196 95 L195 102 L190 104 L187 102 L184 104 L173 124 L160 115Z`,
          croppedHair: true,
          blinks: [],
          fringe: (x, y) => Math.max(ease(186, 163, x), ease(33, 20, y), ease(259, 280, x)),
        },
    shape: alt
      ? `M66 343 L88 272 L65 271 L50 249 L46 232 L58 199 L70 188 L86 174 L119 125 Q136 104 166 108 L193 115
      L195 90 L273 95 L284 123 L307 128 Q333 128 355 159 L376 177 L407 193 L437 199 L454 218 L456 240
      L444 261 L425 258 L449 290 L466 344Z`
      : `M113 343 L117 249 L109 221 L54 219 L36 213 L27 198 L26 174 L38 154 L55 144 L78 143 L106 125
       Q135 103 173 121 L178 108 L181 78 L256 85 L252 118 L263 141 Q296 138 320 157 L351 176 L371 181
       L401 184 L414 205 L407 231 L426 249 L443 275 L451 344Z`,
    throat: alt ? [244, 184] : [212, 151],
    weight: (x, y) =>
      ease(alt ? 269 : 240, alt ? 165 : 146, y) *
      ease(alt ? 98 : 71, alt ? 185 : 157, x) *
      ease(alt ? 389 : 346, alt ? 297 : 263, x),
    body: (t) =>
      joint(
        alt ? [226, 283, 19] : [188, 275, 21],
        [
          (alt ? -3.4 : 2.57) * meet(t),
          1.32 * meet(t),
          (alt ? -2 : 1.43) * meet(t) + 0.53 * count(t),
        ],
        [0, -3.24 * count(t) + 1.63 * meet(t) - 0.84 * Math.sin(t * 2.08), 1.4 * meet(t)],
      ),
    perform: (t) => ({
      turn: alt
        ? [-0.86 * meet(t) - 2.5 * count(t - 0.052), -5.86 * meet(t), 3.45 * meet(t)]
        : [-5.1 * meet(t) - 2.85 * count(t - 0.052), -4.91 * meet(t), -5.13 * meet(t)],
      glance: (alt ? -12 : -5) * ease(0.39, 0.61, t),
      lid: lash(t),
      mouth: 0.84 * bell(t - 1.28, 0.36),
      light: ([x, y]) => {
        const hoop = alt ? spot(x, y, 208, 120, 5.2, 12) : spot(x, y, 191, 92, 5, 12);
        const gold = alt
          ? spot(x, y, 240, 69.5, 11, 2.2) + spot(x, y, 280, 65.7, 8, 2.1)
          : spot(x, y, 227, 49.5, 10, 2.2) + spot(x, y, 260, 57.3, 8, 2.1);
        const catchLight = high(t) * (hoop + 0.74 * gold * (1 - lash(t)));
        return add(
          [85 * catchLight, 65 * catchLight, 14 * catchLight],
          spill(x, y, t),
          0.25 * ease(244, 293, x),
        );
      },
    }),
    lining: alt
      ? undefined
      : {
          plate: plate("jersey"),
          reveal: (x, y) => ease(211, 237, y) * ease(196, 181, x) * ease(111, 126, x),
        },
    back: set(plate("rink"), (x, y, t) =>
      add([0, 0, 0], spill(x, y, t), spot(x, y, 415, 173, 28, 81)),
    ),
    bounce: (x, y, t) => {
      const scuff = alt
        ? spot(x, y, 76, 218, 20, 24) + spot(x, y, 437, 221, 16, 22)
        : spot(x, y, 55, 165, 24, 27) + spot(x, y, 398, 196, 17, 14);
      const shadow = alt ? 0 : spot(x, y, 154 - 4 * count(t + 0.12), 281, 24, 50);
      return add(
        add([-63 * shadow, -57 * shadow, -54 * shadow], spill(x, y, t), 0.37 + scuff),
        [47, 32, 17],
        high(t) * scuff,
      );
    },
    foreground: alt
      ? []
      : [
          {
            name: "wrist keeping time",
            path: `M76 205 Q82 186 104 183 L152 213 Q168 216 170 236 L178 264 L178 294
        L167 320 Q159 328 158 316 L147 325 Q141 328 142 321 L137 322 L134 316
        L140 307 L134 310 Q129 312 133 303 L138 287 L139 270 L128 237 L76 217Z`,
            depth: (x, y) => 82 + 12 * arc((x - 156) / 26) + 6 * arc((y - 217) / 31),
            rig(t) {
              const up = count(t + 0.12),
                down = count(t - 0.067);
              const loose = joint(
                [149, 231, 91],
                [6.1 * up - 1.7 * down, 1.24 * up, 3.88 * up - 1.41 * down],
              );
              return {
                move: (p) => loose(p, ease(218, 249, p[1])),
                light: ([x, y]) => add([0, 0, 0], spill(x, y, t), 0.37),
              };
            },
          },
        ],
  });
}
