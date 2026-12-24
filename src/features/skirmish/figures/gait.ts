/** Running, as one unbroken turn of the legs rather than a row of drawings. */
import type { V } from "@/features/play/people/frames";
import type { Hold } from "./moves";
import { rowOf, type Row, type Stand } from "./pose";

/** One ankle through a whole stride: ahead, up, and which way the toe points. It lands, goes
 * under and behind, kicks up and is thrown forward again. */
const FOOT: readonly (readonly [number, number, number])[] = [
  [0.37, 0.105, 0.3],
  [0.17, 0.08, 0.02],
  [-0.1, 0.085, -0.12],
  [-0.38, 0.17, -0.9],
  [-0.53, 0.4, -1.7],
  [-0.4, 0.56, -1.9],
  [-0.04, 0.5, -0.9],
  [0.32, 0.4, -0.1],
  [0.5, 0.25, 0.25],
];
const round = (list: readonly number[], at: number) => {
  const n = list.length,
    i = Math.floor(at),
    t = at - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => list[(((i + k) % n) + n) % n]!) as [
    number,
    number,
    number,
    number,
  ];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
};
const foot = (turn: number): V =>
  [0, 1, 2].map((k) =>
    round(
      FOOT.map((s) => s[k]!),
      (((turn % 1) + 1) % 1) * FOOT.length,
    ),
  ) as unknown as V;

/** How long a whole stride is, both feet, at a given pace. */
export const strideOf = (speed: number) => 1.5 + Math.min(1.6, speed * 0.2);

/** Somebody running: `turn` is how many strides in, `low` how far bent over they go. */
export function gait(turn: number, speed: number, hold: Hold, low = 0): Row {
  const hard = Math.min(1, speed / 6);
  const [r, l] = [foot(turn), foot(turn + 0.5)];
  const wave = (by: number) => Math.cos((turn + by) * Math.PI * 2);
  const swing = wave(0.06);
  const bob = Math.cos((turn - 0.1) * Math.PI * 4);
  const arm = (side: number, s: number): V => [
    side * (0.25 - 0.09 * Math.max(0, s)),
    0.04 + 0.3 * s,
    1.05 - low * 0.12 + 0.17 * Math.abs(s) * (s > 0 ? 1 : 0.25),
  ];
  const pose: Stand = {
    hip: [0.018 * wave(0.02), 0.03, 0.87 - low * 0.11 - 0.035 * bob * hard],
    lean: 13 + 11 * hard + low * 16,
    yaw: 15 * swing * hard,
    hipYaw: -11 * swing * hard,
    roll: 3.5 * wave(-0.12),
    head: [-13 * swing * hard, -10 - low * 9],
    right: arm(1, -swing),
    left: arm(-1, swing),
    rightElbow: [0.4, -1, -0.3],
    leftElbow: [-0.4, -1, -0.3],
    rightFoot: [0.075, r[0] * (0.55 + 0.45 * hard), 0.08 + (r[1] - 0.08) * (0.4 + 0.6 * hard)],
    leftFoot: [-0.075, l[0] * (0.55 + 0.45 * hard), 0.08 + (l[1] - 0.08) * (0.4 + 0.6 * hard)],
    rightToe: [0.06, 1, r[2]],
    leftToe: [-0.06, 1, l[2]],
    rightKnee: [0.1, 1, 0.1],
    leftKnee: [-0.1, 1, 0.1],
    aim: [-0.12, 1, -0.2 - 0.3 * swing],
    both: 0,
  };
  if (hold === "long") {
    // Across the chest, and it rides with the shoulders.
    pose.right = [0.2 + 0.03 * swing, 0.13 + 0.05 * swing, 1.03 - low * 0.1 + 0.03 * bob];
    pose.aim = [-0.72, 0.52, 0.3 + 0.1 * swing];
    pose.both = 1;
    pose.yaw = 9 * swing * hard;
  } else if (hold === "light") {
    pose.right = [0.24, 0.16 - 0.06 * swing, 1.1 - low * 0.1 + 0.03 * bob];
    pose.aim = [-0.2, 0.9, 0.35 + 0.12 * swing];
  } else if (hold === "melee") {
    // The blade trails, low and behind, till it is wanted.
    pose.right = [0.36, -0.16 - 0.05 * swing, 0.96 + 0.03 * bob];
    pose.aim = [0.34, -1, 0.02 + 0.08 * swing];
    pose.rightElbow = [0.6, -1, 0.1];
    pose.lean = 27 + low * 10;
  }
  return rowOf(pose);
}
