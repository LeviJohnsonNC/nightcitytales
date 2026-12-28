import { add, type V } from "@/features/play/people/frames";
import { type Finish, type Sculpt, type Vertex, TAU, lerp, smooth, bell, spow } from "./mesh";

// The same shield is a small brass pin on Harker's band and a larger
// nickel plate on the front of Boyd's cap. Keep the inlay in the shield
// so the blue detail is visible as the officer turns into the light.
function insignia(m: Sculpt, y: number, z: number, scale: number, edge: Finish) {
  const at = (x: number, depth: number, height: number): V => [
    x * scale,
    y + depth * scale,
    z + height * scale,
  ];
  const shell = (finish: Finish, span: number, reach: number) => {
    m.patch(finish, 12, 9, (u, t) => {
      const x = 2 * u - 1;
      const top = 14 + 3 * Math.abs(x);
      const tip = -21 + 11 * Math.abs(x);
      const w = 1 - 0.28 * t * t;
      return { p: at(18 * x * span * w, reach + 1.72 * (1 - x * x), lerp(top, tip, t) * span) };
    });
  };
  m.stud("frame", at(0, -4.5, 2), [16 * scale, 7 * scale, 16 * scale]);
  shell("rubber", 1.12, 0);
  shell(edge, 1, 0.95);
  shell("frame", 0.81, 2);
  for (const s of [-1, 1]) {
    m.tube(edge, 6, 6, (u) => at(s * 12 * u, 4.4, 5 + 4 * u), 1.67 * scale);
    m.tube("hatEdge", 6, 6, (u) => at(s * 10 * u, 4.6, -7 + 5 * u), 1.41 * scale);
    m.tube("nickel", 5, 6, (u) => at(s * (2 + 8 * u), 4.49, 1.1 + 3 * u), 0.9 * scale);
  }
  m.stud("led", at(0, 5, -0.89), [2.38 * scale, 1.1 * scale, 2.72 * scale]);
}

export function brimmed(m: Sculpt) {
  // A weathered pinch at the front of the crown and a pushed-in centre,
  // rising away from the ears. The crown, band and inner brim share the
  // same line so a sudden turn never separates them.
  const crown = (a: number, t: number, h = 0): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const r = Math.sin(1.537 * t) ** 0.66;
    const pinch = bell(Math.abs(a) - 0.624, 0.266) * bell(t - 0.55, 0.22);
    const w = 95 - 11 * pinch - 11 * (1 - t) + 3 * Math.sin(t * 3.14) * Math.cos(a * 3 + 0.15) + h;
    const z =
      1822 -
      (106 - 11 * c + 4 * s) * Math.pow(t, 3.51) -
      23 * bell(r, 0.45) -
      9 * pinch -
      8.4 * bell(0.84 - r, 0.21) * Math.cos(2 * a) +
      3.23 * r * Math.sin(4 * a);
    return {
      p: [w * s * r, (w + 19) * c * r - 10 + 4 * (1 - t), z],
      uv: [a * 97 + 308, t * 140, 0, 0, 0],
      occlusion: 0.93 - 0.21 * pinch - 0.38 * smooth(0.746, 0.96, t),
    };
  };
  const brim = (a: number, t: number): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const [x, y, z] = crown(a, 1).p;
    const width = 82 * t - 15 * t * t * s * s;
    const lift = 45 * s ** 4 * t * t - 19 * c ** 3 * t + 3.41 * Math.sin(4 * a + 0.47) * t;
    return {
      p: [
        0.85 * x + spow(s, 0.86) * width,
        0.85 * y + spow(c, 0.89) * (width + 21 * t),
        z + lift - 4.27 * Math.sin(t * Math.PI),
      ],
      uv: [a * 126 + 396, 136 + t * 101, 0, 0, 0],
      occlusion: 0.57 + 0.42 * smooth(0.18, 0.56, t),
    };
  };
  m.patch("felt", 63, 25, (u, t) => crown((u - 0.5) * TAU, t));
  m.ring("pilot", 51, 5, (a, t) => {
    const [x, y, z] = crown(a, 1).p;
    return { p: [x * (1 - 0.38 * t), y * (1 - 0.37 * t), z + 3 * t], uv: [1254, 416] };
  });
  m.patch("felt", 72, 17, (u, t) => brim((u - 0.5) * TAU, t));
  m.tube("ink", 7, 72, (t) => brim((t - 0.5) * TAU, 1).p, 2.73);
  m.tube(
    "felt",
    6,
    72,
    (t) => add(brim((t - 0.5) * TAU, 0.972).p, [0, 0, 1.83]),
    1.59,
    (u, a) => ({ uv: [u * 792, 4 * a, 0, 0, 0] }),
  );
  m.patch("felt", 59, 8, (u, t) => {
    const a = (u - 0.5) * TAU;
    return {
      p: crown(a, lerp(0.866, 0.984, t), 4 + 1.37 * Math.sin(Math.PI * t)).p,
      uv: [u * 604, t * 23, 1, 0, 0],
    };
  });
  for (const d of [0.866, 0.984]) {
    m.tube("ink", 6, 58, (u) => crown((u - 0.5) * TAU, d, 4.77).p, 1.76);
  }
  for (const side of [-1, 1]) {
    const fastener = crown(1.47 * side, 0.928, 7).p;
    m.stud("brass", fastener, [3.6, 16.1, 8.39]);
    m.stud("frame", add(fastener, [side * 2.04, 0, 0]), [2.58, 13.53, 6.28]);
    m.tube("hatEdge", 5, 11, (u) => crown(side * (1.16 + 0.41 * u), 0.927, 9.34).p, 1.71);
    for (const a of [0.53, 0.82, 2.04, 2.35]) {
      const pos = crown(a * side, 0.932, 5.21).p;
      m.stud("brass", pos, [3.7, 3.3, 3.51]);
    }
  }
  m.detail = true;
  // Scalloped saddle stitching just inside the turned rim.
  for (let i = 0; i < 145; i++) {
    const a = TAU * (i / 145 - 0.5);
    m.tube("brass", 3, 3, (t) => add(brim(a + t * 0.026, 0.919).p, [0, 0, 1.03]), 0.62);
  }
  m.detail = false;
  // The badge belongs to Harker. A shop-bought brim shares the cut.
  m.part = "brimBadge";
  const [, y, z] = crown(0, 0.913, 6).p;
  insignia(m, y, z, 0.825, "brass");
}
// Boyd's cap has an overhanging crown, piping at the break and a second
// narrow strap just above the bill. None of the hardware floats at the back.
export function officer(m: Sculpt) {
  const edge = (a: number) => 1697 + 19 * Math.cos(a) + 4 * Math.sin(a);
  const peak = (a: number, t: number, h = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const wide = Math.sin(1.577 * t) ** 0.59;
    const r = (96 + 13 * bell(t - 0.62, 0.23) + 1.31 * Math.sin(6 * a + 0.34) * t + h) * wide;
    const top = 1808 + 11 * c * wide - 5 * s * wide;
    const z = top - (top - edge(a) - 29) * t ** 3.24 + 10 * bell(t - 0.671, 0.12) * c;
    return {
      p: [s * r, c * (r + 24 * wide) - 8 + 3 * t, z],
      uv: [a * 112 + 354, t * 145, 0, 0, 0],
      occlusion: 1 - 0.36 * smooth(0.74, 1, t),
    };
  };
  const band = (a: number, t: number, h = 0): Vertex => {
    const c = Math.cos(a);
    const r = 89.67 + t * 2.3 + h;
    return {
      p: [Math.sin(a) * r, (r + 20.8) * c - 7, edge(a) + t * 34],
      uv: [a * 94 + 299, t * 40, 1, 0, 0],
      occlusion: 0.87 + 0.14 * Math.sin(t * Math.PI),
    };
  };
  m.patch("twill", 58, 21, (u, t) => peak((u - 0.5) * TAU, t));
  m.ring("pilot", 47, 6, (a, t) => {
    const [x, y, z] = band(a, 0).p;
    return { p: [x * (1 - 0.37 * t), y * (1 - 0.38 * t), z + 1.91 * t], uv: [1254, 491] };
  });
  m.patch("twill", 48, 8, (u, t) => band((u - 0.5) * TAU, 1 - t));
  m.tube("hatEdge", 6, 63, (u) => peak(TAU * (u - 0.5), 0.67, 1.52).p, 2.1);
  m.tube("rubber", 6, 53, (u) => band((u - 0.5) * TAU, 0.032, 1.39).p, 3.11);
  // The rigid peak starts under the cloth and ends in a rounded
  // leather edge, with a single inset line of reflective thread.
  const visor = (u: number, t: number): V => {
    const a = (u - 0.5) * 2.43;
    const [x, y, z] = band(a, 0.071, -1).p;
    const reach = Math.max(0, Math.cos(1.16 * a)) ** 0.76;
    return [
      x * (1 - 0.077 * t),
      y + t * (10 + 40 * reach),
      z -
        t * (14 + 4 * reach) -
        2.6 * Math.sin(Math.PI * t) * Math.cos(a) -
        4.1 * t * Math.pow(Math.sin(a), 2),
    ];
  };
  m.patch("frame", 34, 9, (u, t) => ({ p: visor(u, t) }));
  m.tube("rubber", 7, 32, (u) => visor(u, 1), 2.82);
  m.tube("hatEdge", 6, 32, (u) => add(visor(u, 0.838), [0, 0, 1.12]), 0.96);
  for (const u of [0, 1]) m.tube("rubber", 6, 6, (t) => visor(u, t), 2.68);
  for (const s of [-1, 1]) {
    const strap = (u: number, t: number) =>
      band(s * u * 1.31, 0.308 - 0.051 * Math.cos(3 * u) + t * 0.214, 5.87).p;
    m.patch("rubber", 18, 5, (u, t) => ({ p: strap(u, t) }), false, s > 0);
    for (const t of [0.02, 0.98]) m.tube("nickel", 5, 18, (u) => strap(u, t), 1.24);
    const button = strap(0.995, 0.5);
    m.stud("brass", button, [7.38, 9.57, 9.57]);
    m.stud("nickel", add(button, [6 * s, 1, 0]), [3, 6, 6]);
    // Flattened panels pull up to the piped edge of the crown.
    for (const a of [0.54, 1.68, 2.8])
      m.tube("ink", 5, 16, (t) => peak(s * a, 0.69 * t, 0.64).p, 0.74);
  }
  insignia(m, 116.7, 1765, 1.077, "nickel");
}
