import { add, type V } from "@/features/play/people/frames";
import { type Sculpt, type Tex, lerp, bell, smooth, TAU } from "./mesh";

// A cut from the unprinted area of the leather jacket. Use a consistent
// grain scale on pieces viewed together. Values are physical millimetres.
export const leather = (x: number, y: number, dye = 0.52, trim = 0, edge = 0): Tex => [
  1325 + x * 1.49,
  304 + y * 1.62,
  dye * 256,
  trim * 256,
  edge,
];
type Point = (u: number, t: number, d?: number) => V;
export function fold(
  m: Sculpt,
  path: Point,
  breadth: number,
  depth: number,
  dye: number,
  contrast: number,
) {
  const surface = (u: number, t: number, back: boolean) => {
    const hem = 1 - smooth(0.025, 0.114, t);
    const inset = back ? -9 : 0;
    const edge = Math.max(hem, 1 - smooth(0.015, 0.071, Math.min(u, 1 - u)));
    return {
      p: path(u, t, inset),
      uv: leather((u - 0.5) * breadth, t * depth, back ? dye * 0.55 : dye, contrast, edge),
      occlusion: (back ? 0.64 : 0.91) - 0.24 * t * t + 0.07 * edge,
    };
  };
  // The wearer's inside lining has an independent normal and the exposed
  // edges are rolled over the gap. A dark crease runs under the lip.
  for (const back of [false, true]) {
    m.patch("welt", 54, 15, (u, t) => surface(u, t, back), false, back);
  }
  m.patch(
    "welt",
    54,
    5,
    (u, v) => ({
      p: add(path(u, 0, -9 * v), [0, 0, 4.6 * Math.sin(v * Math.PI)]),
      uv: leather((u - 0.5) * breadth, v * 11, dye * 0.71, contrast, 0.9),
    }),
    false,
    true,
  );
  m.tube("rubber", 7, 54, (u) => path(u, 0.056, 0.28), 1.31);
  m.tube(
    "welt",
    6,
    54,
    (u) => path(u, 0.083, 1.34),
    1.44,
    (t) => ({
      uv: leather((t - 0.5) * breadth, 12, dye * 0.88, contrast, 0.99),
    }),
  );
  for (const u of [0, 1]) {
    m.tube("rubber", 8, 21, (t) => path(u, t, -4.2), 5.11);
    const line = u === 1 ? 0.989 : 0.011;
    m.tube(
      "welt",
      8,
      21,
      (t) => path(line, t, 1.4),
      2.61,
      (t) => ({
        uv: leather((line - 0.5) * breadth, t * depth, dye * 0.74, contrast, 0.87),
      }),
    );
    m.detail = true;
    m.tube("ink", 5, 18, (t) => path(u ? 0.982 : 0.018, t, 1), 0.79);
    for (let i = 0; i < 13; i++)
      m.tube("lining", 3, 2, (t) => path(line, (i + 0.12 + 0.61 * t) / 13, 4), 0.42);
    m.detail = false;
  }
}
/** The back cups the neck. Both fronts fold out above the tips of
 * the lapels, with a sharper crease on the overlapping side. */
export function stormCollar(m: Sculpt) {
  const path = (u: number, t: number, d = 0): V => {
    const opening = lerp(0.75, 0.31, t);
    const a = lerp(opening, TAU - opening, u);
    const s = Math.sin(a),
      c = Math.cos(a);
    const front = smooth(-0.24, 0.96, c);
    const overlap = smooth(0.39, 0.82, s) * front;
    const roll = 5 * bell(t - 0.034, 0.051) - 2.7 * bell(t - 0.118, 0.049);
    const fold = 15 * front * bell(t - 0.41, 0.26);
    const r = lerp(119, 96, t) + roll + fold + d + front * (13 - 7 * t);
    const z =
      lerp(1590 - 36 * front + 5 * overlap, 1457 - 96 * front, t) +
      4 * Math.sin(a * 2 + 0.17) * (1 - t) -
      9 * bell(c - 0.23, 0.25) * t;
    return [s * r, c * (r * 0.91 + 11) + lerp(-16, -11 + 52 * front, t), z];
  };
  fold(m, path, 282, 135, 0.52, 0);
  for (const side of [0, 1]) {
    const edge = side ? 0.974 : 0.026;
    const pin = path(edge, 0.175, 4);
    m.stud("frame", pin, [5.7, 4.1, 5.7]);
    m.stud("nickel", add(pin, [0, 2.5, 0]), [4.3, 3.1, 4.3]);
    m.stud("rubber", add(pin, [0, 4.8, 0]), [2.5, 1.7, 2.5]);
    m.tube("ink", 6, 13, (t) => path(edge, lerp(0.24, 0.46, t), 2), 2.7);
    m.tube("glow", 5, 13, (t) => path(edge, lerp(0.27, 0.42, t), 4.1), 1.28);
  }
}
