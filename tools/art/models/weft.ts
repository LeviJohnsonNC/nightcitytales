import { add, mul, unit, mix, sub, cross, type V } from "@/features/play/people/frames";
import {
  bell,
  clamp,
  lerp,
  section,
  smooth,
  TAU,
  type Tex,
  type Vertex,
  type Sculpt,
  type Finish,
} from "./mesh";
import { scalp } from "./head";

type Curve = (t: number) => V;

// Keep these denser, single-piece silhouettes addressable with 16-bit
// indices. Preserve guide bends. Spend fewer samples across a lock and
// along fine hairs, particularly those buried within a larger clump.
const denseCuts = new Set(["hair-bun", "hair-long", "hair-afro", "hair-cascade"]);
export const radial = (a: number): V => [Math.sin(a), Math.cos(a), 0];
export function spline(...knots: V[]): Curve {
  const samples = knots.map((k, i) => [i / (knots.length - 1), ...k]);
  return (t) => [section(samples, t, 1), section(samples, t, 2), section(samples, t, 3)];
}
export const line = (a: number) => {
  const c = Math.cos(a),
    s = Math.abs(Math.sin(a));
  return (
    lerp(209 + 14 * bell(s, 0.23), 548, smooth(0.57, -0.8, c)) +
    58 * smooth(0.28, 0.96, s) -
    24 * bell(c, 0.26) -
    39 * bell(c - 0.47, 0.26) +
    6 * Math.sin(7 * a) +
    4 * Math.cos(13 * a)
  );
};
export function above(a: number, y: number, h: number) {
  const p = scalp(a, y);
  const normal = unit([Math.sin(a), Math.cos(a), 1.31 * smooth(258, 31, y) + 6 * bell(y - 22, 34)]);
  return add(p, mul(normal, h));
}
// Weight long locks towards the shoulders as they settle over a coat.
// Leave the tips free to follow momentum when the head turns.
export const settle = (p: V): Vertex["joint"] =>
  p[2] < 1615 ? ["head", "chest", 0.82 * smooth(1615, 1465, p[2])] : undefined;
export type Fibre = "straight" | "wave" | "coil" | "braid";
export function uv(kind: Fibre, u: number, t: number, mix: number, level = t, edge = 0): Tex {
  const at = kind === "wave" || kind === "braid" ? 627 : 0;
  const down = kind === "coil" || kind === "braid" ? 627 : 0;
  return [at + 12 + clamp(u) * 602, down + 8 + clamp(t) * 606, level * 256, mix * 256, edge];
}
/** The last two coordinates drive the strand tip and the secondary dye.
 * A lock is continuous around its curved spine even with only two columns
 * visible on the small board. Individual flyaways are close-up only. */
export function ribbon(
  m: Sculpt,
  path: Curve,
  out: V | Curve,
  width: number | ((t: number) => number),
  texture: Fibre,
  choice: number,
  streak = 0,
  depth = 0.39,
  growth: V = [0, 0, 0],
  n = 13,
  finish: Finish = "strand",
  {
    combed,
    start = 0,
    drop,
  }: { combed?: boolean; start?: number; drop?: readonly [number, number] } = {},
) {
  const along = (t: number) => lerp(start, 1, t);
  const random = (v: number) => 0.5 + 0.5 * Math.sin(choice * 24.718 + v * 17.912);
  const x = 0.023 + random(1) * 0.69,
    shift = random(3) * 0.34;
  let last = -1,
    centre: V = [0, 0, 0],
    normal = centre,
    side = centre;
  // The front layers fall different distances to the collar. Drive
  // those by actual height so a short setting never turns the shortest
  // layer up at the end. Wisps inherit the guide's weight.
  const travel = (t: number) =>
    mul(growth, drop ? smooth(drop[0], drop[1], centre[2]) : along(t) ** 2);
  const whisp = typeof width === "number" && width < 1;
  const dense = !m.room && !m.remount && denseCuts.has(m.part);
  const steps = whisp ? 1 : m.room ? 5 : dense ? 3 : 4;
  if (dense && whisp) n = Math.max(4, Math.round(n * 0.79));
  const frame = (t: number) => {
    if (last === t) return;
    centre = path(t);
    const axis = unit(sub(path(clamp(t + 0.001)), path(clamp(t - 0.001))));
    const facing = typeof out === "function" ? out(t) : out;
    side = unit(cross(axis, facing));
    normal = unit(cross(side, axis));
    last = t;
  };
  const radius = (t: number) =>
    typeof width === "number"
      ? width * (0.02 + Math.sin(t * Math.PI) ** 0.59) * (1.24 - 0.56 * t)
      : width(t);
  m.patch(
    finish,
    steps,
    n,
    (u, t) => {
      frame(t);
      const w = radius(t);
      const arc = (u - 0.5) * (whisp ? 1.92 : 3.39);
      const bend = add(mul(side, Math.sin(arc) * w), mul(normal, Math.cos(arc) * depth * w));
      const ripple = whisp ? 0 : Math.sin(choice * 11 + u * 15 + t * 3.1) * 0.084;
      const p = add(centre, add(bend, mul(normal, ripple * w)));
      return {
        p,
        joint: settle(p),
        normal: unit(add(normal, mul(side, Math.sin(arc) * 0.76 + ripple * 1.4))),
        uv: uv(
          texture,
          x + u * (0.066 + 0.16 * random(2)),
          shift + 0.59 * t,
          streak,
          along(t),
          whisp ? 0 : Math.pow(Math.abs(u - 0.5) * 2, 1.45),
        ),
        occlusion: (0.73 + random(7) * 0.29) * (0.84 + 0.16 * Math.cos(arc)),
        flex: [10, ...travel(t)],
      };
    },
    false,
    true,
  );

  // Comb fine strands off a lock. The roots share the guide,
  // while the tips separate, catch the rim light and follow its momentum.
  // They add neither geometry nor shadow work to the apartment mesh.
  if (m.room || whisp || radius(0.42) < 3.1 || n < 9 || finish !== "strand") return;
  const cast = m.cast;
  m.cast = false;
  const count = choice > 0.68 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const lane = random(19 + i) > 0.5 ? 1 : -1;
    const a = lane * lerp(0.56, 1.66, random(26 + i));
    const bias = lerp(0.4, 1.64, random(13 + i));
    const start = lerp(0.02, 0.34, random(10 + i));
    const fly = lerp(0.76, 4.66, random(20 + i));
    const breadth = 0.085 + 0.21 * random(31 + i);
    m.patch(
      finish,
      1,
      Math.max(8, Math.round((dense ? 0.64 : 0.79) * n)),
      (u, v) => {
        const t = lerp(start, 1, v);
        frame(t);
        const fraction = Math.sin(v * Math.PI);
        const w = radius(t);
        const split = v * v;
        const arc = a - 0.44 * lane * fraction + 0.33 * Math.sin(v * 5.6 + bias);
        const x1 =
          w * Math.sin(arc) + fly * split * lane + (u - 0.5) * 2 * breadth * (1 - 0.85 * v);
        const lift = w * depth * Math.cos(arc) + v * fly + 0.54 * fly * fraction - 0.44 * (1 - v);
        const p = add(centre, add(mul(side, x1), mul(normal, lift)));
        return {
          p,
          joint: settle(p),
          normal: unit(add(normal, mul(side, 0.46 * lane))),
          uv: uv(texture, x + 0.116 * lane + u * 0.004, shift + 0.59 * t, streak, along(t), 0),
          occlusion: 0.86 + v * 0.14,
          flex: [10, ...travel(t)],
        };
      },
      false,
      true,
    );
  }
  if (combed) {
    // Low crossing hairs skim the crown of the guide. Offset in its
    // local frame so the separation survives mirrored and curved banks.
    for (const lane of [-1, 1]) {
      const phase = TAU * random(48 + lane);
      const start = 0.017 + random(37 + lane) * 0.128;
      const end = 0.63 + 0.34 * random(44 + lane);
      const width = 0.125 + 0.14 * random(40 + lane);
      m.patch(
        finish,
        1,
        Math.ceil(n * (dense ? 0.61 : 0.72)),
        (u, v) => {
          const t = lerp(start, end, v);
          frame(t);
          const envelope = Math.sin(v * Math.PI) ** 0.41;
          const arc = 0.49 * lane + 0.82 * Math.cos(7.7 * v + phase);
          const offset = radius(t) * Math.sin(arc) + (u - 0.5) * 2 * width * envelope;
          const lift =
            depth * radius(t) * Math.cos(arc) +
            envelope * (1.34 + 1.46 * Math.sin(10.1 * v + phase));
          const p = add(centre, add(mul(side, offset), mul(normal, lift)));
          return {
            p,
            joint: settle(p),
            normal: unit(add(normal, mul(side, 0.63 * arc))),
            uv: uv(
              texture,
              x + 0.094 + 0.052 * lane + u * 0.002,
              shift + 0.59 * t,
              streak,
              along(t),
            ),
            flex: [10, ...travel(t)],
            occlusion: 0.78 + 0.17 * envelope,
          };
        },
        false,
        true,
      );
    }
  }
  m.cast = cast;
}
export function globe(
  m: Sculpt,
  centre: V,
  size: V,
  kind: Fibre,
  streak: number,
  seed: number,
  cols = 16,
  rows = 10,
) {
  m.patch("strand", cols, rows, (u, t) => {
    const a = u * TAU;
    const b = lerp(0.012, Math.PI - 0.012, t);
    const striation = 0.09 * Math.cos(3 * a + 4 * b) * Math.sin(b);
    const dir: V = [Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)];
    return {
      p: add(centre, dir.map((v, i) => v * size[i]! * (1 + striation)) as unknown as V),
      normal: unit([dir[0] / size[0], dir[1] / size[1], dir[2] / size[2]]),
      uv: uv(kind, 0.48 * seed + 0.51 * u, 0.31 * seed + 0.64 * t, streak, t),
      occlusion: 0.83 + 0.15 * Math.cos(2 * a + seed * 7),
    };
  });
}

export function cap(
  m: Sculpt,
  kind: Fibre,
  height: number,
  edge: (a: number) => number = line,
  flow = 0,
  texture: Finish = "roots",
) {
  for (const s of [1, -1]) {
    const path = (u: number, t: number): Vertex => {
      const a = s * u * Math.PI;
      const y = lerp(24, edge(a), t * t * 0.32 + t * 0.68);
      const ridge = Math.sin(29 * a - 6 * t) * 0.52 + Math.sin(a * 43 + 4 * t) * 0.22;
      const volume = height * (1 + 0.18 * ridge);
      const h = lerp(volume, -2.7, smooth(0.89, 1, t));
      const bend = flow * (1 - t) * 0.45 * s;
      return {
        p: above(a, y, h),
        uv: uv(kind, u * 0.76 + 0.09 + 0.08 * Math.sin(bend + a), 0.03 + t * 0.93, 0.08 * ridge, t),
        occlusion: 0.88 - 0.19 * smooth(0.85, 1, t),
        flex: [10, 0, 0, Math.max(0, h - 5) * 0.43],
      };
    };
    m.patch(texture, 49, 25, path, false, s < 0);
  }
}
