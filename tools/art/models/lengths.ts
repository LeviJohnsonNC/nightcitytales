import { add, mix, mul, sub, unit, type V } from "@/features/play/people/frames";
import { bell, lerp, clamp, smooth, noise, type Sculpt, type Vertex } from "./mesh";
import { above, cap, line, radial, ribbon, spline, uv, settle } from "./weft";

/** Inverted bob and long side part. Each side sweeps out from a real
 * parting, follows the cheek and turns inward at the cut line. */
export function lengths(m: Sculpt, long = false) {
  const rand = noise(long ? 3321 : 1331);
  m.part = long ? "hair-long" : "hair-bob";
  cap(m, "straight", long ? 4 : 7, (a) => line(a) - 19);
  for (const s of [1, -1] as const) {
    const curtain = (u: number, t: number, layer = 0): Vertex => {
      const front = 1 - smooth(0, 0.26, u);
      const a =
        s * lerp(lerp(0.49, 0.695, smooth(0.06, 0.26, t)) + (s > 0 ? 0 : 0.12), Math.PI, u) +
        s * (0.087 * Math.sin(6 * t - 1) * front + 0.052 * Math.sin(t * 4.42 + 2 * u) + 0.062 * t);
      const c = Math.cos(a),
        side = Math.sin(a);
      const tip = long
        ? lerp(s > 0 ? 1434 : 1412, 1344, smooth(0.2, 1, u))
        : lerp(s > 0 ? 1547 : 1569, 1609, smooth(0, 0.56, u)) + 7 * Math.sin(4 * u);
      const amount = lerp(0, 1, smooth(0, 0.42, t));
      const face = lerp(0, 1, smooth(0.33, 0.91, t));
      const roots = above(
        a,
        24 + Math.min(1, t / 0.45) ** 1.72 * 295,
        (long ? 15 : 10) + 5 * Math.sin(t * 5) + layer,
      );
      const ripple = Math.sin(36 * u + t * 3 + layer) * 0.89 + Math.sin(112 * u - t * 6) * 0.6;
      const h = lerp(1777, tip, t);
      const length = long ? 1 : 0;
      const drift = face * (1 - front) * length;
      const outer = lerp(90, 83, face) + Math.sin(face * Math.PI) * 6 + layer + ripple + 15 * drift;
      const edge = lerp(110, 82, face) + 5 * Math.sin(face * 4) + layer + ripple;
      const z = h + 3.8 * Math.sin(28 * u + layer * 6) * t ** 6 + 7 * bell(u - 0.08, 0.06) * t;
      let p = mix(
        roots,
        [
          side * (outer - front * 6 + length * 6 * Math.sin(t * 8)),
          edge * c - 8 - drift * 58 - (5 * layer) / 3,
          z,
        ],
        amount,
      );
      const bend = Math.sin(t * Math.PI);
      p = add(p, [-23 * (1 - amount), s * front * 8 * bend, 0]);
      if (long) {
        // Fall either side of the trapezius. Carry the leading locks
        // past the high collar, then let the heavier curtain rest aft.
        const fall = smooth(1646, 1461, z);
        const sideLock = 1 - smooth(0.11, 0.49, u);
        p = add(p, [
          s * side * (19 + 14 * sideLock) * fall,
          -lerp(27, 166, sideLock ** 2) * fall,
          0,
        ]);
      }
      return {
        p,
        joint: settle(p),
        uv: uv(
          "straight",
          0.036 + u * 0.88 + 0.036 * bend,
          0.024 + t * 0.935,
          0.14 + 0.51 * bell(u - 0.15, 0.055) + 0.72 * bell(u - 0.76, 0.046),
          t,
        ),
        occlusion: 0.79 - 0.23 * front + 0.12 * face,
        flex: [10, side * 3 * t, -25 * drift, -(long ? 86 : 37) * face],
      };
    };
    m.patch("strand", 62, 38, (u, t) => curtain(u, t), false, s < 0);
    const wisps = long ? 54 : 44;
    for (let i = 0; i < wisps; i++) {
      const fine = i >= 24;
      m.detail = fine;
      const u = ((i % 24) + rand()) / 24;
      const offset = rand() * 0.1 - 0.055,
        length = rand() - 0.4;
      const angle = s * lerp(0.67, 3.12, u);
      const path = (t: number): V => {
        const wave = Math.sin(4.9 * t + 33 * u);
        const p = curtain(clamp(u + offset * t + 0.017 * wave), t, fine ? 7 : 3).p;
        return add(p, [s * (wave * 1.3 + 1) * t, 2 * t, -(length * 22 + 2) * t ** 3]);
      };
      const w = (fine ? 0.24 : 4.5) + rand() * (fine ? 0.45 : 6.4);
      ribbon(
        m,
        path,
        radial(angle),
        (t) => w * (0.012 + smooth(0, 0.14, t) * (1 - smooth(0.76 + length * 0.21, 1, t))),
        "straight",
        rand(),
        i % 7 === 0 ? 0.97 : rand() * 0.21,
        0.48,
        [0, long ? -25 : 0, long ? -86 : -37],
        18,
      );
    }
    // Separate tapering locks continue over the collar, clear of the
    // curtain. Let the heavy side of the part fall lower than the other.
    if (long) {
      for (let i = 0; i < 33; i++) {
        const fine = i >= 12;
        m.detail = fine;
        const u = ((i % 12) + rand()) / 12;
        const length = (s > 0 ? 1386 : 1423) + 34 * rand();
        const x = s * (65 + 27 * u);
        const guide = spline(
          [s * (64 + 12 * u), 54 - 21 * u, 1718],
          [s * (79 + 12 * u), 42 - 12 * u, 1673],
          [s * (78 + 14 * u), 53 - 19 * u, 1613],
          [s * (89 + 18 * u), 76 - 20 * u, 1556],
          [s * (91 + 24 * u), 102 - 13 * u, (length + 1548) / 2],
          [x + 14 * s, 121 + 10 * rand(), length],
        );
        ribbon(
          m,
          guide,
          [s * 0.65, 1, -0.034],
          fine ? 0.2 + rand() * 0.33 : 3 + rand() * 6,
          "straight",
          rand(),
          i % 6 === 0 ? 0.64 : 0.07,
          0.56,
          [s * 4, 7, -72],
          21,
        );
      }
    }
    m.detail = false;
  }
  // Uneven fan from the off-centre part. The leading lock undercuts the
  // fringe. Separate tapered wisps catch the rim over the silhouette.
  for (const s of [1, -1]) {
    for (let i = 0; i < 48; i++) {
      const u = ((i % 19) + rand()) / 19;
      const fine = i >= 19;
      m.detail = fine;
      const slide = rand() * 15;
      const extent = lerp(1553, 1628, rand());
      const sweeps = s > 0;
      const guide = spline(
        [-24 + 3 * s, 48 - u * 60, 1775 + u * 16],
        [s * (sweeps ? 11 : 54), 93 - u * 38, 1775 + rand() * 9],
        [s * (sweeps ? 40 : 69), 106 - u * 38, (sweeps ? 1721 : 1751) + u * 27],
        [s * (sweeps ? 62 : 76), 86 - u * 51, (sweeps ? 1684 : 1728) + u * 29],
        [s * (sweeps ? 76 : 86), 64 - u * 46, 1665 + u * 24],
        [s * (69 + u * 15), 52 - u * 37 + slide, 1607 + u * 28],
        [s * (55 + u * 32), 42 - u * 32 + slide, extent],
      );
      const length = lerp(sweeps ? 0.52 : 0.63, 1, rand()) - 0.12 * u;
      const w = fine ? 0.22 + 0.49 * rand() : 7 + rand() * 11;
      ribbon(
        m,
        (t) => guide(t * length),
        (t) => unit([s * t * 0.96, 1, 0.87 * (1 - t)]),
        w,
        "straight",
        rand(),
        i % 6 === 0 ? 0.95 : 0.07 + rand() * 0.14,
        0.39,
        [0, 0, -20 * length],
        19,
      );
    }
  }
  // A swept fringe breaks the outline over the brow. Layer individual
  // fibres from the part into the temple, with a little dye on the tips.
  for (let i = 0; i < 56; i++) {
    const fine = i >= 19,
      u = rand(),
      shift = (rand() - 0.5) * 7;
    m.detail = fine;
    const guide = spline(
      [-37 + shift, 54, 1767],
      [-30 + shift, 84, 1750 + u * 26],
      [-4 + shift, 106 + shift, 1715 + u * 31],
      [28 + shift, 106 - u * 3, 1693 + u * 27],
      [52, 92 + shift, 1677 + u * 27],
      [71, 73 + shift, 1657 + u * 15],
      [76, 56, 1613],
    );
    const last = lerp(0.67, 0.997, rand());
    ribbon(
      m,
      (t) => guide(t * last),
      (t) => [t * 0.75, 1, 0.72 - t],
      fine ? 0.18 + rand() * 0.32 : 5.2 + u * 6.8,
      "straight",
      rand(),
      i % 6 === 0 ? 0.51 : 0.05,
      0.43,
      [1, 1, -8],
      17,
    );
  }
  m.detail = false;
}
