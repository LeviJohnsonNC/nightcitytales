import { add, unit, type V } from "@/features/play/people/frames";
import { lerp, noise, smooth, type Sculpt } from "./mesh";
import { above, cap, radial, spline } from "./weft";
import { lock, edge as babyHair } from "./waves";

/** A clipped temple with a deep side part. The forelocks swing forward,
 * the middle layer follows the cheek and the rest falls behind the coat.
 * The entire set can part on either side, without a second download. */
export function sidepart(m: Sculpt, long: boolean) {
  m.part = long ? "hair-sidefall" : "hair-sidecut";
  const rand = noise(long ? 35809 : 3874);
  const edge = (a: number) => {
    const back = smooth(0.46, -0.96, Math.cos(a));
    const side = smooth(-0.63, 0.31, Math.sin(a));
    return (
      lerp(86, 212, side) +
      back * lerp(142, 327, side) +
      12 * Math.cos(3 * a) +
      7 * Math.sin(11 * a)
    );
  };
  cap(m, "wave", 8, edge, 0.68);
  babyHair(m, edge, 7399);
  // Break the part over the top of the skull. On the shaved side
  // taper it into narrow strands swept tightly towards the back.
  for (let i = 0; i < 39; i++) {
    const u = (i + rand()) / 39;
    const a = -lerp(0.22, 3.09, u);
    const y = edge(a);
    const c = Math.cos(a);
    const w = 3 + rand() * 5.3;
    const path = spline(
      above(a, y + 16 * rand(), -2),
      above(a - 0.18, y - 12, 5 + rand() * 3),
      above(a - 0.06, lerp(y, 31, 0.59), 13 + rand() * 4),
      [lerp(-14, -23, u), 46 * c - 9, 1786 - u * 14],
      [20, 39 * c - 24, 1778 - u * 21],
    );
    lock(
      m,
      rand,
      path,
      (t) => unit([-(1 - t), c, 1 + t]),
      w,
      i % 11 === 0 ? 0.88 : 0.04,
      [0, 0, 2],
      13,
    );
  }
  // Use the bulk of the hair for the silhouette, then shed a few locks
  // in front at the temple. The long cut leaves room for a high collar.
  const count = long ? 68 : 77;
  for (let i = 0; i < count; i++) {
    const u = (i + rand() * 0.91) / count;
    const a = lerp(0.72, 3.29, u);
    const d = radial(a);
    const h = rand();
    const band = rand();
    const sway = Math.sin(u * 24 - 0.6);
    const ext = (long ? 12 : 13) * h + (long ? 4 : 7) * sway;
    const start: V = [-42 + 15 * band, lerp(46, -63, u), 1759 + 15 * h - 27 * u];
    const high = lerp(1790, 1762, u) + ext - 5 * Math.cos(5 * u);
    const x = d[0] * (87 + ext);
    const y = d[1] * (100 + ext) + 2 - 14 * u;
    const side = 1 - smooth(0, 0.51, u);
    const z = (long ? 1607 : 1666) + rand() * (long ? 38 : 39) - 34 * u;
    const knots: V[] = [
      start,
      [-17, lerp(53, -71, u), high - 15],
      [23 * side + 7, lerp(61, -79, u), high],
      [d[0] * (62 + 9 * h), d[1] * (84 + 8 * h) - 4, lerp(1768, 1729, u) + 8 * h],
      [x, y, 1712 - 31 * u + ext * 0.57],
      [x + 9 * sway, y + 5 * h, (long ? 1666 : 1698) - 36 * u + ext * 0.45],
      [x + 10 * side, y - 6 * h, z],
    ];
    if (long) {
      const front = u < 0.102 ? 1 : 0;
      const tip = lerp(1469, 1387, 1 - side) - band * 87;
      const guideY = lerp(-141 + 12 * side, 122, front) + h * 7;
      const pull = lerp(-153 + 13 * side, 138, front);
      // The hair hugs the back. Curve over the shoulder instead of
      // continuing the slope of the brim straight into open space.
      knots[6] = [x + 8 * side, y + 0.19 * (guideY - y) - 7 * h, z];
      knots.push(
        [x + 8 * side, lerp(y, guideY, 0.74), 1569],
        [x + 8 * d[0] + 11 * sway, guideY, 1510],
        [x + 10 * d[0] + 7 * sway, pull, lerp(1510, tip, 0.54)],
        [x - 8 * d[0] - 19 * side, pull + 9 * sway, tip],
      );
    } else {
      const flick = sway * 8;
      const b = a + (rand() - 0.18) * 0.56;
      const amp = 91 + 11 * h;
      const height = z - 11 - 20 * band;
      knots[4] = [x, y, lerp(1733, 1692, u) + 8 * sway];
      knots[5] = [x + flick, y - 7, lerp(knots[4]![2], height, 0.48)];
      knots[6] = [
        amp * Math.sin(b) + 0.52 * flick,
        1.08 * amp * Math.cos(b) - 14,
        height + 8 * band,
      ];
      knots.push(
        [Math.sin(b + 0.08) * amp + flick, amp * Math.cos(b + 0.09) - 14, height - 4 * band],
        [Math.sin(b + 0.24) * amp + 9 * h, amp * Math.cos(b + 0.24) - 17, height + 9 + flick],
      );
    }
    const path = spline(...knots);
    const out = (t: number) =>
      unit(add(d, [0, 0.19 * side, 0.27 + 1.44 * (1 - smooth(0.001, 0.59, t))]));
    const streak = i % 8 === 1 ? 0.86 : rand() * 0.19;
    lock(
      m,
      rand,
      path,
      out,
      (long ? 5.4 : 2.6) + (long ? 6.9 : 4.4) * band,
      streak,
      [side * 2, long ? -12 : 2, long ? -51 : -21],
      long ? 30 : 21,
    );
  }
  // Front locks sweep diagonally back across the eyebrow. Keep the
  // nose and mouth free and one eye completely clear even on a turn.
  for (let i = 0; i < 42; i++) {
    const u = (i + rand() * 0.73) / 42;
    const h = rand(),
      flip = Math.cos(u * 26);
    const z = long ? 1617 + 63 * h : 1634 + 52 * h;
    const knots: V[] = [
      [-43 - 6 * u, 53 - 61 * u, 1746 + 16 * h],
      [-29 - 7 * u, 82 - 38 * u, 1765 + 18 * h + 16 * u],
      [6 + 22 * u, 101 - 17 * u + 4 * flip, 1741 + 36 * u + 9 * h],
      [21 + 38 * u, 109 - 19 * u + 8 * flip, 1696 + 34 * u + 19 * h],
      [42 + 36 * u, 104 - 44 * u, 1661 + 29 * u + 21 * h],
      [55 + 34 * u, 88 - 54 * u, z + 9 * flip],
      [49 + 52 * u, 103 - 72 * u, z + 6 * h - 23],
    ];
    const p = spline(...knots);
    const n =
      i % 7 === 0 ? (long ? 1 : 0.82) : lerp(long ? 0.54 : 0.39, long ? 0.96 : 0.77, rand());
    const accent = i % 11 === 0 ? 0.87 : 0.07;
    const out = (t: number) => unit([t * 0.76, 1, 1.22 * (1 - smooth(0, 0.5, t))]);
    const width = (long ? 2.4 : 1.2) + (long ? 6.8 : 4.8) * u + 2 * h;
    const stray = (long ? 8 : 11) * flip;
    lock(
      m,
      rand,
      (t) => add(p(n * t), [stray * t * t, h * 9 * t * t, flip * 7 * t]),
      out,
      width,
      accent,
      [3, 6, -18],
      19,
    );
  }
}
