import type { Stand } from "@/features/skirmish/figures/pose";
/** One hand at the trouser pocket, the other free. Wrist and foot targets
 * go through the same IK as the game's idle and movement clips. */
export function lean(t: number): Stand {
  const shift = Math.sin(t * 0.86),
    breath = Math.sin(2 * t);
  return {
    hip: [0.018 + 0.006 * shift, -0.006, 0.924],
    hipYaw: -5,
    roll: -1.7 + shift * 0.7,
    yaw: 3 + shift * 2.7,
    lean: 0.7 + breath * 0.43,
    head: [8 + Math.sin(t * 0.71) * 7, -9 + Math.sin(t * 1.1) * 1.85],
    right: [0.181 + 0.006 * shift, 0.026, 0.968],
    left: [-0.242 + 0.005 * shift, 0.072 + 0.012 * breath, 0.904],
    rightElbow: [0.51, -1, -0.21],
    leftElbow: [-0.33, -1, -0.46],
    aim: [-0.44, -1.3, -1],
    rightFoot: [0.137, -0.147, 0.08],
    leftFoot: [-0.149, 0.173, 0.08],
    rightToe: [0.64, 1, 0],
    leftToe: [-0.09, 1, 0],
    rightKnee: [0.37, 1, 0.02],
    leftKnee: [-0.22, 1, 0.06],
  };
}
