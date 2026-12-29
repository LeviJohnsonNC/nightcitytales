import { COLLAR_FLEX } from "@/features/likeness/models/format";
import { add, mix, type V } from "@/features/play/people/frames";
import { patterns } from "./patterns";
import { bell, lerp, smooth, spow, TAU, type Sculpt, type Vertex } from "./mesh";

type Mount = (x: number, y: number, lift: number) => V;

/** A bevelled buckle. Map a round-cornered rectangle onto the actual
 * strap so the inside wall, pin and outside rim agree in profile. */
function buckle(m: Sculpt, at: Mount) {
  const profile = [
    [0, 0],
    [0, 3.3],
    [0.87, 4.44],
    [4.18, 4.44],
    [4.96, 3.6],
    [4.96, -1],
  ] as const;
  m.ring("brushed", 40, 5, (a, t) => {
    const [inset, h] = profile[Math.round(t * 5)]!;
    const x = spow(Math.sin(a), 0.26) * (18 - inset);
    const y = spow(Math.cos(a), 0.31) * (10 - inset);
    return {
      p: at(x, y, h),
      uv: [x, y, 0, 0, t > 0.3 && t < 0.7 ? 0.69 : 0.36],
      occlusion: 0.65 + 0.28 * bell(t - 0.5, 0.29),
    };
  });
  m.tube("frame", 8, 11, (t) => at(1.7, lerp(-7, 7, t), 2.44), 2.4);
  m.detail = true;
  m.tube("nickel", 7, 10, (t) => at(lerp(-15, 2, t), -0.67, 3.4), 1.37);
  for (const x of [-15.6, 15.6])
    for (const y of [-4.3, 4.3]) m.stud("ink", at(x, y, 4.49), [0.86, 0.47, 0.84], {}, 6);
  m.detail = false;
}

type Panel = (angle: number, drop: number, rise: number) => Vertex;

export function standCollar(
  m: Sculpt,
  cut: "clubber" | "shell" | "field" | "splice",
  panel: Panel,
) {
  const fashion = cut === "clubber";
  const height = patterns[cut].top + 5;
  // The edge sits just below the chin and rises behind the ear. Flare
  // onto the clavicle in front and end higher over the trapezius.
  const top = (c: number) => height - (cut === "splice" ? 16 : 23) * c - 6 * c * c;
  const bottom = (c: number) =>
    -17 + (fashion ? 32 : 21) * Math.max(0, c) ** 3 + 11 * Math.min(0, c) ** 2;
  // Store both ends of each stay once, including on the strap, keeper
  // and buckle. A nod compresses only the leather under the moving chin.
  const oldFlex = m.flex;
  m.flex = ([x, y]) => {
    const c = (y + 12) / Math.hypot(1.085 * x, y + 12);
    return [COLLAR_FLEX, top(c) - 1500 + 3, 1 - bottom(c), 0];
  };
  const neck = (a: number, t: number, extra = 0): V => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const rise = top(c),
      foot = bottom(c);
    const end = panel(a, foot, 4.2).p;
    const r =
      (cut === "field" ? 81 : 77) - 3.3 * bell(t - 0.47, 0.33) + 1.64 * bell(t - 0.135, 0.075);
    const p: V = [s * r, c * (r + 7) - 12, rise];
    const flare = smooth(0.44, 1.14, t);
    const q = mix(p, end, flare);
    return [q[0] + extra * s, q[1] + extra * c, lerp(rise, end[2] - 2, t)];
  };
  const outer = (a: number, t: number): Vertex => {
    const lip = bell(t - 0.091, 0.05);
    const shadow = bell(t - 0.556, 0.134);
    return {
      p: neck(a, t, lip * 1.4 - 0.65 * shadow),
      uv: [79 * a, 71 * t, 71, fashion ? 30 : 21, lip * 0.63],
      occlusion: 0.92 - 0.25 * shadow - 0.12 * t - 0.19 * bell(t, 0.077),
    };
  };
  m.joint = "chest";
  m.patch("belting", 72, 22, (u, t) => outer((u - 0.5) * TAU, t));
  const old = m.cast;
  m.cast = false;
  // Roll an actual padded edge over a recessed, shadowed lining.
  m.ring(
    "belting",
    72,
    8,
    (a, t) => ({
      p: add(neck(a, 0, -9 * t), [0, 0, Math.sin(Math.PI * t) * 3.4]),
      uv: [79 * a, 8 * t, 0, 17, 0.49],
      occlusion: 0.86 - 0.46 * t,
    }),
    true,
  );
  m.ring(
    "rubber",
    72,
    6,
    (a, t) => ({
      p: add(neck(a, 0, -9 - 24 * t * t), [0, 0, -36 * t]),
      occlusion: 0.61 - 0.38 * t,
    }),
    true,
  );
  m.tube(
    fashion ? "ink" : "lining",
    6,
    72,
    (t) => neck(TAU * t, 0.069, 1.15),
    fashion ? 0.83 : 1.37,
  );
  m.tube("rubber", 6, 72, (t) => neck(TAU * t, 0.975, 0.7), 1.61);

  // Recess the zip between two facing strips under the strap.
  const zipTop = fashion ? 0.44 : 0;
  m.tube("rubber", 7, 12, (t) => neck(0, lerp(zipTop, 1, t), 0.89), 3.52);
  for (const side of [-1, 1]) {
    m.patch(
      "belting",
      6,
      14,
      (u, t) => ({
        p: neck(
          side * lerp(0.041, 0.203, u),
          lerp(zipTop, 1, t),
          2.11 + 1.63 * Math.sin(Math.PI * u),
        ),
        uv: [t * (fashion ? 32 : 62), 12 * u, 12, fashion ? 24 : 17, 0.46],
      }),
      false,
      side < 0,
    );
    if (!m.room) m.tube("frame", 6, 12, (t) => neck(side * 0.029, lerp(zipTop, 1, t), 3.3), 1.06);
  }

  // The belt has its own thickness, rolled edges and keeper. The centre
  // of the neck stays recessed where the zipper runs under the clasp.
  const strap = (a: number, t: number, h = 0): V => {
    const edge = bell(t - 0.107, 0.093) + bell(t - 0.892, 0.093);
    const thick = 3.13 + 1.56 * Math.sin(t * Math.PI) + 1.51 * edge;
    const depth = fashion ? lerp(0.182, 0.55, t) : lerp(0.214, 0.493, t);
    return neck(a, depth, thick + h);
  };
  if (fashion) {
    m.patch("belting", 80, 11, (u, t) => ({
      p: strap((u - 0.5) * TAU, t),
      uv: [(u - 0.5) * 510, t * 23, 23, 15, 0.21],
      occlusion: 0.72 + 0.23 * Math.sin(t * Math.PI),
    }));
    for (const ring of [0, 1]) m.tube("rubber", 7, 72, (t) => strap(TAU * t, ring, -0.8), 2.16);
    const mount: Mount = (x, y, h) => strap(0.14 + x / 82, 0.5 - y / 21, h + 1.5);
    buckle(m, mount);
  }
  for (const side of [-1, 1]) {
    const light = (u: number, h: number) =>
      fashion
        ? strap(side * (0.561 + 0.178 * u), 0.45, h)
        : neck(side * (0.48 + 0.239 * u), 0.321, 1.66 + h);
    m.tube("frame", 7, 8, (t) => light(lerp(-0.21, 1.21, t), 0.83), 3.58);
    m.tube("rubber", 6, 8, (t) => light(lerp(-0.11, 1.11, t), 3.33), 2.26);
    m.tube(fashion ? "glow" : "trim", 6, 8, (t) => light(t, 4.67), 1.44);
    if (!fashion) continue;
    m.detail = true;
    for (const a of [1.36, 2.65]) {
      m.patch(
        "belting",
        7,
        9,
        (u, t) => ({
          p: strap(side * (a + u * 0.169), t * 1.28 - 0.14, 4.91 * Math.sin(Math.PI * t)),
          uv: [t * 28, u * 14, 14, 18, 0.24],
        }),
        false,
        side < 0,
      );
    }
    m.detail = false;
  }
  m.cast = old;
  m.flex = oldFlex;
}
