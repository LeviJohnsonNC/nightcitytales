import { supported } from "./neck";
import { blink, chest, head, set } from "./acting";
import { add, arc, bell, ease, joint, mix, spot, type Light, type Take, type Vec } from "./stage";

const jacket = `M21 201 Q22 186 29 175 L37 158 L51 151 L56 146 L69 141 L81 132 L89 131 L91 127 L96 127
 L104 118 L119 114 L131 109 L145 111 L162 105 L179 83 L184 68 L244 75 L245 96 L258 102 L283 118 L282 125
 L298 129 L306 142 L314 146 L322 157 L330 161 L343 181 L360 182 L363 193 L375 194 Q388 202 383 215
 L388 223 L384 235 L401 235 Q437 235 442 280 L454 343 L91 343 L92 283 L104 273 L98 255 L96 230 L91 220
 L58 220 L34 217 Q20 212 21 201Z`;
const face = `M160 96 L154 92 L156 82 L154 78 L159 67 L150 68 L157 65 L163 48 L170 40 L163 45 L176 32
 L186 16 L197 10 L215 2 L222 -3 L241 -3 L247 3 L255 8 L260 16 L269 31 L267 36 L271 49 L268 52
 L271 72 L268 83 L266 64 L266 89 L262 96 L263 77 L258 71 L254 85 L249 94 Q242 102 234 102
 Q222 102 212 99 L199 96 L192 90 L191 95 L187 94 L185 74 L181 70 L179 83 L172 92 L169 102 L163 98Z`;
const plait = `M158 108 L167 89 L181 86 Q185 91 179 104 Q193 107 189 123 Q202 127 196 141
 Q206 145 203 158 Q210 168 199 181 Q204 203 217 206 L206 205 L212 213 L202 205
 Q207 221 196 232 L198 217 L185 239 L188 225 L192 207 L183 214 L190 203 L177 210 L168 206
 Q187 207 193 183 Q184 177 185 169 L187 165 Q179 160 182 151 Q174 146 179 135
 Q165 131 169 118 L172 115 L163 110 L162 114Z`;
const forearms = `M22 188 Q45 165 70 165 Q104 165 118 189 L146 203 Q160 209 165 222 L181 250 L184 274
 Q179 292 171 295 L169 292 L158 300 Q154 301 154 296 L149 297 Q145 296 147 290 L143 289
 L142 286 L147 273 L147 261 L138 242 L135 231 L114 230 L91 220 L65 220 L52 222 L34 217
 Q18 212 22 188Z
 M307 248 Q323 209 353 207 L383 215 L388 225 L385 235 L364 243 L335 259
 L329 278 L322 308 Q320 319 312 317 Q307 326 302 324 Q298 336 293 329
 Q284 336 280 309 L284 286 L299 261Z`;

// Shoulders hinge over the lap. The inside elbow stays planted on the rail.
// The chin levels just before the weight lands and the eyes hold until then.
const lean = (t: number) => ease(0.27, 1.69, t) - 0.24 * ease(2.55, 4.5, t);
const shoulders = (t: number) => {
  const w = lean(t),
    air = Math.sin(1.53 * t - 0.65);
  return joint(
    [233, 263, 22],
    [-8.7 * w, -1.35 * w, 2.1 * w],
    [3.1 * w, 4.0 * w - 0.98 * air, 7.5 * w + 1.25 * air],
  );
};
const turn = (t: number): [number, number, number] => {
  const level = ease(0.18, 1.14, t) - 0.25 * ease(2.62, 4.53, t);
  return [3.5 * level - 1.85 * bell(t - 1.63, 0.38), -4.8 * level, -6.95 * level];
};
const pool = (x: number, y: number, t: number) => bell(y + 0.41 * x - 11 - 114 * t, 22);
const rim = (x: number, y: number, t: number): Light => {
  const lamp = pool(x, y, t);
  return [lamp * 28, -lamp * 3, lamp * 14];
};

const skull = head(
  {
    eyes: [
      [219, 47.7, 6.5],
      [246.9, 51.6, 5.9],
    ],
    nose: [233, 64],
    jaw: 101,
    centre: [215, 53],
    head: face,
    croppedHair: true,
    blinks: [],
    fringe: (x, y) => Math.max(ease(181, 165, x), ease(49, 22, y), ease(250, 263, x)),
  },
  (t) => ({
    neck: shoulders(t),
    turn: turn(t),
    lid: blink(t * 0.78, [2.64]),
    light: ([x, y]) => {
      const halo = spot(x, y, 169, 47, 16, 48);
      const a = bell(t - 0.68, 0.35) * halo;
      return add([12 * a, 11 * a, 3 * a], rim(x, y, t), 0.22 * ease(232, 267, x));
    },
  }),
);
const shot: Take = {
  source: "public/images/life-pilot-v1/merle-cade.webp",
  seconds: 5.25,
  surfaces: [
    set("tools/faces-of-night-city/plates/rink.webp", (x, y, t) => {
      const pink = bell(x - 409, 26) * bell(y - 183, 63) * bell(t - 1.04, 0.76);
      const gold = bell(x - 344, 13) * bell(y - 144, 52) * bell(t - 1.6, 0.41);
      const shadow = spot(x, y, 62, 221, 36, 6);
      return add(
        add([42 * pink, -5 * pink, 18 * pink], [28, 23, 9], gold),
        [-36, -35, -36],
        shadow,
      );
    }),
    {
      ...chest(jacket, 225, 128, shoulders),
      plate: "tools/faces-of-night-city/plates/jacket.webp",
      reveal: (x, y) => ease(64, 93, y) * ease(246, 236, y) * ease(143, 164, x) * ease(232, 215, x),
      rig(t) {
        const bend = shoulders(t);
        return {
          move(p) {
            const [x, y] = p;
            const seat = ease(315, 144, y);
            const elbow = ease(32, 133, x) * ease(390, 275, x);
            const knee = 1 - ease(200, 240, y) * ease(288, 345, x);
            return bend(p, seat * elbow * knee);
          },
          light: ([x, y]) => {
            const shade = spot(x, y, 195 + 5 * lean(t), 158, 16, 55);
            const hardware = spot(x, y, 291, 151, 16, 18) + spot(x, y, 396, 293, 11, 17);
            return add(
              add(rim(x, y, t), [-47, -47, -45], shade),
              [62, 39, 19],
              hardware * bell(t - 2, 0.33),
            );
          },
        };
      },
    },
    skull,
    {
      name: "braid",
      path: plait,
      step: 1.5,
      fringe: (x, y) => 0.48 + 0.43 * ease(171, 206, y),
      depth: (x, y) => 68 + arc((x - 181 - 12 * ease(90, 154, y)) / 14) * 9 + bell(y - 180, 50) * 8,
      rig(t) {
        const base = shoulders(t),
          root = skull.rig(t).move!;
        const tie: Vec = [174, 94, skull.depth(174, 94)];
        const pull = add(root(tie), base(tie), -1);
        const follow = shoulders(t - 0.22);
        const swing =
          6.1 * bell(t - 1.85, 0.39) -
          3.7 * bell(t - 0.84, 0.36) -
          2.15 * bell(t - 2.46, 0.4) +
          1.17 * bell(t - 3.09, 0.49);
        const fall = joint([177, 103, 68], [-1.1 * swing, 0, -swing]);
        return {
          move(p) {
            const k = ease(98, 215, p[1]);
            const top = add(base(p), pull, ease(126, 94, p[1]));
            return fall(mix(top, follow(p), k), k);
          },
          light: ([x, y], q) => {
            const pink = pool(q[0], q[1], t) * ease(170, 201, x + 3 * Math.sin(y * 0.23));
            const white =
              bell(y - 184 * t + 47, 13) * (0.49 + 0.46 * Math.cos(y * 0.37 - x * 0.28));
            return add([41 * pink, 6 * pink, 36 * pink], [49, 41, 27], white);
          },
        };
      },
    },
    {
      name: "weight on elbows",
      path: forearms,
      depth: (x, y) => 98 + 16 * arc((y - 214) / 40),
      rig(t) {
        const takeWeight = joint([59, 219, 110], [1.8 * lean(t), 0, 0.9 * lean(t)]);
        return {
          move: (p) => (p[0] < 192 ? takeWeight(p, ease(78, 132, p[0])) : p),
          light: ([x, y]) =>
            add([0, 0, 0], rim(x, y, t), 0.42 * ease(90, 49, x) + 0.6 * ease(312, 362, x)),
        };
      },
    },
  ],
};

export const merle = supported(shot, [219, 101, 136, 28]);
