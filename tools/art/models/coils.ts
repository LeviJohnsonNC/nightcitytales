import { add, mix, mul, unit, type V } from "@/features/play/people/frames";
import { lerp, smooth, TAU, noise, type Sculpt } from "./mesh";
import { above, cap, radial, globe, spline, ribbon } from "./weft";
import { lock } from "./waves";

// Short curls have tight clusters at the crown, long curls tumble
// towards one shoulder. The mass and outline survive in the room,
// loose strands around the silhouette only appear up close.
export function coils(m: Sculpt, long: boolean) {
  m.part = long ? "hair-cascade" : "hair-coils";
  const rand = noise(long ? 14014 : 709);
  const edge = (a: number) =>
    lerp(201, 149, Math.abs(Math.sin(a))) + 42 * (1 - Math.cos(a)) + 8 * Math.sin(6 * a);
  cap(m, "coil", long ? 12 : 7, edge);
  const count = long ? 104 : 83;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + rand() * 0.12;
    const d = radial(a);
    const t = (i + rand()) / count;
    const y = 25 + t * (edge(a) - 18);
    const amount = (long ? 25 : 8) + 10 * rand() - 6 * t;
    const p = add(above(a, y, amount), [long ? 9 : 0, 1, -7 * t * t]);
    const r = (long ? 18 : 10) * (1.18 + rand() * 0.42 - 0.3 * t);
    if (i % 2 || i < 10)
      globe(m, p, [r * 0.93, r * 0.84, r * 0.96], "coil", rand() * 0.24, rand(), 10, 8);
    const h = 1 - smooth(0, 0.9, t);
    const dir = unit(add(d, [0, 0, 0.24 + h]));
    const q = add(p, mul(dir, r * 0.81));
    const k = 0.6 + rand() * 0.62;
    const axis: V = [Math.cos(a), -Math.sin(a), 0];
    const offset = rand() * TAU;
    function strand(u: number) {
      const b = offset + u * 11.6 * k + 0.37 * Math.sin(7 * u + offset);
      const shape = Math.cos(b) * r * 0.74 + 0.19 * r * Math.sin(2 * b);
      return add(
        q,
        add(mul(axis, shape), [
          0.32 * r * d[0] * Math.sin(b),
          0.32 * r * d[1] * Math.sin(b),
          r * (0.9 - 1.6 * u + 0.59 * Math.sin(b)),
        ]),
      );
    }
    lock(
      m,
      rand,
      strand,
      dir,
      r * 0.33,
      i % 6 == 0 ? 0.72 : 0.05,
      [0, 0, 3],
      m.room ? 17 : 23,
      true,
    );
  }
  // Ease the transition from short shaved hair to the upward-growing curls.
  for (let i = 0; i < 52; i++) {
    const a = (TAU * (i + rand())) / 52;
    const y = edge(a) + 29 * rand();
    const v = radial(a);
    const sweep = rand() * 0.14;
    const r = rand() * 5;
    const p = spline(
      above(a, y + 17, -1),
      above(a + sweep, y - 1, 3),
      above(a + 0.19, y - 12, 10 + r),
      above(a - 0.05, y - 43, 13 + r),
      above(a - 0.08, y - 49, 3),
    );
    ribbon(m, p, v, 3 + rand() * 3.8, "coil", rand(), 0.1, 0.68, [0, 0, 0], 11);
  }
  if (!long) return;
  // Natural movement below a high, angled undercut.
  for (let i = 0; i < 51; i++) {
    const u = (i + rand()) / 51;
    const a = lerp(0.39, 3.28, u);
    const c = Math.cos(a),
      s = Math.sin(a);
    const d = radial(a);
    const side: V = [c, -s, 0];
    const front = 1 - smooth(0.05, 0.33, u);
    const w = 9 + 9 * rand(),
      sweep = rand() * 12;
    const length = lerp(1569, 1637, front ** 3) + rand() * 95;
    const p = spline(
      above(a - 0.4, 56, 2),
      [s * 76, 61 * c, 1819 - sweep],
      [s * 98 + front * 27, 87 * c, 1792 - sweep],
      [s * 105 + front * 21, 115 * c - 4, 1751 - sweep],
      [s * 116 + front * 21, 101 * c - 10, lerp(1751, length, 0.46)],
      [s * 103 + front * 28, 95 * c - 9, length + 31],
      [s * 114 + front * 25, 90 * c - 20, length],
    );
    const phase = TAU * rand(),
      spins = rand() * 1.3 + 3;
    const path = (t: number) => {
      const b = phase + TAU * t * spins;
      const r = w * 0.68 * smooth(0, 0.3, t);
      return add(p(t), add(mul(side, r * Math.cos(b)), mul(d, r * Math.sin(b))));
    };
    lock(
      m,
      rand,
      path,
      (t) => mix([0, 0, 1], d, smooth(0.09, 0.41, t)),
      w,
      i % 7 === 1 ? 0.9 : rand() * 0.24,
      [2, 0, -22],
      m.room ? 30 : 41,
      true,
    );
    if (!m.room) {
      const spring = (t: number) => {
        const b = phase + t * TAU * (spins + 0.64);
        return add(path(t), add(mul(d, 12.6), [8 * Math.cos(b), 6 * Math.sin(b), 7 * Math.cos(b)]));
      };
      ribbon(m, spring, d, 0.7, "straight", rand(), 0.29, 0.47, [3, 0, -24], 39);
    }
  }
}
