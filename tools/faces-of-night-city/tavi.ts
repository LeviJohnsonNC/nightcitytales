import { head, set, type Features } from "./acting";
import { add, arc, bell, ease, joint, spot, type Light, type Take, type Vec } from "./stage";

const loose = `M59 345 L86 293 L80 279 Q79 268 90 255 L87 241 L106 233 L114 212 L126 187
 L145 155 L164 131 Q187 116 215 130 L235 133 L234 107 L295 94 L295 138 L309 143 L350 156
 L371 155 L400 166 L425 162 L438 168 L451 161 Q486 160 504 194 L498 225 L513 250
 L515 344 L123 344 L151 323 L144 307 L127 320 L106 344Z`;
const caseSide = `M0 345 L-4 180 L50 187 Q54 158 78 153 L88 146 L102 149 L114 138 L135 144
 Q151 134 169 130 L186 118 L209 117 L226 123 L244 124 L244 98 L289 86 L293 130 L302 133
 L315 140 L349 153 Q364 159 367 174 L375 193 L378 230 L391 239 L389 254 L394 268
 L392 288 L380 299 L360 344 L155 344 L181 307 L170 281 L162 290 L152 291 L151 344Z`;
const first: Features = {
  head: `M230 121 L225 113 Q218 124 217 110 L208 106 L196 101 L185 92 L180 75 L171 68 L181 58 L169 59
   L178 42 L185 40 L182 32 L193 27 L201 17 L211 17 L226 4 L247 -4 L280 -4 L289 19 L303 27
   L314 51 L304 47 L307 64 Q315 77 306 93 L297 96 L295 105
   Q283 126 251 125 L237 119 L231 116Z`,
  eyes: [
    [235.9, 68.2, 7.35],
    [271, 59.8, 7.3],
  ],
  nose: [255, 82],
  jaw: 125,
  centre: [258, 75],
  blinks: [0.93, 2.48],
  fringe: (x, y) =>
    Math.max(
      ease(45, 24, y),
      ease(220, 198, x),
      0.69 * ease(102, 118, y) * ease(241, 224, x),
      ease(290, 306, x) * ease(76, 47, y),
    ),
  croppedHair: true,
};
const second: Features = {
  head: `M242 111 L235 104 L232 107 L232 102 L224 105 L221 97 L210 94 L205 84 L195 86 L197 72 L183 59 L194 55 L188 49
   L198 39 L191 22 L207 27 L215 14 L226 7 L241 11 L258 -3 L279 -3 L289 8 L284 14
   L303 30 L304 43 L298 46 L296 55 Q311 65 300 83 L296 84 Q293 99 287 103
   Q277 115 256 115 L244 110Z`,
  eyes: [
    [245.3, 68.1, 7.8],
    [276.4, 59.9, 6.8],
  ],
  nose: [263, 79],
  jaw: 115,
  centre: [267, 71],
  blinks: [0.63, 2.91],
  fringe: first.fringe,
  croppedHair: true,
};

export function tavi(alternate = false): Take {
  const features = alternate ? second : first;
  const beat = (t: number) => bell(t - 0.37, 0.133) + 0.74 * bell(t - 0.89, 0.114);
  const catchEye = (t: number) => ease(0.55, 1.33, t) - 0.13 * ease(1.83, 3.04, t);
  const lean = (t: number) =>
    alternate ? -5 * catchEye(t) : 6 * ease(0.08, 1.18, t) - 4 * ease(1.13, 2.2, t);
  const body = (t: number) =>
    joint(
      [253, 250, 24],
      [1.4 * beat(t), 0.36 * lean(t), 0.41 * lean(t)],
      [lean(t) * 0.43, 3.25 * beat(t) - 1.18 * Math.sin(t * 1.68), 3.6 * beat(t - 0.07)],
    );
  const nod = (t: number): Vec => {
    const cue = catchEye(t),
      pulse = beat(t - 0.055);
    return alternate
      ? [-3.1 * cue, -7.2 * cue, 5.37 * cue]
      : [-5.6 * pulse - 2.8 * cue, -3.48 * cue, 3.92 * cue - 2.7 * pulse];
  };
  const ear: Vec = alternate ? [300, 82, 65] : [303, 93, 65];
  // The last pulse travels from the loose shoulder through the neck.
  // The silver drop hangs from the lobe, coming to rest half a beat later.
  const glint = (x: number, y: number, t: number): Light => {
    const beam = bell(x + 0.74 * y - 169 - 181 * t, 19);
    return [beam * 21, beam * 47, beam * 69];
  };
  const cranium = head(features, (t) => ({
    neck: body(t),
    turn: nod(t),
    glance: alternate ? -24 * ease(0.55, 0.7, t) : 0,
    gaze: alternate ? 0.22 * ease(0.55, 0.69, t) : 0.22 * beat(t),
    light: ([x, y]) =>
      add([0, 0, 0], glint(x, y, t), 0.83 * ease(276, 309, x) + 0.42 * ease(42, 14, y)),
  }));
  return {
    source: "public/images/life-pilot-v1/tavi-yoo" + (alternate ? "-alternate" : "") + ".webp",
    seconds: alternate ? 3.85 : 4.29,
    surfaces: [
      set("tools/faces-of-night-city/plates/deck.webp", (x, y, t) => {
        const light = beat(t) * bell(x + y * 0.63 - 388, 22);
        return [15 * light, 21 * light, 27 * light];
      }),
      {
        name: "sling",
        path: alternate ? caseSide : loose,
        depth: (x, y) => 14 + 19 * arc((x - 234) / 116) + 7 * arc((y - 184) / 63),
        rig(t) {
          const pose = body(t),
            skin = cranium.rig(t).move!;
          return {
            move: (p) => {
              const [x, y] = p;
              const left = ease(alternate ? 167 : 91, 213, x);
              const right = ease(alternate ? 382 : 396, 305, x);
              const seated = pose(p, left * right * ease(alternate ? 287 : 303, 162, y));
              const weight =
                ease(222, 246, x) *
                ease(318, 293, x) *
                ease(alternate ? 146 : 150, features.jaw - 6, y);
              if (weight <= 0) return seated;
              const above = skin([x, y, cranium.depth(x, y)]);
              return add(seated, [above[0] - seated[0], above[1] - seated[1], 0], weight);
            },
            light: ([x, y]) => {
              const tools = alternate ? spot(x, y, 277, 236, 27, 29) : spot(x, y, 277, 261, 34, 39);
              const band = spot(x, y, 311, 165, 29, 27);
              return add([0, 0, 0], glint(x, y, t), 0.19 + 1.13 * tools + 0.58 * band);
            },
          };
        },
      },
      cranium,
      {
        name: "drop",
        path: alternate
          ? "M297 79 L303 79 L302 109 L298 110Z"
          : "M300 91 L306 91 L305 121 L301 120 Z",
        step: 0.5,
        depth: () => 65,
        rig(t) {
          const [ex, ey] = ear;
          const here = cranium.rig(t).move!([ex, ey, cranium.depth(ex, ey)]);
          const drift = 11.5 * beat(t - 0.2) - 9.1 * beat(t + 0.002);
          const swing = joint(ear, [0, 0, drift], [0, 0, 0]);
          return {
            move: (p) => add(swing(p), [here[0] - ex, here[1] - ey, here[2] - ear[2] + 2]),
            light: ([x, y]) => glint(x, y, t),
          };
        },
      },
    ],
  };
}
