import { Sculpt, type Vertex, TAU, lerp, smooth, spow, bell } from "./mesh";

// A wrap crosses both shoulders. Its outer ends follow the arm on a raise,
// the cloth over the sternum and the emblem on the back follow the chest.
function mantle(m: Sculpt) {
  m.part = "mantle";
  m.joint = "chest";
  m.cast = true;
  const panel = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const reach = smooth(0.63, 1, Math.abs(s));
    const front = c > 0;
    const top = 1534 - 21 * c;
    const drop = lerp(front ? 1185 : 1114, 1382, Math.abs(s)) + 36 * s;
    const z = lerp(top, drop, t);
    const fold = 5 * Math.sin(a * 9 + 1.7 * t) + 9 * Math.sin(a * 3 - t * 3);
    const flare = smooth(0.055, 0.61, t);
    const w = lerp(99, 302 + 36 * t, flare) + fold;
    const d = lerp(94, 157 + 11 * t, flare) + fold * 0.86;
    return {
      p: [w * spow(s, 0.89), -9 + d * spow(c, 0.74), z],
      uv: [
        445 - 368 * s,
        lerp(133, 709 - 336 * Math.abs(s), t),
        1330 + 362 * s,
        lerp(158, 756 - 365 * Math.abs(s), t),
        smooth(0.11, -0.11, c),
      ],
      joint: ["chest", s > 0 ? "armR" : "armL", reach * t * 0.86],
      occlusion: 0.96 - 0.22 * bell(t, 0.13),
    };
  };
  m.ring("sleeve", 62, 22, panel);
  m.tube(
    "trim",
    6,
    62,
    (t) => panel(t * TAU, 1).p,
    2.94,
    (t) => ({ joint: panel(t * TAU, 1).joint! }),
  );
}
function scarf(m: Sculpt) {
  m.part = "scarf";
  m.joint = "chest";
  m.cast = true;
  const at = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const fold = 6 * Math.sin(a * 3 + 2 * t) + 7 * Math.cos(21 * t + 3 * s);
    const r = lerp(94, 137, t) + fold;
    const tilt = 17 * s + 41 * c * t;
    return {
      p: [s * r, c * r - 15, 1575 - 117 * t - tilt],
      uv: [1283 + s * 113, 177 + 226 * t],
      occlusion: 0.86 + 0.13 * Math.cos(21 * t + 3 * s),
    };
  };
  m.ring("canvas", 48, 25, at);
  m.tube("lining", 6, 46, (t) => at(t * TAU, 0.088).p, 3.28);
  m.ring(
    "canvas",
    36,
    4,
    (a, t) => {
      const v = at(a, 0);
      return { ...v, p: [v.p[0] * (1 - 0.4 * t), v.p[1] * (1 - 0.4 * t), v.p[2] - 21 * t] };
    },
    true,
  );
}
function skirt(m: Sculpt) {
  m.part = "skirt";
  m.joint = "pelvis";
  m.cast = true;
  const hem = (a: number, t: number): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a),
      front = c > 0;
    const flare = smooth(0.02, 0.58, t);
    const pleat = (4.4 * Math.sin(13 * a + t * 2) + 5.2 * Math.sin(7 * a - t)) * t;
    const x = spow(s, 0.87) * (174 + 53 * flare + 28 * t * t + pleat);
    const y = spow(c, 0.62) * (131 + 49 * flare + 21 * t * t + pleat);
    const lift = 51 * bell(a - 0.87, 0.68) * t;
    const z = 1051 - 358 * t + lift;
    return {
      p: [x, y, z],
      uv: [(front ? 222 : 1038) + (front ? -55 : 55) * s, 324 + 311 * t],
      joint: ["thighL", "thighR", smooth(-1, 1, s)],
      occlusion: 0.92 + 0.063 * Math.sin(a * 7),
    };
  };
  m.ring("dress", 52, 20, hem);
  for (const start of [-0.71, -0.62]) {
    const seam = (t: number) => hem(start + t * 0.39, t);
    m.tube(
      start < -0.7 ? "trim" : "frame",
      6,
      17,
      (t) => seam(t).p,
      3.07,
      (t) => ({ joint: seam(t).joint! }),
    );
  }
  m.tube(
    "frame",
    7,
    54,
    (t) => hem(t * TAU - Math.PI, 1).p,
    4,
    (t) => ({ joint: hem(t * TAU - Math.PI, 1).joint! }),
  );
}
export function drapery(m: Sculpt) {
  mantle(m);
  scarf(m);
  skirt(m);
}
