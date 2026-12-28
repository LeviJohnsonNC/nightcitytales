import { TAU, bell, smooth, type Vertex, type Sculpt } from "./mesh";
// A loosely pulled crown with four darts, and a second layer turned up
// at the ears. Keep the knit scale continuous around the back seam.
export function beanie(m: Sculpt) {
  const edge = (a: number) => 1684 + 25 * Math.cos(a) - 5 * Math.sin(a) + 3 * Math.sin(3 * a - 0.5);
  const crown = (a: number, t: number): Vertex => {
    const angle = 1.67 * t;
    const pleat = bell(Math.sin(2 * a + 0.9), 0.19);
    const grain = 3.3 * Math.sin(8 * a + 1.6 * t) + 2.72 * Math.sin(11 * a + 4 * t);
    const roll = 4 * Math.cos(12 * t + 1.76 * Math.sin(3 * a - 0.4)) * smooth(0.1, 0.49, t);
    const d = Math.sin(angle);
    const g = 1 - smooth(0.18, 0.78, t);
    const r = d * (93 + grain * g + roll - 8 * pleat * g + 3.67 * bell(t - 0.61, 0.2));
    const z =
      edge(a) +
      (1808 - edge(a)) * Math.max(0, Math.cos(1.578 * t)) -
      5 * bell(t, 0.15) -
      4 * pleat * g * d +
      1.31 * d * grain * g +
      8 * smooth(0.56, 0.88, t);
    return {
      p: [Math.sin(a) * r - 6 * g, (r + 16 * d) * Math.cos(a) - 10 - 15 * g, z],
      uv: [(a / TAU) * 580 + 290, 156 * t, 0, 0, 0],
      occlusion: 0.99 - 0.42 * smooth(0.53, 0.732, t) - 0.16 * pleat * g,
    };
  };
  const cuff = (a: number, t: number, offset = 0): Vertex => {
    const z = edge(a) + t * (36 + 4.5 * Math.sin(a + 1.28) + 4 * Math.sin(3 * a + 1.1));
    const r =
      96 +
      3 * Math.sin(t * 3.14) +
      1.69 * Math.cos(13 * a + t) +
      1.12 * Math.cos(22 * a + 0.7 * t) -
      5 * bell(t, 0.076) -
      4 * bell(1 - t, 0.07) +
      offset;
    return {
      p: [Math.sin(a) * r, (r + 16) * Math.cos(a) - 10, z],
      uv: [(a / TAU) * 580 + 290, t * 42, 1, 0, 0],
      occlusion: 0.92 + 0.07 * Math.sin(Math.PI * t),
    };
  };
  m.patch("rib", 56, 26, (u, t) => crown((u - 0.5) * TAU, t));
  m.patch("rib", 84, 16, (u, t) => cuff((u - 0.5) * TAU, 1 - t));
  for (const t of [0.015, 0.989]) {
    m.tube(
      "rib",
      7,
      71,
      (u) => cuff(u * TAU, t, -1).p,
      3.21,
      (u, a) => ({ uv: [u * 580, 4 * a, 1, 0, 0] }),
    );
  }
  // Folded label clamped into the front right of the cuff.
  m.patch("pilot", 10, 9, (u, t) => ({
    p: cuff(0.73 + u * 0.224, 0.69 - 0.73 * t, 3.11).p,
    uv: [1274 + u * 32, 337 + t * 59],
  }));
  m.detail = true;
  for (const i of [0, 1, 2]) {
    m.tube(
      i === 1 ? "brass" : "nickel",
      4,
      8,
      (u) => cuff(0.786 + i * 0.053, 0.18 + u * 0.284, 4.31).p,
      1.43,
    );
  }
  m.detail = false;
}
