/** Every pose a figure is drawn in, as where its hands and feet are.
 *
 * Metres, for somebody 1.8 m tall: x to their right, y the way they face, z up. The order
 * is the order of the cells in every sheet (`people/peopleSheet.ts` names them). */
import type { PoseName } from "@/features/play/people/peopleSheet";
import type { V } from "./sdf";

export type Pose = {
  hip: V;
  hipYaw?: number;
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
  /** Which way whatever is in the right hand points. */
  aim?: V;
  /** Held in both hands. */
  both?: boolean;
  /** How the hem of a long coat moves. */
  sway?: readonly [number, number];
};

const stand = {
  hip: [0, 0, 0.945],
  rightFoot: [0.12, -0.05, 0.08],
  leftFoot: [-0.11, 0.06, 0.08],
} as const;
const braced = {
  hip: [0.01, -0.02, 0.885],
  rightFoot: [0.16, -0.2, 0.08],
  leftFoot: [-0.12, 0.18, 0.08],
  rightToe: [0.5, 1, 0],
  leftToe: [-0.08, 1, 0],
} as const;

/** A run, as where one ankle is through the six steps of it. The other is three behind. */
const STEP: readonly (readonly [number, number, number])[] = [
  [0.34, 0.12, 0.25],
  [0.06, 0.08, 0],
  [-0.34, 0.17, -0.75],
  [-0.46, 0.44, -1.3],
  [-0.08, 0.42, -0.6],
  [0.3, 0.3, 0.1],
];
const run = (i: number): Pose => {
  const r = STEP[i]!,
    l = STEP[(i + 3) % 6]!;
  // Each hand goes with the other foot.
  const swing = Math.cos((i / 6) * Math.PI * 2);
  const arm = (side: number, s: number): V => [
    side * (0.25 - 0.07 * Math.max(0, s)),
    0.07 + 0.25 * s,
    1.06 + 0.13 * Math.abs(s) * (s > 0 ? 1 : 0.1),
  ];
  return {
    hip: [0, 0.02, [0.86, 0.845, 0.9, 0.86, 0.845, 0.9][i]!],
    lean: 15,
    yaw: 11 * swing,
    hipYaw: -8 * swing,
    head: [-9 * swing, -9],
    right: arm(1, -swing),
    left: arm(-1, swing),
    rightElbow: [0.35, -1, -0.35],
    leftElbow: [-0.35, -1, -0.35],
    rightFoot: [0.085, r[0], r[1]],
    leftFoot: [-0.085, l[0], l[1]],
    rightToe: [0.05, 1, r[2]],
    leftToe: [-0.05, 1, l[2]],
    aim: [-0.12, 1, -0.25],
    sway: [0, -0.2],
  };
};

export const POSES: Record<PoseName, Pose> = {
  idle: {
    ...stand,
    roll: 1,
    head: [-7, 2],
    right: [0.265, 0.02, 0.83],
    left: [-0.25, 0.09, 0.84],
  },
  readyPistol: {
    ...braced,
    lean: 4,
    head: [4, 2],
    right: [0.25, 0.17, 0.93],
    left: [-0.24, 0.13, 0.94],
    aim: [-0.06, 0.55, -0.8],
  },
  aimPistol: {
    ...braced,
    lean: 7,
    yaw: 5,
    head: [-4, 0],
    right: [0.05, 0.53, 1.4],
    left: [-0.03, 0.47, 1.365],
    aim: [0, 1, 0.01],
  },
  firePistol: {
    ...braced,
    lean: 2,
    yaw: 5,
    head: [-4, -3],
    right: [0.06, 0.48, 1.45],
    left: [-0.02, 0.43, 1.41],
    aim: [0, 1, 0.32],
  },
  readyRifle: {
    ...braced,
    lean: 4,
    yaw: -12,
    head: [14, 1],
    right: [0.2, 0.15, 1.09],
    left: [0, 0, 0],
    both: true,
    aim: [-0.55, 0.78, -0.42],
  },
  aimRifle: {
    ...braced,
    lean: 8,
    yaw: -20,
    head: [20, 4],
    right: [0.13, 0.27, 1.37],
    left: [0, 0, 0],
    both: true,
    aim: [-0.03, 1, 0.0],
  },
  fireRifle: {
    ...braced,
    lean: 3,
    yaw: -23,
    head: [22, 1],
    right: [0.14, 0.22, 1.385],
    left: [0, 0, 0],
    both: true,
    aim: [-0.03, 1, 0.09],
  },
  guard: {
    ...braced,
    hip: [0.01, -0.02, 0.86],
    lean: 9,
    yaw: -16,
    head: [14, -2],
    right: [0.12, 0.27, 1.38],
    left: [-0.1, 0.38, 1.37],
    aim: [-0.15, 0.75, 0.65],
  },
  windup: {
    ...braced,
    hip: [0.03, -0.07, 0.86],
    lean: 3,
    yaw: -40,
    head: [36, 0],
    right: [0.34, -0.1, 1.46],
    left: [-0.14, 0.36, 1.33],
    rightElbow: [0.5, -1, -0.1],
    aim: [0.15, -0.35, 0.95],
    sway: [0, 0.04],
  },
  strike: {
    ...braced,
    hip: [-0.01, 0.1, 0.84],
    lean: 17,
    yaw: 32,
    head: [-26, -6],
    right: [-0.02, 0.72, 1.33],
    left: [-0.24, 0.1, 1.2],
    rightToe: [0.3, 1, -0.3],
    rightFoot: [0.15, -0.24, 0.11],
    leftFoot: [-0.12, 0.3, 0.08],
    aim: [-0.2, 1, -0.12],
    sway: [0, -0.12],
  },
  run1: run(0),
  run2: run(1),
  run3: run(2),
  run4: run(3),
  run5: run(4),
  run6: run(5),
  hurt: {
    ...braced,
    hip: [0.02, -0.05, 0.85],
    lean: -13,
    yaw: 20,
    roll: 7,
    head: [-14, -16],
    right: [0.02, 0.18, 1.2],
    left: [-0.36, 0.12, 1.24],
    rightElbow: [1, 0.2, -0.5],
    aim: [0.5, 0.5, 0.6],
    sway: [0, 0.1],
  },
  fall: {
    hip: [0, 0.02, 0.5],
    lean: -48,
    yaw: 14,
    roll: 8,
    head: [-10, -10],
    right: [0.5, -0.08, 0.98],
    left: [-0.42, 0.06, 1.12],
    rightFoot: [0.16, 0.46, 0.1],
    leftFoot: [-0.12, 0.3, 0.08],
    rightToe: [0.3, 0.6, 0.7],
    leftToe: [-0.1, 1, 0.1],
    aim: [0.6, 0.1, 0.8],
    sway: [0, 0.06],
  },
  dead: {
    hip: [0.02, -0.14, 0.13],
    lean: -87,
    yaw: 10,
    head: [26, 6],
    right: [0.55, -0.46, 0.06],
    left: [-0.36, -0.94, 0.07],
    rightElbow: [1, -0.4, 0.15],
    leftElbow: [-1, 0, 0.15],
    rightFoot: [0.24, 0.66, 0.08],
    leftFoot: [-0.17, 0.44, 0.09],
    rightToe: [0.6, 0.35, 0.75],
    leftToe: [-0.7, 0.35, 0.6],
    rightKnee: [0.3, 0, 1],
    leftKnee: [-0.8, 0, 0.7],
    palms: true,
    aim: [0.8, 0.5, 0],
  },
  cower: {
    hip: [0, -0.12, 0.4],
    lean: 46,
    head: [0, 26],
    right: [0.12, 0.3, 0.93],
    left: [-0.12, 0.3, 0.93],
    rightElbow: [1, 0.5, -0.5],
    leftElbow: [-1, 0.5, -0.5],
    rightFoot: [0.13, 0.05, 0.08],
    leftFoot: [-0.13, 0.1, 0.08],
    rightKnee: [0.35, 1, 0.2],
    leftKnee: [-0.35, 1, 0.2],
    palms: true,
  },
  handsUp: {
    ...stand,
    lean: -2,
    head: [0, -2],
    right: [0.33, 0.12, 1.66],
    left: [-0.33, 0.14, 1.67],
    rightElbow: [1, 0, -0.8],
    leftElbow: [-1, 0, -0.8],
    palms: true,
  },
  talk: {
    ...stand,
    lean: 3,
    yaw: 6,
    head: [-6, 0],
    right: [0.24, 0.36, 1.17],
    left: [-0.26, 0.1, 0.86],
    palms: true,
  },
  phone: {
    ...stand,
    head: [8, 5],
    right: [0.13, 0.05, 1.6],
    left: [-0.1, 0.2, 1.08],
    rightElbow: [1, 0.5, -0.8],
  },
  point: {
    ...stand,
    lean: 5,
    yaw: 14,
    head: [-10, 0],
    right: [0.09, 0.6, 1.38],
    left: [-0.25, 0.04, 0.86],
  },
  offer: {
    ...stand,
    lean: 5,
    head: [0, 6],
    right: [0.13, 0.4, 1.1],
    left: [-0.13, 0.4, 1.1],
    palms: true,
  },
};
