import { type Sculpt, type Vertex, TAU, lerp, spow, bell, smooth } from "./mesh";
import { trousers } from "./cargo";
import { lowerLeg } from "./guards";

/** Zip-on gaiters use the same calf axis and the trouser/boot overlap.
 * A leg replacement omits only its own gaiter. */
export function gaiters(m: Sculpt) {
  m.cast = false;
  for (const side of [1, -1] as const) {
    const id = side > 0 ? "R" : "L";
    const bone = side > 0 ? "shinR" : "shinL";
    m.joint = bone;
    m.part = "riderBoot" + id;
    const boot = (a: number, t: number, offset = 0): Vertex => {
      const s = Math.sin(a),
        c = Math.cos(a);
      const top = 364 + 35 * c - 7 * s;
      const h = lerp(top, 176 - 13 * c + 19 * s, t);
      const cuff = 4 * bell(t - 0.058, 0.071) + 2.3 * bell(t - 0.888, 0.043);
      const bulge = 7 + 4 * Math.cos(t * TAU) + 4 * bell(1 - c, 0.32) + cuff;
      // Distressed, stitched leather off the lower quadrant of the
      // hardware plate. Carry the seams over the radius of the calf.
      return {
        p: lowerLeg(side, a, h, bulge + offset).p,
        uv: [
          410 + 261 * s,
          423 + t * 528 + 28 * s,
          404 - 259 * s,
          472 + t * 451,
          smooth(0.22, -0.22, c),
        ],
        occlusion: 0.98 - 0.17 * bell(t - 0.024, 0.061) - 0.16 * bell(t - 0.98, 0.041),
      };
    };
    m.ring("road", 30, 16, boot, side < 0);
    for (const v of [0, 1]) {
      m.ring("rubber", 26, 4, (a, t) => boot(a, v, -t * 35), side > 0 !== !!v);
      m.tube("ink", 6, 27, (u) => boot(TAU * u, v).p, 4.61);
    }
    for (const t of [0.27, 0.694]) {
      // A pair of buckles sits outboard, where it stays clear of
      // the facing boot through a running stride.
      const strap = (a: number, v: number, r = 0): Vertex => {
        const h = t - 0.078 + v * 0.159 + 0.059 * Math.sin(a - 0.77);
        return { ...boot(a, h, r + 3.6), uv: [v * 64, a * 80] };
      };
      m.ring("webbing", 27, 5, strap, side < 0);
      const loop = (u: number) =>
        strap(
          1.1 + 0.23 * spow(Math.cos(TAU * u), 0.39),
          0.5 + 0.6 * spow(Math.sin(TAU * u), 0.39),
          4.08,
        ).p;
      m.tube("nickel", 6, 21, loop, 3.8);
      m.tube("frame", 5, 5, (u) => strap(1.08, u, 6.21).p, 3.02);
    }
    m.detail = true;
    for (const k of [0.44, -0.44])
      m.tube("frame", 6, 22, (u) => boot(k, 0.039 + u * 0.902, 2.16).p, 1.42);
    m.detail = false;

    m.part = "reflector" + id;
    // Follow the folded canvas itself. Keep the same seam and sample
    // count as the cargo calf to minimize gaps at either level of detail.
    for (const [start, width] of [
      [790, 29],
      [829, 7],
    ] as const) {
      const tape = (u: number, t: number, extra = 0): Vertex => {
        const a = TAU * u;
        const row = start + t * width + 3.77 * Math.sin(a + side) + 1.3 * Math.sin(3 * a + side);
        const panel = trousers(side, u, row);
        const r = (m.room ? 6.24 : 3.19) + 0.86 * Math.sin(Math.PI * t) + extra;
        return {
          ...panel,
          p: [panel.p[0] - side * Math.cos(a) * r, panel.p[1] + Math.sin(a) * r, panel.p[2]],
          uv: [a * 81, t * width, width, 0, 0],
        };
      };
      m.patch("reflector", 52, width > 20 ? 12 : 4, tape, true, side < 0);
      for (const t of [0, 1]) {
        m.patch("ink", 52, 2, (u, v) => tape(u, t, -v * 11), true, side > 0 !== !!t);
        if (width > 20)
          m.tube(
            "rubber",
            5,
            43,
            (u) => tape(u, t).p,
            2.47,
            (u) => ({ joint: tape(u, t).joint }),
          );
      }
    }
  }
  m.cast = true;
}
