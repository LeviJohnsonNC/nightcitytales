import { type Sculpt, type Vertex, TAU, smooth, lerp, bell, section } from "./mesh";
import { add } from "@/features/play/people/frames";
import { leather } from "./leather";

type Surface = (a: number, d: number, e?: number) => Vertex;
/** Ribbed facing around an open armhole. Keep the stitches on the
 * chest so the arm can roll independently under them when aiming. */
export function binding(m: Sculpt, panel: Surface) {
  for (const side of [-1, 1]) {
    const rim = (a: number, t: number, extra = 0): Vertex => {
      const c = Math.cos(a),
        s = Math.sin(a);
      const width = 2 * t - 1;
      const radius = s > 0 ? 0.532 : 0.637;
      const d = 83 - (78 + width * 4.9) * c;
      const swivel = side * (Math.PI * 0.5 - (radius + 0.078 * c + 0.053 * width) * s);
      const roll = 1.91 * bell(t - 0.32, 0.231) + 0.67 * bell(t - 0.82, 0.1);
      const v = panel(swivel, d, 1.91 + roll + extra);
      return {
        ...v,
        p: [v.p[0], v.p[1], v.p[2] + (3.75 + roll + extra) * smooth(18, 0, d)],
        uv: [a * 84, t * 14],
        occlusion: 0.71 + 0.24 * bell(t - 0.47, 0.34),
      };
    };
    m.ring("knit", 58, 6, rim, side < 0);
    m.detail = true;
    m.tube(
      "frame",
      5,
      54,
      (t) => rim(t * TAU, 0.89, 0.75).p,
      0.87,
      (t) => ({ joint: rim(t * TAU, 0.89).joint! }),
    );
    m.detail = false;
  }
}

/** The two chains and tag faces follow the drawing in the shirt. Read
 * positions back from its front panel so the edges stay on their paint,
 * including when the torso weights change in the middle of the stamp. */
export function tags(m: Sculpt, panel: Surface) {
  if (m.room) return;
  m.detail = true;
  const at = (x: number, y: number, h: number): Vertex => {
    let a = (449 - x) / 286,
      d = (y - 105) / 1.54 - 25;
    for (let i = 0; i < 3; i++) {
      const [u, v] = panel(a, d).uv!;
      a += (u - x) / (284 * Math.cos(a));
      d += (y - v) / 1.54;
    }
    const p = panel(a, d);
    return { ...p, p: [p.p[0], p.p[1] + h, p.p[2]] };
  };
  const strand = (path: (t: number) => Vertex, width: number, count: number, edge = false) => {
    m.tube(
      edge ? "frame" : "nickel",
      5,
      count,
      (t) => path(t).p,
      width,
      (t) => ({ joint: path(t).joint }),
    );
  };
  // Sample the two necklace paths in the panel's own pixels. Both
  // chains cast a narrow dark line on the pale and dark dyes.
  const chains = [
    [0, 199, 249],
    [27, 190, 228],
    [51, 172, 199],
    [71, 150, 168],
    [87, 129, 141],
    [99, 109, 122],
    [105, 99, 110],
  ];
  for (const side of [-1, 1]) {
    const upper = (t: number) => at(447 + side * 99 * t, section(chains, 99 * t, 1), 1.82);
    const lower = (t: number) =>
      at(447 + side * (7 + 97 * t), section(chains, 7 + 97 * t, 2), 2.37);
    for (const curve of [upper, lower]) {
      strand(curve, 1.48, 23, true);
      strand((t) => ({ ...curve(t), p: add(curve(t).p, [0, 0.8, 0.52]) }), 1.04, 25);
    }
  }
  // One tag crosses the other. Each catches a narrow specular edge
  // while the original scratches and recessed eyelets stay on the face.
  for (const [cx, cy, tilt, height] of [
    [463, 282, -0.205, 3.42],
    [434, 301, 0.151, 6.35],
  ] as const) {
    const badge = (u: number, v: number, lip = 0) => {
      const x = (u - 0.5) * (42 - 10 * bell(Math.min(v, 1 - v), 0.064));
      const y = (v - 0.5) * (78 - 10 * bell(Math.min(u, 1 - u), 0.07));
      return at(
        cx + x * Math.cos(tilt) - y * Math.sin(tilt),
        cy + y * Math.cos(tilt) + x * Math.sin(tilt),
        height + v * 1.28 + lip,
      );
    };
    m.patch("sleeve", 10, 13, badge, false, true);
    for (const path of [
      (t: number) => badge(0.02, t),
      (t: number) => badge(0.98, t),
      (t: number) => badge(t, 0.02),
      (t: number) => badge(t, 0.98),
    ])
      strand(path, 1.22, 13);
    strand(
      (t) => badge(0.5 + Math.cos(t * TAU) * 0.135, 0.13 + Math.sin(t * TAU) * 0.072, 0.5),
      1.32,
      14,
      true,
    );
    strand(
      (t) =>
        badge(
          0.5 + 0.052 * Math.cos(t * TAU),
          0.04 + 0.09 * Math.sin(t * TAU),
          1.62 * Math.cos(t * TAU),
        ),
      1.17,
      14,
    );
  }
  m.detail = false;
}

/** This saddle runs across the shoulder from the front of the collar to
 * the back yoke. The arm is free to roll under it in a two-handed stance.
 * Measure the slider and the piping on the same cut as the sling. */
export function saddle(m: Sculpt, panel: Surface) {
  for (const side of [1, -1]) {
    const yoke = (u: number, t: number, h = 0): Vertex => {
      const centre = Math.sin(Math.PI * u);
      const start = lerp(0.54, 0.479, t);
      const a = side * lerp(start, Math.PI - start, u);
      const d = lerp(-24, 43 + 67 * centre + 29 * smooth(0.49, 0.96, u), t);
      const edge = Math.min(u * 2.27, (1 - u) * 2.27, t, 1 - t);
      const welt = bell(edge - 0.059, 0.028);
      const lift = lerp(
        -3.1,
        0.82 + 4.32 * smooth(0, 0.184, edge) + 1.63 * welt + h,
        smooth(-23, -1, d),
      );
      const v = panel(a, d, lift);
      return {
        ...v,
        uv: leather((u - 0.5) * 202, t * 132, 0.32 + 0.22 * centre, 0.097, 0.24 + welt * 0.5),
        occlusion: 0.75 + 0.21 * smooth(0, 0.077, edge),
      };
    };
    m.patch("welt", 36, 13, yoke, false, side < 0);
    m.detail = true;
    for (const edge of [0.917, 0.986])
      m.tube(
        edge > 0.93 ? "frame" : "welt",
        5,
        38,
        (u) => yoke(u, edge, 1.42).p,
        edge > 0.93 ? 1.71 : 1.45,
        (u) => ({ uv: leather(199 * (u - 0.5), 119, 0.68, 0.39, 0.72) }),
      );
    for (const u of [0.027, 0.973]) {
      m.tube("ink", 6, 13, (t) => yoke(u, t, 1.13).p, 1.42);
      const v = yoke(u < 0.5 ? 0.052 : 0.943, 0.76, 3).p;
      m.stud("frame", v, [5.5, 4.9, 5.5], {}, 8);
      m.stud(
        "nickel",
        [v[0] + side * 1.24, v[1] + (u < 0.5 ? 2.2 : -2.2), v[2] + 2.1],
        [3.34, 2.7, 3.34],
        {},
        8,
      );
    }
    m.detail = false;
  }
}

/** An inset in the dyed sleeve. The piping, stitched edge and rolled
 * sides have the same shoulder/chest weights as the fabric underneath. */
export function shoulder(m: Sculpt, span: Surface, right: boolean, coat: boolean) {
  const flap = (u: number, t: number, d = 0): Vertex => {
    const s = 2 * u - 1;
    const angle = Math.PI * 0.5 + s * lerp(1.76, 1.94, t);
    const rim = 1 - smooth(0, 0.126, 1 - Math.abs(s));
    const length = coat ? 87 : 71;
    const bottom = length - 18 * s * s + 3 * Math.sin(TAU * u);
    const reach = lerp(-51, bottom, t);
    const piping = 2.19 * bell(t - 0.94, 0.045);
    const seam = 2.13 * bell(Math.abs(s) - 0.82, 0.054);
    const height =
      (1.42 + 5.16 * Math.sin(Math.PI * t) ** 0.54 + piping + seam + d) * (1 - 0.61 * rim);
    const v = span(angle, reach, height);
    const trim = coat ? 0.14 : 0.32;
    const patch = leather(
      s * 103,
      t * 107,
      trim + 0.17 * bell(s, 0.63),
      0.035,
      Math.max(seam * 0.38, piping * 0.41),
    );
    return { ...v, uv: patch, occlusion: 0.71 + 0.23 * Math.sin(t * 2.7) - 0.08 * rim };
  };
  m.patch("welt", 31, 15, (u, t) => flap(u, t), false, !right);
  const at = (u: number, t: number) => flap(u, t, 1).p;
  const thread = (u: number, t: number) => ({
    joint: flap(u, t).joint!,
    uv: leather((u - 0.5) * 164, t * 112, 0.89, 0.48, 0.92),
  });
  m.tube(
    "rubber",
    7,
    31,
    (u) => at(u, 1),
    3.51,
    (u) => thread(u, 1),
  );
  m.tube(
    "welt",
    6,
    32,
    (u) => at(u, 0.93),
    2.89,
    (u) => thread(u, 0.93),
  );
  m.tube(
    "welt",
    6,
    32,
    (u) => at(u, 0.883),
    1.82,
    (u) => thread(u, 0.883),
  );
  m.detail = true;
  for (const u of [0.105, 0.895]) {
    m.tube(
      "ink",
      6,
      15,
      (t) => at(u, 0.16 + 0.78 * t),
      1.24,
      (t) => thread(u, 0.16 + 0.78 * t),
    );
    for (let i = 0; i < 13; i++) {
      const v = (t: number) => 0.24 + (i + t * 0.61) * 0.05;
      const k = u < 0.5 ? u - 0.018 : u + 0.018;
      m.tube(
        "welt",
        4,
        2,
        (t) => at(k, v(t)),
        0.74,
        (t) => thread(k, v(t)),
      );
    }
  }
  m.detail = false;
}

// Emboss over the existing panel. Preserve the pigment, badges and
// chosen motif in the centre of the chest, clear of the accent.
export function zip(m: Sculpt, surface: Surface) {
  // Trace the diagonal zip and its leather pull in the plate's own pixels.
  const seam = (t: number, offset: number, lift: number) => {
    const d = lerp(61, 428, t);
    const x = lerp(556, 397, t) + offset;
    let lo = -0.92,
      hi = 0.93;
    for (let i = 0; i < 9; i++) {
      const a = (lo + hi) * 0.5;
      if (surface(a, d, 0).uv![0] > x) lo = a;
      else hi = a;
    }
    return surface((hi + lo) * 0.5, d, lift);
  };
  const welting = (offset: number, width: number, finish: "welt" | "ink" | "frame", h: number) => {
    m.tube(
      finish,
      6,
      35,
      (t) => seam(t, offset, h).p,
      width,
      (t) => ({
        uv: leather(106 * t - 54, 131 * t, 0.19, 0.09, 0.5),
        joint: seam(t, offset, h).joint!,
      }),
    );
  };
  welting(-20, 2.8, "welt", 3.23);
  welting(-8, 4.19, "ink", 3.23);
  welting(0, 3.17, "frame", 4.1);
  m.detail = true;
  for (let i = 0; i < 42; i++) {
    const level = (i + 0.5) / 42;
    m.tube(
      "nickel",
      4,
      2,
      (t) => seam(level, -4.9 + t * 10, 6.4).p,
      1.01,
      () => ({ joint: seam(level, 0, 6.4).joint! }),
    );
  }
  m.detail = false;
  // A metal loop and a painted tab attached to the slider.
  const slider = seam(0.011, 0, 9).p;
  m.stud("frame", slider, [12, 9, 16]);
  m.stud("nickel", [slider[0], slider[1] + 7, slider[2] + 2], [9, 4, 11]);
  const tag = (u: number, t: number, h: number) => {
    const p = seam(0.013 + t * 0.442, t * 72 + (u - 0.5) * 19, h + 6 + 2 * Math.sin(t * 7.31));
    return { ...p, uv: leather(32 * u, 117 * t, 0.91, 1, 1) };
  };
  m.patch("welt", 5, 16, (u, t) => tag(u, t, 3), false, true);
  m.tube(
    "rubber",
    6,
    15,
    (t) => tag(0, t, 3).p,
    1.21,
    (t) => ({ joint: tag(0, t, 3).joint! }),
  );
  m.tube("nickel", 6, 7, (t) => tag(t, 0.13, 4).p, 2.68);
}
