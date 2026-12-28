import { shoulderBraid } from "./pinned";
import { add, type V } from "@/features/play/people/frames";
import { type Sculpt, type Vertex, TAU, smooth, noise } from "./mesh";

// Ayu's sun hat has a soft, wind-bent edge. The inner radius sits below
// the braid and the outer edge lifts above her eyes in a downward view.
export function sunhat(m: Sculpt) {
  m.part = "sunhat";
  const rand = noise(741211);
  const brim = (a: number, t: number, lift = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const edge = smooth(0.61, 1, t);
    const wave = 6.4 * Math.sin(a * 4 + 0.91) + 4 * Math.cos(7 * a) + 2 * Math.sin(15 * a);
    const wear = wave * 0.34 + 1.54 * Math.sin(36 * a + 1.1) + 1.1 * Math.sin(57 * a);
    const x = 62 + 104 * t + wear * edge;
    const y = 84 + 92 * t + wear * edge;
    const z =
      1720 + 17 * c - t * (24 - 17 * c) + edge * (wave + 16 * s) + 2.81 * t * Math.sin(27 * t);
    return {
      p: [x * s, y * c - 6, z + lift],
      uv: [(a / TAU + 0.5) * 612, t * 108 + 89, 0, 0, 0],
      occlusion: 0.67 + 0.28 * smooth(0.2, 0.63, t),
    };
  };
  const crown = (a: number, t: number, lift = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const angle = t * Math.PI * 0.48;
    const cap = Math.sin(angle) ** 0.73;
    const r = cap * (91 + 3.4 * Math.cos(4 * a) * t * t + 2 * Math.sin(2 * a + t * 6) + lift);
    const z = 1809 - 101 * t * t + 16 * t * c + 8 * s * cap + 2.37 * Math.sin(37 * t) * cap;
    return {
      p: [r * s, (r + 21 * cap) * c - 8, z],
      uv: [(a / TAU + 0.5) * 559, t * 137, 0, 0, 0],
      occlusion: 1 - 0.26 * smooth(0.68, 0.95, t),
    };
  };
  m.ring("straw", 60, 33, crown);
  m.ring("straw", 123, 28, brim);
  m.ring("straw", 54, 11, (a, t) => {
    const d = 0.728 + 0.174 * t + 0.06 * Math.sin(a + 0.57);
    const v = crown(a, d, 5 + 1.8 * Math.sin(Math.PI * t));
    return { p: v.p, uv: [(a / TAU + 0.5) * 549, t * 26, 1, 0, 0] };
  });
  for (const [axis, span] of [
    [0.67, 2.01],
    [0.913, 1.37],
  ] as const) {
    m.tube("hatEdge", 6, 52, (t) => crown(t * TAU, axis + 0.017 * Math.sin(TAU * t), 4.57).p, span);
  }
  m.tube("brass", 6, 57, (t) => brim(t * TAU, 0.933, 2).p, 1.19);
  m.tube(
    "straw",
    7,
    112,
    (t) => brim(t * TAU, 1).p,
    2.74,
    (t, a) => ({ uv: [609 * t, 3 * a, 0, 0, 0] }),
  );
  for (const sign of [-1, 1]) {
    const c = crown(1.84 * sign, 0.84, 8).p;
    m.stud("brass", c, [4.51, 9.7, 9.7]);
    m.stud("ink", add(c, [sign * 4, 0, 0]), [3.48, 7.32, 7.32]);
    m.stud("hatEdge", add(c, [sign * 7, 0, 0]), [2.52, 4.63, 4.63]);
  }
  // A broken binding and a few bent lengths of straw interrupt the
  // silhouette. Their tips cast no extra board shadows.
  m.detail = true;
  for (let i = 0; i < 182; i++) {
    const a = ((i + rand()) / 182) * TAU;
    const span = 3 + rand() ** 2 * 16;
    const curve = rand() - 0.5;
    const r = 0.27 + rand() * 0.82;
    m.tube(
      "straw",
      3,
      4,
      (v): V => {
        const root = brim(a + 0.024 * curve * v, 0.967 + 0.037 * v).p;
        const end = span * v;
        return add(root, [end * Math.sin(a), end * Math.cos(a), -v * v * span * (0.31 + curve)]);
      },
      (v) => r * (1 - 0.91 * v),
      (v) => ({ uv: [a * 82, 24 * v, 0, 0, 0] }),
    );
  }
  m.detail = false;
  shoulderBraid(m, true);
}
