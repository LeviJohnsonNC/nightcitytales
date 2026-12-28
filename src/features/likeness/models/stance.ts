import type { Stand } from "@/features/skirmish/figures/pose";
/** One hand at the trouser pocket, the other free. Wrist and foot targets
 * go through the same IK as the game's idle and movement clips. */
export function pocket(t: number): Stand {
  const shift = Math.sin(t * 0.86),
    breath = Math.sin(2 * t);
  return {
    hip: [0.018 + 0.006 * shift, -0.006, 0.924],
    hipYaw: -5,
    roll: -1.7 + shift * 0.7,
    yaw: 3 + shift * 2.7,
    lean: 0.7 + breath * 0.43,
    head: [7 + Math.sin(t * 0.71) * 6, -10.7 + Math.sin(t * 1.1) * 1.8],
    right: [0.181 + 0.006 * shift, 0.026, 0.968],
    left: [-0.242 + 0.005 * shift, 0.072 + 0.012 * breath, 0.904],
    rightElbow: [0.51, -1, -0.21],
    leftElbow: [-0.33, -1, -0.46],
    aim: [-0.44, -1.3, -1],
    rightFoot: [0.131, -0.156, 0.08],
    leftFoot: [-0.129, 0.15, 0.08],
    rightToe: [0.96, 1, 0],
    leftToe: [0.197, 1, 0],
    rightKnee: [0.37, 1, 0.02],
    leftKnee: [-0.22, 1, 0.06],
  };
}

/** Lead a standing pivot with the eyes until the walking gait takes over. */
export function pivot(stand: Stand, turn: number): Stand {
  const lead = Math.tanh(turn);
  return {
    ...stand,
    head: [26 * lead, -5],
    yaw: 11 * lead,
    right: [0.246, 0.072 + 0.063 * lead, 0.909],
    left: [-0.246, 0.076 - 0.063 * lead, 0.9],
    aim: [0, 0.33, -1],
  };
}
