import { supported } from "./neck";
import { chest, head, set } from "./acting";
import { add, arc, bell, ease, joint, spot, type Light, type Vec, type Take } from "./stage";

// Hand, pick and garnish are one chain. Keep the axis on the round steel
// handle. Each cuff follows its wrist and the elbows stay down.
const sleeve = `M74 284 L78 261 L88 248 Q101 234 112 237 L125 238 Q145 231 153 233 L165 220
 L178 209 L193 186 Q195 176 203 177 Q207 170 223 174 L234 176 Q241 178 245 186
 Q256 202 256.5 209 L251 211 L250 216 L248 218 Q244 222 241 217 Q238 228 232 220 L225 218 L208 230 L191 237
 Q171 253 169 268 L172 288 L157 302 L139 317 Q120 329 103 338 L82 341 L73 320Z
 M291 226 Q292 225 295 226 Q293 221 300 217 L313 210 Q319 207 327 210 L341 212 Q346 213 346 220 Q352 221 352 228
 L350 234 Q353 239 351 242 Q353 249 349 251 L356 257 L363 254 L371 260
 Q391 259 402 281 L409 302 L409 320 L365 327 L362 295 L342 295 L335 273 L327 260
 Q315 258 310 254 Q307 250 311 249 L304 252 Q299 252 301 245 Q296 246 294 242 L298 235
 L293 233 Q290 233 289 228Z`;
const shirt = `M96 328 L99 305 L94 300 L98 290 Q93 270 98 259 L99 247
 L99 236 L101 225 L98 213 L109 182 Q118 162 148 152 L175 143 L193 129
 L201 112 L206 109 L210 77 L265 79 L266 120 L274 135 Q302 149 321 154
 Q350 159 359 183 L371 216 L381 255 L386 279 L391 316 L365 324
 L306 334 L154 330 L129 318 L107 314 L96 326 Z`;
const hair = `M202 88 L196 91 L197 86 Q191 85 192 76 L188 68 L193 67 L186 58
 L189 53 Q181 49 186 44 L183 39 L188 32 L186 27 L191 28 L194 20 L200 17
 L205 8 L211 9 L219 2 L222 0 L222 -24 L282 -24 L282 0 L292 10 L299 13 L302 22
 L306 27 L303 32 L309 42 L305 47 L309 51 L300 60 L298 69 L293 71 L289 78
 L282 94 L275 97 Q264 128 251 131 Q236 134 223 119 L212 108 L207 91 L203 98 Z`;
const glass = `M0 343 L0 252 Q21 236 42 253 L46 282 L80 283 L78 316 L73 318 L74 343
 L306 343 L306 297 Q332 291 365 296 L365 324 L512 309 L512 344 Z`;
const breathe = (t: number) => Math.sin((t - 0.3) * 1.55);
// Enter from the exact eye line of the poster. The eyes find the peel
// just before the chin follows, then come back up ahead of the head.
const down = (t: number) => ease(0.055, 0.46, t) * ease(1.39, 0.56, t);
const finish = (t: number) => ease(0, 0.93, t);
const shoulders = (t: number) =>
  joint(
    [254, 248, 15],
    [1.3 * down(t), 3 * down(t), -0.9 * down(t)],
    [-1.1 * down(t), 1.4 * down(t) - 0.95 * breathe(t), 6 * down(t) + 1.5 * breathe(t)],
  );
const sweep = (x: number, y: number, t: number) =>
  bell(x + 0.34 * (y - 250) - (t - 0.31) * 195, 34);
const blue = (x: number, y: number, t: number): Light => {
  const f = sweep(x, y, t) * (0.35 + 0.65 * ease(110, 260, y));
  return [-6 * f, 22 * f, 53 * f];
};
function garnish(t: number) {
  const roll = ease(0.01, 0.3, t) * (1 - finish(t)),
    rest = ease(0.82, 1.57, t),
    twist = Math.sin(finish(t) * Math.PI);
  return joint(
    [293, 229, 126],
    [-7.5 * twist, 3.5 * roll, -6.5 * roll + 2.2 * twist],
    [1.7 * roll, 4.5 * rest - 2 * twist, -4 * rest],
  );
}
// Two turns of the wrist. The pin, helix and both fingertip contact points
// use the same rotating coordinate system. The loose tail trails the pinch.
function spiral(t: number, steel: boolean) {
  const pose = garnish(t);
  return (u: number, v: number): [Vec, Light] => {
    const axis = steel ? 46 * u - 48 : 30 * u - 45.3;
    const edge = v - 0.5;
    const theta = steel
      ? v * 2 * Math.PI
      : -1.36 + 8.23 * u - 1.91 * ease(0.92, 0.09, t) * ease(0, 0.77, u);
    const radius = steel
      ? 0.86
      : (7.4 + 1.78 * bell(u, 0.16) + 2.4 * u + 2.25 * ease(0.93, 0.01, t) * u) *
        (1 + 0.075 * Math.cos(9 * u));
    // A paring knife cuts a slightly ragged edge. The pith is thinner
    // at the turned-up end and thicker where the thumb presses it.
    const cut =
      6.12 +
      1.48 * Math.sin(4.15 * u) +
      0.29 * Math.cos(71 * u) +
      0.32 * Math.sin(131 * u + v * 2) -
      1.28 * ease(0.86, 1, u);
    const x = axis + (steel ? 0 : edge * cut + 1.4 * Math.sin(17 * u) * edge * edge);
    const y = Math.sin(theta) * radius;
    const z = -Math.cos(theta) * radius;
    const p = pose([293 + 0.957 * x - 0.29 * y, 228.6 + 0.29 * x + 0.957 * y, 126 + z]);
    const glint = bell(u + 0.1 - t * 1.2, 0.12);
    if (steel) {
      const spec = bell(v - 0.64, 0.047) + 0.45 * bell(v - 0.54, 0.028);
      const reflected = bell(u - 0.31, 0.18) * bell(v - 0.5, 0.24);
      return [
        p,
        add(add([39, 31, 29], [168, 179, 203], spec + 0.54 * glint), [59, 26, 4], reflected),
      ];
    }
    // Pores travel with the skin. Use a fixed distribution in UV so
    // the underside doesn't show a moiré pattern as it rolls away.
    const seed = Math.sin(411.73 * u + 271.56 * v) * 15417.16;
    const pore = seed - Math.floor(seed);
    const fleck = (pore - 0.5) * 0.41 + Math.sin(119 * u - 10 * v) * 0.04;
    const spec = bell(Math.cos(theta + 0.38) + 0.9, 0.31) * bell(v - 0.5, 0.33);
    const diffuse =
      (0.75 - 0.23 * Math.cos(theta) - 0.18 * Math.sin(theta) + fleck) *
      (1 - 0.21 * bell(u, 0.115) - 0.12 * bell(u - 0.985, 0.08));
    const rind = add(
      [223 * diffuse, 102 * diffuse, 14 * diffuse],
      [55, 70, 62],
      spec * (0.66 + pore * 0.58) + 0.21 * glint,
    );
    const pith = ease(0.26 + pore * 0.11, 0.5, Math.abs(edge)) * diffuse;
    return [p, add(rind, [64, 98, 73], pith)];
  };
}
const shot: Take = {
  source: "public/images/life-pilot-v1/gio-katz.webp",
  seconds: 4.75,
  surfaces: [
    set("tools/faces-of-night-city/plates/bar.webp", (x, y, t) => {
      const m = bell(y - 142, 0.27 * x + 50) * bell(x + 46 - y * 0.2 - t * 172, 26);
      const bar = bell(y - 326, 17) * sweep(x, y, t);
      return [-4 * m, 20 * m + 10 * bar, 42 * m + 38 * bar];
    }),
    {
      ...chest(shirt, 243, 142, shoulders, (x, y, t) => {
        const occlusion =
          spot(x, y, 215, 216 + finish(t) * 5, 58, 34) + spot(x, y, 333, 258, 46, 38);
        return add(blue(x, y, t), [-52, -52, -49], occlusion);
      }),
      plate: "tools/faces-of-night-city/plates/waistcoat.webp",
    },
    head(
      {
        eyes: [
          [237.5, 67.1, 6.6],
          [269.8, 72.1, 6.1],
        ],
        nose: [252, 93],
        lip: [260, 109],
        jaw: 131,
        centre: [239, 68],
        head: hair,
        blinks: [0.62, 3.56],
      },
      (t) => {
        const dip = down(t),
          slack = bell(t - 1.46, 0.29);
        return {
          neck: shoulders(t),
          turn: [-15 * dip + 1.2 * slack, -10 * dip - 0.7 * slack, -3.7 * dip - 0.55 * slack],
          shift: [-2 * dip, 1.4 * dip, 3 * dip],
          mouth: ease(1.27, 1.73, t) * (0.51 + 1.19 * ease(2.89, 1.92, t)),
          lid: ease(0.025, 0.24, t) * ease(0.72, 0.44, t) * 0.68,
          gaze: ease(0, 0.14, t) * ease(0.71, 0.55, t),
          light: ([x, y]) => {
            const rim = spot(x, y, 286, 59, 12, 63);
            const f = bell(t - 1.44, 0.58) * rim;
            return [-dip * 8 + 4 * f, -dip * 7 + 23 * f, -dip * 6 + 48 * f];
          },
        };
      },
    ),
    {
      name: "wrists and pick",
      path: sleeve,
      step: 1.5,
      depth(x, y) {
        return 114 + 12 * bell(y - 216, 34) + 10 * arc((x - 220) / 42) + 10 * arc((x - 326) / 32);
      },
      rig(t) {
        const roll = 1 - finish(t),
          rest = ease(0.82, 1.57, t),
          twist = Math.sin(finish(t) * Math.PI);
        const pick = garnish(t);
        const pinch = joint([252, 210, 133], [8 * twist, 4 * roll, -3.5 * twist]);
        const hold = joint([296, 226, 134], [-6 * twist, -3 * roll, 3.1 * twist]);
        return {
          move(p) {
            const [x, y] = p;
            const arm = Math.min(ease(78, 177, x), ease(403, 332, x), ease(357, 262, y));
            const q =
              x < 254
                ? pinch(p, ease(112, 206, x) * ease(256, 245, x))
                : hold(p, ease(290, 300, x) * ease(398, 340, x));
            return pick(q, arm);
          },
          light: ([x, y]) => {
            const band = sweep(x, y, t);
            const satin = spot(x, y, 145, 270, 33, 34) + spot(x, y, 376, 289, 31, 40);
            const pickLight = spot(x, y, 291, 228, 24, 3) * bell(t - 0.67, 0.19);
            const ring = spot(x, y, 212, 200, 4, 7) * bell(t - 0.61, 0.1);
            return add(
              [-7, 56, 104].map((n) => n * band * satin) as Light,
              [88, 124, 167],
              pickLight + 0.63 * ring,
            );
          },
        };
      },
    },
    {
      name: "skewer",
      depth: () => 0,
      rig: () => ({}),
      prop: { columns: 42, rows: 16, frame: (t) => spiral(t, true) },
    },
    {
      name: "peel",
      depth: () => 0,
      rig: () => ({}),
      prop: { columns: 126, rows: 18, frame: (t) => spiral(t, false) },
    },
    {
      name: "glass",
      path: glass,
      depth: () => 220,
      rig: (t) => ({ light: ([x, y]) => blue(x, y, t) }),
    },
  ],
};

export const gio = supported(shot, [237, 131, 167, 33]);
