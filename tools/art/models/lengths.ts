import { add, mix, mul, sub, unit, type V } from "@/features/play/people/frames";
import { bell, lerp, clamp, smooth, noise, type Sculpt, type Vertex } from "./mesh";
import { edge as hairline } from "./waves";
import { above, cap, line, radial, ribbon, spline, uv, settle } from "./weft";

/** Inverted bob and long side part. Each side sweeps out from a real
 * parting, follows the cheek and turns inward at the cut line. */
export function lengths(m: Sculpt, long = false) {
  const rand = noise(long ? 3321 : 1331);
  m.part = long ? "hair-long" : "hair-bob";
  const hairEdge = (a: number) => line(a) - 19 - 29 * bell(a + 0.34, 0.68) + 8 * Math.sin(3.7 * a);
  cap(m, "straight", long ? 3 : 5, hairEdge);
  hairline(m, hairEdge, long ? 179 : 622, 1.31);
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
      const drift = smooth(0.22, 0.91, t) * (1 - front) * length;
      const outer = lerp(90, 83, face) + Math.sin(face * Math.PI) * 6 + layer + ripple + 15 * drift;
      const edge = lerp(110, 82, face) + 5 * Math.sin(face * 4) + layer + ripple;
      const z = h + 5.2 * Math.sin(28 * u + layer * 6) * t ** 6 + 8 * bell(u - 0.08, 0.06) * t;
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
        const fall = smooth(1710, 1438, z);
        const sideLock = 1 - smooth(0.005, 0.68, u);
        // The outside sections land together on the shoulder. Their
        // centres take slightly different arcs around the collar.
        const wave = Math.sin(18 * u + 9 * t + s) + 0.61 * Math.sin(37 * u - 6 * t);
        p = add(p, [
          side * (25 + 20 * sideLock + 9 * wave) * fall,
          -lerp(30, 157, sideLock ** 1.7) * fall + 7 * wave * fall,
          4 * wave * t * t,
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
    // Thin the solid underlayer above the tips. Separate guides can then
    // leave negative space at the ends instead of terminating on one line.
    m.patch(
      "strand",
      62,
      38,
      (u, t) => {
        const tip = long ? 0.114 : 0.13;
        const lift = tip + 0.022 * Math.sin(76 * u + 3 * s) + 0.015 * Math.cos(119 * u);
        const layer = curtain(u, t * (1 - lift * smooth(0.53, 1, t)));
        return {
          ...layer,
          occlusion: (layer.occlusion ?? 1) * (0.67 + 0.19 * Math.cos(u * 33 + t * 3.7) ** 2),
        };
      },
      false,
      s < 0,
    );
    for (let i = 0; i < (long ? 69 : 52); i++) {
      const fine = i >= (long ? 37 : 28);
      m.detail = fine;
      const count = long ? 37 : 28;
      const u = ((i % count) + rand()) / count;
      const phase = rand() * 6.28;
      const offset = (rand() - 0.5) * 0.105;
      const delta = (rand() - 0.48) * (long ? 66 : 30);
      const lift = rand() * (fine ? 9 : 7) + (fine ? 6 : 3.6);
      const pitch = rand() * 0.91 + 0.68;
      const out = (t: number) => radial(s * lerp(0.67, 3.12, u + offset * t));
      const path = (t: number): V => {
        const wave = Math.sin(t * (long ? 12 : 7.3) * pitch + phase);
        const channel = clamp(u + t * offset + t * wave * (fine ? 0.031 : 0.014));
        const base = curtain(channel, t, 0);
        const bend = (0.73 + wave * 0.39) * smooth(0, 0.23, t);
        const flick = smooth(0.72, 1, t) * (long ? 6.3 : 4.4);
        const taper = long ? Math.sin(11 * u) : 0.9;
        return add(add(base.p, mul(out(t), lift * bend)), [
          s * (wave * (long ? 5.8 : 3.7) * t + flick * (wave - taper)),
          (5 * wave + 5 * Math.sin(phase)) * t * t + flick * Math.sin(phase + 8 * t),
          delta * t ** 3 + 1.93 * wave,
        ]);
      };
      const w = (long ? 3.4 : 3.85) + rand() * 4.9;
      const radius = (t: number) =>
        w * (0.018 + smooth(0, 0.19, t) * (1 - smooth(0.49 + 0.16 * pitch, 1, t)));
      ribbon(
        m,
        path,
        out,
        fine ? 0.22 + rand() * 0.5 : radius,
        "straight",
        rand(),
        i % 7 === 0 ? 0.97 : rand() * 0.21,
        0.56,
        [0, long ? -25 : 0, long ? -86 : -37],
        long ? 29 : 23,
        "strand",
        { combed: i % 3 === 1 },
      );
      // The last few centimetres split away from each guide. Keep the
      // fork in the same length setting and the same head/chest blend.
      if (!fine) {
        const split = noise((s + 3) * 3123 + i + (long ? 330 : 0));
        for (let j = 0; j < 3; j++) {
          m.detail = j > 0;
          const spread = (split() - 0.5) * (long ? 14 : 10);
          const start = 0.59 + split() * 0.17;
          const end = split() * (long ? 19 : 11);
          const offset = split() * 8 - 2;
          ribbon(
            m,
            (t) => {
              const v = start + (1 - start) * t;
              const side =
                smooth(0, 0.34, t) * (spread * (0.38 + 0.93 * t) + 3.6 * Math.sin(5.8 * t + phase));
              const layer = add(
                path(v),
                mul(out(v), smooth(0, 0.26, t) * (offset + 1.8 * Math.sin(4 * t))),
              );
              return add(layer, [
                s * side,
                -side * 0.53 + 3.4 * t * t * Math.cos(6 * t + phase),
                -end * t,
              ]);
            },
            (t) => out(start + (1 - start) * t),
            j === 0 ? 0.89 + 1.13 * split() : 0.16 + 0.25 * split(),
            "straight",
            split(),
            i % 7 === 0 ? 0.97 : 0.04,
            0.36,
            [0, long ? -25 : 0, long ? -86 : -37],
            long ? 14 : 11,
            "strand",
            { start },
          );
        }
      }
    }
    // Lift fine groups out of the parting and let them twist over the
    // temple. A second layer trails the outline, clear of the collar.
    if (!m.room) {
      m.detail = true;
      const loose = noise(s === 1 ? 6295 : 1103);
      for (let i = 0; i < 57; i++) {
        const u = ((i % 31) + loose()) / 31;
        const phase = loose() * Math.PI * 2;
        const height = loose();
        const k = u * 0.49 + 0.006;
        const finish = (long ? 0.51 : 0.62) + (long ? 0.29 : 0.34) * height;
        const start: V = [-26 + 12 * s, 46 - u * 92, 1763 + 9 * Math.sin(Math.PI * u)];
        const peak: V = [26 * s, 65 - u * 115, 1784 + 10 * height];
        const outer: V = [s * 68, 65 - u * 112, 1748 + 27 * height];
        const side: V = [s * (90 + 7 * height), 46 - u * 104, 1696 + 18 * height];
        const curve = spline(
          start,
          peak,
          outer,
          side,
          add(curtain(k, long ? 0.398 : 0.584).p, [s * (7 + height * 4), 5, 0]),
          add(curtain(k, finish).p, [s * 7, 4, 0]),
        );
        ribbon(
          m,
          (t) =>
            add(curve(t), [
              3 * Math.sin(t * 13 + phase),
              5 * Math.cos(11 * t + phase),
              2 * Math.sin(18 * t + phase),
            ]),
          (t) => unit([s * t, 0.46 - u * 0.7, 1 - t]),
          i < 23 ? 0.97 + loose() * 2.85 : 0.16 + 0.43 * loose(),
          "straight",
          loose(),
          i % 8 === 0 ? 0.71 : 0.08,
          0.38,
          [s * 3, 0, long ? -34 : -12],
          23,
        );
      }
      m.detail = false;
    }
    // Separate tapering locks continue over the collar, clear of the
    // curtain. Let the heavy side of the part fall lower than the other.
    if (long) {
      // Start several distinct sections just above the ear. Only a
      // fraction clear the collar. Shorter pieces trail into the back.
      for (let i = 0; i < 46; i++) {
        const fine = i >= 17;
        m.detail = fine;
        const u = ((i % 17) + rand()) / 17;
        const length = (s > 0 ? 1354 : 1391) + 121 * rand() + 18 * Math.sin(8 * u);
        const phase = rand() * 6.28;
        const leak = rand() - 0.5;
        const width = s * (70 + 31 * u);
        const guide = spline(
          [s * (61 + 12 * u), 58 - 20 * u, 1712],
          [s * (74 + 14 * u), 49 - 11 * u, 1660],
          [s * (81 + 18 * u), 51 - 16 * u, 1615],
          [s * (84 + 24 * u), 78 - 26 * u, 1551 + u * 16],
          [s * (80 + 40 * u), 105 - 11 * u + 13 * leak, (length + 1548) / 2],
          [width + 17 * s * leak, 124 + 21 * leak, length],
        );
        const fly = (t: number) =>
          add(guide(t), [
            (s * 4.5 + 3.3 * leak) * Math.sin(t * 11.6 + phase) * t,
            3.8 * Math.cos(13 * t + phase) * t,
            3.5 * Math.cos(t * 6) * u,
          ]);
        ribbon(
          m,
          fly,
          [s * 0.65, 1, -0.034],
          fine ? 0.24 + rand() * 0.45 : 3.1 + rand() * 5.6,
          "straight",
          rand(),
          i % 6 === 0 ? 0.64 : 0.07,
          0.54,
          [s * 4, 7, -72],
          24,
          "strand",
          { drop: [1660, 1370] },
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
      const slide = rand() * 17;
      const flick = (rand() - 0.5) * 14;
      const extent = 1607 + u * 28 - lerp(37, long ? 93 : 58, rand());
      const sweeps = s > 0;
      const guide = spline(
        [-24 + 4 * s + flick * 0.48, 61 - u * 89, 1769 + u * 14],
        [s * (sweeps ? 8 : 54), 93 - u * 39 + flick * 0.61, 1765 + rand() * 20],
        [s * (sweeps ? 40 : 69), 106 - u * 38 + flick * 0.51, (sweeps ? 1721 : 1751) + u * 27],
        [s * (sweeps ? 62 : 76), 86 - u * 51 + flick * 0.75, (sweeps ? 1684 : 1728) + u * 29],
        [s * (sweeps ? 76 : 86), 64 - u * 46 + flick, 1665 + u * 24],
        [s * (77 + u * 12), 53 - u * 37 + slide, 1607 + u * 28],
        [s * (72 + u * 17 + flick * 0.51), 47 - u * 36 + slide, extent],
      );
      const length = lerp(sweeps ? 0.6 : 0.71, 1, rand()) - 0.062 * u;
      const w = fine ? 0.22 + 0.49 * rand() : 3.86 + rand() * 7.41;
      ribbon(
        m,
        (t) => guide(t * length),
        (t) => unit([s * t * 0.96, 1, 0.87 * (1 - t)]),
        w,
        "straight",
        rand(),
        i % 6 === 0 ? 0.95 : 0.07 + rand() * 0.14,
        0.5,
        [0, 0, -18 * length],
        24,
      );
    }
  }
  // Grow the brow hairs out of the temple before they turn away into
  // the fringe. The darker undercut remains visible along the parting.
  const rootRandom = noise(7225);
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 38; i++) {
      const fine = i >= 12;
      m.detail = fine;
      const u = ((i % 12) + rootRandom()) / 12;
      const a = -0.365 + side * (0.015 + u * (side === 1 ? 0.79 : 0.53));
      const row = hairEdge(a) - 11 + rootRandom() * (fine ? 23 : 8);
      const roll = 1.4 + rootRandom() * 4.3;
      const tilt = rootRandom() - 0.5;
      const under = above(a, row, -2.4);
      const peak = above(a + side * 0.095, row - 34, roll);
      const sweep = spline(
        under,
        above(a + side * 0.028, row - 13, 1.82),
        peak,
        [peak[0] + side * 14, peak[1] + 8, peak[2] + 5 + tilt * 6],
        [peak[0] + side * 28, peak[1] + 16, peak[2] - 6 - u * 12],
        side === 1
          ? [46 + 18 * u, 93 + tilt * 7, 1691 + tilt * 32]
          : [-72 - 9 * u, 57 - 8 * u, 1712 + tilt * 54],
      );
      ribbon(
        m,
        sweep,
        (t) => unit([side * 0.32 * t, 1, 0.47 * (1 - t)]),
        fine ? 0.13 + 0.41 * rootRandom() : 1.38 + 2.67 * rootRandom(),
        "straight",
        rootRandom(),
        0.066,
        0.29,
        [0, 0, -3],
        14,
      );
    }
  }
  m.detail = false;
  // A swept fringe breaks the outline over the brow. Layer individual
  // fibres from the part into the temple, with a little dye on the tips.
  for (let i = 0; i < 56; i++) {
    const fine = i >= 19,
      u = rand(),
      shift = (rand() - 0.5) * 7;
    m.detail = fine;
    const guide = spline(
      [-37 + shift, 49, 1758 + u * 7],
      [-28 + shift, 87 + shift, 1748 + u * 32],
      [-4 + shift * 1.34, 104 + shift * 1.36, 1719 + u * 44],
      [28 + shift, 106 - u * 3, 1693 + u * 27],
      [52, 92 + shift, 1677 + u * 27],
      [71, 73 + shift, 1657 + u * 15],
      [76, 56, 1613],
    );
    const last = lerp(0.69, 0.994, rand());
    ribbon(
      m,
      (t) => guide(t * last),
      (t) => [t * 0.75, 1, 0.72 - t],
      fine ? 0.18 + rand() * 0.32 : 3.7 + u * 5.42,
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
