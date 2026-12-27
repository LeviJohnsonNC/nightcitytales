import type { Likeness } from "@/engine/likeness";
import type { V } from "../play/people/frames";
import { Sculpt, tau } from "./sculpt";

const bell = (v: number, r: number) => Math.exp(-((v / r) ** 2));
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const sCurve = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

// Horizontal sections of the skull, from chin to crown. Interpolate the
// jaw angle separately from the bite so every scar and piercing can land
// on the finished face. Positive Y is forward, eye height is zero.
type Section = readonly [
  height: number,
  radius: number,
  front: number,
  centre: number,
  rear: number,
];
const skull: Section[] = [
  [-112, 0, 65, 65, 65],
  [-110, 16, 75, 61, 46],
  [-103, 31, 83, 50, 23],
  [-91, 45, 85, 30, -4],
  [-77, 56, 82, 6, -23],
  [-65, 62, 85, -5, -40],
  [-46, 67, 86, -11, -74],
  [-27, 74, 86, -10, -97],
  [-14, 77, 86, -7, -107],
  [0, 77, 85, -6, -110],
  [17, 76, 89, -7, -111],
  [34, 77, 89, -8, -109],
  [52, 76, 85, -9, -103],
  [68, 71, 75, -10, -95],
  [88, 62, 59, -11, -81],
  [107, 46, 38, -11, -60],
  [119, 27, 16, -10, -36],
  [124, 0, -9, -9, -9],
];
function section(z: number) {
  let j = 1;
  while (j < skull.length - 1 && z > skull[j]![0]) j++;
  const a = skull[Math.max(0, j - 2)]!,
    b = skull[j - 1]!,
    c = skull[j]!,
    d = skull[Math.min(skull.length - 1, j + 1)]!;
  const h = c[0] - b[0],
    u = clamp((z - b[0]) / h);
  const curve = (key: 1 | 2 | 3 | 4) => {
    const m0 = (h * (c[key] - a[key])) / (c[0] - a[0]),
      m1 = (h * (d[key] - b[key])) / (d[0] - b[0]);
    return (
      b[key] + u * m0 + u * u * ((3 - 2 * u) * (c[key] - b[key]) + (u - 2) * m0 + (u - 1) * m1)
    );
  };
  return { rx: curve(1), face: curve(2), axis: curve(3), back: curve(4) };
}

export function anatomy(b: Sculpt, f: Likeness) {
  const [cheek, jaw, length] = {
    angular: [0, -4, 2],
    round: [4, 5, -6],
    long: [-4, -2, 7],
    heart: [2, -7, -3],
    square: [2, 8, 1],
    oval: [0, 0, 0],
  }[f.face] as [number, number, number];
  const width = f.frame === "curved" ? -2.2 : 2.1;
  const chin = (f.frame === "curved" ? 105 : 112) + length;
  const scale = (z: number) => (z > 0 ? z : (z * 112) / chin);
  const temple = (z: number) =>
    width +
    (f.frame === "curved" ? -4.5 * bell(z + 76, 29) : 0) +
    (cheek * bell(z + 22, 33) + jaw * bell(z + 75, 28)) * (1 - sCurve((-z - 89) / 23));
  const rx = (z: number) => {
    const h = scale(z);
    return Math.max(
      0.2,
      section(h).rx + temple(h) * sCurve((h + 112) / 22) * sCurve((124 - h) / 28),
    );
  };
  const wide = f.nose === "wide",
    narrow = f.nose === "narrow";
  const tip = wide ? 14.5 : narrow ? 9 : 11.1,
    wing = wide ? 14.2 : narrow ? 9 : 11.8;
  const brow = f.brow === "heavy" ? 8 : f.brow === "fine" ? 3.4 : 5;
  const age = f.age === "weathered" ? 1 : f.age === "mature" ? 0.48 : 0;
  const front = (x: number, z: number) => {
    const h = scale(z),
      w = rx(z),
      ax = Math.abs(x),
      s = section(h);
    const edge = Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
    const plane = s.axis + (s.face - s.axis) * edge ** (0.81 - 0.14 * bell(h + 62, 38));
    const malar = 6.9 * bell(ax - 46, 18) * bell(h + 21, 15);
    const orbit = (8.3 + age) * bell(ax - 32, 20) * bell(z, 11.8);
    const arch = brow * bell(ax - 30, 26) * bell(z - 14 - 0.095 * (ax - 31), 9.3);
    const hollow = (f.face === "round" ? 2 : 5.7) * bell(ax - 50, 16) * bell(h + 44, 21);
    const fold = (0.9 + 1.55 * age) * bell(ax - 19 + 0.48 * (h + 37), 4.8) * bell(h + 53, 17);
    const shift = f.nose === "crooked" ? 4 * bell(z + 17, 16) : 0.5 * bell(z + 24, 19);
    const bridge = (18 * bell(z + 11, 28) + 15 * bell(z + 30, 9.1)) * bell(x - shift, tip);
    const nose =
      bridge +
      11.3 * bell(z + 34, 6.9) * bell(ax - wing, 6.5) +
      5 * bell(x - shift, 4.3) * bell(z + 37, 5.9) -
      3.6 * bell(ax - 8, 3.7) * bell(z + 38, 3);
    const bite =
      6 * bell(x, 29) * bell(h + 57, 15) +
      (f.frame === "curved" ? 1.1 : 3.4) * bell(x, 23) * bell(h + 91, 12);
    const lip =
      1.3 * bell(ax - 4.5, 2.1) * bell(z + 47, 6) -
      1.1 * bell(x, 3.1) * bell(z + 47, 7) -
      2.3 * bell(x, 16) * bell(h + 73, 5.6) -
      1.7 * bell(ax - 24, 4) * bell(h + 58, 7);
    const asymmetry = 0.8 * Math.sin(x * 0.065) * bell(z + 13, 56);
    return plane + edge * (malar - orbit + arch - hollow - fold + nose + bite + lip + asymmetry);
  };
  // Put the tightest grid on the face, where the nostril, eye fold and
  // philtrum need it. The back of the skull has much less curvature.
  const surface = (a: number, z: number): V => {
    const c = Math.cos(a),
      x = rx(z) * Math.sin(a);
    const s = section(scale(z));
    return [x, c > 0 ? front(x, z) : s.axis + (s.axis - s.back) * c, z];
  };
  b.sheet("skin", 88, 71, (u, v) =>
    surface(
      tau * (u - 0.5) - 0.59 * Math.sin(tau * (u - 0.5)),
      -chin + 0.04 + (chin + 124 - 0.08) * v,
    ),
  );
  const on = (x: number, z: number, lift = 1.2): V => [x, front(x, z) + lift, z];
  return { width, chin, length, rx, front, on, wing, surface };
}
