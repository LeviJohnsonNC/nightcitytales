import { add, mix, mul, unit, type V } from "@/features/play/people/frames";
import { bell, lerp, smooth, TAU, noise, type Sculpt } from "./mesh";
import { above, cap, line, radial, ribbon, spline } from "./weft";

type Curve = (t: number) => V;
// A lock with a second small wisp breaking away from the outer bend.
// Keep the weight on the main piece so it still reads on a phone.
export function lock(
  m: Sculpt,
  rand: () => number,
  path: Curve,
  out: V | Curve,
  width: number,
  accent: number,
  growth: V = [0, 0, 0],
  n = 14,
  coil = false,
) {
  const seed = rand();
  ribbon(m, path, out, width, coil ? "coil" : "wave", seed, accent, 0.7, growth, n);
  if (m.room) return;
  const phase = seed * TAU;
  for (const size of [0.49, 0.22]) {
    const d = seed * (size < 0.3 ? 8 : 3);
    const f = (t: number) => {
      const dir = typeof out === "function" ? out(t) : out;
      const a = phase + t * 8;
      const outer = Math.sin(t * Math.PI) ** 0.72 * (width * 0.64 + d);
      const offset: V = [2.9 * Math.cos(a), 3.6 * Math.sin(a), 1.86 * Math.sin(a + 2)];
      return add(path(t), add(mul(dir, outer), mul(offset, smooth(0, 0.45, t))));
    };
    ribbon(m, f, out, size, "straight", seed + 0.17, accent, 0.46, growth, n);
  }
}

// A few fine hairs down the hairline. These also temper the hard edge
// of the fade at the temple. Follow the surface instead of the camera.
export function edge(m: Sculpt, root: (a: number) => number, seed: number, reach = 1.58) {
  if (m.room) return;
  const rand = noise(seed);
  for (let i = 0; i < 103; i++) {
    const a = (rand() * 2 - 1) * reach;
    const span = rand() * 8.1;
    const d = rand() * 0.13 - 0.055;
    const f = spline(
      above(a, root(a) + 0.71 * span, -1.2),
      above(a + d * 0.24, root(a) + 0.4 * span, 1.29),
      above(a + d * 0.6, root(a) - 7, 3.8 + rand()),
      above(a + d, root(a) - 27, 5),
    );
    ribbon(m, f, radial(a), 0.086 + 0.19 * rand(), "straight", rand(), 0, 0.51, [0, 0, 0], 6);
  }
}

// Parted, loose, pushed off the brow. Outer strands fall down from the
// crown, then turn back around the ears. One shorter version is combed
// over a high forehead, the longer one hangs over one temple.
export function waves(m: Sculpt, kind: "tousled" | "swept" | "fall") {
  m.part = "hair-" + kind;
  const fall = kind === "fall",
    slick = kind === "swept";
  const rand = noise(fall ? 437 : slick ? 9153 : 1148);
  const root = (a: number) =>
    line(a) - (slick ? 46 : 7) + 5 * Math.cos(5 * a) - 15 * Math.sin(a * 2);

  cap(
    m,
    "wave",
    slick ? 5 : 8,
    fall
      ? (a) => lerp(root(a), 84 + 30 * (1 - Math.cos(a)), smooth(-0.2, 0.47, Math.sin(a)))
      : root,
    0.48,
  );
  if (!fall) edge(m, root, 112, 1.52);
  const side = fall ? -1 : 1;
  // Lower tiers tuck into the nape. Allow the ends to turn up.
  for (const s of [-1, 1]) {
    if (fall && s > 0) continue;
    const count = slick ? 16 : 23;
    for (let i = 0; i < count; i++) {
      const u = (i + rand()) / count,
        a = s * lerp(0.83, 3.21, u);
      const start = 44 + 59 * rand();
      const back = smooth(0.06, 0.59, u);
      const hang = (fall ? 56 : slick ? 9 : 41) + rand() * 39;
      const y = lerp(266, 444, back) + rand() * 76;
      const q = lerp(172, 301, back);
      const dir = radial(a);
      const h = rand() * 11;
      const tip = above(a + 0.31 * s, y, 6);
      const path = spline(
        above(a, start, -1),
        above(a - 0.09 * s, (q + start) * 0.5, 15 + h),
        above(a - 0.05 * s, q, slick ? 10 : 21 + h),
        above(a + 0.18 * s, lerp(q, y, 0.61), slick ? 11 : 15 + h * 0.45),
        add(tip, [s * (slick ? -5 : 9), -9 + back * 11, -0.31 * hang]),
        add(tip, [s * ((slick ? -9 : 10) + rand() * 12), -18 + back * 21, -0.33 * hang]),
        add(tip, [
          s * (slick ? -9 + rand() * 9 : 6 + rand() * 27),
          -16 + back * 27,
          -0.5 * hang + 11 * rand(),
        ]),
      );
      lock(
        m,
        rand,
        path,
        unit(add(dir, [0, 0, 0.28])),
        7.9 + rand() * 7,
        i % 8 === 1 ? 0.87 : 0.04,
        [s * 2, -2, -4],
      );
    }
  }

  const groups = slick ? 39 : 51;
  for (let i = 0; i < groups; i++) {
    // The part is offset and very different on its two sides.
    const long = i < Math.floor(groups * 0.7);
    if (fall && !long) continue;
    const u = long
      ? i / Math.floor(groups * 0.7)
      : (i - Math.floor(groups * 0.7)) / (groups - Math.floor(groups * 0.7));
    const free = 1 - u;
    const a = (long ? side : -side) * lerp(-0.27, 1.62, u);
    const b = long ? side : -side;
    const r = rand(),
      h = 4 + 8 * rand();
    const start = above(a, root(a) + r * 12, -1.8);
    const mid = above(a + 0.18 * b, lerp(93, 139, r), h + 9);
    const roll = bell(u - 0.16, 0.34);
    const finish = above(b * (1.59 + 1.45 * u), lerp(196, 375, u), 3);
    const p = spline(
      start,
      add(mid, [3 * b, slick ? -2 : 8, h * 0.7]),
      [
        b * lerp(1, 76, u) + 0.6 * h,
        lerp(47, -24, u),
        lerp(1780, 1740, u ** 1.6) + h + (slick ? 3 : 10) * roll,
      ],
      [b * lerp(14, 66, u) - h, lerp(6, -69, u), lerp(1796, 1711, u ** 1.45) + r * 10],
      [b * lerp(37, 55, u) + h, lerp(-45, -94, u), lerp(1777, 1698, u ** 1.16) + r * 13],
      mix(finish, [b * 44, -87, 1713], free ** 3),
    );
    const out = (t: number) =>
      unit([b * (u * 0.84 + 0.11), Math.cos(3.13 * t), Math.sin(3.13 * t) + 0.23]);
    lock(m, rand, p, out, 6.4 + rand() * 9.3, i % 9 === 0 ? 0.8 : r * 0.18, [0, -9, 1]);
  }
  if (slick) return;
  // Loose waves veer down the temple. Deliberately leave both eyes clear.
  for (const s of [-1, 1]) {
    if (fall && s !== side) continue;
    const wide = s === side;
    const count = wide ? 18 : 11;
    for (let i = 0; i < count; i++) {
      const u = (i + rand() * 0.9) / count;
      const a = s * lerp(-0.29, 0.92, u);
      const size = rand();
      const drop = (fall ? 67 : wide ? 23 : 19) + size * 31 + u * 29;
      const top = 1784 + size * 12 - 18 * u;
      const tip = 1747 - drop;
      const p = spline(
        above(a, 103 + 43 * rand(), -2),
        [s * (-9 + u * 30), 43 - 32 * u, top],
        [s * (6 + u * 48), 82 - 43 * u, top - 11],
        [s * (42 + u * 36), 96 - 55 * u, 1736 + 24 * size + 11 * u],
        [s * (57 + u * 26), 80 - 54 * u + size * 4, lerp(1744, tip, 0.68)],
        [s * (44 + u * 38), 86 - 58 * u - 11 * size, tip + 6 * size],
        [s * (51 + u * 39), 83 - 63 * u + 12 * size, tip + 12 - 21 * size],
      );
      const out = (t: number) =>
        unit([s * (0.33 + u * 0.71), 0.67, 0.77 * (1 - smooth(0.15, 0.53, t))]);
      lock(m, rand, p, out, 3.6 + size * 7.7, i % 6 === 1 ? 0.93 : 0.05, [3 * s, 2, -23], 19);
    }
  }
}
