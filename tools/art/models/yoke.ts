import { type Sculpt, type Vertex, TAU, smooth, lerp, bell } from "./mesh";
import { leather } from "./leather";

type Surface = (a: number, d: number, e?: number) => Vertex;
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
