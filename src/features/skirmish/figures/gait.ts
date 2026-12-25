/** Running, as one unbroken turn of the legs rather than a row of drawings.
 *
 * A foot that is down stays where it was put: how much of a stride it is on the floor for
 * comes out of how far it reaches and how long the stride is, so nobody skates. */
import type { V } from "@/features/play/people/frames";
import type { Hold, Manner } from "./moves";
import { rowOf, type Row, type Stand } from "./pose";

/** How each of them runs: how fast, how upright, how high the knees come, and how much of it
 * is in the shoulders. */
type Way = { pace: number; lean: number; knee: number; arms: number; bounce: number };
const WAYS: Record<Manner, Way> = {
  runner: { pace: 5.9, lean: 1, knee: 1, arms: 1, bounce: 1 },
  rusher: { pace: 6.6, lean: 1.35, knee: 1.12, arms: 1.1, bounce: 1.15 },
  heavy: { pace: 4.9, lean: 0.75, knee: 0.72, arms: 0.7, bounce: 1.3 },
  ghost: { pace: 6.2, lean: 1.2, knee: 0.9, arms: 0.8, bounce: 0.55 },
  suit: { pace: 4.5, lean: 0.35, knee: 0.62, arms: 0.65, bounce: 0.6 },
  shield: { pace: 4.1, lean: 0.6, knee: 0.6, arms: 0.3, bounce: 0.8 },
};
/** Metres a second, flat out. */
export const paceOf = (manner: Manner) => WAYS[manner].pace;

/** How long a whole stride is, both feet, at a given pace. */
export const strideOf = (speed: number) => 0.95 + Math.min(3, speed * 0.36);

/** One ankle while it is off the floor: how far through that, ahead, up, and which way the
 * toe points. It kicks up behind, folds, comes through and reaches. */
type Spot = readonly [t: number, ahead: number, up: number, toe: number];
function footAt(turn: number, hard: number, stride: number, way: Way): V {
  const land = 0.24 + 0.12 * hard,
    push = 0.3 + 0.21 * hard;
  const down = Math.min(0.62, (land + push) / stride);
  const u = ((turn % 1) + 1) % 1;
  // On the floor: it goes back as fast as they go forward, and the heel comes up last.
  const planted = (t: number): V => {
    const off = Math.max(0, (t / down - 0.5) / 0.5);
    return [
      land - t * stride,
      0.08 + 0.115 * off * off,
      0.16 * Math.max(0, 1 - t / down / 0.22) - 1.15 * off ** 1.6,
    ];
  };
  if (u < down) return planted(u);
  const lift = (0.35 + 0.65 * hard) * way.knee;
  const [a, b] = [planted(down * 0.92), planted(down)];
  const [c, d] = [planted(0), planted(down * 0.08)];
  const swing: Spot[] = [
    [-0.06, ...a] as unknown as Spot,
    [0, ...b] as unknown as Spot,
    [0.17, -push - 0.1 * hard, 0.2 + 0.25 * lift, -1.9],
    [0.38, -push * 0.42, 0.15 + 0.45 * lift, -1.7],
    [0.58, land * 0.42, 0.13 + 0.4 * lift, -0.75],
    [0.77, land * 1.32, 0.12 + 0.26 * lift, 0.05],
    [0.91, land * 1.36, 0.1 + 0.09 * lift, 0.34],
    [1, ...c] as unknown as Spot,
    [1.06, ...d] as unknown as Spot,
  ];
  const t = (u - down) / (1 - down);
  let i = 1;
  while (i < swing.length - 3 && t >= swing[i + 1]![0]) i++;
  const [p0, p1, p2, p3] = [swing[i - 1]!, swing[i]!, swing[i + 1]!, swing[i + 2]!];
  const w = p2[0] - p1[0],
    k = (t - p1[0]) / w;
  return [1, 2, 3].map((n) => {
    const m1 = ((p2[n]! - p0[n]!) / (p2[0] - p0[0])) * w,
      m2 = ((p3[n]! - p1[n]!) / (p3[0] - p1[0])) * w;
    const [k2, k3] = [k * k, k * k * k];
    return (
      (2 * k3 - 3 * k2 + 1) * p1[n]! +
      (k3 - 2 * k2 + k) * m1 +
      (-2 * k3 + 3 * k2) * p2[n]! +
      (k3 - k2) * m2
    );
  }) as unknown as V;
}
/** How much of a stride each foot is down for. */
const downOf = (hard: number, stride: number) => Math.min(0.62, (0.54 + 0.33 * hard) / stride);

/** Somebody running: `turn` is how many strides in, `low` how far bent over they go. */
export function gait(
  turn: number,
  speed: number,
  hold: Hold,
  low = 0,
  manner: Manner = "runner",
  /** How much of their weight one leg will not take. */
  limp = 0,
  behind = manner === "shield",
): Row {
  const way = WAYS[manner];
  const hard = Math.min(1, speed / 5.4);
  const stride = strideOf(speed);
  const [r, l] = [footAt(turn, hard, stride, way), footAt(turn + 0.5, hard, stride, way)];
  // Everything else keeps time with the right foot, from the middle of its time on the floor.
  const beat = turn - downOf(hard, stride) / 2;
  const wave = (by: number) => Math.cos((beat + by) * Math.PI * 2);
  const twice = (by: number) => Math.cos((beat + by) * Math.PI * 4);
  /** One when the left leg is furthest through, so when the right arm is. */
  const swing = Math.cos((beat - 0.17) * Math.PI * 2);
  const lean = (8 + 8 * hard) * way.lean + low * 15;
  const [sin, cos] = [Math.sin((lean * Math.PI) / 180), Math.cos((lean * Math.PI) / 180)];
  const hip: V = [
    // Over whichever foot is taking it.
    0.022 * wave(0),
    0.02,
    0.885 - low * 0.075 - (0.012 + 0.028 * hard) * way.bounce * twice(0.03),
  ];
  const chest = { y: hip[1] + sin * 0.5, z: hip[2] + cos * 0.5 };
  const far = hard * way.arms;
  /** A bent arm going from beside the hip to in front of the chin. */
  const arm = (side: number, s: number): V => {
    const k = (s + 1) / 2;
    return [
      side * (0.3 - 0.15 * k),
      chest.y - 0.06 - 0.26 * far + (0.2 + 0.4 * far) * k,
      chest.z - 0.3 + (0.08 + 0.2 * far) * k - 0.05 * Math.sin(k * Math.PI),
    ];
  };
  const [rs, ls] = [swing, -swing];
  const pose: Stand = {
    hip,
    lean,
    yaw: 13 * swing * far + 2,
    hipYaw: -10 * swing * hard,
    roll: 2.5 * wave(0.5),
    head: [-12 * swing * far, -4 - low * 7 + 3 * twice(0.1)],
    right: arm(1, rs),
    left: arm(-1, ls),
    rightElbow: [0.42, -1, -0.12],
    leftElbow: [-0.42, -1, -0.12],
    rightFoot: [0.07 - 0.02 * hard, r[0], r[1]],
    leftFoot: [-0.07 + 0.02 * hard, l[0], l[1]],
    rightToe: [0.08, 1, r[2]],
    leftToe: [-0.08, 1, l[2]],
    rightKnee: [0.08, 1, 0.12],
    leftKnee: [-0.08, 1, 0.12],
    aim: [-0.1, 1, -0.25 + 0.35 * rs],
    both: 0,
  };
  if (limp) {
    // Down onto it, over it, and off it again as soon as they can.
    const sore = Math.max(0, wave(0)) ** 1.4 * limp;
    pose.hip = [hip[0] + 0.05 * sore, hip[1], hip[2] - 0.075 * sore];
    pose.roll = 2.5 * wave(0.5) + 11 * sore;
    pose.lean = lean + 9 * limp + 6 * sore;
    // And it never quite comes off the floor.
    pose.rightFoot = [
      0.09,
      r[0] * (1 - 0.35 * limp) - 0.05,
      0.08 + (r[1] - 0.08) * (1 - 0.6 * limp),
    ];
  }
  const ride = 0.022 * twice(-0.05) * way.bounce;
  if (hold === "long") {
    // Across the chest, and it rides with the shoulders.
    pose.right = [0.17 + 0.025 * swing, chest.y - 0.02, chest.z - 0.24 - ride];
    pose.aim = [-0.75, 0.5, 0.42 + 0.07 * swing];
    pose.both = 1;
    pose.yaw = -8 + 9 * swing * far;
    pose.head = [8 - 9 * swing * far, -4 - low * 7];
    pose.rightElbow = [0.8, -0.7, -0.5];
  } else if (hold === "slung") {
    // It swings, and they go round it.
    pose.right = [0.27 + 0.02 * swing, chest.y - 0.13, chest.z - 0.38 - ride * 1.6];
    pose.aim = [-0.35 + 0.1 * swing, 0.9, -0.12 + 0.06 * twice(0)];
    pose.both = 1;
    pose.yaw = -14 + 10 * swing * far;
    pose.head = [14 - 10 * swing * far, -3];
    pose.rightElbow = [0.9, -1, -0.1];
    pose.leftElbow = [-1, 0, -0.5];
  } else if (hold === "light") {
    // Close in and up, with the other arm doing the work.
    pose.right = [0.16, chest.y + 0.1 - 0.05 * swing, chest.z - 0.07 - ride];
    pose.aim = [-0.16, 0.75, 0.62 + 0.1 * swing];
    pose.rightElbow = [0.7, -0.5, -0.9];
  } else if (hold === "melee") {
    // The blade trails, low and behind, till it is wanted.
    pose.right = [0.33, chest.y - 0.4 - 0.05 * swing, chest.z - 0.24 - ride];
    pose.aim = [0.5, -1, -0.28 + 0.08 * swing];
    pose.rightElbow = [0.8, -0.7, 0.3];
  }
  if (behind) {
    // In front of them the whole way.
    pose.left = [-0.04 + 0.015 * swing, chest.y + 0.3, chest.z - 0.29 - ride];
    pose.leftElbow = [-1, -0.1, -0.2];
    pose.right = [0.3, chest.y + 0.06 - 0.05 * swing, chest.z - 0.16 - ride];
    pose.yaw = -14 + 5 * swing;
    pose.head = [14 - 5 * swing, -2];
  }
  return rowOf(pose);
}
