import { blink, set, type Features } from "./acting";
import { plate, sitting } from "./sitting";
import { add, bell, ease, joint, spot, type Light } from "./stage";

// On the other night Gio already has both hands on the bar. Start
// looking along the counter. His eyes catch up with us before his shoulders.
const listen = (t: number) => ease(0.21, 0.99, t) - 0.12 * ease(1.64, 3.28, t);
const cross = (x: number, y: number, t: number): Light => {
  const glass = bell(x + 0.36 * y - 2 - 239 * t, 34);
  return [-13 * glass, 30 * glass, 64 * glass];
};
export const gioAlt = sitting({
  source: "life-pilot-v1/gio-katz-alternate",
  seconds: 4.04,
  face: {
    eyes: [
      [248.4, 75.2, 7.6],
      [278.7, 69.6, 5.3],
    ],
    nose: [276, 93],
    lip: [259, 113],
    jaw: 137,
    centre: [230, 79],
    head: `M204 119 L197 113 L194 103 L187 102 L181 85 L168 77 L178 78 L168 62 L173 46 L167 39
     L181 28 L182 18 L199 9 L213 -4 L258 -2 L272 5 L282 19 L296 27 L300 50 L295 56 L289 57
     L290 79 L287 92 L288 107 L282 123 Q282 137 269 137 Q244 135 229 125 L216 105 L210 103 L212 116Z`,
    blinks: [0.39, 2.59],
    croppedHair: true,
    fringe: (x, y) =>
      Math.max(ease(210, 181, x), ease(47, 27, y), ease(283, 294, x) * ease(78, 49, y)),
  },
  shape: `M0 343 L0 224 L83 225 L96 237 L107 210 L110 181
    Q118 144 158 138 L194 121 L205 116 L210 83 L277 100 L281 132
    L315 146 L337 152 L354 170 L375 208 L406 253 L432 264 L512 250 L512 344Z`,
  throat: [244, 160],
  weight: (x, y) => ease(251, 162, y) * ease(105, 192, x) * ease(373, 310, x),
  body: (t) =>
    joint(
      [221, 237, 17],
      [-1.9 * listen(t), -1.88 * listen(t), -0.68 * listen(t)],
      [0, 1.81 * listen(t) - 1.15 * Math.sin(1.9 * t), 4 * listen(t)],
    ),
  perform: (t) => ({
    turn: [1.72 * listen(t) - 1.8 * bell(t - 1.13, 0.29), -4.34 * listen(t), 1.65 * listen(t)],
    mouth: 1.16 * bell(t - 1.49, 0.4),
    glance: -9 * ease(0.21, 0.46, t),
    light: ([x, y]) => add([0, 0, 0], cross(x, y, t), 0.37 * spot(x, y, 198, 81, 15, 68)),
  }),
  back: set(plate("bar")),
  bounce: (x, y, t) => {
    const cuff = spot(x, y, 216, 301, 47, 24) + spot(x, y, 394, 294, 31, 24);
    const linen = spot(x, y, 158, 207, 38, 33);
    return add([0, 0, 0], cross(x, y, t), 0.18 + 0.83 * cuff + 0.42 * linen);
  },
});

const propped: Features = {
  eyes: [
    [209.7, 71.4, 8.4],
    [245.7, 61.4, 7.8],
  ],
  nose: [231, 84],
  jaw: 129,
  centre: [190, 78],
  head: `M142 72 L148 59 L156 58 L163 37 L154 24 L172 30 L189 11 L201 12 L218 2 L235 8 L249 5 L256 15
    L268 20 L283 37 L287 57 L300 79 L289 90 L282 98 L284 108 L280 114 L275 113 L272 110
    Q256 130 222 128 L207 120 L202 131 Q196 139 192 129 L194 116 L185 112 L185 122 L178 125 L181 135 L175 129 L171 126 L174 137 L166 127 L168 107 L148 93Z`,
  fringe: (x, y) =>
    Math.max(
      ease(45, 23, y),
      ease(190, 157, x),
      ease(97, 124, y) * ease(210, 182, x),
      ease(263, 282, x),
    ),
  blinks: [],
};
const upright: Features = {
  eyes: [
    [221.2, 84.3, 9.2],
    [261.8, 72.8, 8.7],
  ],
  nose: [249, 102],
  jaw: 151,
  centre: [240, 91],
  head: `M169 138 L154 119 L153 114 L138 109 L137 93 L129 73 L141 63 L141 48 L148 40 L143 21 L163 23 L181 3
    L202 -4 L271 -3 L289 11 L287 18 L299 29 L301 57 L313 60 L304 76 L299 84 L295 81
    L292 101 Q305 121 288 124 L286 120 Q280 149 266 151 L230 148 L207 139 L201 148 L192 146 L187 126Z`,
  fringe: (x, y) =>
    Math.max(ease(48, 25, y), ease(184, 161, x), ease(281, 299, x) * ease(105, 83, y)),
  blinks: [0.68, 3.04],
  croppedHair: true,
};
export function lenora(alt = false) {
  const exhale = (t: number) => ease(0.39, 1.82, t) - 0.34 * ease(2.43, 4.27, t);
  const soften = (t: number) => ease(0.24, 1.44, t) - 0.26 * ease(1.8, 3.48, t);
  const gold = (x: number, y: number, t: number): Light => {
    const focus = bell(x + 0.3 * y - 49 - 178 * t, 24);
    return [77 * focus, 63 * focus, 42 * focus];
  };
  return sitting({
    source: "life-wave-two-v1/venue-g6-lenora-" + (alt ? "alternate" : "primary"),
    seconds: 4.67,
    face: alt ? upright : propped,
    shape: alt
      ? `M-1 344 L-1 187 Q20 166 81 157 L97 147 L100 133 L119 115 L162 117 L182 100
      L277 112 L279 137 L314 129 L336 134 L353 129 L377 143 L396 154 L421 164 L470 169 L513 192 L513 345Z`
      : `M-1 344 L-1 183 L36 183 L116 172 L128 169 L145 147 L188 154 L211 149 L218 136 L197 106
        L271 94 L277 132 L292 141 L353 129 L376 139 L405 158 L453 153 L482 148 L513 157 L513 345Z`,
    throat: alt ? [248, 199] : [241, 182],
    weight: (x, y) => ease(244, 178, y) * ease(101, 183, x) * ease(423, 352, x),
    body: (t) =>
      joint(
        [252, 278, 19],
        [alt ? -3.1 * exhale(t) : 1.56 * exhale(t), 0, -0.54 * exhale(t)],
        [-1.2 * soften(t), 3.86 * exhale(t) - 0.75 * Math.sin(t * 1.55), alt ? 3.6 * exhale(t) : 0],
      ),
    perform: (t) => ({
      free: alt ? undefined : ([x]) => ease(190, 228, x),
      turn: alt
        ? [-2.6 * soften(t), -4.2 * soften(t), 3.1 * soften(t)]
        : [-3.1 * soften(t), 2.3 * soften(t), 1.72 * soften(t)],
      lid: alt ? 0 : blink(0.65 * t, [0.72]),
      glance: alt ? -11 * ease(0.51, 0.75, t) : 0,
      light: ([x, y]) => {
        const rim = spot(x, y, 275, 55, 17, 67) * bell(t - 1.42, 0.41);
        const loop = alt
          ? spot(x, y, 198, 138, 9, 11) + spot(x, y, 293, 111, 8, 13)
          : spot(x, y, 197, 126, 6, 12) + spot(x, y, 276, 104, 6, 9);
        return add([9 * rim, 22 * rim, 36 * rim], gold(x, y, t), loop);
      },
    }),
    back: set(plate("velvet")),
    bounce: (x, y, t) => {
      const wrist = alt ? spot(x, y, 416, 231, 14, 11) : spot(x, y, 438, 216, 16, 13);
      const ring = alt ? spot(x, y, 367, 296, 8, 7) : spot(x, y, 408, 284, 8, 8);
      return add([0, 0, 0], gold(x, y, t), 0.09 + wrist + ring);
    },
    foreground: alt
      ? []
      : [
          {
            name: "hand at temple",
            path: `M26 196 L37 176 L80 123 L91 111 L106 108 L110 105 L127 86 L152 72 L166 63 L176 64
        L193 81 L188 97 L182 110 L176 106 L177 98 L161 102 L144 104 L129 120 L130 137 L121 159 L104 173 L109 211 L82 218 L29 208Z`,
            depth: () => 138,
            rig: (t) => ({
              light: ([x, y]) => add([0, 0, 0], gold(x, y, t), spot(x, y, 88, 146, 15, 26)),
            }),
          },
        ],
  });
}
