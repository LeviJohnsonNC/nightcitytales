import { add, type V } from "@/features/play/people/frames";
import { type Vertex, type Joint, Sculpt, lerp, smooth, bell, spow, noise, TAU } from "./mesh";
import { uv } from "./weft";

const turn = Math.PI;
type Side = -1 | 1;

/** Follow both hems on this side. On a high step the leading edge comes
 * away from the shin while the rear edge still hangs from the hip. */
function tail(side: Side, u: number, t: number): Vertex {
  const front = side === 1 ? "hemFR" : "hemFL",
    back = side === 1 ? "hemBR" : "hemBL";
  const reveal = 0.18 + 0.935 * smooth(0, 0.55, t) + 0.13 * t;
  const a = lerp(reveal, turn + 0.053 - t * 0.117, u);
  const s = Math.sin(a),
    c = Math.cos(a);
  const flare = smooth(0, 0.52, t);
  const edge = bell(u - 0.02, 0.008);
  const pleat = t * (Math.sin(a * 11 + 0.9 * t) + 0.65 * Math.sin(a * 21 - 1.5 * t)) * 10;
  const z = 1025 - 627 * t + 91 * t * t * c + 14 * edge * t;
  const width = 167 + 42 * smooth(0, 0.234, t) + 11 * flare + 3 * t * t;
  const height = 120 + 41 * smooth(0, 0.23, t) + 4 * flare + 8 * t * t;
  const x = side * spow(s, 0.91) * (width + pleat);
  const y = spow(c, 0.82) * (height + pleat) - 5 - 66 * t * t + 12 * smooth(0, 0.23, t);
  const p: V = [x, y, z];
  const joint: Joint = [front, back, smooth(-0.62, 0.38, -c)];
  // A long leather sweep taken from the unprinted middle of the coat's back.
  const k = side * (1.83 * u - 0.83);
  return {
    p,
    joint,
    uv: [1330 + 147 * k, 266 + 467 * t, 1330 + 119 * k, 310 + 420 * t, 0.45],
    occlusion: 0.87 + 0.088 * c - 0.19 * bell(t, 0.12) - 0.11 * edge,
  };
}
function train(m: Sculpt, side: Side) {
  const panel = (u: number, t: number) => tail(side, u, t);
  m.patch("sleeve", 34, 20, panel, false, side < 0);
  for (const u of [0, 0.72, 1]) {
    const trim = (t: number) => panel(u, t);
    m.tube(
      "ink",
      6,
      24,
      (t) => trim(t).p,
      5.5,
      (t) => ({ joint: trim(t).joint! }),
    );
    if (u === 0)
      m.tube(
        "trim",
        6,
        24,
        (t) => add(trim(t).p, [0, 4.18, 0]),
        2.55,
        (t) => ({ joint: trim(t).joint! }),
      );
  }
  m.tube(
    "ink",
    6,
    34,
    (t) => panel(t, 1).p,
    4.3,
    (t) => ({ joint: panel(t, 1).joint! }),
  );
  for (const level of [0.943, 0.962]) {
    m.patch(
      level > 0.95 ? "trim" : "ink",
      32,
      2,
      (u, v) => {
        const r = panel(u, level + 0.009 * v);
        return { p: add(r.p, [side * 2, 3 * Math.cos(u * Math.PI), 0]), joint: r.joint! };
      },
      false,
      side < 0,
    );
  }
}
function stand(a: number, t: number): V {
  const s = Math.sin(a),
    c = Math.cos(a);
  const front = smooth(0.06, 0.83, c);
  const width = lerp(148, 92, t) + 11 * bell(t - 0.043, 0.06);
  const fold = 13 * front * bell(t - 0.29, 0.32);
  const z = lerp(1621 - 41 * front, 1457 - 46 * front, t);
  return [s * (width + fold), c * (width * 0.87 + 9 + fold) - 27 + 51 * front * t, z];
}
function up(m: Sculpt) {
  const path = (u: number, t: number) => stand(lerp(0.68 - 0.25 * t, TAU - 0.68 + 0.25 * t, u), t);
  m.patch("sleeve", 50, 13, (u, t) => ({
    p: path(u, t),
    uv: [1332 + 119 * Math.sin(lerp(0.72, TAU - 0.72, u)), 18 + 90 * t],
  }));
  m.tube("ink", 7, 49, (t) => path(t, 0), 5.1);
  m.tube("glow", 6, 48, (t) => add(path(t, 0), [0, 1, 4.6]), 1.8);
  for (const u of [0, 1]) {
    m.tube("ink", 6, 16, (t) => path(u, t), 5);
    m.tube("trim", 6, 16, (t) => add(path(u, t), [0, 4.5, 0]), 2.36);
  }
}
function pelt(m: Sculpt) {
  const seeded = noise(9982);
  const rim = (u: number, t: number): V => {
    const a = lerp(0.38, TAU - 0.38, u);
    const s = Math.sin(a),
      c = Math.cos(a);
    const r = 94 + 80 * Math.sin(Math.PI * t) + 12 * Math.sin(11 * a + 7 * t);
    return [
      r * s,
      r * c - 14,
      1597 + 14 * Math.sin(5 * a + 4 * t) - 150 * t - Math.pow(Math.max(0, c), 3) * 103,
    ];
  };
  m.patch("fur", 66, 15, (u, t) => ({ p: rim(u, t), uv: uv("wave", u, t, 0) }));
  for (let i = 0; i < 154; i++) {
    m.detail = i > 47;
    const a = seeded(),
      k = seeded() * 0.43 - 0.055;
    const reach = 0.35 + 0.26 * seeded(),
      size = 0.039 + 0.03 * seeded();
    const sign = a < 0.5 ? 1 : -1;
    m.patch("fur", 5, 8, (u, t) => {
      const q = Math.min(1, Math.max(0, a + (u - 0.5) * size * (1 - t * t) + 0.019 * t * sign));
      const v = k + reach * t;
      const [x, y, z] = rim(q, v);
      const lift = 1 + 0.178 * Math.sin(t * Math.PI * 0.86);
      return {
        p: [x * lift, y * lift, z - 25 * t],
        uv: uv("wave", u, t, 0),
        occlusion: 0.54 + t * 0.45,
      };
    });
  }
  m.detail = false;
}
export function trench(m: Sculpt) {
  m.part = "tails";
  m.joint = "pelvis";
  for (const side of [-1, 1] as const) train(m, side);
  m.joint = "chest";
  m.part = "stand";
  up(m);
  m.part = "fur";
  pelt(m);
}
