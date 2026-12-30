/** The bones a moving person is pulled about by, and where each of them is in a pose. */
import { add, along, at, cross, dot, len, mix, mul, sub, unit, type Frame, type V } from "./frames";
import type { Pose, Skeleton } from "./skeleton";

/** The order they are numbered in, which is in every file (`tools/art/people/mesh.ts`). */
export const BONES = [
  "pelvis",
  "chest",
  "head",
  "armR",
  "foreR",
  "handR",
  "armL",
  "foreL",
  "handL",
  "thighR",
  "shinR",
  "footR",
  "thighL",
  "shinL",
  "footL",
  "hemFR",
  "hemFL",
  "hemBL",
  "hemBR",
  "grip",
] as const;
export type Bone = (typeof BONES)[number];
export type Bones = Record<Bone, Frame>;

/** How they stand to be cut into triangles: arms out, so nothing touches anything else. */
export const REST: Pose = {
  hip: [0, 0, 0.936],
  right: [0.55, 0.05, 1.07],
  left: [-0.55, 0.05, 1.07],
  rightElbow: [0.2, -1, -0.35],
  leftElbow: [-0.2, -1, -0.35],
  rightFoot: [0.17, 0, 0.08],
  leftFoot: [-0.17, 0, 0.08],
  rightToe: [0.12, 1, 0],
  leftToe: [-0.12, 1, 0],
  aim: [0, 1, 0],
};
/** How high up the hips a hem is held. */
const HEM = 0.06;

/** A limb's own frame: y down it, z the way it bends. */
const bone = (from: V, to: V, bends: V): Frame => along(from, sub(to, from), bends);
/** Preserve one elbow axis through a deep fold. Below a handspan
 * of reach the forearm points back past the shoulder. Deriving its
 * plane independently from the pole then reverses it in one frame. */
export function elbowFrames(from: V, joint: V, end: V, out: V) {
  const x = unit(cross(sub(end, from), out));
  const upper = unit(sub(joint, from)),
    lower = unit(sub(end, joint));
  return [
    { o: from, x, y: upper, z: cross(x, upper) },
    { o: joint, x, y: lower, z: cross(x, lower) },
  ] as const;
}
/** Carry the weapon's top through an overhead lift. Projecting world up
 * onto a nearly vertical aim and switching axes flips one side of the
 * arc. The shortest rotation from forward to aim has a stable up vector
 * there. Ease into it before the pole and keep ordinary sights level. */
export function gripUp([x, y, z]: V): V {
  const up: V = [0, 0, 1];
  if (1 + y < 1e-7) return up;
  const slope = Math.abs(z) / (1 + Math.min(0, y));
  if (slope <= 0.56) return up;
  const k = z / (1 + y);
  const rotated: V = [-x * k, -z, 1 - z * k];
  if (slope >= 0.89) return rotated;
  const t = (slope - 0.56) / 0.33;
  return mix(up, rotated, t * t * (3 - 2 * t));
}

/** Which way a limb bends, or `last` where it is straight and does not say. */
function bendOf(from: V, joint: V, end: V, last: V): V {
  const dir = unit(sub(end, from));
  const out = sub(sub(joint, from), mul(dir, dot(sub(joint, from), dir)));
  return len(out) > 0.004 ? unit(out) : last;
}

/** `to`, or as near it as a turn away from `from` with this cosine goes. */
function within(from: V, to: V, cos: number): V {
  const by = dot(from, to);
  if (by >= cos) return to;
  const side = unit(sub(to, mul(from, by)));
  return add(mul(from, cos), mul(side, Math.sqrt(1 - cos * cos)));
}

export type Hems = Record<"FR" | "FL" | "BL" | "BR", readonly [number, number]>;
/** Where every bone is, from a skeleton and how far each corner of a hem has swung (forward
 * and to their right, as a slope). */
export function bonesOf(
  k: Skeleton,
  hems?: Hems,
  /** How far their right wrist can turn to point what is in it, as a cosine. Without one it
   * points wherever it is told and the hand stays in line with the arm. */
  wrist?: number,
): Bones {
  const limb = (from: V, joint: V, end: V, plane: V) => {
    const out = bendOf(from, joint, end, plane);
    return [bone(from, joint, out), bone(joint, end, out)] as const;
  };
  const arm = (side: "r" | "l") => {
    const a = k.arms[side];
    const [upper, fore] = elbowFrames(a.from, a.elbow, a.wrist, a.bent);
    return { upper, fore, hand: { ...fore, o: a.wrist } };
  };
  const leg = (side: "r" | "l") => {
    const a = k.legs[side];
    const [thigh, shin] = limb(a.from, a.knee, a.ankle, k.pelvis.y);
    return { thigh, shin, foot: along(a.ankle, a.toe) };
  };
  const [ar, al, lr, ll] = [arm("r"), arm("l"), leg("r"), leg("l")];
  const hem = (name: keyof Hems): Frame => {
    const [forward, right] = hems?.[name] ?? [0, 0];
    const f = k.pelvis;
    const down = unit(add(mul(f.z, -1), add(mul(f.y, forward), mul(f.x, right))));
    const z = mul(down, -1);
    const x = unit(sub(f.x, mul(z, dot(f.x, z))));
    return { o: at(f, [0, 0, HEM]), x, y: cross(z, x), z };
  };
  const held = k.arms.r.wrist,
    fore = unit(sub(held, k.arms.r.elbow));
  let aim = k.aim;
  let hand = fore;
  if (wrist !== undefined) {
    aim = within(fore, aim, wrist);
    // The hand goes some of the way with it, and the gun the rest.
    hand = within(fore, unit(add(fore, mul(aim, 1.2))), 0.7);
    ar.hand = along(held, hand, ar.fore.z);
  }
  const grip = along(add(held, mul(hand, 0.045)), aim, gripUp(aim));
  return {
    pelvis: k.pelvis,
    chest: k.chest,
    head: k.head,
    armR: ar.upper,
    foreR: ar.fore,
    handR: ar.hand,
    armL: al.upper,
    foreL: al.fore,
    handL: al.hand,
    thighR: lr.thigh,
    shinR: lr.shin,
    footR: lr.foot,
    thighL: ll.thigh,
    shinL: ll.shin,
    footL: ll.foot,
    hemFR: hem("FR"),
    hemFL: hem("FL"),
    hemBL: hem("BL"),
    hemBR: hem("BR"),
    grip,
  };
}
