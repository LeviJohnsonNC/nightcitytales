import { add, type V } from "@/features/play/people/frames";
import { type Vertex, type Joint, Sculpt, lerp, smooth, bell, spow, noise, TAU } from "./mesh";
import { uv } from "./weft";
import { stormCollar } from "./leather";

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
/** A rolled collar. At the throat the roll turns into the lapel, with
 * strands combed down and forwards over that seam. The undercoat closes
 * around the neck even in the apartment's high camera. */
function pelt(m: Sculpt) {
  const random = noise(9982);
  const rim = (u: number, t: number, lift = 0, drop = 0): V => {
    const opening = lerp(0.555, 0.168, smooth(0.03, 0.88, t));
    const a = lerp(opening, TAU - opening, u);
    const s = Math.sin(a),
      c = Math.cos(a);
    const front = smooth(-0.25, 0.99, c);
    const lip = Math.exp(-Math.min(u, 1 - u) * 66);
    const bend = Math.sin(3.77 * t - 0.37);
    const roll = 3.1 * Math.cos(15 * a + t * 3) + 2.3 * Math.sin(27 * a - t * 4);
    const r = 98 + (79 - 22 * front) * bend + roll + lift - lip * 17;
    const z =
      1611 +
      4.5 * Math.sin(5 * a + 3 * t) +
      7 * Math.sin(t * 4.15) -
      151 * t -
      front * (67 + 42 * t) -
      drop -
      19 * lip * (1 - t);
    return [s * r, c * (r * 0.87 + 11) - 14 + front * (11 + 38 * t), z];
  };
  m.patch("fur", 82, 14, (u, t) => ({
    p: rim(u, t),
    uv: uv("straight", u, t, 0.13, t * 0.55),
    occlusion: 0.72,
  }));
  // Overlapping tufts carry the mid tones. A much finer set rides above
  // them and breaks up the outline without an alpha pass or another draw.
  for (const fine of [false, true]) {
    const n = fine ? 544 : 209;
    for (let i = 0; i < n; i++) {
      m.detail = i >= (fine ? 36 : 78);
      const a = (random() * 0.025 + i * 0.618034) % 1;
      const root = 0.007 + Math.pow(random(), 1.3) * 0.54;
      const reach = (0.216 + random() * 0.203) * (1 - root * 0.38);
      const width = fine ? 0.0009 + random() * 0.0025 : 0.013 + random() * 0.019;
      const sweep =
        (0.5 - a) * 0.021 - 0.026 * Math.cos(13 * a + root * 6) + (random() - 0.5) * 0.021;
      const flare = fine ? 18 + 13 * random() : 8 + 8 * random();
      const fall = (fine ? 17 : 9) + random() * 19;
      const dye = random();
      const x0 = random() * 0.64,
        y0 = random() * 0.31;
      m.patch("fur", fine ? 1 : 4, fine ? 3 : 6, (u, t) => {
        const x = (u - 0.5) * 2;
        const trail = sweep * t + (0.002 + 0.006 * dye) * Math.sin(5 * t + a * 16) * t;
        const q = Math.min(1, Math.max(0, a + trail + x * 0.5 * width * (1 - 0.975 * t)));
        const split = fine ? 0 : 0.037 * Math.sin(7 * x + 27 * a) * t * t;
        const v = root + reach * t + split;
        const lift = -4 + (flare - 3 * x * x) * Math.sin(t * 2.46) + t * 4;
        return {
          p: rim(q, v, lift, fall * t * t - (fine ? 16 : 12) * Math.sin(t * 3.2) * (1 - root)),
          uv: uv(
            "straight",
            x0 + u * (fine ? 0.01 : 0.094),
            y0 + 0.65 * t,
            dye,
            t,
            fine ? 1 : 0.45,
          ),
          occlusion: 0.49 + 0.5 * smooth(0, 0.75, t),
        };
      });
    }
  }
  m.detail = false;
}
export function trench(m: Sculpt) {
  m.part = "tails";
  m.joint = "pelvis";
  for (const side of [-1, 1] as const) train(m, side);
  m.joint = "chest";
  m.part = "stand";
  stormCollar(m);
  m.part = "fur";
  pelt(m);
}
