import { add, mix, mul, sub, unit, type V } from "@/features/play/people/frames";
import { lerp, clamp, smooth, noise, type Sculpt, TAU } from "./mesh";
import { above, cap, line, radial, ribbon, spline, uv } from "./weft";

/** Raised plaits interlock around the spine. A wide and a fine metallic
 * cuff sit on the same curve, so the strand and crimp move together. */
function rope(
  m: Sculpt,
  curve: (t: number) => V,
  r: number,
  twists: number,
  phase: number,
  ends: boolean = false,
  streak = 0,
) {
  const last: V = [0, -9, ends ? -57 : 0];
  const grow = (t: number) => [10, ...mul(last, t * t)] as const;
  const radius = (t: number) =>
    r *
    (ends
      ? lerp(1, 0.42, t ** 2) * (1 - 0.94 * smooth(0.92, 1, t))
      : 0.08 + 0.92 * smooth(0, 0.128, t));
  const coils = (t: number, a: number) => Math.cos(TAU * twists * t + Math.sin(a * 2 + phase) * 2);
  const rad = (t: number) => radius(t) * (1 + 0.12 * Math.sin(t * TAU * twists + phase));
  const data = (t: number, a: number) => ({
    uv: uv(
      "braid",
      0.375 + 0.118 * Math.sin(a + phase + t * 8),
      0.05 + 0.9 * t,
      streak,
      ends ? t : 0.28,
    ),
    flex: grow(t),
    occlusion: 0.858 + 0.125 * coils(t, a),
  });
  m.tube("strand", 9, Math.round(3 * twists), curve, rad, data);
  if (!m.room) {
    // Short oblique knots catch the key on alternating sides.
    for (let i = 0; i < 2; i++) {
      const twist = (t: number) => {
        const direction = unit(sub(curve(clamp(t + 0.002)), curve(clamp(t - 0.002))));
        const side = unit([1, -direction[0] * direction[1], -direction[0] * direction[2]]);
        const a = t * twists * Math.PI + phase + i * Math.PI;
        return add(
          curve(t),
          add(mul(side, radius(t) * 0.77 * Math.sin(a)), [0, 0.65 * radius(t) * Math.cos(a), 0]),
        );
      };
      m.tube(
        "strand",
        4,
        Math.round(5 * twists),
        twist,
        (t) => radius(t) * 0.41,
        (t, a) => data(t, a + i),
      );
    }
  }
  if (!ends) return;
  for (const [at, span, finish] of [
    [0.806, 3.45, "brass"],
    [0.836, 1.38, "nickel"],
    [0.882, 1.45, "brass"],
  ] as const) {
    const arc = (t: number) => lerp(at - span / 315, at + span / 315, t);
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
export function braids(m: Sculpt) {
  m.part = "hair-braids";
  const rand = noise(87122);
  cap(m, "coil", 1.68, (a) => line(a) - 11, 0, "nap");
  // Radial feed-in rows with a low temple and raised crown.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8;
      const a = s * lerp(-0.04, 1.7, u);
      const b = lerp(95, 137, u);
      const top = 1782 - u ** 1.68 * 75;
      const root = above(a, line(a) + 3, -3);
      const mid = above(a, b, 8);
      const path = spline(
        root,
        above(a * 1.037, line(a) * 0.683, 6.3),
        mid,
        [s * 69 * Math.sin(u * 1.41), 18, top + 7],
        [s * (67 * Math.sin(u * 1.52)), -43, top + 1],
        [s * 35 * u, -86, 1764 - u * 24],
      );
      rope(m, path, lerp(6.8, 5.8, u), 11.5, rand() * TAU, false, i % 4 === 0 ? 0.23 : 0);
      if (!m.room) {
        for (let j = -3; j <= 3; j++) {
          const top = above(a + 0.023 * j, line(a) + 3 - 2 * j, -1.5);
          const start = above(a + 0.031 * j, line(a) - 18, 1.76);
          const curl = spline(top, start, add(path(0.1), [0.4 * j, 3, 1]), path(0.23));
          ribbon(
            m,
            curl,
            radial(a),
            0.23 + rand() * 0.6,
            "straight",
            rand(),
            0.09,
            0.54,
            [0, 0, 0],
            7,
          );
        }
      }
      if (i === 1 || i === 6) {
        m.tube(
          "brass",
          10,
          5,
          (t) => path(0.247 + 0.036 * t),
          (t) => 7.5 + Math.sin(t * Math.PI),
        );
        m.tube("nickel", 10, 4, (t) => path(0.29 + 0.009 * t), 7.86);
      }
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
      (t) => [0, -88 - k * 6 - t * 2.2, 1755 + k * 6 + t * 2.2],
      36,
    );
  for (let i = 0; i < 17; i++) {
    const a = ((i + 0.32) * TAU) / 17;
    const s = Math.sin(a);
    const x = 54 * s,
      r = rand();
    const z = 1788 + 34 * Math.cos(a);
    const end = 1368 + 147 * rand(),
      fan = i % 3 ? 1 : 1.18;
    const path = spline(
      [x * 0.49, -98, 1765 + Math.cos(a) * 24],
      [x, -118, z],
      [x * 1.15, -154 - 14 * r, 1756 + Math.cos(a) * 27],
      [x * 1.26, -171 - 27 * r, 1686 + 42 * r],
      [x * 1.48, -181 - 34 * Math.cos(a), 1553],
      [x * 1.58 * fan + 13 * Math.sin(a * 3), -183 - 23 * Math.cos(a), end],
    );
    rope(m, path, 7.8 + 2 * r, 18 + 4 * r, a, true, i % 4 === 2 ? 0.82 : 0.11);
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
      rope(m, path, i === 1 ? 4.2 : 5.9, 14, rand() * TAU, true, i ? 0.67 : 0.12);
    }
}
