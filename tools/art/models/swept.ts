import { add, mul, unit, type V } from "@/features/play/people/frames";
import { smooth, lerp, TAU, type Sculpt, noise } from "./mesh";
import { cap, above, line, radial, ribbon, spline } from "./weft";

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

// A central ridge following the skull. Rather than extrude cones out of a
// cap, let the roots rise almost vertically and comb the tips backwards.
export function mohawk(m: Sculpt) {
  m.part = "hair-mohawk";
  fringe(m, false);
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
    const drift = lerp(8, 72, reach) * (1 - 0.37 * t) * (1 - 0.45 * lane * lane) + rand() * 12;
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
  const rand = noise(1044);
  cap(m, "straight", 8, (a) => line(a) - 27, 0.2);
  for (let row = 0; row < 4; row++) {
    const count = [6, 12, 17, 17][row]!;
    for (let j = 0; j < count; j++) {
      const a = (TAU * (j + rand() * 0.5 + row * 0.19)) / count;
      const front = Math.cos(a);
      if (row === 3 && front > 0.06) continue;
      const level = lerp(31, line(a) - 42, [0.09, 0.36, 0.64, 0.84][row]!);
      const rise = lerp(66, 21, row / 3) * (rand() * 0.31 + 0.79);
      const swirl = rand() * 0.43 - 0.26;
      const up = unit(add(mul(radial(a), 0.51 + row * 0.23), [0.17, -0.44, 0.91 - row * 0.22]));
      const root = above(a, level, 0);
      const top = add(root, mul(up, rise));
      const wind: V = [rand() * 24 - 13, -9 - rand() * 15, 10 + rand() * 13];
      for (let k = 0; k < 10; k++) {
        const fine = k > 3;
        m.detail = fine;
        const w = rand() - 0.5;
        const u = a + w * 0.34;
        const v = level + rand() * 49 - 22;
        const curve = sweep(
          above(u, v, -8),
          add(above(u + swirl * 0.16, v - 28, rise * 0.31 + 7), [w * 9, 6, 6]),
          add(top, [w * 32, rand() * 23 - 11, rand() * 18]),
          add(
            top,
            add(mul(wind, rand() * 0.41 + 0.61), [w * 16, rand() * 15 - 8, rand() * 16 - 8]),
          ),
        );
        const thick = fine ? 0.14 + rand() * 0.38 : 3.1 + rand() * 7.1;
        ribbon(
          m,
          curve,
          unit(add(radial(u + 0.2), [0.27, 0.13, 0.42])),
          thick,
          "straight",
          rand(),
          j % 4 === 0 ? 0.78 : rand() * 0.15,
          0.57,
          mul(up, rise * 0.47),
          15,
        );
      }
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
      [-40 + x * 0.43, y * 0.89, roof - 23],
      [-44 + x * 0.6, y * 1.04 + 6, roof - 3],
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
}
