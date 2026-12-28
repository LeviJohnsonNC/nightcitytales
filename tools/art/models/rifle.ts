import { REST, bonesOf } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { at, mul } from "@/features/play/people/frames";
import { Sculpt, lerp, type Vertex } from "./mesh";

// Cosmetic fitting in the same frame as the hand-held game asset.
// The grip, trajectory, dimensions at the muzzle and animation stay put.
const rest = bonesOf(skeleton(REST, { woman: false, build: 1 })).grip;
export const point = (x: number, y: number, z: number) =>
  mul(at(rest, [x * 0.001, y * 0.001, z * 0.001]), 1000);
type Section = readonly [
  along: number,
  bottom: number,
  top: number,
  u: number,
  v1: number,
  v2: number,
];

export function surfaces(m: Sculpt) {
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
    // Cut a full swatch for the narrow faces. Continuing the side UVs
    // here smears one row of highlight over the entire gun in the high
    // camera. Worn edges catch a thin line of the key on the bevel.
    for (const edge of [0, 1]) {
      m.patch(
        "prop",
        steps,
        6,
        (u, v) => {
          const { p } = patch(u, edge, 2 * v - 1);
          const rim = Math.abs(v * 2 - 1);
          return {
            p: [p[0], p[1], p[2] + (edge ? -1 : 1) * (1 - rim ** 4) * Math.min(1.4, w * 0.063)],
            uv: [911 + 236 * u, 95 + 65 * v],
            occlusion: 0.93 + 0.07 * rim,
          };
        },
        false,
        !edge,
      );
      m.patch(
        "prop",
        5,
        8,
        (u, v) => ({
          p: patch(edge, v, 2 * u - 1).p,
          uv: [117 + 132 * v, 115 + 55 * u],
          occlusion: 0.94,
        }),
        false,
        !edge,
      );
    }
  };
  return shell;
}

/** A short ceramic strip, worn central recess and three fine ticks. The
 * indicator picks up the wearer's tint. This is trim, never an ammo HUD. */
export function indicator(m: Sculpt, y: number, z: number, w = 13) {
  const slot = (t: number, dx: number, h = 0) => point(dx, y + t * 48, z + 1 + h);
  m.tube("frame", 7, 4, (t) => slot(t, 0), 4.63);
  for (const side of [-1, 1]) {
    m.tube("frame", 6, 4, (t) => slot(t, side * (w - 4)), 3.65);
    m.detail = true;
    m.tube("nickel", 5, 4, (t) => slot(t * 0.83, side * (w - 3), 3.46), 0.76);
    m.detail = false;
  }
  for (const i of [0, 1, 2])
    m.tube(
      i === 2 ? "brass" : "glow",
      6,
      3,
      (t) => slot(0.094 + i * 0.276 + t * 0.162, 0, 4.43),
      2.18,
    );
}

export function rifle(m: Sculpt) {
  m.part = "rifle";
  m.cast = true;
  m.joint = "grip";
  const shell = surfaces(m);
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
    [654, 675, 16, 1478, 1491],
  ] as const) {
    m.ring("prop", 22, 10, (a, t) => ({
      p: point(r * Math.sin(a), lerp(start, end, t), 50 + r * Math.cos(a)),
      uv: [lerp(u0, u1, t), 113 + Math.cos(a) * -(r > 14 ? 21 : 14)],
    }));
  }
  m.tube("rubber", 16, 3, (t) => point(0, 673 + 3 * t, 50), 14);
  m.stud("ink", point(0, 675, 50), [13, 2, 13]);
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
  indicator(m, -9, 119);
  // Forward sight glass and offset notches on the narrow spine.
  m.stud("frame", point(0, 129, 99), [14.7, 6, 11.8], {}, 11);
  m.stud("lens", point(0, 134, 99), [10.8, 2.9, 8.65], {}, 12);
  m.stud("glow", point(3.1, 136, 102), [3.4, 1.9, 2.04], {}, 7);
  for (const s of [-1, 1]) {
    m.tube("frame", 7, 5, (t) => point(11.4 * s, 144 + 172 * t, 87), 3.5);
    m.tube("nickel", 6, 8, (t) => point(15 * s, 278 + 113 * t, 73), 1.41);
  }
  for (let i = 0; i < 8; i++) {
    const y = 154 + 21 * i;
    m.tube(
      i === 0 || i === 7 ? "nickel" : "frame",
      7,
      4,
      (t) => point((t - 0.5) * 21, y + 3 * t, 89),
      3.84,
    );
  }
  m.tube("rubber", 8, 4, (t) => point(0, 55 * t + 1, -22), 3.7);
  m.tube("rubber", 8, 4, (t) => point(0, 57, -22 + 33 * t), 3.7);
  m.cast = true;
}
