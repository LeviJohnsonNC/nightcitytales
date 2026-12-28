import { add, mix, unit, type V } from "@/features/play/people/frames";
import { lerp, smooth, noise, type Sculpt, TAU } from "./mesh";
import { above, cap, line, radial, globe, spline, uv, ribbon } from "./weft";
import { edge, lock } from "./waves";

// Pulled back into a loose knot or one shoulder braid. Both share the
// gathering at the back of the skull to keep the two tiers small.
export function pinned(m: Sculpt) {
  m.part = "hair-pinned";
  const rand = noise(4429);
  const roots = (a: number) => line(a) + 9 * Math.cos(3 * a) - 20 - 5 * Math.sin(6 * a);
  cap(m, "wave", 6, roots, 0.23);
  edge(m, roots, 62983);
  const tie: V = [0, -101, 1693];
  for (let i = 0; i < 57; i++) {
    const a = (TAU * (i + rand())) / 57,
      c = Math.cos(a),
      x = Math.sin(a);
    const over = rand() * 13;
    const n = lerp(84, 472, (1 - c) * 0.5);
    const p = spline(
      above(a, roots(a) + 7 * rand(), -3),
      above(a, lerp(n, roots(a), 0.63), over + 6),
      above(a + 0.18, n, over + 9),
      [x * (81 + over * 0.52), -38 + 22 * c, 1694 + 92 * c + over],
      [x * 68, -81, 1694 + 79 * c],
      [x * 45, -109, 1696 + 46 * c],
      tie,
    );
    const facing = (t: number) => unit([x, Math.cos(t * Math.PI) * 0.51 - Math.pow(t, 2), c]);
    lock(m, rand, p, facing, 7 + rand() * 7, i % 8 === 1 ? 0.81 : 0.06);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const short = i > 2;
      const rise = rand() * 19;
      const at = s * (0.67 + 0.08 * i);
      const end = (short ? 1657 : 1606) + rand() * 51;
      const path = spline(
        above(at, 137, 2),
        above(at * 0.86, 184, 8 + rise),
        [s * (64 + rand() * 9), 43 + rise, 1721 + rise],
        [s * (71 + rand() * 7), 34, 1680 + rise],
        [s * (59 + rand() * 11), 39 + rise, lerp(end, 1670, 0.48)],
        [s * (66 + rand() * 10), 27 + rise, end],
      );
      ribbon(
        m,
        path,
        radial(at),
        short ? 0.52 + rand() : 1 + rand() * 2.5,
        "wave",
        rand(),
        0.18,
        0.42,
        [0, 0, -11],
        19,
      );
    }
  }
  m.part = "knot";
  globe(m, [0, -117, 1696], [46, 41, 51], "wave", 0.11, 0.22, 24, 18);
  for (let i = 0; i < 24; i++) {
    const phase = (i * TAU) / 24;
    const r = 36 + 12 * rand();
    const p = (t: number): V => {
      const a = phase + 3.28 * t;
      return [Math.sin(a) * r, -111 - 34 * Math.sin(Math.PI * t), 1694 + Math.cos(a) * r * 1.09];
    };
    lock(m, rand, p, [0, -1, 0], 6 + rand() * 8, i % 4 === 0 ? 0.67 : 0.03);
  }
  // Lacquer pins run crosswise, very few pixels against the temple.
  for (const s of [-1, 1]) {
    const tip: V = [s * 57, -115, 1744];
    m.tube("brass", 7, 6, (t) => mix([-s * 11, -116, 1675], tip, t), 1.61);
    m.stud("nickel", tip, [4, 4, 5]);
  }
  shoulderBraid(m);
}
export function shoulderBraid(m: Sculpt, low = false) {
  m.part = low ? "plait-low" : "plait";
  if (low) {
    // The edge tucked into the sweatband is smooth. Loose locks fall
    // forward of each ear and separate again at the cheek.
    const random = noise(48323);
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const a = i / 8,
          depth = 61 - a * 51 + 4 * s;
        const z = 1651 - 23 * Math.sin(a * 4.8) - random() * 19 + 8 * s;
        const curl = i % 3 === 0 ? 1 : -1;
        const lift = 12 + random() * 8 - 5 * s;
        const curve = spline(
          [s * (15 + a * 49), depth - 3, 1749],
          [s * (31 + a * 43), depth + 1, 1721 + lift - a * 16],
          [s * (53 + a * 26), depth + 8, 1706 + lift * 0.69 - a * 27],
          [s * (64 + a * 18), depth + 3 + curl * 4, 1680 + lift * 0.51 - a * 22],
          [s * (61 + a * 18) - 3, depth + curl * 5, lerp(z, 1680 - a * 22, 0.49)],
          [s * (65 + a * 15 + curl * 5), depth - 16, z],
        );
        ribbon(
          m,
          curve,
          radial(s * (0.36 + 0.99 * a)),
          i % 2 ? 0.56 + random() : 2.8 + random() * 3,
          "wave",
          random(),
          i === 4 ? 0.19 : 0.08,
          0.64,
          [0, 0, -9],
          18,
        );
      }
  }
  // A garden hat leaves the knot at the nape and a work shirt gives
  // less support than the turned-up collar of a motorcycle jacket.
  const path = low
    ? spline(
        [0, -71, 1654],
        [33, -91, 1639],
        [64, -75, 1609],
        [76, -33, 1580],
        [101, 9, 1542],
        [106, 51, 1511],
        [94, 99, 1479],
        [87, 137, 1427],
        [86, 156, 1381],
        [83, 160, 1326],
        [92, 154, 1271],
      )
    : spline(
        [0, -102, 1693],
        [33, -113, 1669],
        [71, -87, 1624],
        [89, -39, 1593],
        [119, 13, 1573],
        [127, 74, 1546],
        [111, 102, 1516],
        [106, 126, 1470],
        [102, 156, 1416],
        [96, 169, 1360],
        [87, 170, 1304],
      );
  const radius = (t: number) => lerp(low ? 18 : 22, 10, t) * (0.92 + 0.08 * Math.cos(t * TAU * 19));
  const bind = (t: number) => ({ joint: ["head", "chest", smooth(0.04, 0.47, t)] as const });
  for (let i = 0; i < 3; i++) {
    const phase = (i * TAU) / 3;
    const strand = (t: number) => {
      const r = radius(t) * smooth(1, 0.9, t);
      const a = phase + t * TAU * 5;
      const x = r * Math.sin(a);
      const y = r * 0.61 * Math.sin(2 * a);
      const twist = smooth(0.18, 0.65, t);
      return add(path(t), [lerp(y, x, twist), lerp(x, y, twist), x * (1 - twist) * 0.67]);
    };
    m.tube(
      "strand",
      10,
      113,
      strand,
      (t) => radius(t) * 0.74 * (1 - 0.91 * smooth(0.9, 1, t)),
      (t, a) => ({
        ...bind(t),
        uv: uv("wave", 0.35 + 0.32 * Math.cos(a), t, i === 1 ? 0.17 : 0.02, t),
        occlusion: 0.81 + 0.14 * Math.cos(a + phase + t * TAU * 5),
      }),
    );
  }
  for (const [v, length, finish] of [
    [0.884, 0.024, "brass"],
    [0.91, 0.011, "nickel"],
  ] as const) {
    const at = (t: number) => v + length * t;
    m.tube(
      finish,
      18,
      5,
      (t) => path(at(t)),
      (t) => 19 + 1.6 * Math.sin(Math.PI * t),
      (t) => bind(at(t)),
    );
  }
}
