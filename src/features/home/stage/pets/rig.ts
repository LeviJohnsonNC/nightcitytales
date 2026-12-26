/** The bones both of them move on, a cat's and a dog's: a back that bends, four legs that find
 * the floor for themselves, a tail and two ears. A pose is a list of numbers, so any one of them
 * can turn into any other. In metres, standing at 0, 0 and looking down -y. */
import { cross, unit, type V3 } from "../view";

export const BONES = [
  "pelvis",
  "belly",
  "back",
  "chest",
  "neck",
  "head",
  "jaw",
  "eyes",
  "earL",
  "earR",
  "tail0",
  "tail1",
  "tail2",
  "tail3",
  "tail4",
  "tail5",
  "armL",
  "foreL",
  "pawL",
  "armR",
  "foreR",
  "pawR",
  "thighL",
  "shinL",
  "footL",
  "thighR",
  "shinR",
  "footR",
] as const;
export type BoneName = (typeof BONES)[number];
/** Where each of them starts, standing up; and where a leg's last one ends. */
export type Joints = Record<BoneName, V3> & Record<"toeL" | "toeR" | "tipL" | "tipR", V3>;

/** Degrees and metres. A foot is where its toes are, and how steeply it stands on them. */
export type Foot = readonly [x: number, y: number, z: number, heel: number];
export type PetPose = {
  /** Where its rump is, and how it is held: nose up, leaning over, and turned. */
  y: number;
  z: number;
  tip: number;
  lean: number;
  yaw: number;
  /** Its back, all told: arched up, bent round, and wrung. */
  arch: number;
  bend: number;
  neck: number;
  neckYaw: number;
  head: number;
  headYaw: number;
  headRoll: number;
  /** The tail: up from the back, then how much it goes on curling, and the same sideways. */
  tail: number;
  tailCurl: number;
  tailYaw: number;
  tailBend: number;
  /** How far back its ears are, and how open its eyes and its mouth. */
  ears: number;
  lids: number;
  jaw: number;
  /** Front left, front right, back left, back right. */
  fl: Foot;
  fr: Foot;
  hl: Foot;
  hr: Foot;
};
export const FEET = ["fl", "fr", "hl", "hr"] as const;

type M3 = readonly [V3, V3, V3];
export type Set3 = { r: M3; o: V3; from: V3; sz: number };
const ONE: M3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const by = (m: M3, v: V3): V3 => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];
const then = (a: M3, b: M3): M3 => [by(a, b[0]), by(a, b[1]), by(a, b[2])];
const back = (m: M3): M3 => [
  [m[0][0], m[1][0], m[2][0]],
  [m[0][1], m[1][1], m[2][1]],
  [m[0][2], m[1][2], m[2][2]],
];
const R = Math.PI / 180;
/** Nose up, then leaning over to its right, then turned to its left. */
function turned(up: number, lean = 0, yaw = 0): M3 {
  const [cu, su, cl, sl, cy, sy] = [
    Math.cos(up * R),
    Math.sin(up * R),
    Math.cos(lean * R),
    Math.sin(lean * R),
    Math.cos(yaw * R),
    Math.sin(yaw * R),
  ];
  const pitch: M3 = [
    [1, 0, 0],
    [0, cu, -su],
    [0, su, cu],
  ];
  const roll: M3 = [
    [cl, 0, -sl],
    [0, 1, 0],
    [sl, 0, cl],
  ];
  const spin: M3 = [
    [cy, sy, 0],
    [-sy, cy, 0],
    [0, 0, 1],
  ];
  return then(spin, then(pitch, roll));
}
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const far = (a: V3) => Math.hypot(a[0], a[1], a[2]);
/** Three directions for a length of leg, off which way it goes and which way is across. */
const along = (way: V3, side: V3): M3 => {
  const z = unit(way);
  const y = unit(cross(z, side));
  return [cross(y, z), y, z];
};
/** How a piece has turned that used to go one way and now goes another. */
const swung = (was: V3, now: V3, side: V3): M3 => then(along(now, side), back(along(was, ONE[0])));

export type Posed = Record<BoneName, Set3>;
export class Rig {
  constructor(readonly at: Joints) {}
  pose(p: PetPose): Posed {
    const { at } = this;
    const out = {} as Posed;
    const put = (name: BoneName, r: M3, o: V3, sz = 1) =>
      (out[name] = { r, o, from: at[name], sz });
    const on = (name: BoneName, parent: BoneName, r: M3, sz = 1) => {
      const up = out[parent];
      return put(name, then(up.r, r), plus(up.o, by(up.r, less(at[name], at[parent]))), sz);
    };
    put("pelvis", turned(p.tip, p.lean, p.yaw), [0, p.y, p.z]);
    // Bent evenly along it, so that it is a back and not three boards.
    const [a, b] = [-p.arch / 3, p.bend / 3];
    on("belly", "pelvis", turned(a, 0, b));
    on("back", "belly", turned(a, 0, b));
    on("chest", "back", turned(a, 0, b));
    on("neck", "chest", turned(p.neck, 0, p.neckYaw));
    on("head", "neck", turned(p.head, p.headRoll, p.headYaw));
    on("jaw", "head", turned(-p.jaw));
    on("eyes", "head", ONE, Math.max(0.12, p.lids));
    on("earL", "head", turned(p.ears, -p.ears * 0.5));
    on("earR", "head", turned(p.ears, p.ears * 0.5));
    on("tail0", "pelvis", turned(-p.tail, 0, p.tailYaw));
    for (let i = 1; i < 6; i++)
      on(
        `tail${i}` as BoneName,
        `tail${i - 1}` as BoneName,
        turned(-p.tailCurl / 5, 0, p.tailBend / 5),
      );
    const leg = (
      [top, mid, end]: readonly [BoneName, BoneName, BoneName],
      tip: V3,
      parent: BoneName,
      foot: Foot,
      knee: 1 | -1,
    ) => {
      const up = out[parent];
      const from = plus(up.o, by(up.r, less(at[top], at[parent])));
      const long = far(less(at[end], tip));
      const heel: V3 = [
        foot[0],
        foot[1] + Math.cos(foot[3] * R) * long,
        foot[2] + Math.sin(foot[3] * R) * long,
      ];
      const [l1, l2] = [far(less(at[mid], at[top])), far(less(at[end], at[mid]))];
      const reach = less(heel, from);
      const d = Math.min(l1 + l2 - 0.0015, Math.max(Math.abs(l1 - l2) + 0.004, far(reach)));
      const way = unit(reach);
      const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      // Elbows go back, and knees go forward and a little out.
      const pole = by(up.r, [(Math.sign(at[top][0]) || 1) * 0.35, knee, 0]);
      const k = pole[0] * way[0] + pole[1] * way[1] + pole[2] * way[2];
      const bend = unit(less(pole, times(way, k)));
      const joint = plus(from, plus(times(way, x), times(bend, h)));
      const ends = plus(from, times(way, d));
      const side = up.r[0];
      put(top, swung(less(at[mid], at[top]), less(joint, from), side), from);
      put(mid, swung(less(at[end], at[mid]), less(ends, joint), side), joint);
      const toe = plus(ends, less([foot[0], foot[1], foot[2]], heel));
      put(end, swung(less(tip, at[end]), less(toe, ends), side), ends);
    };
    leg(["armL", "foreL", "pawL"], at.toeL, "chest", p.fl, 1);
    leg(["armR", "foreR", "pawR"], at.toeR, "chest", p.fr, 1);
    leg(["thighL", "shinL", "footL"], at.tipL, "pelvis", p.hl, -1);
    leg(["thighR", "shinR", "footR"], at.tipR, "pelvis", p.hr, -1);
    return out;
  }
}
/** Where a spot on one of its bones has got to. */
export const spotOnBone = ({ r, o, from, sz }: Set3, p: V3): V3 => {
  const v = by(r, [p[0] - from[0], p[1] - from[1], (p[2] - from[2]) * sz]);
  return plus(o, v);
};

const between = (a: number, b: number, t: number) => a + (b - a) * t;
export function blended(a: PetPose, b: PetPose, t: number): PetPose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(a) as (keyof PetPose)[]) {
    const [p, q] = [a[k], b[k]];
    out[k] =
      typeof p === "number"
        ? between(p, q as number, t)
        : (p as Foot).map((v, i) => between(v, (q as Foot)[i]!, t));
  }
  return out as unknown as PetPose;
}
