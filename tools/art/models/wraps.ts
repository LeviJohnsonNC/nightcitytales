import { add, type V } from "@/features/play/people/frames";
import { bell, TAU, lerp, smooth, type Vertex, type Sculpt } from "./mesh";

type Wrap = "bandana" | "scrubcap" | "headscarf";

// A gathered silk bandana, a pleated scrub cap and a longer draped scarf.
// Fold around the head before tying rather than hanging a straight strip
// behind it. The knot stays on the skull while the free ends have weight.
export function headWrap(m: Sculpt, id: Wrap) {
  const medical = id === "scrubcap",
    long = id === "headscarf";
  const edge = (a: number) => 1683 + 24 * Math.cos(a) + 5 * Math.sin(2 * a + 0.53);
  const crown = (a: number, t: number): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a),
      theta = 1.594 * t;
    const d = Math.sin(theta);
    const folds =
      1.5 * Math.cos(9 * a + t * 2) +
      2.21 * Math.sin(14 * a - 4 * t) +
      3.87 * Math.cos(5 * a + 4 * t);
    const draw = bell(t - 0.656, 0.24);
    const gathered = (medical ? 9.65 : 3.41) * draw * (1 - 0.23 * c);
    const r = d * (88.62 + gathered + folds * (medical ? 0.86 : 0.61) * draw);
    const z = lerp(edge(a), medical ? 1806 : 1799, Math.cos(theta)) + d * folds * 0.65;
    return {
      p: [s * r, (r + (17 + 9 * bell(a, 0.71)) * d) * c - 10 - (medical ? 12 : 4) * (1 - t), z],
      uv: [(a / TAU + 0.5) * 624, t * 164, 0.11, 0, 0],
      occlusion: 0.93 - 0.28 * smooth(0.625, 0.851, t),
    };
  };
  const fold = (a: number, t: number, h = 0): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const u = t + 0.11 * Math.sin(3 * a - 0.4) + 0.051 * Math.sin(7 * a + 0.56);
    const g = medical ? 0.67 : 1;
    const crease = g * (2.48 * Math.cos(10 * u + 5 * a) + 1.37 * Math.sin(18 * u - 2 * a));
    const r = 92.4 + h + crease + 2.12 * Math.sin(3.14 * t) + 1.4 * Math.sin(8 * a - 5 * t);
    const z =
      edge(a) - 3 + t * ((medical ? 27 : 34) + 5 * Math.cos(3 * a) - 1.23 * Math.sin(5 * a));
    return {
      p: [r * s, (r + 19.89) * c - 10, z],
      uv: [(a / TAU + 0.5) * 598, 42 * t, 0.11, 0, 0],
      occlusion: 0.88 + crease * 0.041,
    };
  };
  m.patch("twill", 58, 23, (u, t) => crown((u - 0.5) * TAU, t));
  m.patch("twill", 76, 16, (u, t) => fold((u - 0.5) * TAU, 1 - t));
  m.ring("pilot", 48, 4, (a, t) => {
    const [x, y, z] = fold(a, 0).p;
    return { p: [x * (1 - 0.34 * t), y * (1 - 0.28 * t), z + 6 * t], uv: [1227, 416] };
  });
  for (const t of [0.021, 0.979]) {
    m.tube(
      "twill",
      7,
      67,
      (u) => fold((u - 0.5) * TAU, t).p,
      2.13,
      (u, a) => ({ uv: [598 * u, 2 * a, 0.61, 0, 0] }),
    );
  }
  if (medical) {
    // Two status bars in the triage clip frame the face under harsh light.
    for (const s of [-1, 1]) {
      const mount = (u: number, t: number, h: number) =>
        fold(s * (0.68 + 0.44 * u), 0.234 + 0.476 * t, h).p;
      m.patch(
        "pilot",
        11,
        6,
        (u, t) => ({ p: mount(u, t, 2.15), uv: [1228 + u * 54, 428 + 34 * t] }),
        false,
        s === 1,
      );
      for (const h of [0.32, 0.69]) {
        m.tube(
          h > 0.5 ? "led" : "hatEdge",
          5,
          11,
          (u) => mount(0.11 + 0.78 * u, h, 3.61),
          h > 0.5 ? 1.61 : 1.06,
        );
      }
    }
  } else if (!long) {
    // A broken signal printed in the folds of Diesel's head wrap.
    const stroke = (u: number, t: number) => fold(u, 0.12 + 0.76 * t, 1.39).p;
    for (const s of [-1, 1]) {
      for (const offset of [0, 0.18, 0.36]) {
        m.tube(
          "hatEdge",
          6,
          13,
          (u) => stroke(s * (0.538 + offset + 0.128 * u), 0.03 + 0.91 * u),
          1.96,
        );
      }
      m.tube("hatEdge", 5, 23, (u) => stroke(s * (1.14 + 1.21 * u), 0.184), 1.03);
      m.tube("hatEdge", 5, 11, (u) => stroke(s * (0.19 + 0.263 * u), 0.525), 1.22);
      m.tube("nickel", 5, 10, (u) => stroke(s * 0.173 * u, 0.097 + 0.77 * u), 1.56);
      m.tube("brass", 5, 8, (u) => stroke(s * 0.169 * u, 0.634 + 0.27 * u), 1.09);
    }
    m.tube("hatEdge", 6, 8, (u) => stroke(0, 0.84 - 0.39 * u), 1.74);
  }
  knot(m, medical, long);
  if (long) {
    m.patch("twill", 47, 26, (u, t) => {
      const a = lerp(1.19 - 0.28 * t, TAU - 1.19 + 0.28 * t, u);
      const pleat = 6 * Math.cos(13 * a + 5 * t) + 3 * Math.sin(a * 21 - t * 4);
      const r = 93 + 37 * t + pleat;
      return {
        p: [Math.sin(a) * r, Math.cos(a) * (r + 28) - 18, 1706 - 225 * t + 12 * Math.cos(4 * a)],
        uv: [u * 463, t * 237, 0.17, 0, 0],
        flex: [10, 3 * t, -3 * t, 11 * t],
      };
    });
  }
}

function knot(m: Sculpt, medical: boolean, long: boolean) {
  const base: V = [-19, -119, 1677];
  const scale = medical ? 0.65 : 1;
  m.ring("twill", 24, 13, (a, t) => {
    const b = (t - 0.5) * Math.PI;
    const r = Math.cos(b) * scale * (18 + 2 * Math.sin(a * 5 - 2 * t));
    return {
      p: add(base, [
        Math.sin(b) * 26 * scale,
        Math.cos(a) * r - 7,
        Math.sin(a) * r + 7 * Math.sin(b),
      ]),
      uv: [51 * t, 21 * a, 0.16, 0, 0],
    };
  });
  m.ring("twill", 21, 9, (a, t) => {
    const r = (19 + 1.7 * Math.sin(10 * t) + 2.44 * Math.cos(a * 4)) * scale;
    return {
      p: add(base, [
        (t - 0.5) * 24 * scale + 7 * Math.cos(a),
        Math.sin(a) * r - 7,
        Math.cos(a) * r,
      ]),
      uv: [21 * a, t * 24, 0.27, 0, 0],
    };
  });
  if (long) return;
  for (const sign of [-1, 1]) {
    const left = sign === -1;
    const tail = (u: number, t: number): Vertex => {
      const down = medical ? 54 : left ? 112 : 83;
      const length = t * (down + (left ? 8 : 16) * Math.sin(3.8 * u) + 18 * u);
      const span = (u - 0.5) * scale * (16 + 24 * smooth(0.11, 0.84, t));
      const ripple = 3 * Math.sin(5.56 * u + 4 * t) + 1.62 * Math.cos(14 * u - 0.63 * t);
      const twist = 0.82 - 0.74 * t + Math.sin(3 * t) * 0.67;
      const reach = (medical ? 19 : 38) + scale * (left ? -9 : 12);
      const x =
        sign * (12 + Math.sin(2.62 * t) * 13 + t * reach) + span * Math.cos(twist) - 5 * t * t;
      const y =
        -7 - 36 * Math.sin(1.98 * t) - 5 * Math.cos(8 * t) * t + ripple + span * Math.sin(twist);
      return {
        p: add(base, [x, y, -length]),
        uv: [u * 38, t * down, 0.16, 0, 0],
        flex: [10, 4 * t, 6 * t, 9 * t],
      };
    };
    m.patch("twill", 12, 21, tail, false, true);
    if (!medical)
      for (const side of [0.14, 0.86]) {
        m.tube(
          "hatEdge",
          4,
          19,
          (v) => add(tail(side, v * 0.96).p, [0, -0.74, 0]),
          1.19,
          (v) => ({ flex: [10, 3.84 * v, 5.76 * v, 8.64 * v] }),
        );
      }
  }
}
