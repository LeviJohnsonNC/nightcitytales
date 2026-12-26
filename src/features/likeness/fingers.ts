import { add, mul, sub, type Frame, type V } from "../play/people/frames";
import type { Made } from "../play/people/peopleSheet";
import { Sculpt, tau } from "./sculpt";

// Hand coordinates in mm. Y runs from the wrist out through the fingers.
// The same knuckles fit a glove, a bare hand and a metal hand. The thumb
// stays opposed while each finger opens around its own three joints.
export function fingers(b: Sculpt, hand: Frame, side: 1 | -1, mat: "skin" | "leather" | "metal") {
  b.attach(side === 1 ? "handR" : "handL", hand.o);
  const point = (x: number, y: number, z: number) =>
    add(add(mul(hand.x, x), mul(hand.y, y)), mul(hand.z, z));
  const metal = mat === "metal";
  if (!metal) {
    b.sheet(mat, 14, 7, (u, t) => {
      const r = [0.16, 0.87, 1, 1, 1, 0.96, 0.78, 0.07][Math.round(t * 7)]!;
      return point(
        -Math.sin(tau * u) * r * (32 - t * 13),
        -19 + t * 95,
        Math.cos(tau * u) * r * (32 + t * 12),
      );
    });
    if (mat === "leather") {
      b.sheet("trim", 12, 1, (u, t) =>
        point(-Math.sin(tau * u) * 32, 12 + 4 * t, Math.cos(tau * u) * 38),
      );
    }
  }
  b.strand(
    mat,
    [
      point(side * 14, 14, -21),
      point(side * 32, 40, -37),
      point(side * 35, 62, -31),
      point(side * 26, 75, -26),
    ],
    [16, 14, 12, 8],
    1,
    8,
  );
  for (let i = 0; i < 4; i++) {
    const knuckle = (i - 1.5) * 19;
    const reach = [-4, 0, -5, -18][i]!;
    const finger = 8 + (side > 0 ? 0 : 4) + i;
    // Rings at extension and flexion share topology. Bands at the
    // finger joints stay welded to the rest of a mechanical hand.
    const profile = (open: boolean, u: number, t: number): V => {
      const k = Math.round(t * 8);
      const size = [10, 10, 10, 9.8, 9.4, 9.1, 8.6, 7.6, 2.7][k]!;
      const a =
        (open
          ? [-0.04, 0, 0.05, 0.08, 0.1, 0.12, 0.14, 0.21, 0.28]
          : [0, 0.1, 0.55, 1.3, 1.71, 2.08, 2.92, 3.14, 3.19])[k]! * side;
      const x =
        (open
          ? [-13, -13, -12, -11, -10, -8, -6, -5, -3]
          : [-13, -15, -12, -2, 10, 22, 29, 29, 28])[k]! * side;
      const y = open
        ? [42, 61, 76, 93, 106, 117, 129, 139, 145][k]! + reach * t
        : [42, 61, 73, 84, 85, 81, 70, 63, 57][k]! + reach * 0.31;
      const d = -Math.sin(tau * u) * size;
      return point(
        x + d * Math.cos(a),
        y - d * Math.sin(a),
        knuckle * (1 + (open ? 0.24 : 0.04) * t) + Math.cos(tau * u) * size,
      );
    };
    const segment = (material: Made, start: number, end: number) => {
      const sample = (open: boolean, u: number, t: number) =>
        profile(open, u, (start + t * (end - start)) / 8);
      b.flex(finger, (_, u, t) => sub(sample(true, u, t), sample(false, u, t)));
      b.sheet(material, 7, end - start, (u, t) => sample(false, u, t));
    };
    if (metal) {
      segment(mat, 0, 3);
      segment("inner", 3, 4);
      segment(mat, 4, 6);
      segment("dark", 6, 7);
      segment(mat, 7, 8);
    } else segment(mat, 0, 8);
  }
  b.flex(0);
}
