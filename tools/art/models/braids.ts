import { add, cross, mul, sub, unit, type V } from "@/features/play/people/frames";
import { lerp, clamp, smooth, noise, type Sculpt, TAU } from "./mesh";
import { above, line, radial, spline, uv } from "./weft";

/** Raised plaits interlock around the spine. A wide and a fine metallic
 * cuff sit on the same curve, so the strand and crimp move together. */
export function rope(
  m: Sculpt,
  curve: (t: number) => V,
  r: number,
  twists: number,
  phase: number,
  ends: boolean = false,
  streak = 0,
  cuff: number | null = 0.806,
) {
  const last: V = [0, -9, ends ? -57 : 0];
  const grow = (t: number) => [10, ...mul(last, t * t)] as const;
  const radius = (t: number) =>
    r *
    (ends
      ? lerp(1, 0.42, t ** 2) * (1 - 0.94 * smooth(0.92, 1, t))
      : 0.08 + 0.92 * smooth(0, 0.128, t));
  if (m.room) {
    // At the apartment's normal zoom the entire braid is a few pixels wide.
    // Keep its outline, twists, metalwork and dyed tips on a single surface.
    m.tube(
      "strand",
      12,
      Math.round(3.4 * twists),
      curve,
      (t) => radius(t) * (1 + 0.074 * Math.sin(t * TAU * twists + phase)),
      (t, a) => ({
        uv: uv(
          "braid",
          0.375 + 0.117 * Math.sin(a + phase),
          0.05 + 0.9 * t,
          streak,
          ends ? t : 0.28,
        ),
        flex: grow(t),
        occlusion: 0.81 + 0.17 * Math.cos(TAU * twists * t + Math.sin(a * 2 + phase) * 2),
      }),
    );
  } else {
    // Three bundles cross over and under. In a cross section each follows
    // the same figure eight, a third of a cycle behind its neighbor. Carry
    // the frame along the curve so the weave doesn't flip over the crown.
    const rows = Math.ceil(twists * 5);
    let right: V = [1, 0, 0];
    const rings = Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows;
      const dir = unit(sub(curve(clamp(t + 0.001)), curve(clamp(t - 0.001))));
      const out = unit(cross(dir, right));
      right = cross(out, dir);
      return { centre: curve(t), right, out };
    });
    for (let k = 0; k < 3; k++) {
      const seed = phase + (k * TAU) / 3;
      const shift = 0.224 + 0.132 * k + 0.118 * Math.sin(phase * 1.43);
      m.ring("strand", 6, rows, (a, t) => {
        const { centre, right, out } = rings[Math.round(rows * t)]!;
        const theta = seed + (TAU * twists * t) / 3;
        const dx = 0.628 * Math.sin(theta),
          dy = 0.403 * Math.sin(2 * theta);
        const x = Math.cos(a),
          y = Math.sin(a);
        const w = radius(t);
        const p = add(centre, add(mul(right, w * (dx + 0.56 * x)), mul(out, w * (dy + 0.617 * y))));
        const outward = smooth(-0.23, 0.57, x * dx + y * dy);
        const level = ends ? 0.08 + t * 0.91 : 0.12 + t * 0.42;
        return {
          p,
          flex: grow(t),
          uv: uv(
            "straight",
            shift + 0.087 * Math.sin(a + seed) + 0.012 * Math.sin(theta * 2),
            0.045 + 0.87 * t,
            streak,
            level,
            1 - outward,
          ),
          occlusion: (0.52 + 0.48 * outward) * (0.9 + 0.065 * k),
        };
      });
    }
  }
  if (!ends || cuff === null) return;
  for (const [at, span, finish] of [
    [0.806, 3.45, "brass"],
    [0.836, 1.38, "nickel"],
    [0.882, 1.45, "brass"],
  ] as const) {
    const seat = at + (cuff - 0.806);
    const arc = (t: number) => lerp(seat - span / 315, seat + span / 315, t);
    m.tube(
      finish,
      10,
      4,
      (t) => curve(arc(t)),
      (t) => radius(arc(t)) * 1.22 + 0.91 * Math.sin(Math.PI * t),
      (t) => ({ flex: grow(arc(t)) }),
    );
  }
}
export function braids(m: Sculpt, swept = false) {
  m.part = "hair-braids";
  const rand = noise(87122);

  // Radial feed-in rows with a low temple and raised crown.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8;
      const a = s * lerp(-0.04, 1.7, u);
      const root = above(a, line(a) - 4, -1);
      const top = 1786 - u ** 1.95 * 51;
      const path = spline(
        root,
        above(a * 1.028, line(a) * 0.765, 4.8),
        above(a * 1.035, 92 + 122 * u * u, 6.1),
        [s * 67 * Math.sin(u * 1.39), 13 - 31 * u, top],
        [s * 66 * Math.sin(u * 1.43), -46 - 10 * u, top - 4],
        [s * 47 * u, -78 - 6 * u, 1770 - u * 31],
        [s * 26 * u, -96, 1760 - u * 20],
      );
      rope(
        m,
        path,
        lerp(6.52, 5.74, u),
        10.6 - 2.7 * u,
        rand() * TAU,
        false,
        i % 4 === 0 ? 0.23 : 0,
      );
      if (!m.room) {
        // Broken, swept-in edges at the temples. Each tuft fans out
        // below the first stitch and tapers back into the scalp.
        for (let j = -3; j <= 3; j++) {
          const start = a + j * 0.025;
          const depth = line(start) - 4 + rand() * 23;
          const bend = rand() * 0.082;
          const curl = spline(
            above(start - s * bend, depth, -1.6),
            above(start + s * bend, line(a) - 10, 1.28),
            add(path(0.095), [j * 0.66, 2.75 * Math.cos(a), 0.17 * j]),
            path(0.19),
          );
          const width = 0.12 + 0.63 * rand();
          const side = radial(a + Math.PI / 2);
          m.patch("strand", 1, 7, (u, t) => ({
            p: add(curl(t), mul(side, (u - 0.5) * width * 2 * Math.sin(t * Math.PI))),
            normal: radial(a),
            uv: uv("straight", 0.28 + 0.039 * j + u * 0.004, 0.52 + t * 0.276, 0, t * 0.23),
            occlusion: 0.41 + t * 0.34,
          }));
        }
      }
      if (i === 1 || i === 6) {
        m.tube(
          "brass",
          10,
          5,
          (t) => path(0.247 + 0.036 * t),
          (t) => 7.72 + 0.91 * Math.sin(t * Math.PI),
        );
        m.tube("nickel", 12, 4, (t) => path(0.29 + 0.009 * t), 7.94);
        if (!m.room) m.tube("frame", 12, 3, (t) => path(0.263 + 0.006 * t), 8.78);
      }
    }
    // Two flatter rows bring the shorter hair above each ear up
    // behind the visible band. Stay clear of the earrings.
    for (let k = 0; k < 2; k++) {
      const a = 1.54 + k * 0.18;
      const path = spline(
        above(s * a, 320 + 42 * k, -2),
        above(s * (a + 0.27), 289 + 22 * k, 4.4),
        above(s * (a + 0.54), 243 + 22 * k, 5.1),
        above(s * (a + 0.67), 201 + 16 * k, 5.6),
        above(s * (a + 0.88), 183 + 20 * k, 7.6),
        [s * (30 - 7 * k), -93 - 9 * k, 1740 - 9 * k],
        [s * (13 - 5 * k), -108, 1747 - 6 * k],
      );
      rope(m, path, 5.21 - k * 0.48, 7.86, s * (k + 1) * 0.91, false, 0.061);
    }
  }
  // A visible binding gathered behind the crown.
  m.tube(
    "frame",
    23,
    7,
    (t) => [0, -76 - 41 * t, 1741 + 38 * t],
    (t) => 38 - 4 * Math.sin(t * Math.PI),
  );
  for (const k of [0, 1, 2])
    m.tube(
      k === 1 ? "glow" : "brass",
      22,
      4,
      (t) => [0, -90 - k * 6 - t * 2.2, 1754 + k * 6 + t * 2.2],
      36.78,
    );
  for (let i = 0; i < 17; i++) {
    const a = ((i + 0.32) * TAU) / 17;
    const s = Math.sin(a);
    const x = 54 * s,
      r = rand();
    const z = 1788 + 34 * Math.cos(a);
    const end = 1368 + 147 * rand(),
      fan = i % 3 ? 1 : 1.18;
    // Let each braid clear the clasp, then take its own bend. Fit the
    // cuffs to individual lengths, so they travel with their own plait.
    if (swept) {
      const lateral = 11 * Math.cos(3 * a - 0.45);
      const swing = 13 * Math.sin(5 * a);
      const fall = 1397 + 55 * Math.sin(7 * a) + 22 * s + 49 * s * s;
      const curve = spline(
        [x * 0.46, -97, 1762 + 11 * Math.cos(a)],
        [x, -119 - r * 4, z + 9 * Math.cos(3 * a)],
        [x * 1.14 + 3, -158 - 12 * r, 1751 + 25 * Math.cos(a)],
        [x * 1.24 + lateral * 0.31, -183 - 24 * Math.cos(a), 1689 + swing],
        [x * 1.34 + lateral - 6, -201 - 31 * Math.cos(a) + 0.41 * swing, 1572 + 13 * s],
        [x * 1.46 * fan + lateral + 3, -195 - 28 * Math.cos(a) + swing, fall],
      );
      const cuff = i % 3 === 1 ? null : 0.593 + 0.244 * (0.5 + 0.5 * Math.sin(4 * a + i));
      rope(m, curve, 7.51 + 2.54 * r, 17 + 7 * r, a, true, i % 4 === 2 ? 0.69 : 0.084, cuff);
      continue;
    }
    const path = spline(
      [x * 0.49, -98, 1765 + Math.cos(a) * 24],
      [x, -118, z],
      [x * 1.15, -154 - 14 * r, 1756 + Math.cos(a) * 27],
      [x * 1.26 + 7 * Math.sin(5 * a), -174 - 27 * r, 1686 + 42 * r],
      [x * 1.48 + 12 * Math.cos(3 * a), -187 - 34 * Math.cos(a), 1545 + 28 * s],
      [x * 1.58 * fan + 13 * Math.sin(a * 3), -183 - 23 * Math.cos(a), end],
    );
    const cuff = i % 4 === 1 ? null : 0.721 + 0.136 * Math.sin(5 * a + 1.24);
    rope(m, path, 7.8 + 2 * r, 18 + 4 * r, a, true, i % 4 === 2 ? 0.82 : 0.11, cuff);
  }
  // Swept accents alongside the cheek fall in front of the collar.
  for (const s of [-1, 1])
    for (let i = 0; i < (s === -1 ? 2 : 1); i++) {
      const path = spline(
        above((0.97 + 0.24 * i) * s, 156, 8),
        [s * (72 + i * 9), 53 - 14 * i, 1709],
        [s * (76 + 10 * i), 53 - i * 14, 1658],
        [s * (76 + 13 * i), 69 - i * 15, 1601],
        [s * (82 + 20 * i), 91 - i * 12, 1544],
        [s * (69 + 34 * i), 115 - i * 13, (s > 0 ? 1524 : 1462) + i * 31],
      );
      rope(
        m,
        path,
        i === 1 ? 4.2 : 5.9,
        14,
        rand() * TAU,
        true,
        i ? 0.67 : 0.12,
        swept ? 0.685 + 0.067 * s - 0.11 * i : 0.73 + 0.091 * s - 0.084 * i,
      );
    }
  if (swept) return;
  // Low and gathered behind a brim or a helmet. Keep the same copper
  // cuffs and secondary pigment when the knot on the crown is hidden.
  m.part = "hat-braids";
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) / 4;
    const tuck = spline(
      [x * 37, -69, 1673],
      [x * 59, -114 + 32 * x * x, 1647 + 7 * Math.cos(i * 4)],
      [x * 70, -139 + 44 * x * x, 1602 + 9 * Math.sin(i)],
      [x * 80, -171 + 59 * x * x, 1528 + rand() * 28],
      [x * 91, -201 + 68 * x * x, 1428 + rand() * 63],
    );
    rope(
      m,
      tuck,
      7.41 + rand(),
      12.1 + rand(),
      i * 0.947,
      true,
      i % 4 === 1 ? 0.85 : 0.12,
      i % 4 === 0 ? null : 0.75 + 0.102 * Math.sin(i * 4.12),
    );
  }
}
