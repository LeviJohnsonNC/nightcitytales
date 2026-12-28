import { add, mul, mix, unit, type V } from "@/features/play/people/frames";
import { smooth, lerp, TAU, type Sculpt, noise } from "./mesh";
import { cap, above, line, radial, ribbon, spline } from "./weft";
import { edge as babyHair } from "./waves";

// Stable changes of direction without a crease where an individual
// lock leaves its root. Control points are all in millimetres.
function sweep(start: V, lower: V, upper: V, end: V) {
  return (t: number): V => {
    const u = 1 - t;
    return add(
      add(mul(start, u * u * u), mul(lower, 3 * u * u * t)),
      add(mul(upper, 3 * u * t * t), mul(end, t * t * t)),
    );
  };
}

// A second row of shorter hairs turns up from the skin before joining
// the swept top. Each root starts just under the scalp, and tapers out
// at a different point along the temple or the ridge.
function fringe(m: Sculpt, sidePart: boolean) {
  const rand = noise(sidePart ? 719341 : 83098);
  const locks = sidePart ? 47 : 31;
  const accent = sidePart ? 0.052 : 0.12;
  for (let i = 0; i < locks + (m.room ? 0 : 124); i++) {
    const fine = i >= locks;
    const f = ((i % locks) + rand()) / locks;
    const a = sidePart ? lerp(-1.07, 0.47, f) : lerp(-0.294, 0.294, f);
    const first =
      (sidePart ? 133 : 188) +
      rand() * (fine ? 33 : 18) +
      5 * Math.cos(13 * a) -
      8 * Math.abs(a) +
      (sidePart ? 16 * (a + 0.34) : 3 * Math.cos(7 * a));
    const rise = 8 + rand() * (fine ? 13 : 8);
    const drift = (sidePart ? 0.31 : 0.003) + rand() * (sidePart ? 0.27 : 0.089) - 0.049;
    const path = spline(
      above(a, first, -1.8),
      above(a + 0.1 * drift, first - 25, 1.32 + rand()),
      above(a + 0.41 * drift, first - 57, rise * 0.46),
      above(a + 0.8 * drift, first - 85, rise * 0.97),
      above(a + drift, Math.max(39, first - 141), rise * 1.31),
    );
    const width = fine ? 0.072 + rand() * 0.23 : 1.27 + rand() * 2.63;
    ribbon(
      m,
      path,
      unit(add(radial(a), [0, 0, 0.48])),
      width,
      "wave",
      rand(),
      rand() * accent,
      0.49,
      [sidePart ? 3 : 0, -3, 7],
      10,
    );
  }
}

// Short, combed-in hairs on either side of the crest. Trace the actual
// skull in scalp coordinates rather than imposing an oval around it.
// The undercut has one exposed bank. The ridge has one on each side.
function bank(m: Sculpt, part: boolean, s: number) {
  const rand = noise((part ? 8465 : 1563) + s);
  const edge = part
    ? spline(
        [0.57, 193, 0.39],
        [0.84, 142, 0.8],
        [1.22, 106, 1],
        [1.6, 99, 1],
        [1.98, 108, 1],
        [2.35, 132, 0.91],
        [2.64, 164, 0.42],
      )
    : spline(
        [0.19, 210, 0.26],
        [0.42, 161, 0.76],
        [0.58, 101, 1],
        [0.88, 57, 1],
        [1.57, 45, 1],
        [2.31, 62, 1],
        [2.57, 112, 0.99],
        [2.71, 193, 0.9],
        [2.77, 304, 0.82],
        [2.83, 413, 0.6],
        [2.96, 504, 0.21],
      );
  const count = part ? 41 : 67;
  const rows = m.room ? count : count * 4;
  for (let i = 0; i < rows; i++) {
    const fine = i >= count;
    const u = ((i % count) + rand()) / count;
    const [angle, level, length] = edge(u);
    const a = s * angle;
    const y = level + (rand() - 0.32) * (fine ? 38 : 19);
    const root = above(a, y, -1.7);
    const direction = unit(
      part
        ? [s * 0.69, 0.73 * Math.cos(a), 0.81]
        : [s * 0.61, Math.cos(a), Math.sin(angle * 0.87) * 1.4 - 0.42],
    );
    const scale = (fine ? 0.46 + rand() : 0.8 + 0.58 * rand()) * length;
    const lift = mul(direction, 20 * scale);
    const lean = mul([s * (rand() * 7 - 4), -6 - rand() * 9, 11 + 13 * rand() - 15 * u], scale);
    const tuck = add(mul(lean, 0.87), [-s * (14 + rand() * 13) * scale, 0, 0]);
    const path = sweep(
      root,
      above(a, y - 14, 3 + rand() * 5),
      add(add(root, mul(lift, 0.76)), mul(lean, 0.54)),
      add(add(root, lift), tuck),
    );
    ribbon(
      m,
      path,
      unit(add(direction, [s, 0, 0.24])),
      fine ? 0.11 + rand() * 0.26 : 1.27 + rand() * 2.42,
      "straight",
      rand(),
      rand() * 0.1,
      0.43,
      [0, -1, 1.6],
      7,
    );
  }
}

// A central ridge following the skull. Rather than extrude cones out of a
// cap, let the roots rise almost vertically and comb the tips backwards.
export function mohawk(m: Sculpt) {
  m.part = "hair-mohawk";
  fringe(m, false);
  bank(m, false, -1);
  bank(m, false, 1);
  const rand = noise(16722);
  for (let i = 0; i < 406; i++) {
    const fine = i >= 166;
    m.detail = fine;
    const t = ((i % 166) + rand()) / 166;
    const a = lerp(0.433, 3.77, t);
    const sin = Math.sin(a),
      cos = Math.cos(a);
    const fade = smooth(0, 0.12, t) * smooth(1, 0.78, t);
    const lane = rand() * 2 - 1;
    const x = lane * (7 + fade * 20);
    const side = Math.sign(lane);
    const rootY = (96 - 6 * lane * lane) * cos - 6;
    const rootZ = 1683 + (102 - 6 * lane * lane) * sin;
    const h = (72 + rand() * 37) * (1 - 0.33 * Math.abs(lane)) * (1 - 0.7 * t) * (0.6 + 0.4 * fade);
    const reach = Math.min(1, 2.6 * t + 0.48);
    const drift =
      (lerp(8, 72, reach) * (1 - 0.37 * t) * (1 - 0.45 * lane * lane) + rand() * 12) *
      (1 - 0.67 * smooth(0.85, 1, t));
    const crest = sin * 0.44 + 0.58;
    const flare = rand() * 12 - 6;
    const curve = sweep(
      [x * 0.69, rootY - cos * 12, rootZ - sin * 12],
      [x + side * 6, rootY + cos * 38, rootZ + crest * h * 0.59],
      [x + side * 6 + flare, rootY + cos * 20 - drift * 0.25, rootZ + crest * h * 1.15],
      [
        x * 0.69 + flare * 1.64,
        rootY + Math.min(0, cos) * 14 - drift,
        rootZ + crest * (h + (fine ? 5 : 0)),
      ],
    );
    const thick = fine ? 0.14 + rand() * 0.49 : (3.6 + rand() * 6.4) * (0.52 + 0.48 * fade);
    ribbon(
      m,
      curve,
      unit([side * 0.82, cos, 0.32 + sin * 0.72]),
      thick,
      "straight",
      rand(),
      i % 8 === 0 || lane < -0.77 ? 0.98 : rand() * 0.18,
      0.56,
      [side * 1.3, -10, h * 0.39],
      14,
    );
  }
  m.detail = false;
}

// Locks group around deliberate swept peaks. A few smaller combed hairs
// leave each one at different lengths and cross the wall behind them.
export function spikes(m: Sculpt) {
  m.part = "hair-spikes";
  const rand = noise(89321);
  // The sides taper to stubble. Above it, separate clumps break out of
  // one combed mass. The roots of a spike overlap their neighbours.
  const hairline = (a: number) =>
    180 - 58 * Math.abs(Math.sin(a)) + 37 * (1 - Math.cos(a)) + 8 * Math.cos(5 * a);
  cap(m, "wave", 5, hairline, 0.54);
  babyHair(m, hairline, 3355, 2.41);
  for (let i = 0; i < 116; i++) {
    const a = ((i + 0.44 * rand()) * TAU) / 116;
    const drift = 0.17 + rand() * 0.44;
    const dir = radial(a),
      top = unit(add(dir, [0, 0, 0.66]));
    const row = hairline(a) + 25 * rand() - 3;
    const path = spline(
      above(a, row, -2.7),
      above(a + 0.44 * drift, row - 26, 4 + 5 * rand()),
      above(a + drift, row - 59, 12 + 7 * rand()),
      add(above(a + 1.18 * drift, Math.max(24, row - 71), 17), [4, -4, 3]),
    );
    ribbon(
      m,
      path,
      top,
      1.82 + rand() * 3.21,
      "wave",
      rand(),
      i % 10 === 0 ? 0.8 : 0.03,
      0.59,
      [0, -4, 7],
      11,
    );
  }
  for (let i = 0; i < 55; i++) {
    const a = i * 2.39996 + rand() * 0.17;
    const lane = (i + rand()) / 55;
    const s = Math.sin(a),
      c = Math.cos(a);
    const row = lerp(26, hairline(a) - 12, lane);
    const lift = (1 - lane) * 28 + rand() * 29 + 8;
    const flow = unit([
      s * (0.52 + lane * 0.32) + 0.28,
      -0.58 + 0.81 * c * (0.36 + lane * 0.61),
      0.98 - lane * 0.33,
    ]);
    const direction = unit([s + 0.13, c, 0.34]);
    const tip = add(add(above(a, row, 10), mul(flow, lift)), [
      rand() * 13 - 3,
      -rand() * 26,
      6 + rand() * 9,
    ]);
    const pitch = rand() - 0.5;
    const out = (t: number) => unit(add(direction, [0.11, 0.28 * t, 0.3 * (1 - t)]));
    for (let j = 0; j < 7; j++) {
      const f = rand() - 0.5;
      const q = a + 0.62 * f;
      const h = row + rand() * 45 - 21;
      const start = above(q, h, -5);
      const mid = add(above(q + 0.13, h + 5, 18), [5 * s, 4 * c, 4]);
      const near = add(mix(mid, tip, 0.56), [14 * f + 7 * pitch, 9 * pitch - 5 * f, 3 + 13 * f]);
      const end = add(tip, [17 * f, 32 * f * pitch, 6 * pitch + f * 19]);
      const fine = j >= 3;
      m.detail = fine;
      const curve = sweep(start, mid, near, end);
      const width = fine ? 0.071 + 0.25 * rand() : 1.36 + rand() * 3.92;
      ribbon(
        m,
        curve,
        out,
        width,
        "straight",
        rand(),
        i % 8 === 0 ? 0.96 : rand() * 0.18,
        0.47,
        mul(flow, lift * 0.46),
        13,
      );
    }
  }
  m.detail = false;
}

// The long side overlaps the temple. The short side fades down from a
// sharply defined part. The forehead gets its own swept section.
export function undercut(m: Sculpt) {
  m.part = "hair-undercut";
  const rand = noise(2209);
  const edge = (a: number) =>
    lerp(86, 78, Math.abs(Math.sin(a))) + 24 * (1 - Math.cos(a)) + Math.sin(a) * 25;
  cap(m, "straight", 5, edge, 0.61);
  fringe(m, true);
  bank(m, true, -1);
  for (let i = 0; i < 272; i++) {
    const fine = i >= 106;
    m.detail = fine;
    const u = ((i % 106) + rand()) / 106;
    const y = lerp(-84, 84, u) + 3 * Math.cos(u * 25);
    const front = smooth(0.63, 1, u);
    const back = smooth(0.36, 0, u);
    const x = (rand() - 0.5) * 22;
    const roof = 1776 - 41 * Math.pow(Math.abs(y) / 96, 2);
    const wave = 10 * Math.sin(u * 15) + rand() * 7;
    const rise = (30 + 28 * front) * (1 - 0.43 * back) + rand() * 13;
    const curl = rand() * 42 + wave * 0.66;
    const curve = spline(
      [-36 + x * 0.43, y * 0.77, roof - 17],
      [-43 + x * 0.6, y * 0.978 + 6, roof + 1],
      [-26 + x * 0.65, y * 1.05 + front * 13, roof + rise * 0.73],
      [10 + x, y * 1.12 + front * 9, roof + rise],
      [51 + x * 0.74, y * 1.09, roof + rise * 0.72 - 4],
      [75 + x * 0.68, y * 0.87 - 1, roof + rise * 0.21 - 13],
      [83 + x * 0.67 + 4 * front, y * 0.7 - 14 + front * 5, roof - curl - 15 - 19 * front],
    );
    const w = fine ? 0.14 + rand() * 0.48 : 4.7 + rand() * 6.5;
    ribbon(
      m,
      curve,
      unit([0.18, u * 1.6 - 0.76, 0.84]),
      w,
      "straight",
      rand(),
      i % 8 === 1 ? 0.93 : rand() * 0.085,
      0.58,
      [4, -11, -26],
      19,
    );
  }
  m.detail = false;
  // Make the shorter layers at the back follow the same sweep as
  // the forelock. These reach down to the skull where the cap ends.
  for (let i = 0; i < (m.room ? 24 : 94); i++) {
    const fine = i >= 24;
    const u = ((i % 24) + rand()) / 24;
    const a = lerp(-2.4, -3.96, u);
    const y = 139 + 10 * Math.sin(u * 5) + 17 * rand();
    const drift = (0.48 + 0.51 * rand()) * (1 - 0.62 * u);
    const p = above(a, y, 0);
    const c = spline(
      above(a, y + 1, -3),
      above(a - 0.03, y - 16, 4.3),
      add(p, [12 * drift, -3 - rand() * 7, 19 * drift]),
      add(p, [27 * drift, -3 - rand() * 8, 37 * drift]),
      add(p, [45 * drift, 6 - rand() * 10, 46 * drift]),
      add(p, [67 * drift, 12 + rand() * 10, 39 * drift]),
    );
    ribbon(
      m,
      c,
      [0, -0.83, 0.56],
      fine ? 0.17 + rand() * 0.34 : 3 + rand() * 4,
      "straight",
      rand(),
      rand() * 0.14,
      0.59,
      [3, -4, -8],
      12,
    );
  }
}
