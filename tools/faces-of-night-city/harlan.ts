import { supported } from "./neck";
import { head, set } from "./acting";
import {
  add,
  arc,
  bell,
  ease,
  joint,
  spot,
  type Light,
  type Surface,
  type Take,
  type Vec,
} from "./stage";

const hair = `M208 91 L205 81 L206 77 L201 69 L207 68 L202 62 L207 59 L196 45 L202 44 L196 35
 L206 28 L199 19 L208 23 L211 11 L215 19 L230 7 L244 7 L251 -2 L280 -2 L286 7 L288 20
 L298 25 L305 35 L302 42 L308 54 L303 53 L306 69 L301 68 L292 77 L285 79 L283 83
 L276 89 L274 94 L269 93 Q258 111 242 107 L231 103 L219 88 L216 82 L212 87Z`;
const raincoat = `M23 312 L47 236 L55 223 L52 218 L66 195 L93 163 L111 132 L129 115
 L141 109 Q139 98 157 89 L175 76 Q192 70 205 78 L218 64 L276 81 L284 93 L297 99
 L297 104 L316 108 L325 117 L344 122 L369 134 Q392 134 407 156 L409 165 L406 181
 L385 180 L362 191 L338 193 L337 207 L339 222 L337 248 L338 255 L336 267 L328 268 L322 274 L320 272 L312 277 L306 281 L302 291 L297 295 L293 299 L288 310 L283 343 L32 343 Z`;
const arm = `M285 209 L291 185 L298 172 Q302 163 312 161 L337 157 Q357 147 368 159 L376 174
 L373 178 L321 181 L315 204 L314 224 Q311 231 308 226 L308 232 Q305 237 302 234
 Q303 244 298 242 L295 240 L294 218 L291 240 Q288 247 284 241 L283.5 227Z`;
const thumb = `M291 184 L295 186 L292 198 L288 204 L285 209 L283 211
 Q278 224 273 222 Q272 221 275 214 L277 207 L282 198 L287 192Z`;

const reach = (t: number) => ease(0.09, 0.545, t) - ease(0.545, 0.883, t);
const snap = (t: number) => bell(t - 0.77, 0.146);
const hand = (t: number) =>
  joint(
    [311, 171, 116],
    [5.25 * reach(t) - 3 * snap(t), 3.8 * reach(t), 4.7 * reach(t) - 3.05 * snap(t)],
    [-1.33 * reach(t), -1.39 * reach(t), 3 * reach(t)],
  );
const flick = (t: number) =>
  joint([291, 186, 124], [5 * reach(t), -4 * reach(t), 10.5 * reach(t) - 2.7 * snap(t)]);
const lift = (t: number) => ease(0.71, 1.46, t);
const shoulders = (t: number) =>
  joint(
    [211, 277, 31],
    [-1.4 * (1 - lift(t)), 0.55 * (1 - lift(t)), 0.93 * (1 - lift(t))],
    [0.82 * (1 - lift(t)), -1.29 * Math.sin(t * 1.82), -1.34 * (1 - lift(t))],
  );

// The near end of the handle disappears under the forearm. A short ferrule,
// wrap, loop, swinging bell and clapper share a pivot under that handle.
// The finger lets go before the brass comes back the other way.
function hardware(day: boolean): Surface[] {
  function part(
    name: string,
    shape: (u: number, angle: number, t: number) => [Vec, Light],
  ): Surface {
    return {
      name,
      depth: () => 0,
      rig: () => ({}),
      prop: {
        columns: name === "wrapped grip" ? 180 : 65,
        rows: 57,
        frame: (t) => (u, v) => shape(u, v * Math.PI * 2, t),
      },
    };
  }
  const amber: Light = day ? [254, 210, 132] : [226, 148, 55];
  const sky: Light = day ? [152, 199, 241] : [78, 113, 191];
  const centre = 261,
    axis = 187,
    length = 31;
  const sway = (t: number) =>
    t < 0.645
      ? 17.4 * ease(0.32, 0.645, t)
      : 17.4 * Math.cos(14.3 * (t - 0.645)) * Math.exp(-3.5 * (t - 0.645));
  const swing = (t: number) => joint([centre, axis + 6, 93], [3.4, 0, sway(t)]);
  return [
    part("wrapped grip", (u, a) => {
      const x = 250 + 73 * u;
      const ferrule = 1 - ease(254, 256, x);
      const s = (x - 247 + 1.46 * Math.sin(a)) % 5.2;
      const wrap = bell(s - 1.5, 0.77);
      const fleck = Math.cos(x * 8 + 3 * a) * Math.cos(8 * a - 4 * x) * 0.04;
      const r =
        (6.8 + 0.37 * ferrule - 0.61 * wrap + 0.8 * fleck) * arc((Math.min(254, x) - 254) / 4);
      const p: Vec = [x, axis + 1.1 + r * Math.sin(a), 87 + r * Math.cos(a)];
      const lamp = bell(a - 5.38, 0.43) + 0.9 * bell(a - 5.11, 0.15);
      const cool = lamp * (0.2 + 0.32 * ferrule) * (day ? 1.34 : 1) * (1 - wrap);
      return [
        p,
        add(
          add([31 - 20 * wrap, 21 - 15 * wrap, 21 - 14 * wrap], sky, cool),
          amber,
          0.19 * ferrule +
            0.31 * bell(a - 4.92, 0.1) +
            0.21 * bell(s - 2.6, 0.34) * bell(a - 5.77, 0.87) +
            fleck,
        ),
      ];
    }),
    part("leather bail", (u, a) => {
      const x = centre + 1.6 * Math.sin(a);
      const loop = 7 * Math.sin(u * Math.PI);
      const y = 181 + 20 * u;
      const stud = bell(u - 0.61, 0.055);
      return [
        [x, y, 89 + loop + 1.9 * Math.cos(a)],
        add([39, 22, 17], amber, stud * 0.58 + 0.24 * bell(a - 5.74, 0.31)),
      ];
    }),
    part("brass", (u, a, t) => {
      const radius =
        u < 0.2
          ? 1.79 + 0.76 * Math.sin(5 * u * Math.PI)
          : 6.69 * arc(Math.max(0, 0.59 - u) / 0.404) +
            0.79 * ease(0.54, 0.83, u) +
            1.32 * ease(0.82, 0.88, u) -
            0.71 * ease(0.97, 1, u);
      const y = axis + length - 18 + u * 18;
      const p = swing(t)([centre + Math.sin(a) * radius, y, 93 + radius * Math.cos(a)]);
      const glint = bell(Math.sin(a) + 0.31 - sway(t) * 0.017, 0.2) * bell(u - 0.45, 0.16);
      const rim = bell(u - 0.88, 0.024) + 0.57 * bell(u - 0.674, 0.011);
      const gold =
        0.105 +
        0.18 * Math.cos(a + 0.46) +
        0.36 * Math.sin(47 * u + 8 * a) * Math.cos(21 * a - 9 * u) * 0.37 +
        0.63 * bell(u - 0.47, 0.31) * bell(Math.sin(a) + 0.5, 0.27) +
        0.59 * rim +
        0.21 * bell(Math.sin(a) - 0.53, 0.17) * bell(u - 0.51, 0.22) -
        0.14 * bell(u - 0.811, 0.068) -
        0.18 * bell(u - 0.98, 0.045) +
        0.12 * bell(u - 0.163, 0.032);
      const edge = 0.78 * bell(Math.sin(a) - 0.84, 0.072);
      const lit = add(add([32, 11, 4], amber, gold), sky, edge + 1.14 * glint + 0.19 * rim);
      return [p, lit];
    }),
    part("clapper", (u, a, t) => {
      const y = axis + length - 3 + 5.3 * u;
      const r = 1.58 * arc((u - 0.68) / 0.34);
      const p = swing(t - 0.046)([centre + Math.sin(a) * r, y, 93 + r * Math.cos(a)]);
      return [p, add([36, 17, 8], amber, 0.48 * bell(a - 5.87, 0.48))];
    }),
  ];
}

export function harlan(day = false) {
  const pool = (x: number, y: number, t: number) => bell(x - 0.64 * y - 310 + 88 * t, 21);
  const cloth = (x: number, y: number, t: number): Light => {
    const wet = pool(x, y, t) * ease(316, 146, y);
    const rim = spot(x, y, 288, 112, 79, 19) + spot(x, y, 95, 172, 33, 69);
    const diffuse = day
      ? ([5 + 7 * rim, 9 + 14 * rim, 15 + 17 * rim] as Light)
      : ([0, 0, 0] as Light);
    return add(diffuse, day ? [39, 42, 47] : [13, 24, 36], wet * rim);
  };
  const shot: Take = {
    source: "public/images/life-pilot-v1/harlan-poe.webp",
    seconds: 4.5,
    surfaces: [
      {
        ...set(
          "tools/faces-of-night-city/plates/" + (day ? "stoop-day" : "stoop") + ".webp",
          (x, y, t) => {
            const wet = spot(x, y, 483, 202, 19, 32) * bell(t - 1.02, 0.61);
            const car = spot(x, y, 473 + 29 * t, 78, 6, 5);
            return add([5 * wet, 13 * wet, 22 * wet], [41, 46, 40], car);
          },
        ),
        focus: (x, y) => ease(138, 46, y) + ease(443, 493, x) * ease(230, 161, y),
      },
      {
        name: "rain cape",
        path: raincoat,
        depth: (x, y) => 6 + 21 * arc((x - 219) / 152) + 8 * bell(y - 148, 51),
        plate: "tools/faces-of-night-city/plates/cape.webp",
        reveal: (x, y) =>
          ease(238, 271, x) * ease(391, 375, x) * ease(123, 154, y) * ease(266, 243, y),
        rig(t) {
          const pose = shoulders(t);
          return {
            move: (p) => pose(p, ease(329, 112, p[1]) * ease(335, 252, p[0])),
            light: ([x, y]) => {
              const contact =
                spot(x, y, 291 - reach(t) * 5, 209, 18, 33) + spot(x, y, 258, 219, 10, 16);
              return add(cloth(x, y, t), [-51, -53, -54], contact);
            },
          };
        },
      },
      head(
        {
          eyes: [
            [242.6, 48, 6.95],
            [270.7, 56, 6.2],
          ],
          nose: [252, 67],
          jaw: 106,
          centre: [236, 49],
          head: hair,
          blinks: [0.64, 2.73, 3.02],
          croppedHair: true,
          fringe: (x, y) => Math.max(ease(217, 204, x), ease(37, 21, y), ease(274, 296, x)),
        },
        (t) => {
          const down = 1 - lift(t),
            settle = bell(t - 1.55, 0.25);
          return {
            neck: shoulders(t),
            turn: [-8.9 * down + 1.3 * settle, 6.65 * down, -3.8 * down + 0.8 * settle],
            gaze: ease(0.8, 0.54, t),
            lid: 0.62 * ease(0.85, 0.5, t),
            light: ([x, y]) => {
              const sky = spot(x, y, 281, 42, 20, 39);
              const tone: Light = day ? [3, 4, 7] : [-2, -2, -1];
              return add(add(tone, [4, 12, 27], (day ? 1.04 : 0.41) * sky), [-5, -4, -3], down);
            },
          };
        },
      ),
      ...hardware(day),
      {
        name: "chrome thumb",
        path: thumb,
        step: 0.5,
        depth: (x, y) => 122 + 4 * arc((x - 283 + (y - 202) * 0.43) / 4.7),
        rig(t) {
          const wrist = hand(t),
            digit = flick(t);
          return {
            move: (p) => wrist(digit(p, ease(186, 197, p[1]))),
            light: ([x, y]) => {
              const specular = bell(y - 224 + 54 * t, 3.38) * ease(217, 212, y);
              const sun = spot(x, y, 281, 205, 3, 9) * bell(t - 0.52, 0.135);
              return add(
                day ? [7, 14, 22] : [1, 4, 6],
                day ? [123, 147, 171] : [91, 103, 145],
                specular + 0.76 * sun,
              );
            },
          };
        },
      },
      {
        name: "left hand",
        path: arm,
        step: 1,
        depth: (x, y) => 130 + 9 * arc((x - 303) / 16) + 4 * arc((y - 190) / 32),
        rig(t) {
          const wrist = hand(t);
          return {
            move: (p) => wrist(p, ease(345, 301, p[0])),
            light: ([x, y]) =>
              add(day ? [6, 9, 14] : [0, 0, 0], [-17, -17, -15], ease(195, 222, y) * reach(t)),
          };
        },
      },
    ],
  };
  return supported(shot, [233, 106, 138, 29]);
}
