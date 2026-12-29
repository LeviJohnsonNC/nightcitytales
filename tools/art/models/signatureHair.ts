import { add, unit, type V } from "@/features/play/people/frames";
import { bell, lerp, smooth, TAU, noise, type Sculpt } from "./mesh";
import { above, cap, globe, line, ribbon, spline } from "./weft";
import { edge } from "./waves";

// The short growth and long locks share a boundary around the
// temples. Dip into the widow's peak and lift over each ear.
export function bunLine(a: number) {
  const c = Math.cos(a);
  return (
    194 +
    15 * bell(a + 0.061, 0.194) +
    76 * smooth(0.87, 0.14, c) +
    173 * smooth(0.12, -0.97, c) +
    3.2 * Math.sin(a * 9) +
    1.67 * Math.sin(15 * a)
  );
}

/** Pull each lock from the actual nape to the tie. Ponytails and
 * wrapped buns have different fasteners but the same line of tension. */
export function gather(
  m: Sculpt,
  knot: V,
  rand: () => number,
  style: "updo" | "bun" | "ponytail" = "updo",
) {
  const high = style === "bun";
  const hairline = (a: number) => {
    const c = Math.cos(a);
    if (high) return bunLine(a);
    const rear = lerp(315, 506, smooth(0.09, -0.98, c)) - 16 * bell(Math.abs(a) - 2.14, 0.35);
    return (
      lerp(line(a) - 10 - 13 * bell(a + 0.51, 0.22), rear, smooth(0.28, -0.29, c)) +
      3 * Math.sin(7 * a) +
      2 * Math.sin(19 * a)
    );
  };
  cap(m, "straight", 4.12, hairline, 0.31);
  edge(m, hairline, 492, Math.PI);
  const locks = high ? 69 : 88;
  for (let i = 0; i < locks * 2; i++) {
    const fine = i >= locks;
    m.detail = fine;
    const a = TAU * (((i % locks) + rand() * 0.72) / locks - 0.5);
    const s = Math.sin(a),
      c = Math.cos(a),
      back = smooth(0.5, -0.7, c);
    const row = hairline(a) - rand() * 10;
    // The two sides of the part are laid over the front separately.
    if (high && Math.abs(a) < 1.63) continue;
    const off = rand();
    // Sweep inward around the back, letting wisps cross the larger locks.
    const pull = high
      ? 0.33 * s + 0.047 * Math.sin(4 * a) + 0.076 * off
      : 0.37 * s + 0.115 * Math.sin(6 * a) + 0.041 * Math.cos(14 * a) + 0.17 * (off - 0.5);
    const path = spline(
      above(a, row + 2, high ? -4.1 : -2),
      above(a + 0.02 + pull * 0.077, row - 24, 0.96 + 2.93 * off),
      above(a + 0.065 + pull * 0.73, row * 0.74, 4.3 + off * 6),
      above(a + (high ? 0 : 0.16) + pull * 1.31, row * 0.41 + 22, (high ? 2.5 : 6.4) + off * 8.7),
      [s * (62 - 10 * back) + off * 6, 42 * c - 16 - 57 * back, 1777 + 24 * c + 6 * off],
      [s * 38 - 3, 26 * c - 49 - 25 * back, 1787 + 16 * c],
      add(knot, [s * 16, 13 * c, -9]),
    );
    ribbon(
      m,
      path,
      (t) => unit([s, c, 0.49 + 1.6 * t]),
      fine ? 0.13 + rand() * 0.41 : 1.96 + rand() * 3.86,
      "straight",
      rand(),
      style !== "updo" && i % 9 === 0 ? 0.79 : 0,
      0.41,
      [0, 0, 1],
      24,
    );
  }
  // Short regrowth around the swept temples and the gathered nape.
  // Vary the first point to soften the edge against the shaved skin.
  if (!m.room) {
    m.detail = true;
    for (let i = 0; i < 335; i++) {
      const a = TAU * ((i + rand()) / 335 - 0.5);
      const row = hairline(a) + rand() * (Math.abs(a) < 1.17 ? 6 : 14);
      const bend = 0.044 + 0.296 * rand() + 0.136 * Math.sin(4 * a);
      const sweep = spline(
        above(a, row, -0.4),
        above(a + bend * 0.13, row - 10, 1.01),
        above(a + bend * 0.52, row - 28, 3.6),
        above(a + bend * 0.82, row - 45, 4.88 + rand()),
        above(a + bend, row - 78, 6 + rand() * 1.4),
      );
      ribbon(
        m,
        sweep,
        unit([Math.sin(a), Math.cos(a), 0.14]),
        0.117 + 0.37 * rand(),
        "straight",
        rand(),
        0,
        0.42,
        [0, 0, 1],
        9,
      );
    }
  }
  m.detail = false;
}

/** Sterling's asymmetric wave sits over the gathered crown. */
export function updo(m: Sculpt) {
  m.part = "hair-bun";
  const rand = noise(713);
  const knot: V = [-7, -83, 1798];
  gather(m, knot, rand);
  for (let i = 0; i < 64; i++) {
    const fine = i >= 24;
    m.detail = fine;
    const u = ((i % 24) + rand()) / 24;
    const height = (fine ? 4 : 2) * rand();
    const wave = spline(
      [-42, 55 - 39 * u, 1739 + 12 * u],
      [-30, 82 - 46 * u, 1751 + 17 * u + height],
      [6, 95 - 41 * u, 1746 + 32 * u + height],
      [38, 88 - 38 * u, 1728 + 46 * u + height],
      [63, 65 - 36 * u, 1727 + 44 * u + height],
      [74 - 15 * u, 28 - 33 * u, 1740 + 35 * u + height],
      [56, -25 - 24 * u, 1761 + 20 * u],
      [7, -68, 1787],
    );
    ribbon(
      m,
      wave,
      (t) => unit([0.89 * Math.sin(t * Math.PI), 1 - t * 1.43, 0.43 + u]),
      fine ? 0.104 + rand() * 0.39 : 2.25 + rand() * 1.98,
      "wave",
      rand(),
      0,
      0.52,
      [1, 1, -1],
      27,
    );
  }
  m.detail = false;
  globe(m, knot, [46, 47, 39], "straight", 0, rand(), 33, 22);
  for (let i = 0; i < 72; i++) {
    const fine = i >= 32;
    m.detail = fine;
    const a = (TAU * (i + 0.71 * rand())) / 32;
    const radius = 48 + rand() * 4.6 + (fine ? 4.6 * rand() : 0);
    const curve = (t: number): V => {
      const theta = a + t * 3.71 + 0.17 * Math.cos(4 * a + 6 * t);
      const r = radius * Math.sin(t * Math.PI) ** 0.78;
      return add(knot, [
        Math.cos(theta) * r,
        Math.sin(theta) * r + 2,
        41 * Math.cos(t * Math.PI) + 0.14 * r * Math.cos(theta),
      ]);
    };
    ribbon(
      m,
      curve,
      (t) => unit([Math.cos(a + t * 3.71), Math.sin(a + t * 3.71), 1.1 - 2.2 * t]),
      fine ? 0.16 + rand() * 0.37 : 4.2 + rand() * 2.94,
      "straight",
      rand(),
      0,
      0.79,
      [0, 0, 2],
      23,
    );
  }
  m.detail = false;
  // Lacquer sticks with a ferrule, a narrow bevel and a lit inlay.
  for (const s of [-1, 1]) {
    const end: V = [s * 66 - 7, -92, 1832 + 7 * s];
    const pin = (t: number) => add(end, [-s * 130 * t, 18 * t, -(78 + 6 * s) * t]);
    m.tube("frame", 10, 12, pin, (t) => lerp(2.3, 0.78, t));
    m.tube("brass", 10, 7, (t) => pin(0.013 + 0.19 * t), 2.48);
    for (const a of [0, 0.05, 0.168]) m.tube("nickel", 9, 3, (t) => pin(a + t * 0.016), 2.79);
    m.stud("brass", end, [4.2, 4.1, 5.7]);
    m.stud("glow", add(end, [0.54 * s, 3.45, 1.37]), [2, 1.4, 2.4]);
  }
  // One longer curl and one short, tucked wisp. The 3D spline bends
  // around the cheek. The loose end can trail a change of direction.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const fine = i > 4;
      m.detail = fine;
      const h = rand() - 0.5;
      const side = s > 0 ? 1 : 0.61;
      const width = 65 + h * (fine ? 8 : 3);
      const curl = spline(
        [s * 46, 67, 1743],
        [s * 58, 66 + h * 7, 1725],
        [s * width, 62 + h * 6, 1703],
        [s * (width + 2), 56 + 9 * h, 1683],
        [s * (width + 7), 46 + 4 * h, 1678 - 19 * side],
        [s * (width + 11), 38 + 4 * h, 1672 - 37 * side],
        [s * 75, 32 + 9 * h, 1666 - 55 * side],
      );
      const n = lerp(0.63, 0.994, rand());
      ribbon(
        m,
        (t) => curl(t * n),
        [s, 1, 0.1],
        fine ? 0.062 + rand() * 0.24 : 1.03 + rand() * 0.76,
        "straight",
        rand(),
        0,
        0.48,
        [-1, 2, -5],
        24,
      );
    }
  }
  m.detail = false;
}

/** Null. Fine, separated pink ends falling past the shaved temple. */
export function fringe(m: Sculpt) {
  m.part = "fringe";
  const rand = noise(8377);
  for (let i = 0; i < 64; i++) {
    const fine = i >= 12;
    m.detail = fine;
    const a = ((i % 12) + rand()) / 12;
    const h = rand() - 0.5;
    const path = spline(
      [-27, 58 - 32 * a, 1773],
      [-19, 86 - 31 * a, 1786 + 3 * h],
      [14, 99 - 26 * a, 1797 + 3 * h],
      [47, 90 - 20 * a, 1780 + 4 * h],
      [66, 72 - 21 * a, 1748 + 3 * h],
      [71 + 6 * h, 57 - 20 * a, 1710 + 13 * Math.sin(5 * a)],
      [73 + 3 * h, 39 - 11 * a, 1675 + 24 * a],
    );
    const n = 0.73 + rand() * 0.25;
    ribbon(
      m,
      (t) => path(t * n),
      (t) => unit([t, 1 - t, 1 - t * 1.45]),
      fine ? 0.07 + 0.24 * rand() : 1.34 + 1.51 * rand(),
      "straight",
      rand(),
      0.08,
      0.38,
      [2, -7, -15],
      28,
    );
  }
  m.detail = false;
}
