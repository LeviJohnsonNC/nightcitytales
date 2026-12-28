import { add, type V } from "@/features/play/people/frames";
import { type Sculpt, type Vertex, TAU, bell, lerp, smooth } from "./mesh";

export function racer(m: Sculpt) {
  // The tie comes through an opening in the same crown. Run the panels
  // along its arch and finish the bottom with a dark adjustable strap.
  const crown = (a: number, t: number, h = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const k = 1.628 * t;
    const d = Math.sin(k);
    const cloth =
      (Math.cos(6 * a + 1) * 1.35 + 1.7 * Math.sin(10 * a + 4 * t)) * bell(t - 0.51, 0.32);
    const pinch = 1.21 * Math.cos(27 * t + 0.83 * Math.sin(5 * a)) * bell(t - 0.74, 0.19);
    const back = smooth(-0.918, -1, c);
    const edge = 1689 + 23 * c + 4 * Math.sin(a * 2) + back * 31;
    const z =
      edge +
      (1801 - edge) * Math.cos(k) +
      3.9 * d * Math.sin(3 * a + 0.74) * smooth(0.98, 0.53, t) +
      Math.cos(k) * h;
    const r = d * (87 + 2.7 * t + h + cloth + pinch + 3 * bell(t - 0.537, 0.27));
    return {
      p: [s * r, (r + 18.84 * d) * c - 9 + 7.2 * bell(a, 0.66) * d * (1 - t), z],
      uv: [(a / TAU + 0.5) * 580, t * 152, 0, 0, 0],
      occlusion: 0.71 + 0.26 * smooth(1, 0.81, t) - 0.059 * Math.cos(6 * a) * d,
    };
  };
  m.patch("twill", 66, 29, (u, t) => crown((u - 0.5) * TAU, t));
  // Thin piping and the reinforced backing of the brim.
  m.tube("rubber", 7, 66, (u) => crown((u - 0.5) * TAU, 0.998, 0.56).p, 2.74);
  m.ring("pilot", 52, 5, (a, t) => {
    const [x, y, z] = crown(a, 1).p;
    return { p: [(1 - 0.27 * t) * x, (1 - 0.29 * t) * y, z + 4.12 * t], uv: [1274, 437] };
  });
  const arch = (u: number, t: number) => {
    const x = u * 2 - 1;
    return [x * 44, -109 + 6 * x * x, 1639 + 11 * t + 26 * x * x] as V;
  };
  m.patch("rubber", 14, 7, (u, t) => ({ p: arch(u, t) }));
  for (let i = 0; i < 7; i++) {
    m.stud("nickel", add(arch(0.2 + i * 0.099, 0.51), [0, -1, 0]), [2.3, 1.38, 2.18]);
  }
  // Curve the bill across the face. An inset seam follows the rolled
  // leather edge, with luminous side tabs instead of a floating tag.
  const bill = (u: number, t: number): Vertex => {
    const x = u * 2 - 1;
    const a = x * 1.18;
    const [r, b, z] = crown(a, 0.945).p;
    const s = Math.cos(1.557 * x);
    return {
      p: [
        r * (0.978 + 0.057 * t),
        b + t * (11 + 42 * s ** 0.83),
        z - 1.76 - t * (13 + 4 * s) - 7 * t * t * x * x,
      ],
      uv: [u * 193, 61 * t, 1, 0, 0],
    };
  };
  m.patch("felt", 36, 12, bill);
  m.tube("rubber", 7, 36, (u) => bill(u, 1).p, 3.19);
  for (const u of [0, 1]) m.tube("rubber", 6, 8, (t) => bill(u, t).p, 2.59);
  for (const s of [-1, 1]) {
    m.tube(
      "hatEdge",
      6,
      14,
      (u) => add(bill(0.5 + s * lerp(0.225, 0.464, u), 0.92).p, [0, 0, 1.56]),
      1.46,
    );
    m.tube(
      "led",
      5,
      9,
      (u) => add(bill(0.5 + s * lerp(0.368, 0.464, u), 0.91).p, [0, 0, 2.73]),
      0.88,
    );
  }
  for (let i = 0; i < 6; i++) {
    const angle = (TAU * (i + 0.5)) / 6;
    m.tube(
      "pilot",
      5,
      26,
      (u) => crown(angle, u * 0.996, 0.73).p,
      1.59,
      () => ({ uv: [1244, 442] }),
    );
    if (i === 1 || i === 4)
      for (const t of [0.371, 0.51]) {
        const p = crown(angle - 0.28, t, 2).p,
          s = Math.sign(p[0]);
        m.stud("brass", p, [4.19, 5.4, 4.68]);
        m.stud("ink", add(p, [s * 2.4, 1, 1.43]), [3.27, 3.34, 3.47]);
      }
  }
  m.stud("frame", [0, -9, 1800], [8, 8, 4]);
  // A pair of folded ears and a slash pick out Coyote in silhouette.
  const patch = (x: number, t: number, r: number) => crown(x * 0.341, 0.52 + 0.349 * t, r).p;
  m.patch("pilot", 18, 10, (u, t) => ({
    p: patch((2 * u - 1) * (1 - 0.075 * Math.cos(t * 6.28)), t, 4),
    uv: [1236 + 61 * u, 463 + t * 94],
  }));
  for (const s of [-1, 1]) {
    m.tube("hatEdge", 6, 12, (u) => patch((2 * u - 1) * 0.94, s < 0 ? 0 : 1, 4.55), 1.27);
    m.tube("hatEdge", 6, 9, (u) => patch(s * (1 - 0.075 * Math.cos(u * 6.28)), u, 4.49), 1.27);
    m.tube(
      "hatEdge",
      7,
      12,
      (u) => patch(s * (0.78 - 0.42 * u), 0.177 + 0.471 * u, 8),
      (u) => 3.71 - 1.7 * u,
    );
    m.tube(
      "nickel",
      6,
      9,
      (u) => patch(s * (0.55 - 0.49 * u), 0.43 + 0.437 * u, 8.6),
      (u) => 2.9 - 1.4 * u,
    );
    m.tube("led", 5, 6, (u) => patch(s * (0.34 - 0.175 * u), 0.442 + 0.075 * u, 8.95), 1.18);
  }
  m.detail = true;
  for (let i = 0; i < 35; i++) {
    m.tube(
      "brass",
      3,
      4,
      (u) => add(bill(0.04 + (0.92 * (i + 0.56 * u)) / 35, 0.82).p, [0, 0, 0.91]),
      0.58,
    );
  }
  m.detail = false;
}
