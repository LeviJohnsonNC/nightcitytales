import { type Features, set } from "./acting";
import { beat, brow, localMotion, patch } from "./movement";
import { sitting } from "./sitting";
import { add, arc, bell, ease, joint, spot, type Surface } from "./stage";

const faces: Features[] = [
  {
    head: "M119 144 L158 132 L156 122 L161 119 Q157 68 190 41 Q228 12 275 36 Q303 47 313 98 C334 85 344 132 326 156 L318 184 Q324 213 281 235 L251 252 Q198 264 182 210 L168 183 L158 176 Q163 197 152 197 Q144 196 142 173 L131 171 L127 155 L122 158Z M145 173 Q146 194 153 194 Q159 195 155 175 L151 175 L150 171Z M141 169 L143 158 L149 156 L147 153 L133 157 L136 167Z",
    centre: [241, 129],
    eyes: [
      [181.8, 134, 16],
      [251.5, 106, 12.8],
    ],
    nose: [224, 139],
    lip: [269, 167],
    jaw: 252,
    blinks: [0.82, 3.16],
    fringe: (x, y) =>
      Math.max(
        ease(81, 28, y),
        ease(192, 252, y) * ease(320, 262, x),
        ease(190, 133, x) * ease(131, 176, y) * 0.54,
      ),
  },
  {
    head: "M199 63 L216 58 Q218 20 244 19 Q268 17 280 43 Q293 39 290 63 L288 78 Q273 110 244 104 L227 76 L223 73 L221 85 L214 83 L211 75 L206 74Z",
    centre: [253, 55],
    eyes: [
      [228, 58, 7.2],
      [255.3, 47.8, 5.8],
    ],
    nose: [247, 62],
    lip: [264, 72],
    jaw: 105,
    blinks: [0.38, 2.81],
  },
  {
    head: "M183 83 L210 71 Q205 21 234 13 Q282 -5 302 40 Q323 39 313 82 L308 101 Q294 135 247 139 L234 131 L222 106 L212 96 L208 111 L199 109 L196 98 L190 93Z",
    centre: [258, 69],
    eyes: [
      [223.5, 73, 9.5],
      [265.5, 53.4, 8.5],
    ],
    nose: [249, 76],
    lip: [279, 91],
    jaw: 137,
    blinks: [0.47, 2.92],
    fringe: (x, y) => Math.max(ease(28, 8, y), ease(105, 141, y)),
  },
];

const focus = (s: number) => beat(s, 0.04, 0.35, 0.94) + 0.36 * beat(s, 0.31, 0.52, 0.84);
const laugh = (t: number) =>
  beat(t, 0.04, 0.35, 0.66) + 0.71 * beat(t, 0.69, 0.87, 1.12) + 0.24 * beat(t, 1.23, 1.53, 1.98);

// Keep the point on the same piece in the other hand. Turn the handle,
// thumb and palm together and let the wrist take the rotation.
const tighten: Surface = {
  name: "driver",
  path: "M-2 477 L43 476 L55 467 L82 455 L95 438 L84 410 L96 407 L121 446 L129 440 L166 455 L177 502 L165 509 L188 552 L202 580 L199 582 L175 550 L149 523 L144 555 L122 576 L74 579 L37 573 L-2 588Z",
  depth: (x, y) => 105 + 10 * arc((x - 108) / 93) + 7 * bell(x - 90 - 0.63 * (y - 410), 7),
  step: 1,
  rig(t) {
    const grip = focus(t),
      pin = joint([201, 581, 111], [2.26 * grip, -3.3 * grip, 1.95 * grip]);
    return {
      move: (p) => pin(p, ease(2, 53, p[0])),
      light: ([x, y]) => {
        const bit = bell(x - 90 - 0.63 * (y - 410), 6) * bell(y - 402 - 143 * grip, 8) * grip;
        const cuff = spot(x, y, 98, 469 + 17 * grip, 29, 6) * grip;
        return [103 * bit + 43 * cuff, 132 * bit + 48 * cuff, 154 * bit + 78 * cuff];
      },
    };
  },
};

const lift = (t: number) => ease(0.14, 0.61, t) - 0.95 * ease(0.93, 1.76, t);
const drink: Surface = {
  name: "elbow, glass and ice",
  path: "M111 193 L121 168 L130 144 L138 125 L143 107 L152 99 L165 88 L181 90 Q209 86 205 98 L208 110 L205 133 L183 134 L177 140 L161 146 L155 181 L149 201 L130 215Z",
  depth: (x, y) => 96 + 17 * arc((x - 153) / 21) + 8 * bell(y - 105, 19),
  step: 0.82,
  rig(t) {
    const rise = lift(t);
    // Elbow stays on the chair. Counter-rotate at the wrist so only the
    // ice rolls when the glass arrests and settles back on his thumb.
    const elbow = joint(
      [128, 191, 97],
      [9 * rise, -2 * rise, 4 * rise],
      [0, -8.51 * rise, 12 * rise],
    );
    const palm = joint([147, 141, 107], [-9 * rise, 2 * rise, -4 * rise]);
    const ice =
      beat(t, 0.32, 0.55, 0.75) -
      0.58 * beat(t, 0.74, 0.91, 1.13) +
      0.36 * beat(t, 1.14, 1.31, 1.47) -
      0.43 * beat(t, 1.41, 1.71, 1.94);
    const cube = joint(
      [193, 107, 114],
      [11 * ice, 7 * ice, 13 * ice],
      [-1.36 * ice, 0.24 * ice, 0],
    );
    return {
      move: (p) => {
        const q = cube(p, spot(p[0], p[1], 193, 107, 5, 4));
        return elbow(palm(q, ease(149, 127, p[1])), ease(191, 141, p[1]));
      },
      light: ([u, v]) => {
        const frost = spot(u, v, 194 - ice, 105, 3, 2) * Math.abs(ice);
        const amber = spot(u, v, 199, 116, 3.5, 6.8) * rise;
        const rim = spot(u, v, 186 + 13 * rise, 90, 4, 2) * rise;
        return [
          81 * frost + 63 * amber + 99 * rim,
          83 * frost + 27 * amber + 112 * rim,
          110 * frost + 16 * amber + 121 * rim,
        ];
      },
    };
  },
};

const relaxed: Surface = {
  name: "loose fingers",
  path: "M56 177 L79 163 L102 170 L119 193 L135 236 L138 257 L119 289 L97 286 L75 275 L76 236Z",
  depth: (x, y) => 72 + 10 * arc((x - 101) / 31) + 5 * bell(y - 222, 19),
  step: 1,
  rig(t) {
    const wrist = joint(
      [86, 192, 82],
      [4 * laugh(t - 0.1), -4.8 * laugh(t), -3.34 * laugh(t - 0.11)],
    );
    const fold = joint([106, 224, 82], [14 * laugh(t - 0.22), 0, 3.5 * laugh(t - 0.18)]);
    return { move: (p) => wrist(fold(p, ease(216, 242, p[1])), ease(182, 223, p[1])) };
  },
};

// Keep the wire loop and the little glints in his stubble with the
// silhouette. Source the exposed recess from the same unlit part of
// the garage. It sits between two much brighter light sources.
function recess(i: number) {
  const first = i === 0,
    last = i === 2;
  const [cx, cy, scale] = first ? [183, 131, 1] : last ? [224, 74, 0.59] : [228, 58, 0.4];
  return patch(
    first ? [98, 15, 310, 260] : last ? [168, 46, 255, 126] : [193, 47, 253, 105],
    (x, y) => {
      const u = (x - cx) / scale,
        v = (y - cy) / scale;
      if (first && v < -52) {
        const cap = 1 - ease(86, 105, Math.hypot(x - 237, (y - 116) * 0.93));
        return [x, 5 + 0.28 * y, cap * ease(-52, -63, v)];
      }
      const cable = 1 - ease(0.37, 1, Math.hypot((u + 24) / 64, (v - 26) / 73));
      const beard = 1 - ease(0.64, 1, Math.hypot((u - 15) / 49, (v - 75) / 46));
      return first
        ? [153 + (x - 123) * 0.24, 202 + (y - 118) * 0.31, Math.max(cable, beard), 0.85]
        : last
          ? [157 + (x - 177) * 0.35, 24 + (y - 51) * 0.48, Math.max(cable, beard)]
          : [190 + (x - 190) * 0.2, 39 + (y - 47) * 0.69, Math.max(cable, beard), 0.88];
    },
  );
}

function boro(i: number) {
  const first = i === 0,
    last = i === 2,
    scale = first ? 1 : last ? 0.59 : 0.388;
  const f = faces[i]!,
    [cx, cy] = f.eyes[0],
    [ex, ey] = f.eyes[1];
  const time = (t: number) => t - (first ? 0.74 : last ? 0 : 0.11);
  const face: Features = {
    ...f,
    occluded: (x) => x < (cx + ex) * 0.5,
    profile: (x, y, z) => {
      const lens = spot(x, y, cx, cy, 30 * scale, 31 * scale);
      const stem = spot(x, y, cx - 42 * scale, cy + 14 * scale, 25 * scale, 11 * scale);
      return z + scale * (37 * lens + 43 * stem);
    },
  };
  const swing = (t: number) => beat(t, 0, 0.55, 2.34);
  return sitting({
    source: first
      ? "cast/boro-two-thumbs-kalinic"
      : "life-wave-three-v1/cast-boro-two-thumbs-kalinic-" + (i + 1),
    seconds: first ? 4.7 : last ? 4.21 : 4.25,
    face,
    back: { ...set(), clearance: 10, underpaint: recess(i) },
    lining: {
      clearance: 6,
      underpaint: first
        ? patch([22, 540, 152, 588], (x, y) => [
            x + 19,
            y + 43,
            ease(22, 63, x) * ease(152, 130, x) * ease(27, 12, Math.abs(y - 568)),
            0.8,
          ])
        : undefined,
    },
    shape: first
      ? "M-2 687 L-2 429 Q30 391 36 351 Q49 309 130 282 L200 246 L178 172 L311 140 L335 213 L368 233 Q475 261 515 314 L514 690Z"
      : last
        ? "M17 172 Q17 124 85 125 L121 132 L171 121 L242 128 L239 84 L304 64 L323 108 L354 126 Q438 126 455 184 L481 250 L305 306 L173 317 L149 220 L117 190 L18 195Z"
        : "M113 221 L158 158 L200 129 L240 111 L234 71 L284 57 L300 100 L362 119 L457 177 L414 218 L373 242 L335 258 L183 215Z",
    throat: first ? [264, 329] : last ? [280, 187] : [266, 143],
    weight: (x, y) =>
      ease(first ? 450 : last ? 285 : 237, first ? 303 : last ? 173 : 146, y) *
      ease(first ? 42 : 154, first ? 142 : 203, x) *
      ease(first ? 461 : 420, first ? 382 : 339, x),
    body: (t) => {
      const bark = laugh(time(t)),
        back = swing(time(t));
      return joint(
        first ? [221, 446, 25] : last ? [217, 246, 26] : [260, 212, 24],
        [1.47 * back, 1.51 * bark, -0.42 * back],
        [scale * 4.2 * back, -scale * (4.8 * bark + 1.7 * Math.sin(2.1 * t)), -6 * scale * back],
      );
    },
    perform: (s) => {
      const t = time(s),
        h = laugh(t),
        torque = first ? focus(s) : 0,
        loose = swing(t);
      return {
        turn: [
          -3.01 * torque + 1.87 * h + 0.81 * loose,
          2.52 * torque - (last ? 3.2 : 2.24) * loose,
          first ? 1.65 * torque - 2.1 * loose : -2.81 * loose,
        ],
        shift: [3.91 * scale * loose, scale * (2.83 * torque - 2 * h), -9 * scale * loose],
        gaze: 0.97 * torque,
        glance: -5.5 * torque,
        lid: 0.31 * h + 0.12 * torque,
        mouth: 0.71 * loose + 0.49 * h,
        light: ([u, v]) => {
          const x = (u - cx) / scale,
            y = (v - cy) / scale;
          const glint = spot(x, y, -10 + 11 * focus(s), -6, 3, 4) * focus(s);
          const cable = spot(x, y, -43 + 22 * focus(s), 12, 9, 2.5) * focus(s);
          const red = spot(x, y, 131, 17, 19, 47) * h;
          return [
            76 * glint + 26 * cable + 24 * red,
            108 * glint + 71 * cable + 7 * red,
            144 * glint + 98 * cable + 1.9 * red,
          ];
        },
      };
    },
    finishHead: (skull) =>
      localMotion(
        brow(
          skull,
          ex,
          ey - 13.2 * scale,
          18 * scale,
          (t) => scale * 3.47 * beat(time(t), 0.12, 0.84, 2.14),
        ),
        (t) => {
          const h = laugh(time(t) - 0.08);
          const chuckle = joint(
            [cx + 15 * scale, cy + 30 * scale, 94],
            [3.6 * h, 0, -1.7 * h],
            [1.96 * h * scale, 4.12 * scale * h, 0],
          );
          // The brass housing stays bolted at the temple. Turn the inner barrel.
          const axis = joint([cx, cy, 132], [0, 0, 24 * focus(t)]);
          return (p, q) => {
            const lens = ease(17 * scale, 12 * scale, Math.hypot(p[0] - cx, p[1] - cy));
            const ring = add(axis(p), p, -1);
            return chuckle(add(q, ring, lens), ease(cy + 36 * scale, cy + 92 * scale, p[1]));
          };
        },
      ),
    foreground: [first ? tighten : last ? relaxed : drink],
  });
}

export const boroTakes = { boro: boro(0), "boro-2": boro(1), "boro-3": boro(2) };
