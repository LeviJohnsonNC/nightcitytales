import { type V, add, mul, unit, cross, sub } from "../play/people/frames";
import type { Likeness } from "@/engine/likeness";
import { Sculpt, tau } from "./sculpt";
import type { Made } from "../play/people/peopleSheet";

const { sin, cos, max, abs, sqrt } = Math;
type Scalp = (angle: number, t: number, lift: number) => V;
type Dye = (n: number) => "trim" | "hair";

/** A broad lock gives the cut its weight. On the lit side, thin lengths
 * catch a highlight as the head turns, and split away from the tip.
 * Stable offsets keep the contour still when clothing changes. */
export function sweepHair(
  b: Sculpt,
  mat: Made,
  path: V[],
  widths: number[],
  d: number,
  seed: number,
  threads = 1,
) {
  b.strand(mat, path, widths, d, 8, 0.83 + 0.14 * sin(1.71 * seed) ** 2);
  for (let j = 0; j < threads; j++) {
    const points = path.map(([x, y, z], k): V => {
      const r = widths[k]!,
        t = k / (path.length - 1);
      const a = seed * 4.31 + 2.41 * j + 0.63 * k;
      const normal = unit([x, y + 14, max(0, z - 15)]);
      const free = t ** 3 * (8 + 9 * sin(seed + j));
      const w = r * (0.81 + 0.27 * sin(seed * 1.72 + j + 0.62 * k));
      const drift = (r * 0.54 + free) * sin(a * 0.53);
      return [
        x + normal[0] * w + normal[1] * drift,
        y + normal[1] * w - normal[0] * drift,
        z + normal[2] * w * 0.74 + free * (0.34 + sin(seed * 5.3 + j)),
      ];
    });
    const fine = widths.map((r, i) =>
      i === widths.length - 1 ? 0.17 : Math.min(r * 0.44, j === 0 ? 2.7 : 1.25),
    );
    b.strand(mat, points, fine, 0.7, 4, 0.89 + 0.09 * sin(1.1 * seed));
  }
}

export function fallingHair(
  b: Sculpt,
  f: Likeness,
  scalp: Scalp,
  tint: Dye,
  span: number,
  fringe: boolean,
) {
  const short = f.hair === "bob";
  // A soft, continuous underlayer shows through the parting, especially
  // where a darker dye meets the scalp. The lobes pull in below the ear.
  const a0 = fringe ? 0.82 : 0.9;
  // Continuous curtain behind the separate locks. It runs only from
  // temple to temple, keeping the face and neckline open.
  b.sheet(
    "hair",
    38,
    15,
    (u, v) => {
      const a = a0 + 0.08 + u * (tau - 2 * a0 - 0.16);
      const x = sin(a),
        y = cos(a);
      const end = short ? span * (76 + 27 * y) : span * (201 + 12 * y);
      const pull = (1 - v) ** 2;
      return [
        x * (87 + 9 * sin(v * 3.14) + (short ? -5 : 28) * pull),
        y * (101 + 6 * sin(v * 3.14)) - 9 - (short ? 0 : 37) * pull,
        41 * v - end * (1 - v),
      ];
    },
    false,
    0.66,
  );
  const root = (i: number, a: number, t: number, y: number): V =>
    scalp(a + 0.19 * sin(0.71 * i) * t, t, y + 3.2 * sin(5 * i + t));
  for (let i = 0; i < 32; i++) {
    const a = a0 + ((i + 0.18 * sin(5.31 * i)) * (tau - 2 * a0)) / 31;
    const x = sin(a),
      y = cos(a);
    const length = short ? span * (94 + 30 * y + 8 * x) : span * (252 + 17 * y);
    const face = i === 0 || i === 31;
    const crossShoulder = !short && (face || i === 1 || i === 30);
    const h = length + (short ? 7 : 28) * sin(3.69 * i) + 4 * cos(i * 13.72);
    const crown = root(i, a, 0.32, 9);
    const start: V = [-16 + crown[0] * 0.36, 7 + crown[1] * 0.36, 117];
    const mid: V = [x * (97 + 6 * sin(i * 4.73)), y * 112 - 10, 39 + 13 * sin(i * 3.81)];
    const bow = 11 * sin(i * 0.62) + 6 * sin(i * 3.4);
    const curve: V = [
      x * (100 + bow * 0.41),
      y * 116 + bow + (crossShoulder ? 5 : -10),
      -21 + 13 * cos(i * 0.46),
    ];
    const end: V = short
      ? [x * (87 + 6 * cos(0.86 * i)), y * 109 - 11 + bow, -h]
      : crossShoulder
        ? [x * (136 + 17 * cos(i)), 148 + 24 * sin(i * 4.2), -h - 15]
        : [x * (136 + 10 * sin(i * 2.47)), y * 149 - 47 + 17 * sin(0.7 * i), -h];
    const back: V = crossShoulder
      ? [x * 133, y * 122 + 35, -94 + 16 * sin(i)]
      : [x * (112 + bow), y * 130 - 29, -81 + 9 * sin(i)];
    const path: V[] = short
      ? [start, crown, root(i, a, 0.55, 10), mid, curve, end]
      : [start, crown, root(i, a, 0.58, 11), mid, curve, back, end];
    const radius = [
      5,
      14,
      16 + 2 * cos(1.6 * i),
      16,
      15,
      short ? 1.1 : 17,
      ...(short ? [] : [0.35]),
    ];
    sweepHair(b, tint(i), path, radius, 0.83, i + 3, 2);
  }
  if (fringe) {
    // A short fringe with small breaks over each brow, curving back
    // under the longer side panels of the bob.
    for (let i = 0; i < 18; i++) {
      const t = i / 17,
        x = (t - 0.5) * 142;
      const arc = 1 - 0.7 * (x / 76) ** 2;
      const z = 31 + 4 * sin(i * 0.67) + 2 * sin(i * 4.1) - 10 * (x / 74) ** 4;
      sweepHair(
        b,
        tint(i),
        [
          [x * 0.27 - 7, 12, 112],
          [x * 0.65 - 8, 58, 106 - 11 * (1 - arc)],
          [x * 0.88 - 6, 77 * arc + 15, 81],
          [x + 3, 90 * arc + 12, 47],
          [x + 4, 86 * arc + 11, z],
        ],
        [5, 12, 12, 9, 1.9],
        0.79,
        i + 18,
        1,
      );
    }
    return;
  }
  // Off-centre side part with alternating heights at the crown.
  for (let j = 0; j < 11; j++) {
    const t = j / 10,
      n = sin(j * 3.45);
    sweepHair(
      b,
      tint(j),
      [
        [-40 + t * 23, 6, 114],
        [-42 + 14 * t, 53, 106 + 8 * t + 5 * n],
        [-16 + 42 * t, 89, 94 - 18 * t + 5 * n],
        [19 + 37 * t, 96 - 12 * t, 73 - 45 * t],
        [48 + 25 * t, 83 - 9 * t, 39 - 51 * t + 2 * n],
        [69 + 17 * t, 59 + 13 * t, 17 - 120 * t * span + 6 * n],
      ],
      [4, 12, 15, 12, 6, 0.22],
      0.69,
      j + 5,
      2,
    );
  }
  for (let j = 0; j < 6; j++) {
    sweepHair(
      b,
      tint(j + 2),
      [
        [-32, 21, 117],
        [-46 - j * 3, 58, 90 + 3 * sin(j)],
        [-59 - j * 4, 74 - j * 4, 55 + sin(j) * 6],
        [-75 - j * 4, 55 - j * 6, 21],
        [-81 + 3 * cos(2 * j), 21, -47 - j * 7],
      ],
      [4, 11, 10, 7, 0.33],
      0.81,
      j + 44,
      1,
    );
  }
}

/** Vary the radius, inclination, phase and pitch of each coil on the
 * scalp. A continuous bed of short curls supports the silhouette. */
export function coiledHair(b: Sculpt, scalp: Scalp, tint: Dye, big: boolean, span: number) {
  const loft = (big ? 54 : 18) * (0.49 + span * 0.51);
  const crown = (a: number, t: number, h = 0): V => {
    const tilt = 1 - 0.6 * t ** 5;
    const offset = h + loft * tilt * (1 + 0.08 * sin(11 * a + 5 * t) + 0.09 * sin(7 * a - 5 * t));
    const p = scalp(a, t, offset);
    return [p[0] + 0.12 * loft * sin(4 * t), p[1] - loft * 0.21, p[2] + 0.19 * loft];
  };
  b.flex(6, (_, u, t) => [u, t, 4]);
  b.sheet("hair", 59, 23, (u, t) => crown(tau * u, (1 - t) * 0.99), true, 0.7);
  const n = big ? 204 : 182;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.14 * sin(i * 13.2);
    const at = sqrt((i + 0.11) / n) * 0.951;
    const p = crown(a, at, -2 + sin(i * 2.6) * 6);
    const axis = unit(sub(p, [0, -9, 12]));
    const first = unit(cross([1, 0.4, 0.13], axis)),
      second = cross(axis, first);
    const r = (big ? 14 : 10) * (1 + 0.31 * sin(i * 3.3));
    const loops = 1.04 + 0.44 * sin(i * 10.1);
    const spin = i * 3.647;
    const strand = (v: number): V => {
      const q = spin + tau * v * loops;
      const outward = -9 + sin(v * Math.PI) * r * 1.22 + 7 * v;
      return add(p, add(mul(axis, outward), add(mul(first, r * cos(q)), mul(second, r * sin(q)))));
    };
    b.sheet(
      tint(i),
      5,
      11,
      (u, v) => {
        const c = strand(v),
          dir = unit(sub(strand(v + 0.008), strand(v - 0.008)));
        const s = unit(cross(dir, axis));
        const y = cross(dir, s);
        const w = r * (0.81 - 0.62 * v ** 3);
        return add(c, add(mul(s, w * sin(u * tau)), mul(y, w * 0.93 * cos(u * tau))));
      },
      true,
      0.75 + 0.24 * abs(sin(5 * i)),
    );
  }
}

export function cutHair(
  b: Sculpt,
  style: Likeness["hair"],
  scalp: Scalp,
  tint: Dye,
  span: number,
  brushed: boolean,
) {
  const sweep = style === "undercut",
    short = style === "fade";
  const rough = (short ? 0.59 : sweep ? 1.4 : 0.95) * span;
  // Low irregular locks grow forward out of the crown.
  for (let i = 0; i < 54; i++) {
    const a = i * 2.39996;
    const t = sqrt((i + 0.1) / 54) * 0.74;
    const height = rough * (15 + 8 * sin(i * 7.81));
    const skew = 11 * cos(i * 2.4);
    const r = short ? 0.49 : sweep ? 0.54 : 0.89;
    const d = (height + 7) * (1 - 0.54 * t);
    const root = scalp(a, t * r - 0.14, -3);
    const high = scalp(a + 0.51, t * r + 0.05, d * 0.91);
    const end = scalp(a + 0.73, t * r + 0.28, d * 0.57);
    sweepHair(
      b,
      tint(i),
      [
        root,
        scalp(a + 0.23, t * r, d * 0.86),
        high,
        [end[0] + skew, end[1] - 8, end[2] + 4 * sin(3.1 * i)],
      ],
      [8, 16, 12, 0.25],
      0.76,
      i,
      1,
    );
  }
  // The lifted quiff rolls over one temple, with a few loose points.
  for (let j = 0; j < 25; j++) {
    const t = j / 24,
      n = sin(5.73 * j),
      x = -63 + 92 * t;
    const z = rough * (24 + 7 * sin(j * 3.82));
    const breakAt = short ? 25 : sweep ? 74 : 51;
    sweepHair(
      b,
      tint(j + 2),
      [
        [x * 0.79, 18 + 8 * n, 86 + 8 * sin(t * 3.14)],
        [x + 3, 42 + 18 * t, 100 + 0.55 * z + 7 * n],
        [x + 19 + 9 * t, short ? 50 + 9 * t : 74 + 8 * t - 6 * n, 93 + z + 6 * n],
        [x + 31 + 12 * t + 8 * n, short ? 70 - 13 * t : 94 - 26 * t, 78 + z * 0.41 - 20 * t],
        [
          x + breakAt + 6 * n - 23 * t,
          (short ? 77 : 88) - 31 * t + 4 * n,
          short ? 70 + 9 * n : 53 - 21 * t + 13 * n,
        ],
      ],
      [3, 10, 12, 9, 0.21],
      0.79,
      j + 78,
      2,
    );
  }
  if (sweep) {
    for (let j = 0; j < 10; j++) {
      const t = j / 9;
      sweepHair(
        b,
        tint(j),
        [
          [-42, 40, 95],
          [-21, 74 + 9 * t, 125 - 21 * t],
          [24, 86, 103 - 44 * t],
          [60 + 9 * t, 74, 73 - (brushed ? 21 : 49) * t],
          brushed
            ? [88, 56 - t * 49, 48 - 34 * t]
            : [74 + 16 * t, 68 - 19 * t, 13 - 48 * t + 8 * sin(j)],
        ],
        [4, 13, 13, 10, 0.26],
        0.67,
        j + 31,
        2,
      );
    }
  }
}
