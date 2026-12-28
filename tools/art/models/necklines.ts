import { add, type V } from "@/features/play/people/frames";
import { bell, lerp, smooth, TAU, type Sculpt, type Vertex } from "./mesh";
import { fold, leather } from "./leather";

// The fabric rolls back inwards towards the neck. There is a real
// opening between this layer and the outside of an upturned collar.
export function sweater(m: Sculpt, top = 1559) {
  const neck = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const front = smooth(-0.4, 0.84, c);
    const d =
      9 * bell(t - 0.073, 0.09) -
      11 * bell(t, 0.056) +
      2.4 * bell(t - 0.44 - 0.053 * c, 0.09) -
      2.6 * bell(t - 0.52 - 0.056 * c, 0.05);
    const r = 64 + d + 23 * smooth(0.18, 1, t);
    const z = lerp(top - front * 10, 1458 - 18 * c, t) + 1.13 * Math.sin(a * 4 + t * 2);
    return {
      p: [s * r, c * (r + 4) - 14, z],
      uv: [(a + Math.PI) * 70, t * 103],
      occlusion: 0.96 - 0.27 * bell(t - 0.55, 0.11) - 0.28 * t - 0.31 * bell(t, 0.039),
    };
  };
  m.joint = "chest";
  m.ring("knit", 51, 21, (a, t) => neck(a, t));
  m.ring(
    "knit",
    42,
    4,
    (a, t) => {
      const line = neck(a, 0),
        p = line.p;
      return {
        ...line,
        p: [p[0] * (1 - 0.22 * t), p[1] * (1 - 0.22 * t), p[2] - 19 * t],
        occlusion: 0.58 - 0.37 * t,
      };
    },
    true,
  );
}
/** Bind the short neck of a tee to the same surface as the shoulder.
 * The outside falls lower on the chest. Its top lip rolls in towards
 * the skin so a turn will not expose a paper-thin edge. */
export function crewNeck(
  m: Sculpt,
  panel: (a: number, d: number, h: number) => Vertex,
  tank: boolean,
) {
  const edge = (a: number, t: number): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const front = Math.max(0, c) ** 3;
    const yoke = -18 + (tank ? 21 : 18) * front;
    const d = lerp(-29, yoke, t);
    const hem =
      1.74 * bell(t - 0.16, 0.115) - 1.6 * bell(t - 0.82, 0.06) + 1.06 * bell(t - 0.945, 0.052);
    const puff = hem + lerp(8, 3, t) + 1.8 * front;
    const { p } = panel(a, d, puff);
    const z = p[2] + 2.25 + 1.7 * s * s + (tank ? 1 : 9) * (1 - t) * (1 - 0.5 * front);
    return {
      p: [p[0], p[1] - 1.6 * (1 - t), z],
      uv: [(a + Math.PI) * 71, t * 25],
      occlusion: 0.89 + 0.049 * hem - 0.21 * bell(t, 0.08) - 0.075 * bell(t - 0.83, 0.072),
    };
  };
  m.joint = "chest";
  m.ring("knit", 58, 14, edge);
  m.ring(
    "knit",
    58,
    4,
    (a, t) => {
      const { p } = edge(a, 0);
      return {
        p: [p[0] * (1 - 0.47 * t), p[1] * (1 - 0.47 * t) - 5 * t, p[2] - 16 * t],
        uv: [(a + Math.PI) * 71, -22 * t],
        occlusion: 0.68 - 0.48 * t,
      };
    },
    true,
  );
  m.ring("lining", 58, 3, (a, t) => {
    const { p } = edge(a, 1);
    return {
      p: [p[0] * (1 - 0.08 * t), p[1] * (1 - 0.14 * t), p[2] - 4 * t],
      occlusion: 0.77 - 0.39 * t,
    };
  });
}
export function workCollar(m: Sculpt, vest: boolean) {
  sweater(m, vest ? 1552 : 1559);
  const outer = (u: number, t: number, d = 0): V => {
    const gap = vest ? lerp(0.81, 0.41, t) : lerp(0.55, 0.32, t);
    const a = lerp(gap, TAU - gap, u);
    const c = Math.cos(a),
      s = Math.sin(a);
    const front = smooth(-0.48, 0.93, c);
    const corner = 11 * bell(c - 0.64, 0.34);
    const r = lerp(vest ? 113 : 89, vest ? 107 : 104, t) + d + 2.1 * bell(t - 0.16, 0.19) + corner;
    const high = (vest ? 1570 : 1565) - front * 16 - 30 * front * Number(!vest);
    const low = 1458 - (vest ? 80 : 24) * front;
    return [s * r, c * (r * 0.92 + 7) - 18 + front * t * 31, lerp(high, low, t)];
  };
  fold(m, outer, 254, 112, vest ? 0.67 : 0.39, vest ? 0.63 : 0.05);
  for (const side of [0, 1]) {
    const u = side ? 0.971 : 0.029;
    const point = outer(u, 0.28, 4);
    m.stud("frame", point, [7.1, 5.41, 7.23]);
    m.stud(vest ? "nickel" : "brass", add(point, [0, 3.55, 0]), [5.14, 3.9, 5.14]);
    m.stud("ink", add(point, [0, 6.4, 0]), [2.8, 1.45, 2.8]);
  }
}
export function streetCollar(m: Sculpt) {
  sweater(m);
  // The zip backs onto a padded band with separate retainers. Leave
  // space between the two sides even on the broadest head.
  const outer = (u: number, t: number, d = 0): V => {
    const gap = lerp(0.585, 0.379, t) - 0.04 * smooth(0, 0.24, t);
    const a = lerp(gap, TAU - gap, u);
    const c = Math.cos(a),
      s = Math.sin(a);
    const front = smooth(-0.39, 0.97, c);
    const rim = 3.1 * bell(t - 0.043, 0.049) - 5.46 * bell(t, 0.038);
    const fold = 5.8 * bell(t - 0.49, 0.11) - 3.7 * bell(t - 0.453, 0.046);
    const r = lerp(113, 99, t) + rim + fold + d;
    const height = lerp(1588 - 24 * front, 1469 - 20 * front, t);
    return [
      s * r,
      c * (r * 0.94 + 6) - 17 + t * front * 17,
      height + 3 * Math.sin(3 * a - 0.59) * t,
    ];
  };
  fold(m, outer, 286, 117, 0.64, 0);
  for (const side of [-1, 1]) {
    const at = (u: number, v: number, d = 0) => outer(side === 1 ? u : 1 - u, v, d);
    // Rim light in a recessed channel continues around a rounded corner.
    const trace = (t: number, d: number) =>
      at(0.024 + 0.012 * (1 - t) ** 2, lerp(0.088, 0.461, t), d);
    m.tube("ink", 7, 11, (t) => trace(t, 1.3), 5.15);
    m.tube("frame", 6, 11, (t) => trace(t, 2.92), 4.42);
    m.tube("glow", 8, 12, (t) => trace(t, 5.32), 2.15);
    const shield = (u: number, t: number, h = 0) =>
      at(0.006 + u * 0.094, lerp(0.426, 0.94, t), 6 + h);
    m.patch(
      "welt",
      13,
      9,
      (u, t) => ({
        p: shield(u, t, 3.31 * bell(u - 0.47, 0.41)),
        uv: leather(side * (73 + u * 51), 47 * t, 0.18, 0.09, 1),
      }),
      false,
      side < 0,
    );
    m.tube("rubber", 6, 12, (t) => shield(t, 0), 3.46);
    m.tube(
      "welt",
      6,
      14,
      (t) => shield(t, 0.078, 2.18),
      1.86,
      (t) => ({
        uv: leather(side * (73 + 51 * t), 20, 0.75, 0.45, 0.77),
      }),
    );
    m.tube("ink", 6, 6, (t) => shield(0.58, 0.31 + t * 0.48, 3.9), 9.46);
    m.tube("nickel", 8, 6, (t) => shield(0.58, 0.32 + t * 0.395, 4.88), 8.31);
    m.tube("frame", 6, 7, (t) => shield(0.58, 0.38 + t * 0.284, 10.75), 4.12);
    m.detail = true;
    m.stud("brass", add(shield(0.2, 0.26, 4), [0, 2, 0]), [2.52, 2.74, 2.48], {}, 8);
    m.detail = false;
  }
  for (const t of [0.401, 0.463]) {
    m.tube(
      "welt",
      6,
      56,
      (u) => outer(u, t, 1.7),
      1.79,
      (u) => ({
        uv: leather((u - 0.5) * 282, 58, 0.39, 0.06, 0.96),
      }),
    );
  }
}
