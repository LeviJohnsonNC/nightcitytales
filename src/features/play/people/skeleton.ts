/** The bones somebody hangs on, from where their hands and feet are. Shared by the tool
 * that sculpts the people and by whatever moves them in a fight, so that both of them
 * mean the same elbow. */
import {
  WORLD,
  add,
  at,
  dot,
  cross,
  len,
  mix,
  mul,
  sub,
  rad,
  turned,
  unit,
  type Frame,
  type V,
} from "./frames";

/** Metres, for somebody 1.8 m tall: x to their right, y the way they face, z up. */
export type Pose = {
  hip: V;
  hipYaw?: number;
  /** Drop the hip over the unweighted leg, independently of the shoulders. */
  hipRoll?: number;
  lean?: number;
  yaw?: number;
  roll?: number;
  /** Turn and nod, on top of the way the chest is going. */
  head?: readonly [number, number];
  right: V;
  left: V;
  /** Which way each elbow goes. */
  rightElbow?: V;
  leftElbow?: V;
  rightFoot: V;
  leftFoot: V;
  rightToe?: V;
  leftToe?: V;
  rightKnee?: V;
  leftKnee?: V;
  palms?: boolean;
  /** Signed contact of a free hand with the pocket, right positive. */
  pocket?: number;
  /** Each hand settling on a strap or sleeve, right then left. */
  cuffs?: readonly [number, number];
  /** Right and left wrist turn, then the finger action at contact. */
  wrists?: readonly [number, number, number];
  /** Contact with a shouldered sight, blended by the pose springs. */
  sight?: number;
  /** Which way whatever is in the right hand points. */
  aim?: V;
  /** Held in both hands, or on the way there, and how far along it the other one is. */
  both?: boolean | number;
  grab?: number;
  /** How the hem of a long coat moves. */
  sway?: readonly [number, number];
  /** How far a shoulder goes with the hand it is reaching with, for somebody who moves. */
  give?: number;
  /** Which way each limb was bent a moment ago, so that a straight one does not flip over. */
  bent?: Bent | null;
};
export type Bent = Record<"ar" | "al" | "lr" | "ll", V>;

/** Two bones from `a` reaching for `b`, bending towards `pole`. */
export function bend(a: V, b: V, l1: number, l2: number, pole: V, last?: V) {
  const to = sub(b, a);
  // The target can pass through the socket when an action reverses.
  // Stay inside the two-link chain's reachable annulus at both limits.
  const distance = len(to);
  const reach = Math.max(Math.abs(l1 - l2) + 0.0001, Math.min(distance, (l1 + l2) * 0.996));
  const dir: V = distance > 1e-7 ? mul(to, 1 / distance) : [0, 1, 0];
  if (last) {
    // The nearer it is asked to bend along itself, the more it stays as it was.
    const way = unit(pole);
    const said = len(sub(way, mul(dir, dot(way, dir))));
    pole = add(way, mul(last, Math.max(0, 0.6 - said) * 1.6));
  }
  const x = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const offset = sub(pole, mul(dir, dot(pole, dir)));
  const side =
    len(offset) > 1e-7
      ? unit(offset)
      : unit(cross(dir, Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  return { joint: add(a, add(mul(dir, x), mul(side, h))), end: add(a, mul(dir, reach)), side };
}

export type Proportions = { woman?: boolean | undefined; build?: number | undefined };
export const shoulderOffset = ({ woman, build }: Proportions) =>
  (woman ? 0.163 : 0.192) * (1 + ((build ?? 1) - 1) * 0.55);

const hipOffset = (spec: Proportions) => (spec.woman ? 0.098 : 0.094);
const THIGH = 0.435,
  SHIN = 0.425;
export const UPPER = 0.285,
  FORE = 0.262;
export const armReach = (bendDegrees: number) =>
  Math.sqrt(UPPER ** 2 + FORE ** 2 + 2 * UPPER * FORE * Math.cos(bendDegrees * rad));

/** Height at which the first knee would lock. Both sockets turn with
 * the belt, so using ankle separation alone can leave a boot hovering. */
export function standingHeight(
  pose: Pick<Pose, "hip" | "hipYaw" | "hipRoll" | "lean" | "rightFoot" | "leftFoot">,
  spec: Proportions,
  reserve: number,
) {
  const pelvis = turned(
    WORLD,
    [pose.hip[0], pose.hip[1], 0],
    pose.hipYaw ?? 0,
    (pose.lean ?? 0) * 0.45,
    pose.hipRoll ?? 0,
  );
  const reach = THIGH + SHIN - reserve;
  const limit = (side: number, foot: V) => {
    const [x, y, z] = at(pelvis, [side * hipOffset(spec), 0, -0.015]);
    return (
      foot[2] - z + Math.sqrt(Math.max(0, reach ** 2 - (foot[0] - x) ** 2 - (foot[1] - y) ** 2))
    );
  };
  return Math.min(limit(1, pose.rightFoot), limit(-1, pose.leftFoot));
}

/** The lumbar curve carries the rib cage back toward centre as one hip
 * lifts. A straight pivot at the belt would tip the whole head sideways.
 * Keep the same frame for contacts on a moving jacket and the skeleton. */
export function chestFrame(
  hip: V,
  yaw: number,
  lean: number,
  roll: number,
  hipRoll: number,
): Frame {
  const spine = turned(WORLD, hip, yaw, lean, roll);
  const across = 0.32 * Math.sin(hipRoll * rad);
  return { ...spine, o: at(spine, [across, -0.012, 0.405]) };
}

/** The same moving landmarks for the reach targets and the solved bones. */
export function headFrame(chest: Frame, lean: number, hipRoll: number, angles: Pose["head"]) {
  const neck = at(chest, [0, -0.012, 0.175]);
  const [turn = 0, nod = 0] = angles ?? [];
  // The neck levels a standing gaze. Release that compensation
  // gradually while reclining so a sleeper can rise without a snap.
  const level = Math.max(0, Math.min(1, (82 - Math.abs(lean)) / 29));
  const face = turned(chest, neck, turn, nod - lean * 0.62 * level, 0.36 * hipRoll);
  // A little big for the body: it is what tells people apart from across a street.
  const big = 1.09;
  const head: Frame = {
    o: at(face, [0, 0.022, 0.15]),
    x: mul(face.x, big),
    y: mul(face.y, big),
    z: mul(face.z, big),
  };
  return { neck, head };
}

export type Skeleton = ReturnType<typeof skeleton>;
export function skeleton(pose: Pose, spec: Proportions) {
  const shoulder = shoulderOffset(spec),
    hipWide = hipOffset(spec);
  const lean = pose.lean ?? 0;
  const hipRoll = pose.hipRoll ?? 0;
  const pelvis = turned(WORLD, pose.hip, pose.hipYaw ?? 0, lean * 0.45, hipRoll);
  const chest = chestFrame(pose.hip, pose.yaw ?? 0, lean, pose.roll ?? 0, hipRoll);
  const { neck, head } = headFrame(chest, lean, hipRoll, pose.head);
  const shoulders = {
    r: at(chest, [shoulder, -0.01, 0.108]),
    l: at(chest, [-shoulder, -0.01, 0.108]),
  };
  const aim = unit(pose.aim ?? [0, 1, 0]);
  const both = Number(pose.both ?? 0);
  const leftHand = both
    ? mix(pose.left, add(pose.right, add(mul(aim, pose.grab ?? 0.3), [0, 0, 0.005])), both)
    : pose.left;
  /** A shoulder goes forward and up after its own hand. */
  const girdle = (from: V, hand: V): V => {
    if (!pose.give) return from;
    const d = sub(hand, from),
      far = len(d) || 1;
    const by = (pose.give * Math.min(1, far / 0.5)) / far;
    const ahead = Math.max(-0.6, dot(d, chest.y) * by),
      up = Math.max(-0.12, dot(d, chest.z) * by);
    return add(from, add(mul(chest.y, ahead * 0.052), mul(chest.z, up * 0.05)));
  };
  const arm = (side: 1 | -1, hand: V, pole?: V) => {
    const from = girdle(side > 0 ? shoulders.r : shoulders.l, hand);
    const {
      joint,
      end,
      side: bent,
    } = bend(
      from,
      hand,
      UPPER,
      FORE,
      pole ?? [side * 0.55, -0.55, -1],
      pose.bent?.[side > 0 ? "ar" : "al"],
    );
    return { from, elbow: joint, wrist: end, bent };
  };
  const leg = (side: 1 | -1, foot: V, pole?: V, toe?: V) => {
    const from = at(pelvis, [side * hipWide, 0, -0.015]);
    const {
      joint,
      end,
      side: bent,
    } = bend(
      from,
      foot,
      THIGH,
      SHIN,
      pole ?? [side * 0.14, 1, 0],
      pose.bent?.[side > 0 ? "lr" : "ll"],
    );
    return { from, knee: joint, ankle: end, toe: toe ?? ([side * 0.2, 1, 0] as V), bent };
  };
  return {
    pelvis,
    chest,
    neck,
    head,
    shoulder,
    aim,
    arms: { r: arm(1, pose.right, pose.rightElbow), l: arm(-1, leftHand, pose.leftElbow) },
    legs: {
      r: leg(1, pose.rightFoot, pose.rightKnee, pose.rightToe),
      l: leg(-1, pose.leftFoot, pose.leftKnee, pose.leftToe),
    },
  };
}
