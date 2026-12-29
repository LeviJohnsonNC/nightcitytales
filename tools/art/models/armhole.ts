import { add, cross, mul, sub, unit, type V } from "@/features/play/people/frames";
import { type Sculpt, type Vertex, TAU, lerp, smooth, section, spow, bell } from "./mesh";
import { leather } from "./leather";
import type { Cut } from "./patterns";

// One line of stitching belongs to three pieces: the cut front/back,
// the folded binding and either a flesh or a metal arm. Both tiers need
// the same stations all the way around it (40 and 16, respectively).
export const STATIONS = 40;
const shoulder = 8;
const pit = 141;
const half = Math.PI / 2;
const drop = (s: number) => lerp(shoulder, pit, (1 - s) / 2);
export const opening = (d: number) => {
  const up = 1 - (2 * (d - shoulder)) / (pit - shoulder);
  return half - (0.655 + 0.054 * up) * Math.sqrt(Math.max(0, 1 - up * up));
};

// From the hollow at the neck over the trapezius and clavicle to the
// rib cage. Half span, anterior depth, posterior depth and centre line.
const ribs = [
  [-29, 66, 64, 65, -15],
  [-20, 88, 68, 76, -15],
  [-5, 131, 81, 91, -16],
  [8, 170, 91, 99, -17],
  [24, 183, 99, 109, -17],
  [46, 191, 108, 119, -16],
  [90, 190, 121, 128, -14],
  [128, 184, 129, 130, -11],
  [158, 177, 129, 129, -10],
  [174, 176, 127, 128, -9],
  [225, 172, 121, 125, -9],
];

export function upperBody(a: number, d: number, rise = 0): V {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const depth = section(ribs, d, c > 0 ? 2 : 3);
  const yoke = smooth(7, 41, d);
  // Start a little flatter over the shoulder blade. Turn the seam
  // towards the armpit rather than squeezing the top of the biceps.
  const z = 1503 - d;
  const x = s * (section(ribs, d, 1) + rise);
  const clavicle = bell(d - 38 + 0.21 * Math.abs(x), 11) * bell(Math.abs(x) - 85, 51);
  const y = spow(c, 0.99 - 0.15 * yoke) * (depth + rise + 2.7 * clavicle);
  return [x, y + section(ribs, d, 4), z];
}

export function socket(side: number, a: number): V {
  const d = drop(Math.sin(a));
  const angle = opening(d);
  return upperBody(side * (Math.cos(a) >= 0 ? angle : Math.PI - angle), d);
}

type Panel = (a: number, d: number, rise?: number) => Vertex;
export function sleeveless(m: Sculpt, cut: Cut, hem: number, panel: Panel) {
  // The upper and lower bands close at the side seam. The middle band
  // turns through exactly half of the socket on each face.
  const row = (t: number) =>
    t < 0.1
      ? lerp(-29, shoulder, t * 10)
      : t > 0.5
        ? lerp(pit, hem, 2 * t - 1)
        : drop(Math.cos(((t - 0.1) / 0.4) * Math.PI));
  for (const back of [false, true]) {
    m.patch("fabric", 40, 50, (u, t) => {
      const d = row(t);
      const a = (back ? Math.PI : 0) + (2 * u - 1) * opening(d);
      const v = panel(a, d);
      if (d >= shoulder && d <= pit) {
        const edge = Math.min(u, 1 - u);
        v.occlusion = (v.occlusion ?? 1) * (1 - 0.39 * bell(edge, 0.034));
      }
      return v;
    });
  }

  const old = m.cast;
  m.cast = false;
  for (const side of [-1, 1]) {
    const bound = (a: number, t: number, lift = 0): Vertex => {
      const v = socket(side, a);
      const tangent = unit(sub(socket(side, a + 0.001), socket(side, a - 0.001)));
      const d = 1503 - v[2];
      const angle = side * (Math.cos(a) >= 0 ? opening(d) : Math.PI - opening(d));
      const along = sub(upperBody(angle + 0.001, d), upperBody(angle - 0.001, d));
      const down = sub(upperBody(angle, d + 0.1), upperBody(angle, d - 0.1));
      const out = unit(cross(along, down));
      const inwards = mul(unit(cross(tangent, out)), side);
      const width = cut === "ribbed" ? 12 : 9;
      const roll = 1.3 + 2.6 * Math.sin(Math.PI * t) + 0.8 * bell(t - 0.8, 0.13);
      const p = add(v, add(mul(inwards, width * t - 2), mul(out, lift + roll)));
      return {
        p,
        uv:
          cut === "clubber"
            ? [70 * a, t * width, width, 28, 0.28]
            : cut === "ribbed"
              ? [85 * a, t * width]
              : leather(62 * Math.sin(a), 83 * Math.cos(a) + t * width, 0.35, 0, 0.2),
        occlusion: 0.63 + 0.35 * Math.sin(Math.PI * t),
      };
    };
    m.ring(
      cut === "ribbed" ? "knit" : cut === "clubber" ? "belting" : "welt",
      STATIONS,
      6,
      bound,
      side > 0,
    );
    m.tube("rubber", 7, STATIONS, (t) => bound(TAU * t, 0, -1.48).p, 3.1);
    m.detail = true;
    m.tube("frame", 5, STATIONS, (t) => bound(TAU * t, 0.9, 0.22).p, 1.11);
    m.detail = false;
  }
  m.cast = old;
}
