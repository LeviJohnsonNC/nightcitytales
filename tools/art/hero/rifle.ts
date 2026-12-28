import { REST, bonesOf, type Bones } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import {
  add,
  along,
  at,
  len,
  mix,
  mul,
  sub,
  type V,
  type Frame,
} from "@/features/play/people/frames";
import { Sculpt, lerp, smooth, type Vertex } from "./mesh";

// Cosmetic fitting in the same frame as the hand-held game asset.
// The grip, trajectory, dimensions at the muzzle and animation stay put.
const rest = bonesOf(skeleton(REST, { woman: false, build: 1 })).grip;
const point = (x: number, y: number, z: number) =>
  mul(at(rest, [x * 0.001, y * 0.001, z * 0.001]), 1000);
type Section = readonly [
  along: number,
  bottom: number,
  top: number,
  u: number,
  v1: number,
  v2: number,
];

export function rifle(m: Sculpt) {
  m.rifle = true;
  m.joint = "grip";
  // Bevelled shells sampled on both sides. Keeping a section at every
  // break in the silhouette preserves the corners in the board mesh.
  const shell = (w: number, rows: Section[]) => {
    const n = rows.length - 1;
    const steps = Math.round(n * (m.room ? 2.5 : 2));
    const patch = (u: number, v: number, side: number): Vertex => {
      const k = Math.min(n - 1, Math.floor(u * n));
      const q = (i: number) => lerp(rows[k]![i]!, rows[k + 1]![i]!, u * n - k);
      const bevel = Math.min(1, (1 - Math.abs(2 * v - 1)) * 5);
      const edge = 0.84 + 0.16 * bevel;
      return {
        p: point(side * w * edge, q(0), lerp(q(2), q(1), v)),
        uv: [q(3), lerp(q(4), q(5), v)],
        occlusion: 0.84 + 0.16 * bevel,
      };
    };
    for (const side of [-1, 1])
      m.patch("prop", steps, 12, (u, v) => patch(u, v, side), false, side === 1);
    for (const edge of [0, 1]) {
      m.patch("prop", steps, 4, (u, v) => patch(u, edge, 2 * v - 1), false, !edge);
      m.patch("prop", 5, 8, (u, v) => patch(edge, v, 2 * u - 1), false, !edge);
    }
  };
  // Stock, receiver and forward housing share the image's diagonal stripe.
  shell(21, [
    [-321, -42, 55, 51, 103, 281],
    [-311, -49, 67, 71, 86, 287],
    [-285, -49, 68, 95, 86, 283],
    [-255, -16, 70, 147, 89, 232],
    [-153, -15, 70, 331, 90, 227],
    [-116, 8, 69, 359, 106, 173],
  ]);
  shell(27, [
    [-122, 14, 71, 368, 91, 163],
    [-111, 9, 81, 388, 77, 169],
    [-68, 9, 82, 460, 75, 167],
    [116, 7, 82, 724, 75, 178],
    [209, 5, 82, 872, 75, 185],
    [221, 13, 74, 884, 84, 174],
  ]);
  shell(24, [
    [215, 18, 73, 892, 86, 170],
    [244, 14, 73, 925, 84, 171],
    [416, 15, 73, 1153, 84, 170],
    [440, 27, 66, 1177, 92, 153],
  ]);
  shell(17, [
    [56, -109, 14, 655, 185, 337],
    [65, -112, 14, 668, 184, 341],
    [116, -112, 14, 746, 185, 340],
    [124, -106, 14, 749, 188, 333],
  ]);
  shell(16, [
    [-25, 85, 111, 537, 19, 57],
    [-16, 83, 119, 553, 11, 61],
    [116, 83, 119, 769, 10, 60],
    [129, 89, 110, 779, 17, 54],
  ]);
  shell(11, [
    [-18, 76, 86, 561, 61, 65],
    [110, 76, 86, 755, 61, 65],
  ]);
  shell(13, [
    [111, 71, 88, 797, 64, 78],
    [325, 70, 88, 1022, 64, 78],
  ]);
  shell(17, [
    [-57, -83, -69, 401, 300, 318],
    [-28, -86, 12, 433, 214, 323],
    [-7, -79, 14, 468, 187, 318],
    [16, 4, 14, 510, 186, 216],
  ]);
  for (const [start, end, r, u0, u1] of [
    [427, 617, 12, 1194, 1374],
    [438, 456, 16, 1187, 1200],
    [595, 655, 18, 1378, 1485],
    [654, 663, 16, 1478, 1491],
  ] as const) {
    m.ring("prop", 22, 10, (a, t) => ({
      p: point(r * Math.sin(a), lerp(start, end, t), 50 + r * Math.cos(a)),
      uv: [lerp(u0, u1, t), 113 + Math.cos(a) * -(r > 14 ? 21 : 14)],
    }));
  }
  m.tube("rubber", 16, 3, (t) => point(0, 661 + 3 * t, 50), 14);
  m.stud("ink", point(0, 663, 50), [13, 2, 13]);
  for (const side of [-1, 1]) {
    for (const [y, z] of [
      [-235, 46],
      [-96, 62],
      [202, 63],
      [428, 60],
      [412, 29],
    ]) {
      m.stud(
        "frame",
        point((y! < -120 ? 20 : y! > 221 ? 23 : 26) * side, y!, z!),
        [2.6, 4, 4],
        {},
        8,
      );
    }
    m.tube("glow", 6, 4, (t) => point(27.1 * side, lerp(81, 143, t), 47), 1.25);
    m.tube("frame", 6, 8, (t) => point(24 * side, 242 + 45 * t, 24 + 37 * t), 2.6);
  }
  m.tube("rubber", 8, 4, (t) => point(0, 55 * t + 1, -22), 3.7);
  m.tube("rubber", 8, 4, (t) => point(0, 57, -22 + 33 * t), 3.7);
  m.rifle = false;
}

/** Orient the sculpted palms around their two contact points. Blend
 * away when the support hand is reaching elsewhere. Never edit the rig. */
export function supporting(bones: Bones): Bones {
  const grip = bones.grip;
  const wrap = (fore: Frame, hand: Frame, target: V, dir: V, out: V, ahead: V) => {
    const point = at(grip, target);
    const hold = smooth(0.21, 0.114, len(sub(point, hand.o)));
    const o = mix(hand.o, point, hold);
    const up = add(mul(out, Math.sin(0.39)), mul(ahead, -Math.cos(0.39)));
    const fitted = along(o, mix(hand.y, dir, hold), mix(hand.z, up, hold));
    const reach = sub(o, fore.o);
    const lower = along(fore.o, reach, fore.z);
    lower.y = mul(lower.y, len(reach) / len(sub(hand.o, fore.o)));
    return [lower, fitted] as const;
  };
  const { x, y, z } = grip;
  const [foreR, handR] = wrap(bones.foreR, bones.handR, [0.025, -0.054, -0.019], y, x, z);
  const [foreL, handL] = wrap(
    bones.foreL,
    bones.handL,
    [-0.062, 0.283, -0.012],
    add(add(mul(x, 0.9), mul(y, 0.42)), mul(z, 0.123)),
    mul(z, -1),
    add(mul(y, 0.9), mul(x, -0.42)),
  );
  return { ...bones, foreR, foreL, handR, handL };
}
