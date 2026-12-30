/** What everybody does with their body in a fight: how they wait, how they hide, and every
 * move that is told from beginning to end. Metres and degrees, for somebody 1.8 m tall
 * facing along y with x to their right (`people/skeleton.ts`). */
import { at, rad, type V } from "@/features/play/people/frames";
import type { HeldKind } from "@/features/play/people/figureParts";
import { AT, ribCage, rowOf, type Row, type Stand } from "./pose";

/** What is in their hands, as far as their arms care. */
export type Hold = "pistol" | "light" | "long" | "slung" | "melee" | "none";
export const holdIt = (kind: HeldKind | null): Hold =>
  kind === "rifle" ||
  kind === "sniper" ||
  kind === "shotgun" ||
  kind === "launcher" ||
  kind === "rail" ||
  kind === "bow"
    ? "long"
    : kind === "smg"
      ? "light"
      : kind === "pistol" || kind === "heavyPistol" || kind === "zap"
        ? "pistol"
        : kind === "gatling" || kind === "flame"
          ? "slung"
          : kind
            ? "melee"
            : "none";
/** How far along it the other hand goes. */
export const grabOf = (kind: HeldKind | null) =>
  kind === "smg"
    ? 0.17
    : kind === "shotgun"
      ? 0.34
      : kind === "pistol" || kind === "heavyPistol" || kind === "zap"
        ? 0.028
        : 0.31;

const BRACED = {
  hip: [0.01, -0.02, 0.885],
  rightFoot: [0.17, -0.22, 0.08],
  leftFoot: [-0.13, 0.19, 0.08],
  rightToe: [0.55, 1, 0],
  leftToe: [-0.08, 1, 0],
} as const satisfies Stand;
const KNEELING = {
  hip: [0.01, -0.08, 0.53],
  rightFoot: [0.13, -0.46, 0.12],
  leftFoot: [-0.14, 0.24, 0.08],
  rightToe: [0.15, 0.5, -0.8],
  leftToe: [-0.1, 1, 0],
  rightKnee: [0.12, 1, -0.55],
  leftKnee: [-0.2, 1, 0.5],
} as const satisfies Stand;
/** Up on both feet behind something waist high. */
const RISEN = {
  hip: [0.01, -0.06, 0.74],
  rightFoot: [0.17, -0.3, 0.08],
  leftFoot: [-0.15, 0.24, 0.08],
  rightToe: [0.55, 1, 0],
  leftToe: [-0.08, 1, 0],
  rightKnee: [0.4, 1, 0],
  leftKnee: [-0.3, 1, 0],
} as const satisfies Stand;

export type Mode =
  | "ready"
  | "aim"
  | "low"
  | "lowAim"
  | "tall"
  | "hunker"
  | "stagger"
  | "calm"
  /** Nothing to do with it, and right next to it. */
  | "fright"
  /** Had enough of it, and saying so with both hands. */
  | "yield";
/** How somebody waits, before anything happens. Nobody waits the way anybody else does. */
export type Manner = "runner" | "rusher" | "heavy" | "ghost" | "suit" | "shield";

/** Shield centre in the forearm calibration pose used by the mesh baker. */
export const SHIELD_AT: V = [-0.1, 0.5, 0.92];
export const BEHIND_IT = {
  left: [-0.04, 0.4, 1.02],
  leftElbow: [-1, -0.1, -0.2],
  both: 0,
} as const;

// The lead foot takes some of the weight. The belt follows it partway
// so the knees and the shoulders can turn independently on the draw.
const PATROL = {
  hip: [0.004, -0.017, 0.89],
  hipYaw: -9,
  hipRoll: -2,
  lean: 7,
  yaw: -18,
  roll: 1,
  head: [18, 3],
  rightFoot: [0.165, -0.212, 0.08],
  leftFoot: [-0.152, 0.198, 0.08],
  rightToe: [0.62, 1, 0],
  leftToe: [-0.08, 1, 0],
} as const satisfies Stand;

const READY: Record<Manner, Partial<Record<Hold, Stand>>> = {
  shield: {
    pistol: {
      ...BRACED,
      // Brace across the staggered feet with the pistol wrist just outside
      // the rim. Keep the elbow down and sight over the near shoulder.
      hip: [-0.054, -0.095, 0.845],
      hipYaw: -11,
      hipRoll: -2,
      lean: 13.5,
      roll: 1.5,
      yaw: -18,
      head: [21, -1],
      right: [0.308, 0.225, 1.28],
      left: [-0.034, 0.421, 1.011],
      leftElbow: [-1, -0.115, -0.147],
      aim: [0.115, 0.83, 0.54],
      rightElbow: [0.526, -0.48, -1],
      rightFoot: [0.181, -0.28, 0.08],
      leftFoot: [-0.162, 0.228, 0.08],
    },
  },
  runner: {
    // Two hands just below the sight line. The left wrist trails
    // the grip by a few centimetres as the barrel comes up.
    pistol: {
      ...PATROL,
      hip: [0.008, -0.022, 0.896],
      hipYaw: -8,
      lean: 6,
      yaw: -10,
      roll: 2,
      head: [10, 4],
      right: [0.056, 0.438, 1.134],
      left: [-0.061, 0.342, 1.14],
      aim: [-0.181, 0.91, -0.35],
      both: 0.85,
      rightElbow: [0.72, -0.55, -0.25],
      leftElbow: [-0.62, -0.28, -1],
    },
    // Cross the ribs. The toe of the stock clears the firing sleeve
    // while the other elbow stays bent underneath the receiver.
    long: {
      ...PATROL,
      hip: [0.005, -0.017, 0.89],
      hipYaw: -11,
      hipRoll: -1,
      yaw: -17,
      roll: 2,
      head: [17, 4],
      right: [0.068, 0.278, 1.203],
      aim: [-0.78, 0.49, -0.445],
      both: 1,
      rightElbow: [0.69, -0.32, -1],
      leftElbow: [-0.31, -0.15, -1],
    },
  },
  rusher: {
    // The second hand belongs on the pommel, behind the blade guard.
    melee: {
      ...PATROL,
      hip: [0.016, -0.023, 0.871],
      hipYaw: -11,
      hipRoll: 1,
      lean: 8,
      yaw: -15,
      roll: -2,
      head: [15, 3],
      right: [0.05, 0.367, 1.112],
      left: [-0.037, 0.264, 1.031],
      aim: [-0.44, 0.76, 0.56],
      rightElbow: [0.5, -0.59, -1],
      leftElbow: [-0.65, -0.18, -1],
      rightFoot: [0.197, -0.255, 0.08],
      leftFoot: [-0.125, 0.239, 0.08],
    },
  },
  heavy: {
    // Both handles ahead of the thigh, with room for the ammunition box.
    slung: {
      ...PATROL,
      hip: [0.008, -0.033, 0.866],
      hipYaw: -14,
      hipRoll: 2,
      lean: 9,
      roll: 0,
      right: [0.247, 0.171, 0.947],
      aim: [-0.585, 0.86, -0.145],
      both: 1,
      rightElbow: [0.74, 0.535, -1],
      leftElbow: [-0.61, -0.08, -1],
      rightFoot: [0.231, -0.229, 0.08],
      leftFoot: [-0.214, 0.175, 0.08],
    },
    long: {
      ...PATROL,
      hip: [0.012, -0.028, 0.877],
      hipYaw: -12,
      lean: 8,
      yaw: -24,
      head: [24, 3],
      right: [0.103, 0.282, 1.245],
      aim: [-0.73, 0.57, -0.41],
      both: 1,
      rightElbow: [1.03, -0.41, -1],
      leftElbow: [-0.25, -0.08, -1],
      rightFoot: [0.207, -0.23, 0.08],
      leftFoot: [-0.177, 0.191, 0.08],
      rightToe: [0.7, 1, 0],
    },
  },
  ghost: {
    light: {
      ...PATROL,
      hip: [0.024, -0.015, 0.895],
      hipYaw: -14,
      hipRoll: 1.8,
      lean: 6,
      yaw: -20,
      roll: -1,
      head: [20, 4],
      right: [0.063, 0.307, 1.2],
      aim: [-0.58, 0.68, 0.408],
      both: 1,
      rightElbow: [1.15, 0.1, -1],
      leftElbow: [-0.49, -0.28, -1],
    },
  },
  suit: {
    // Compact, high carry. Keep the face clear above the muzzle.
    pistol: {
      ...PATROL,
      hipYaw: -7,
      lean: 6,
      yaw: -9,
      roll: -1.3,
      head: [9, 4],
      right: [0.023, 0.308, 1.23],
      left: [-0.026, 0.28, 1.175],
      aim: [-0.177, 0.81, 0.433],
      both: 0.76,
      rightElbow: [0.8, -0.58, -1],
      leftElbow: [-0.6, -0.39, -1],
    },
    long: {
      ...PATROL,
      hip: [0.019, -0.009, 0.91],
      hipYaw: -4,
      hipRoll: 1.6,
      lean: 5,
      yaw: -9,
      roll: -1,
      head: [9, 4],
      right: [0.013, 0.335, 1.245],
      aim: [-0.48, 0.69, 0.45],
      both: 1,
      rightElbow: [2.25, 0.86, -1],
      leftElbow: [-0.51, 0.01, -1],
      rightFoot: [0.153, -0.17, 0.08],
      leftFoot: [-0.134, 0.145, 0.08],
    },
  },
};

const BOXER = {
  ...PATROL,
  hip: [0.017, -0.013, 0.881],
  hipYaw: -16,
  hipRoll: -1,
  lean: 9,
  yaw: -23,
  roll: 1.5,
  head: [22, 3],
  right: [0.129, 0.259, 1.412],
  left: [-0.141, 0.455, 1.366],
  aim: [-0.2, 0.51, 0.83],
  rightElbow: [0.35, -0.31, -1],
  leftElbow: [-0.31, -0.29, -1],
} as const satisfies Stand;

/** Rear fist by the jaw, leading glove making room. */
const GUARD: Partial<Record<Manner, Stand>> = {
  rusher: {
    ...BOXER,
    hip: [0.022, -0.017, 0.857],
    hipYaw: -19,
    hipRoll: -3,
    lean: 13,
    yaw: -31,
    roll: 2.5,
    head: [31, 1],
    right: [0.109, 0.244, 1.397],
    left: [-0.087, 0.535, 1.405],
    rightFoot: [0.179, -0.258, 0.08],
    leftFoot: [-0.134, 0.25, 0.08],
    rightToe: [0.84, 1, 0],
    leftToe: [-0.1, 1, 0],
  },
  runner: BOXER,
  heavy: {
    ...BOXER,
    hip: [-0.006, -0.015, 0.888],
    hipYaw: -7,
    hipRoll: 2,
    lean: 7,
    yaw: -12,
    roll: -2,
    head: [12, 3],
    right: [0.16, 0.266, 1.295],
    left: [-0.152, 0.395, 1.324],
    rightElbow: [0.485, -0.42, -1],
    leftElbow: [-0.41, -0.35, -1],
    rightFoot: [0.215, -0.164, 0.08],
    leftFoot: [-0.191, 0.142, 0.08],
    leftToe: [-0.28, 1, 0],
  },
  ghost: {
    ...BOXER,
    hip: [0.029, -0.039, 0.874],
    hipYaw: -22,
    hipRoll: 2.6,
    lean: 5,
    yaw: -38,
    roll: -3,
    head: [37, 3],
    right: [0.109, 0.217, 1.316],
    left: [-0.118, 0.528, 1.418],
    rightElbow: [0.62, -0.25, -1],
    leftElbow: [-0.19, -0.16, -1],
    rightFoot: [0.142, -0.267, 0.08],
    leftFoot: [-0.083, 0.211, 0.08],
    rightToe: [1, 0.62, 0],
    leftToe: [0, 1, 0],
  },
  suit: {
    ...BOXER,
    hip: [0.011, -0.002, 0.904],
    hipYaw: -10,
    hipRoll: -2,
    lean: 5,
    yaw: -18,
    roll: 1,
    head: [18, 4],
    right: [0.104, 0.216, 1.322],
    left: [-0.127, 0.334, 1.267],
    rightFoot: [0.156, -0.174, 0.08],
    leftFoot: [-0.123, 0.161, 0.08],
  },
};
const ARMED: Partial<Record<HeldKind, Stand>> = {
  // The two forearm blades need separate lanes, even in silhouette.
  claws: {
    ...PATROL,
    hip: [0.015, -0.032, 0.853],
    hipYaw: -15,
    lean: 12,
    yaw: -23,
    roll: 4,
    head: [23, 2],
    right: [0.265, 0.254, 1.017],
    left: [-0.258, 0.509, 1.312],
    rightElbow: [0.55, -0.68, -0.64],
    leftElbow: [-0.215, -0.25, -1],
    aim: [0.09, 0.85, -0.57],
    rightFoot: [0.181, -0.283, 0.08],
    leftFoot: [-0.143, 0.248, 0.08],
  },
  // Swap leading legs for a short reach. Keep the rear palm up.
  knife: {
    ...PATROL,
    hip: [-0.016, -0.013, 0.872],
    hipYaw: 12,
    hipRoll: 1.3,
    lean: 10,
    yaw: 23,
    roll: -3,
    head: [-24, 1],
    right: [0.15, 0.526, 1.178],
    left: [-0.164, 0.276, 1.31],
    aim: [-0.18, 0.73, 0.624],
    rightElbow: [0.26, -0.26, -1],
    leftElbow: [-0.45, -0.35, -1],
    rightFoot: [0.133, 0.234, 0.08],
    leftFoot: [-0.166, -0.241, 0.08],
    rightToe: [0.111, 1, 0],
    leftToe: [-0.76, 1, 0],
  },
  club: {
    ...PATROL,
    hip: [0.01, -0.013, 0.882],
    hipYaw: -14,
    lean: 6,
    yaw: -24,
    roll: 3,
    head: [22, 3],
    right: [0.224, 0.241, 1.281],
    left: [0.082, 0.257, 1.188],
    aim: [0.51, 0.085, 0.86],
    rightElbow: [0.62, -0.46, -1],
    leftElbow: [-0.68, 0.33, -1],
  },
  bow: {
    ...PATROL,
    hip: [0.003, -0.018, 0.894],
    hipYaw: -16,
    hipRoll: 1,
    lean: 6,
    yaw: -32,
    roll: -1,
    head: [32, 4],
    right: [0.055, 0.286, 1.21],
    aim: [-0.57, 0.81, -0.2],
    both: 1,
    rightElbow: [1, -0.66, -0.69],
    leftElbow: [0.42, 0.15, -1],
  },
};
/** Hands up between them and all of it. */
const FRIGHT: Stand = {
  hip: [0, -0.07, 0.85],
  lean: -5,
  yaw: 6,
  head: [-10, 6],
  right: [0.2, 0.32, 1.3],
  left: [-0.19, 0.35, 1.36],
  rightElbow: [0.8, -0.2, -1],
  leftElbow: [-0.8, -0.2, -1],
  rightFoot: [0.1, -0.12, 0.08],
  leftFoot: [-0.11, 0.08, 0.08],
  rightToe: [0.2, 1, 0],
  leftToe: [-0.3, 1, 0],
};
/** On both knees, fingers laced behind their head. */
const YIELD: Stand = {
  hip: [0, -0.1, 0.5],
  lean: 4,
  yaw: 0,
  roll: 0,
  head: [0, 16],
  rightFoot: [0.13, -0.5, 0.1],
  leftFoot: [-0.13, -0.5, 0.1],
  rightToe: [0.05, 0.4, -0.9],
  leftToe: [-0.05, 0.4, -0.9],
  rightKnee: [0.2, 1, -0.6],
  leftKnee: [-0.2, 1, -0.6],
  right: [0.09, -0.08, 1.12],
  left: [-0.09, -0.08, 1.12],
  rightElbow: [1, 0.3, 0.2],
  leftElbow: [-1, 0.3, 0.2],
  both: 0,
};

// Without a stock, present the grip past the chest. Leave room for
// the fitted wrist and heel of the palm behind the index knuckle.
const AIM: Record<Hold, Stand> = {
  pistol: {
    ...BRACED,
    hip: [0.01, 0, 0.87],
    lean: 9,
    yaw: 2,
    head: [-2, 1],
    right: [0.039, 0.627, 1.404],
    left: [-0.053, 0.588, 1.368],
    aim: [0, 1, 0.0],
    both: 0.86,
    rightElbow: [0.9, -0.3, -0.9],
    leftElbow: [-0.9, -0.3, -0.9],
  },
  light: {
    ...BRACED,
    hip: [0.01, -0.01, 0.87],
    lean: 9,
    yaw: -18,
    head: [18, 4],
    right: [0.064, 0.426, 1.366],
    aim: [-0.03, 1, 0],
    both: 1,
    rightElbow: [1, -0.4, -0.7],
  },
  long: {
    ...BRACED,
    hip: [0.01, -0.01, 0.865],
    lean: 10,
    yaw: -24,
    head: [24, 6],
    right: [0.182, 0.327, 1.349],
    aim: [-0.028, 1, 0],
    both: 1,
    rightElbow: [1, -0.35, -0.55],
  },
  // From the hip, with all of them behind it.
  slung: {
    ...BRACED,
    hip: [0.0, -0.07, 0.85],
    lean: -3,
    yaw: -30,
    head: [30, 6],
    right: [0.27, 0.0, 0.98],
    aim: [-0.02, 1, 0.03],
    both: 1,
    rightElbow: [0.9, -1, -0.1],
    leftElbow: [-1, 0, -0.5],
    rightFoot: [0.27, -0.27, 0.08],
    leftFoot: [-0.2, 0.24, 0.08],
  },
  melee: {
    ...BRACED,
    hip: [0.02, -0.04, 0.82],
    lean: 12,
    yaw: -24,
    head: [20, -4],
    right: [0.16, 0.22, 1.36],
    left: [0.07, 0.24, 1.28],
    aim: [-0.2, 0.42, 0.88],
  },
  none: { ...BRACED, right: [0.2, 0.3, 1.2], left: [-0.2, 0.35, 1.2] },
};
/** Cover changes the grip as well as the height. At a corner, turn
 * the lead shoulder out. Below the sill, clear the forward knee and
 * keep the muzzle off the face, even when folding over the stock. */
function shelter(
  mode: "low" | "tall" | "hunker",
  kind: HeldKind | null,
  shielded: boolean,
  manner: Manner,
): Stand {
  const wall = mode === "tall";
  const duck = mode === "hunker";
  const hold = holdIt(kind);
  const heavy = hold === "slung";
  const base: Stand = wall
    ? {
        hip: [-0.024, -0.032, 0.896],
        hipYaw: -12,
        hipRoll: -3,
        lean: -2,
        yaw: -26,
        roll: 3,
        head: [37, 4],
        rightFoot: [0.17, 0.052, 0.08],
        leftFoot: [-0.162, 0.206, 0.08],
        rightToe: [0.55, 1, 0],
        leftToe: [-0.26, 1, 0],
      }
    : {
        ...KNEELING,
        rightFoot: [0.137, -0.478, 0.148],
        hip: duck ? [0.008, -0.108, 0.508] : [0.008, -0.075, 0.535],
        // The ammunition drum needs both feet underneath it.
        ...(heavy && { ...RISEN, hip: [0.02, -0.104, duck ? 0.631 : 0.726] as V }),
        hipYaw: heavy ? -9 : -3,
        hipRoll: 1,
        lean: duck ? 31 : 12,
        yaw: duck ? -23 : -19,
        roll: duck ? 5 : 2,
        head: duck ? [16, 18] : [22, -5],
      };
  const mark = (low: V, tucked: V, high: V) => (wall ? high : duck ? tucked : low);
  if (shielded)
    return {
      ...base,
      // Move down behind the panel. The left elbow determines its
      // angle, so keep it bent even when standing close to a wall.
      hip: mark([-0.047, -0.089, 0.535], [-0.048, -0.132, 0.508], [-0.032, -0.023, 0.896]),
      hipRoll: wall ? -3 : duck ? -2.4 : -1,
      lean: wall ? -1.5 : duck ? 26.5 : 10.5,
      roll: wall ? 1 : duck ? -0.8 : 3,
      yaw: wall ? -26 : duck ? -5 : -15.5,
      head: wall ? [37, 4] : duck ? [4, 18] : [18, -3],
      left: mark([0, 0.436, 0.768], [0.028, 0.516, 0.76], [-0.034, 0.377, 1.058]),
      leftElbow: mark([-1, -0.128, -0.193], [-1, -0.175, -0.19], [-1, -0.06, -0.237]),
      right: mark([0.31, 0.27, 0.848], [0.326, 0.248, 0.765], [0.304, 0.157, 1.246]),
      aim: [0.19, 0.43, 0.87],
      rightElbow: [0.75, -0.49, -1],
    };
  if (kind === "bow")
    return {
      ...base,
      right: mark([0.08, 0.32, 0.924], [0.124, 0.364, 0.821], [0.042, 0.292, 1.217]),
      aim: [-0.71, 0.704, -0.09],
      both: 1,
      rightElbow: [1, -0.61, -0.78],
      leftElbow: [0.3, 0.22, -1],
    };
  // Keep the same side of the firing sleeve through the change
  // of height. Swinging between a high and a low ready drives
  // the heel of the stock through the elbow on the way.
  if (hold === "long" && manner !== "suit")
    return {
      ...base,
      right: mark([0.076, 0.296, 0.863], [0.15, 0.342, 0.787], [0.052, 0.24, 1.168]),
      aim: mark([-0.7, 0.54, -0.47], [-0.76, 0.44, -0.47], [-0.67, 0.29, -0.68]),
      both: 1,
      rightElbow: mark([0.94, -0.2, -1], [1.18, -0.28, -1], [1, -0.42, -1]),
      leftElbow: [-0.43, -0.3, -1],
    };
  if (hold === "long" || hold === "light")
    return {
      ...base,
      right: mark([0.077, 0.327, 0.884], [0.162, 0.367, 0.805], [0.067, 0.255, 1.22]),
      aim: mark([-0.35, 0.77, 0.53], [-0.4, 0.83, 0.4], [-0.36, 0.42, 0.83]),
      both: 1,
      rightElbow: mark([2.52, 0.856, -1], [2.83, 0.91, -1], [4.13, 0.56, -1]),
      leftElbow: [-0.43, -0.3, -1],
    };
  if (heavy)
    return {
      ...base,
      right: mark([0.314, 0.271, 0.88], [0.378, 0.374, 0.814], [0.255, 0.17, 1.016]),
      aim: duck ? [-0.17, 0.98, 0.12] : [-0.38, 0.9, 0.18],
      both: 1,
      rightElbow: mark([0.96, 0.8, -1], [0.82, 0.8, -1], [1.04, 0.71, -1]),
      leftElbow: [-0.61, -0.08, -1],
    };
  if (hold === "pistol")
    return {
      ...base,
      right: mark([0.046, 0.335, 0.945], [0.112, 0.363, 0.848], [0.009, 0.247, 1.275]),
      left: mark([-0.052, 0.286, 0.913], [-0.028, 0.329, 0.798], [-0.069, 0.221, 1.246]),
      aim: mark([-0.203, 0.931, 0.214], [-0.445, 0.877, -0.195], [-0.33, 0.54, 0.765]),
      both: 0.82,
      rightElbow: [0.74, -0.41, -1],
      leftElbow: [-0.58, -0.35, -1],
    };
  if (kind === "club")
    return {
      ...base,
      right: mark([0.221, 0.257, 0.934], [0.296, 0.345, 0.884], [0.224, 0.218, 1.267]),
      left: mark([0.083, 0.275, 0.854], [0.157, 0.352, 0.792], [0.083, 0.227, 1.184]),
      aim: [0.62, 0.036, 0.783],
      rightElbow: [0.57, -0.42, -1],
      leftElbow: [-0.68, 0.29, -1],
    };
  if (kind === "sword")
    return {
      ...base,
      right: mark([0.113, 0.362, 0.833], [0.173, 0.389, 0.791], [0.136, 0.274, 1.198]),
      left: mark([0.01, 0.275, 0.761], [0.075, 0.316, 0.729], [0.021, 0.225, 1.098]),
      aim: [-0.37, 0.636, 0.686],
      rightElbow: [0.52, -0.51, -1],
      leftElbow: [-0.65, -0.127, -1],
    };
  if (kind === "claws")
    return {
      ...base,
      right: mark([0.277, 0.316, 0.786], [0.318, 0.366, 0.773], [0.238, 0.183, 1.094]),
      left: mark([-0.23, 0.449, 0.962], [-0.123, 0.5, 0.936], [-0.222, 0.319, 1.338]),
      aim: [0.28, 0.87, -0.53],
      rightElbow: [0.47, -0.66, -0.7],
      leftElbow: [-0.275, -0.2, -1],
    };
  // A loose hand can protect the temple when ducking.
  return {
    ...base,
    right: kind
      ? mark([0.251, 0.356, 0.805], [0.278, 0.341, 0.706], [0.225, 0.207, 1.222])
      : mark([0.108, 0.259, 1.036], [0.334, 0.252, 1.106], [0.105, 0.16, 1.345]),
    left: mark([-0.128, 0.454, 0.954], [0.065, 0.29, 1.135], [-0.193, 0.29, 1.222]),
    aim: [-0.145, 0.5, 0.861],
    rightElbow: duck && !kind ? [0.092, 0.57, -1] : [0.46, -0.43, -1],
    leftElbow: duck ? [-0.16, 0.52, -1] : [-0.57, -0.25, -1],
  };
}
const STAGGER: Stand = {
  ...KNEELING,
  hip: [0, -0.1, 0.49],
  lean: 34,
  yaw: 10,
  roll: 6,
  head: [4, 18],
  right: [0.34, 0.2, 0.34],
  left: [0.05, 0.12, 0.78],
  rightElbow: [1, -0.4, 0.1],
  leftElbow: [-1, 0.4, -0.3],
  aim: [0.55, 0.85, 0.06],
};

/** Centre of the rotary barrel cluster below its carrying handle, in grip space. */
export const GATLING_AXIS = -0.075;

// Lower the hips into the recoil. The rear boot steps back while the
// leading leg stays bent, including when coming up over half cover.
const ROTARY: Stand = {
  ...AIM.slung,
  hip: [0.035, -0.075, 0.765],
  lean: 13,
  yaw: -21,
  head: [21, 9],
  right: [0.24, 0.13, 0.955],
  rightFoot: [0.32, -0.37, 0.08],
  leftFoot: [-0.25, 0.26, 0.08],
  rightKnee: [0.62, 1, 0],
  leftKnee: [-0.5, 1, 0],
  aim: [0, 1, 0.065],
};
export function stance(
  mode: Mode,
  manner: Manner,
  kind: HeldKind | null,
  /** A shield up in front of them, on the arm that is not doing anything else. */
  behind = manner === "shield",
): Row {
  const hold = holdIt(kind);
  const grab = grabOf(kind);
  const shoots = hold === "pistol" || hold === "light";
  const shielded = behind && hold !== "long" && hold !== "slung";
  const say = (pose: Stand) =>
    rowOf({
      grab,
      ...pose,
      // Only the firing arm goes past the rim when the sights come up.
      ...(shielded &&
        (mode === "aim" || mode === "lowAim") && {
          ...BEHIND_IT,
          ...(shoots && { right: gunhand(pose, mode === "aim") }),
          left: mode === "lowAim" ? [-0.04, 0.4, 0.92] : BEHIND_IT.left,
        }),
    });
  switch (mode) {
    case "aim":
    case "lowAim": {
      const low = mode === "lowAim";
      if (kind === "gatling") return say(low ? { ...ROTARY, hip: RISEN.hip } : ROTARY);
      const aimed = AIM[hold];
      const pose = low ? { ...aimed, ...RISEN, ...lowered(aimed, 0.13) } : aimed;
      if (hold !== "long") return say(pose);
      // Fit the butt pads drawn in tools/art/people/figure.ts. The pump
      // stock is shorter and slopes down. The rail and scope sit farther out.
      const [x, y, z] = pose.right!;
      const forward =
        kind === "shotgun" ? -0.043 : kind === "sniper" || kind === "rail" ? 0.047 : 0;
      return say({
        ...pose,
        right: [x, y + forward - (low ? 0.04 : 0), z + (kind === "shotgun" ? 0.039 : 0)],
      });
    }
    case "low":
    case "hunker":
    case "tall":
      return say(shelter(mode, kind, shielded, manner));
    case "stagger":
      return rowOf({ grab, ...STAGGER });
    case "fright":
      return rowOf({ grab, ...FRIGHT });
    case "yield":
      return rowOf({ grab, ...YIELD });
    case "calm":
    case "ready":
      if (shielded && !shoots) {
        // Keep the free fist or blade just outside the rim of the shield.
        // Crossing through the centre would turn the elbow inside out.
        return say({
          ...READY.shield.pistol,
          right: kind ? [0.317, 0.256, 1.114] : [0.262, 0.241, 1.281],
          aim: [0.22, 0.38, 0.89],
        });
      }
      if (hold === "none") {
        if (mode === "calm" && !shielded)
          return say({
            ...PATROL,
            hip: [0.024, -0.017, 0.904],
            lean: 3,
            yaw: -10,
            head: [10, 3],
            right: [0.272, 0.087, 0.929],
            left: [-0.224, 0.183, 1.021],
            aim: [0.085, 0.27, -1],
          });
        return say(GUARD[manner] ?? BOXER);
      }
      return say(
        (kind && ARMED[kind]) ??
          (shielded && shoots ? READY.shield.pistol : undefined) ??
          (manner === "shield" ? undefined : READY[manner][hold]) ??
          READY.runner[hold] ??
          READY.heavy[hold] ??
          READY.ghost[hold] ??
          READY.rusher[hold] ??
          AIM[hold],
      );
  }
}
/** Out past the edge of a shield. */
const gunhand = ({ right }: Stand, up: boolean): V =>
  up ? [0.3, 0.42, 1.36] : [0.31, Math.max(0.2, right![1]), right![2] + 0.1];
const lowered = (pose: Stand, by: number): Stand => ({
  ...(pose.right && { right: [pose.right[0], pose.right[1], pose.right[2] - by] as V }),
  ...(pose.left && { left: [pose.left[0], pose.left[1], pose.left[2] - by] as V }),
});

// --- moves ------------------------------------------------------------------------------------
/** Take up the weight before a sprint or a change of height.
 * Keep the load clear of the hips. In a run it bobs just behind
 * the shoulders. In a landing give the tip of a blade more room. */
export function movingGuard(
  manner: Manner,
  kind: HeldKind | null,
  behind: boolean,
  stride?: { swing: number; ride: number },
) {
  const row = stance("ready", manner, kind, behind);
  const hold = holdIt(kind);
  const ahead = hold === "slung" ? 0.102 : stride && hold === "pistol" ? -0.019 : 0.025;
  const lift = hold === "pistol" ? 0.08 : stride ? 0.028 : hold === "melee" ? -0.008 : 0.041;
  for (const hand of [AT.right, AT.left]) {
    row[hand + 1]! += ahead + 0.014 * (stride?.swing ?? 0);
    row[hand + 2]! += lift - (stride?.ride ?? 0);
  }
  if (hold === "pistol") row[AT.aim + 2]! += 0.28;
  if (!stride && (kind === "knife" || kind === "sword")) row[AT.aim + 2]! += 0.19;
  if (hold === "slung") row.set([0.86, 0.96, -1], AT.rightElbow);
  return row;
}

/** Keep the prop ahead of the firing sleeve and off the thigh
 * while the other hand answers a call or reaches for someone. */
export function oneHand(row: Row, kind: HeldKind) {
  const chest = ribCage(row);
  const blade = holdIt(kind) === "melee";
  const wrist: V = blade ? [0.329, 0.298, -0.166] : [0.329, 0.281, -0.255];
  // Follow enough of the chest turn to keep the stock clear.
  const twist = Math.max(-0.6, Math.min(0.5, row[AT.yaw]! * rad));
  const aim: V = blade
    ? [0.294, 0.576, 0.765]
    : [0.462 - 0.398 * twist, 0.486 + 0.329 * twist, -0.765];
  row.set(at(chest, wrist), AT.right);
  row.set([0.66, -0.595, -0.9], AT.rightElbow);
  row.set(aim, AT.aim);
  row[AT.both] = 0;
}

/** Where the body has got to, so many milliseconds in. What a key leaves out stays as the
 * one before had it. */
export type Key = readonly [at: number, pose: Stand];
export type Move = {
  keys: readonly Key[];
  /** How tightly the body keeps to it. */
  firm?: number;
  /** Keep the guard through an evasive move, even with empty hands when specified. */
  guard?: "armed" | "always";
  /** Which hand needs to leave a weapon to do this. */
  free?: "left" | "both";
  /** The director changes the visible weapon at this point in the clip. */
  swap?: { at: number; to: HeldKind | null };
  /** Extension from index to little finger, firing hand first. */
  fingers?: (ms: number) => readonly number[];
  /** The feet leave the floor as they please. */
  loose?: boolean;
};

/** The leading foot out, a hand down behind, and the rest of the way on one hip. */
export const SLIDE: Move = {
  guard: "armed",
  loose: true,
  firm: 34,
  keys: [
    [
      0,
      {
        hip: [0, -0.02, 0.62],
        lean: -4,
        yaw: 18,
        head: [-14, -4],
        right: [0.34, 0.06, 0.92],
        left: [-0.36, -0.16, 0.62],
        rightFoot: [0.1, -0.12, 0.1],
        leftFoot: [-0.08, 0.56, 0.12],
        leftToe: [-0.05, 0.9, 0.5],
        rightToe: [0.3, 0.6, -0.5],
        aim: [0.1, 0.8, 0.5],
        both: 0,
      },
    ],
    [
      120,
      {
        hip: [0, -0.16, 0.34],
        lean: -17,
        yaw: 26,
        roll: -6,
        head: [-20, 4],
        right: [0.3, 0.16, 0.86],
        left: [-0.42, -0.42, 0.14],
        leftElbow: [-1, -0.4, 0.2],
        rightFoot: [0.16, 0.02, 0.09],
        leftFoot: [-0.08, 0.7, 0.12],
        rightKnee: [0.9, 0.5, 0.5],
        leftKnee: [-0.1, 0.5, 1],
        leftToe: [-0.05, 0.75, 0.75],
        rightToe: [0.6, 0.7, 0],
        aim: [0.05, 0.75, 0.65],
      },
    ],
    [
      330,
      {
        hip: [0, -0.14, 0.36],
        lean: -9,
        yaw: 16,
        head: [-14, 0],
        left: [-0.38, -0.34, 0.2],
      },
    ],
  ],
};

export const THROW: Move = {
  fingers: (ms) => {
    const out = Math.max(0, Math.min(1, (ms - LOB + 34) / 82));
    return [out, 0.94 * out, 0.76 * out, 0.66 * out, 0.63, 0.507, 0.412, 0.332];
  },
  free: "both",
  firm: 30,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 6,
        yaw: -11,
        head: [8, 0],
        right: [0.1, 0.26, 1.24],
        left: [-0.06, 0.28, 1.2],
        both: 0,
        aim: [0.4, 0.2, 0.9],
      },
    ],
    [170, { right: [0.139, 0.26, 1.24], left: [-0.1, 0.3, 1.22], lean: 4 }],
    [
      300,
      {
        yaw: -22,
        lean: 0,
        head: [18, -5],
        right: [0.411, 0.148, 1.482],
        left: [-0.167, 0.415, 1.383],
        rightElbow: [1, -0.85, -0.29],
      },
    ],
    [
      420,
      {
        hip: [0.06, -0.14, 0.82],
        lean: -14,
        yaw: -44,
        hipYaw: -21,
        roll: 9,
        head: [39, -8],
        right: [0.43, -0.277, 1.63],
        left: [-0.2, 0.56, 1.52],
        rightElbow: [0.84, -0.29, -0.44],
        leftElbow: [-0.8, 0, -0.8],
        leftFoot: [-0.14, 0.3, 0.12],
        leftToe: [-0.08, 1, 0.5],
        rightFoot: [0.18, -0.24, 0.08],
      },
    ],
    [
      520,
      {
        hip: [0.0, 0.06, 0.82],
        lean: 6,
        yaw: 4,
        right: [0.3, 0.16, 1.82],
        hipYaw: 15,
        head: [-6, -3],
        left: [-0.322, 0.411, 1.263],
        leftFoot: [-0.14, 0.36, 0.08],
        leftToe: [-0.08, 1, 0],
        rightElbow: [1, -0.2, 0],
      },
    ],
    [
      590,
      {
        hip: [-0.02, 0.14, 0.8],
        lean: 26,
        yaw: 34,
        hipYaw: 21,
        roll: -5,
        head: [-26, -12],
        right: [0.02, 0.746, 1.352],
        aim: [0, 1, 0.17],
        left: [-0.49, 0.287, 1.064],
        rightFoot: [0.16, -0.26, 0.14],
        rightToe: [0.3, 1, -0.6],
      },
    ],
    [
      760,
      {
        lean: 30,
        yaw: 42,
        right: [-0.213, 0.606, 0.93],
        left: [-0.55, 0.254, 1.095],
        aim: [-0.3, 0.68, -0.64],
        hip: [-0.02, 0.15, 0.78],
      },
    ],
    [
      940,
      {
        lean: 16,
        yaw: 13,
        hipYaw: 5,
        head: [-10, 1],
        right: [0.127, 0.461, 1.023],
        left: [-0.312, 0.378, 1.094],
      },
    ],
  ],
};

/** A step in and one cut across everything, low hips and the whole back in it. */
export const CUT: Move = {
  firm: 46,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0.05, -0.12, 0.8],
        lean: 8,
        yaw: -30,
        head: [26, -4],
        right: [0.156, 0.316, 1.282],
        leftElbow: [-0.596, 0.216, -1],
        both: 1,
        grab: -0.113,
        aim: [0.038, 0.369, 0.932],
      },
    ],
    [
      64,
      {
        // Lift together, swinging the leading elbow clear of the ribs.
        right: [0.263, 0.157, 1.453],
        aim: [0.218, -0.311, 0.911],
        leftElbow: [-0.22, 0.91, -0.45],
      },
    ],
    [
      260,
      {
        hip: [0.07, -0.17, 0.76],
        lean: 2,
        yaw: -58,
        roll: 5,
        head: [50, -2],
        right: [0.339, -0.191, 1.612],
        leftElbow: [-0.23, 1.12, -0.44],
        rightElbow: [1, -0.6, 0.1],
        aim: [-0.145, -0.733, 0.661],
        leftFoot: [-0.12, 0.22, 0.14],
        leftToe: [-0.05, 1, 0.4],
      },
    ],
    [
      345,
      {
        hip: [0.0, 0.06, 0.74],
        lean: 14,
        yaw: -14,
        roll: -2,
        head: [10, -6],
        right: [0.32, 0.432, 1.547],
        leftElbow: [-0.12, 0.78, -1.15],
        aim: [0.413, 0.502, 0.761],
        leftFoot: [-0.13, 0.46, 0.08],
        leftToe: [-0.05, 1, 0],
        rightFoot: [0.17, -0.3, 0.1],
        rightToe: [0.4, 1, -0.4],
      },
    ],
    [
      395,
      {
        hip: [-0.03, 0.15, 0.71],
        lean: 26,
        yaw: 26,
        head: [-18, -10],
        right: [0.06, 0.728, 1.165],
        // Turn the rear elbow down as both hands come across the belt.
        leftElbow: [-0.82, 0.19, -1],
        aim: [-0.05, 1, -0.02],
        rightElbow: [0.9, 0.2, -0.4],
      },
    ],
    [
      450,
      {
        hip: [-0.05, 0.17, 0.69],
        lean: 32,
        yaw: 62,
        roll: -8,
        head: [-48, -12],
        right: [-0.385, 0.49, 0.924],
        leftElbow: [-0.644, -0.897, -0.99],
        aim: [-0.92, 0.36, -0.2],
        rightElbow: [0.6, 0.8, 0.1],
      },
    ],
    [
      640,
      {
        hip: [-0.05, 0.14, 0.7],
        lean: 28,
        yaw: 68,
        right: [-0.528, 0.394, 0.873],
        leftElbow: [-0.492, -0.912, -1.04],
        aim: [-0.91, -0.212, -0.38],
      },
    ],
    [
      900,
      {
        ...BRACED,
        hip: [0.0, 0, 0.8],
        lean: 14,
        yaw: 8,
        head: [0, -6],
        right: [0.1, 0.386, 1.062],
        leftElbow: [-0.377, -0.52, -1],
        aim: [-0.5, 0.7, -0.5],
      },
    ],
  ],
};
/** Hold of them by the collar, and the end of it against their head. */
export const FINISH: Record<"pistol" | "long", Move> = {
  pistol: {
    firm: 26,
    keys: [
      [
        0,
        {
          ...BRACED,
          lean: 6,
          right: [0.208, 0.27, 1.125],
          rightElbow: [0.72, -0.55, -0.64],
          both: 0,
          left: [-0.18, 0.4, 1.1],
          aim: [0, 0.8, -0.4],
        },
      ],
      [
        260,
        {
          hip: [0, 0.05, 0.86],
          lean: 15,
          yaw: 14,
          head: [-10, 18],
          left: [-0.05, 0.56, 1.0],
          right: [0.261, 0.407, 1.326],
          aim: [-0.2, 0.7, -0.4],
        },
      ],
      [
        560,
        {
          lean: 17,
          yaw: 20,
          head: [-16, 22],
          left: [-0.06, 0.52, 1.02],
          right: [0.099, 0.526, 1.361],
          rightElbow: [0.72, -0.38, -0.68],
          aim: [-0.16, 0.8, -0.58],
        },
      ],
      [900, { right: [0.102, 0.562, 1.347], lean: 18 }],
    ],
  },
  long: {
    firm: 26,
    keys: [
      [
        0,
        {
          ...BRACED,
          lean: 6,
          yaw: -14,
          right: [0.194, 0.257, 1.121],
          both: 1,
          aim: [-0.3, 0.9, -0.2],
        },
      ],
      [
        300,
        {
          hip: [0, 0.04, 0.86],
          lean: 12,
          yaw: -24,
          head: [22, 18],
          right: [0.171, 0.304, 1.303],
          aim: [-0.04, 0.9, -0.46],
          both: 1,
        },
      ],
      [900, { right: [0.172, 0.313, 1.304], lean: 14 }],
    ],
  },
};
/** Out with the empty one, in with the next, and a round up the spout. */
export const RELOAD: Record<"pistol" | "long", Move> = {
  pistol: {
    firm: 32,
    keys: [
      [
        0,
        {
          yaw: -6,
          head: [2, 16],
          right: [0.17, 0.26, 1.16],
          left: [-0.06, 0.24, 1.0],
          aim: [-0.2, 0.5, 0.84],
          both: 0,
        },
      ],
      [110, { right: [0.21, 0.24, 1.2], aim: [-0.55, 0.35, 0.76], roll: 3 }],
      [250, { left: [-0.2, 0.02, 0.9], head: [4, 22] }],
      [430, { left: [0.07, 0.24, 1.02], right: [0.17, 0.27, 1.14], aim: [-0.35, 0.55, 0.76] }],
      [480, { left: [0.11, 0.27, 1.1], right: [0.16, 0.28, 1.16] }],
      [
        570,
        { left: [0.07, 0.42, 1.22], aim: [-0.1, 0.9, 0.42], right: [0.13, 0.3, 1.2], head: [0, 8] },
      ],
      [640, { left: [0.1, 0.2, 1.24], aim: [-0.05, 0.95, 0.3] }],
      [
        760,
        {
          left: [-0.02, 0.34, 1.2],
          right: [0.08, 0.38, 1.22],
          aim: [0, 1, 0.1],
          roll: 0,
          head: [0, 2],
        },
      ],
    ],
  },
  long: {
    firm: 32,
    keys: [
      [
        0,
        {
          yaw: -12,
          head: [12, 18],
          right: [0.22, 0.12, 1.06],
          aim: [-0.35, 0.7, 0.62],
          both: 0,
          left: [-0.04, 0.34, 1.12],
        },
      ],
      [130, { roll: 4, aim: [-0.6, 0.5, 0.62], left: [0.06, 0.24, 0.98] }],
      [270, { left: [-0.2, 0.02, 0.9], head: [10, 24] }],
      [440, { left: [0.08, 0.25, 0.98], right: [0.21, 0.13, 1.05] }],
      [500, { left: [0.1, 0.27, 1.08], right: [0.21, 0.14, 1.09] }],
      [610, { left: [0.1, 0.12, 1.14], aim: [-0.4, 0.8, 0.45], head: [12, 10] }],
      [690, { left: [0.02, 0.36, 1.18] }],
      [780, { both: 1, roll: 0, aim: [-0.4, 0.88, -0.1], head: [14, 2] }],
    ],
  },
};
/** The spine lights, everything tightens, and the world goes slow. */
export const JACK: Move = {
  free: "left",
  firm: 24,
  keys: [
    [
      0,
      {
        hip: [0, -0.03, 0.84],
        lean: 20,
        yaw: 0,
        head: [0, 26],
        right: [0.26, 0.02, 0.94],
        left: [-0.26, 0.02, 0.94],
        both: 0,
        aim: [0.1, 0.5, -0.8],
      },
    ],
    [
      240,
      {
        hip: [0, -0.03, 0.8],
        lean: 27,
        head: [0, 32],
        right: [0.24, -0.04, 0.96],
        left: [-0.24, -0.04, 0.96],
      },
    ],
    [
      360,
      {
        hip: [0, 0.02, 0.93],
        lean: -9,
        head: [0, -22],
        right: [0.42, -0.14, 0.98],
        left: [-0.42, -0.14, 0.98],
        rightElbow: [0.7, -0.8, 0],
        leftElbow: [-0.7, -0.8, 0],
        aim: [0.5, 0.3, -0.8],
      },
    ],
    [
      620,
      {
        hip: [0, 0.0, 0.88],
        lean: 6,
        head: [0, -4],
        right: [0.36, -0.06, 0.94],
        left: [-0.36, -0.02, 0.98],
      },
    ],
  ],
};
/** Feet going out from under them, and one knee stopping it. */
export const STUMBLE: Move = {
  guard: "armed",
  firm: 20,
  keys: [
    [
      0,
      {
        hip: [0.04, -0.14, 0.86],
        lean: -20,
        yaw: 24,
        roll: 10,
        head: [-14, -16],
        right: [0.5, 0.06, 1.24],
        left: [-0.44, 0.2, 1.3],
        both: 0,
        aim: [0.75, 0.3, 0.5],
      },
    ],
    [
      190,
      {
        hip: [-0.05, -0.12, 0.74],
        lean: 12,
        yaw: -18,
        roll: -8,
        head: [6, 10],
        right: [0.42, 0.18, 0.96],
        left: [-0.2, 0.26, 1.1],
        aim: [0.4, 0.85, -0.2],
      },
    ],
    [360, { ...STAGGER }],
  ],
};
/** When a thrown thing leaves the hand. */
export const LOB = 545;

// --- what chrome and a Role do ----------------------------------------------------------------
/** The elbow opens just ahead of each contact. A single implanted blade
 * comes back across on the same wrist. Mirror the whole stroke for the left. */
const crossCut = (single: boolean): Move => ({
  firm: 46,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0, -0.08, 0.78],
        lean: 24,
        yaw: -30,
        head: [28, -6],
        right: [0.494, 0.068, 1.25],
        rightElbow: [0.75, -0.62, -0.47],
        hipYaw: -15,
        left: [-0.287, 0.314, 1.114],
        leftElbow: [-0.65, -0.22, -0.74],
        both: 0,
        aim: [0.78, 0.21, 0.59],
      },
    ],
    [
      130,
      {
        hip: [0.03, -0.1, 0.75],
        yaw: -39,
        head: [36, -4],
        right: [0.554, 0.075, 1.493],
        left: [-0.184, 0.42, 1.183],
        aim: [0.65, 0, 0.32],
        rightElbow: [1, -0.4, 0],
      },
    ],
    [
      194,
      {
        hip: [-0.02, 0.13, 0.74],
        yaw: 26,
        hipYaw: 8,
        left: [-0.336, 0.386, 1.324],
        right: [0.08, 0.99, 1.29],
        aim: [-0.15, 1, -0.1],
        rightElbow: [0.8, -0.2, -0.1],
      },
    ],
    [
      215,
      {
        hip: [-0.02, 0.13, 0.73],
        lean: 22,
        yaw: 45,
        head: [-34, -8],
        right: [-0.05, 0.96, 1.24],
        left: [-0.478, 0.298, 1.335],
        hipYaw: 18,
        aim: [-0.3, 1, -0.12],
        leftFoot: [-0.13, 0.44, 0.08],
        rightFoot: [0.17, -0.3, 0.1],
      },
    ],
    [
      300,
      {
        yaw: 52,
        head: [-44, -6],
        right: single ? [-0.48, 0.46, 0.86] : [-0.44, 0.51, 0.93],
        left: single ? [-0.493, 0.275, 1.342] : [-0.723, 0.124, 1.419],
        leftElbow: [-0.794, -0.617, -0.493],
        aim: [-0.85, 0.417, -0.41],
      },
    ],
    [
      378,
      single
        ? { yaw: 5, right: [0.02, 1.09, 1.17], aim: [-0.24, 1, 0.2] }
        : {
            yaw: -16,
            hipYaw: -5,
            right: [0.214, 0.55, 1.102],
            aim: [0.71, 0.55, -0.43],
            left: [-0.18, 1.0, 1.25],
            leftElbow: [-0.8, -0.1, 0],
          },
    ],
    [
      400,
      {
        hip: [0.03, 0.18, 0.7],
        lean: 28,
        yaw: single ? -17 : -38,
        head: [20, -10],
        left: single ? [-0.321, 0.414, 1.28] : [-0.03, 0.94, 1.16],
        hipYaw: -15,
        right: single ? [0.08, 0.97, 1.31] : [0.507, 0.438, 1.018],
        aim: single ? [0.22, 1, 0.34] : [0.74, 0.531, -0.4],
        rightFoot: [0.16, 0.2, 0.09],
      },
    ],
    [
      500,
      {
        yaw: -58,
        head: [46, -8],
        left: single ? [-0.1, 0.52, 1.12] : [0.45, 0.53, 0.9],
        right: single ? [0.6, 0.3, 1.52] : [0.715, 0.266, 1.146],
        aim: [0.82, 0.28, 0.48],
      },
    ],
    [
      820,
      {
        ...BRACED,
        hip: [0, 0, 0.8],
        lean: 16,
        yaw: 0,
        head: [0, -6],
        right: [0.335, 0.229, 1.106],
        rightElbow: [0.56, -0.51, -0.83],
        hipYaw: 0,
        left: [-0.342, 0.284, 1.05],
        leftElbow: [-0.6, -0.4, -0.8],
        aim: [0.3, 0.7, -0.6],
      },
    ],
  ],
});
export const RIP = crossCut(false);
export const BACKHAND = crossCut(true);
/** Down, up with everything, and whatever is under them on the way back. */
export const LEAP = { crouch: 230, fly: 620, land: 260 } as const;
export const JUMP: Move = {
  guard: "armed",
  firm: 36,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0, -0.035, 0.776],
        lean: 21,
        yaw: 0,
        head: [0, 20],
        right: [0.319, 0.333, 1.02],
        rightElbow: [0.73, -0.776, -0.26],
        left: [-0.316, 0.327, 1.013],
        leftElbow: [-0.74, -0.77, -0.25],
        both: 0,
        aim: [0.135, 0.962, -0.258],
      },
    ],
    [
      LEAP.crouch - 68,
      {
        hip: [0, -0.12, 0.559],
        lean: 39,
        right: [0.361, -0.169, 0.641],
        left: [-0.337, -0.189, 0.666],
        rightElbow: [0.14, -0.85, 0.66],
        leftElbow: [-0.174, -0.845, 0.64],
        aim: [0.19, -0.64, -0.76],
      },
    ],
    [
      LEAP.crouch,
      {
        hip: [0, -0.09, 0.725],
        lean: 28,
        right: [0.359, 0.225, 0.687],
        left: [-0.377, 0.244, 0.731],
        rightElbow: [0.459, -0.869, 0.22],
        leftElbow: [-0.479, -0.846, 0.21],
        aim: [0.18, 0.47, -0.737],
      },
    ],
    [
      LEAP.crouch + 90,
      {
        hip: [0, 0.06, 0.98],
        lean: 8,
        head: [0, 2],
        right: [0.378, 0.428, 1.5],
        rightElbow: [0.7, -0.49, -0.86],
        left: [-0.344, 0.386, 1.56],
        leftElbow: [-0.72, -0.53, -0.87],
        rightFoot: [0.12, -0.34, 0.04],
        leftFoot: [-0.12, -0.2, 0.0],
        rightToe: [0.1, 0.4, -1],
        leftToe: [-0.1, 0.4, -1],
        aim: [0.3, 0.7, 0.4],
      },
    ],
    [
      LEAP.crouch + 340,
      {
        hip: [0, -0.06, 0.9],
        lean: 34,
        head: [0, 14],
        right: [0.462, 0.35, 1.3],
        left: [-0.46, 0.338, 1.42],
        rightFoot: [0.16, -0.34, 0.44],
        leftFoot: [-0.14, 0.34, 0.5],
        leftToe: [-0.05, 1, 0.2],
        rightToe: [0.1, 0.5, -0.9],
      },
    ],
    [
      LEAP.crouch + LEAP.fly - 40,
      {
        hip: [0, -0.04, 0.88],
        lean: 14,
        rightFoot: [0.2, -0.1, 0.06],
        leftFoot: [-0.18, 0.24, 0.06],
        rightToe: [0.4, 1, 0],
        leftToe: [-0.1, 1, 0],
      },
    ],
    [
      LEAP.crouch + LEAP.fly + 70,
      {
        ...KNEELING,
        hip: [0, -0.06, 0.46],
        lean: 40,
        head: [0, 26],
        right: [0.526, 0.011, 0.893],
        rightElbow: [0.6, -0.64, -0.55],
        left: [-0.16, 0.36, 0.16],
        aim: [0.6, -0.5, 0.4],
      },
    ],
    [
      LEAP.crouch + LEAP.fly + LEAP.land,
      {
        hip: [0, -0.06, 0.5],
        lean: 30,
        right: [0.389, 0.225, 0.621],
        left: [-0.238, 0.39, 0.371],
        aim: [0.35, 0.85, -0.3],
      },
    ],
  ],
};
/** Hold of them, all the way round, and gone. */
export const HURL = { grab: 330, go: 640 } as const;
export const FLING: Move = {
  free: "both",
  firm: 34,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 14,
        yaw: 24,
        head: [-20, 0],
        right: [0.24, 0.04, 1.06],
        left: [-0.24, 0.3, 1.1],
        both: 0,
        aim: [0.4, 0.4, -0.8],
      },
    ],
    [
      170,
      {
        hip: [0, 0.1, 0.82],
        lean: 18,
        yaw: -10,
        head: [8, 6],
        right: [0.06, 0.66, 1.4],
        left: [-0.12, 0.58, 1.12],
        leftFoot: [-0.14, 0.34, 0.08],
      },
    ],
    [
      HURL.grab + 90,
      {
        hip: [0.04, -0.1, 0.76],
        lean: -10,
        yaw: -46,
        roll: 8,
        head: [40, -10],
        right: [0.36, 0.24, 1.42],
        left: [0.16, 0.34, 1.2],
      },
    ],
    [HURL.go - 90, { hip: [0.05, -0.14, 0.74], yaw: -54, right: [0.42, 0.14, 1.5] }],
    [
      HURL.go,
      {
        hip: [-0.02, 0.16, 0.8],
        lean: 24,
        yaw: 34,
        roll: -6,
        head: [-28, -8],
        right: [-0.02, 0.76, 1.42],
        left: [-0.44, 0.1, 1.06],
        rightFoot: [0.16, -0.26, 0.12],
        rightToe: [0.3, 1, -0.5],
      },
    ],
    [HURL.go + 220, { lean: 28, yaw: 46, right: [-0.18, 0.64, 1.1] }],
    [HURL.go + 440, { ...BRACED, lean: 10, yaw: 4, right: [0.26, 0.26, 1.0] }],
  ],
};
/** On their way through the furniture, back first. */
export const FLUNG: Move = {
  guard: "armed",
  firm: 26,
  loose: true,
  keys: [
    [
      0,
      {
        hip: [0, -0.2, 0.9],
        lean: -34,
        head: [0, 26],
        right: [0.42, 0.42, 1.34],
        left: [-0.42, 0.46, 1.3],
        both: 0,
        aim: [0.6, 0.6, 0.5],
        rightFoot: [0.197, 0.241, 0.274],
        leftFoot: [-0.186, 0.432, 0.52],
        rightToe: [0.2, 0.6, 0.8],
        leftToe: [-0.2, 0.6, 0.8],
      },
    ],
    [98, { rightFoot: [0.192, 0.512, 0.468], leftFoot: [-0.193, 0.607, 0.823] }],
    [
      175,
      {
        hip: [0, -0.18, 0.86],
        lean: -54,
        roll: -13,
        yaw: 22,
        right: [0.54, 0.27, 1.38],
        left: [-0.45, 0.45, 1.12],
        aim: [0.94, 0.12, 0.28],
        leftFoot: [-0.24, 0.61, 1.04],
        rightFoot: [0.2, 0.45, 0.26],
      },
    ],
    [
      310,
      {
        hip: [0.03, -0.06, 0.8],
        lean: -56,
        roll: 14,
        yaw: 6,
        head: [-14, 12],
        right: [0.44, 0.24, 1.12],
        left: [-0.29, 0.54, 1.32],
        leftFoot: [-0.3, 0.81, 0.72],
        rightFoot: [0.12, 0.48, 0.46],
      },
    ],
    [
      420,
      {
        lean: -27,
        roll: 6,
        yaw: -16,
        head: [10, -18],
        right: [0.26, 0.42, 1.16],
        left: [-0.16, 0.34, 1.4],
        aim: [0.38, 0.72, 0.18],
        leftFoot: [-0.23, 0.47, 0.12],
        rightFoot: [0.21, 0.65, 0.26],
      },
    ],
  ],
};
/** One hand out, open, and everything else forgotten. */
export const REACH: Move = {
  fingers: () => [0, 0, 0, 0, 0.83, 0.526, 0.38, 0.26],
  free: "left",
  firm: 22,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 2,
        yaw: -12,
        head: [11, 7],
        right: [0.28, 0.115, 0.968],
        left: [-0.16, 0.2, 1.5],
        leftElbow: [-0.635, 0.158, -0.89],
        both: 0,
        aim: [0.2, 0.3, -0.9],
      },
    ],
    [240, { left: [-0.166, 0.241, 1.564], head: [-4, 14], hip: [0, -0.04, 0.86] }],
    [
      420,
      {
        hip: [-0.01, 0.05, 0.86],
        lean: 11,
        yaw: -26,
        hipYaw: -13,
        head: [22, 4],
        left: [-0.06, 0.68, 1.46],
        right: [0.351, 0.197, 1.018],
      },
    ],
    [980, { left: [-0.05, 0.7, 1.48] }],
    [1080, { lean: -4, yaw: -14, left: [-0.18, 0.4, 1.6], head: [12, -8] }],
  ],
};
/** Down on one knee with something, and up again without it. */
export const PLACE: Move = {
  fingers: () => [0.57, 0.4, 0.24, 0.2, 0.66, 0.53, 0.417, 0.306],
  free: "both",
  firm: 24,
  keys: [
    [
      0,
      {
        ...KNEELING,
        lean: 26,
        head: [0, 22],
        right: [0.16, 0.36, 0.62],
        left: [-0.18, 0.36, 0.62],
        both: 0,
        aim: [0.5, 0.6, -0.5],
      },
    ],
    [240, { lean: 42, right: [0.16, 0.5, 0.26], left: [-0.18, 0.5, 0.26] }],
    [440, { lean: 40, right: [0.2, 0.46, 0.34], left: [-0.1, 0.52, 0.3] }],
    [620, { lean: 22, head: [0, 10], right: [0.22, 0.24, 0.8], left: [-0.2, 0.3, 0.76] }],
  ],
};
/** Straight into the neck. */
export const INJECT: Move = {
  free: "left",
  firm: 26,
  keys: [
    [
      0,
      {
        lean: 6,
        head: [10, 12],
        left: [-0.3, 0.06, 0.92],
        right: [0.29, 0.182, 0.957],
        both: 0,
        aim: [0.2, 0.4, -0.9],
      },
    ],
    [190, { left: [-0.227, 0.268, 1.314], leftElbow: [-0.814, 0.28, -0.63] }],
    [310, { left: [-0.106, 0.145, 1.525], head: [26, -6], roll: 5 }],
    [360, { left: [-0.075, 0.114, 1.501], lean: -3, head: [30, -18] }],
    [640, { lean: -8, head: [14, -26] }],
    [718, { left: [-0.184, 0.231, 1.32] }],
    [
      800,
      {
        left: [-0.247, 0.317, 1.129],
        leftElbow: [-0.572, -0.41, -0.912],
        lean: 5,
        roll: 0,
        head: [0, 2],
      },
    ],
  ],
};
/** Round the side of the guard and under the jaw. */
/** All of it behind the plate on their arm, and a step into it. */
export const BASH: Move = {
  free: "left",
  firm: 40,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0.03, -0.1, 0.79],
        lean: 10,
        yaw: 11,
        head: [-8, 2],
        right: [0.314, 0.173, 1.031],
        rightElbow: [0.64, -1, -0.6],
        left: [-0.06, 0.32, 1.02],
        leftElbow: [-1, -0.1, -0.2],
        both: 0,
        aim: [0.1, 0.8, 0.5],
      },
    ],
    [
      210,
      {
        hip: [0.05, -0.19, 0.71],
        lean: 14,
        yaw: 23,
        hipYaw: 9,
        head: [-19, 4],
        right: [0.307, 0.178, 1.113],
        left: [-0.1, 0.2, 0.98],
      },
    ],
    [
      305,
      {
        hip: [-0.02, 0.17, 0.75],
        lean: 21,
        yaw: -29,
        hipYaw: -14,
        head: [25, -6],
        left: [-0.02, 0.66, 1.16],
        right: [0.418, 0.214, 1.022],
        leftFoot: [-0.13, 0.44, 0.08],
        rightFoot: [0.17, -0.34, 0.1],
      },
    ],
    [430, { left: [-0.02, 0.64, 1.2], lean: 20 }],
    [
      760,
      {
        ...BRACED,
        hip: [0.02, -0.06, 0.82],
        lean: 9,
        yaw: -18,
        head: [18, 0],
        left: [-0.04, 0.4, 1.02],
        right: [0.313, 0.261, 1.172],
        hipYaw: -6,
      },
    ],
  ],
};
/** Down on one knee with both hands on somebody's chest, twice. */
export const REVIVE: Move = {
  fingers: () => [0.94, 0.95, 0.91, 0.83, 0.92, 0.94, 0.898, 0.84],
  free: "both",
  firm: 24,
  keys: [
    [
      0,
      {
        ...KNEELING,
        lean: 26,
        head: [0, 20],
        right: [0.2, 0.34, 0.72],
        left: [-0.2, 0.34, 0.72],
        both: 0,
        aim: [0.5, 0.6, -0.5],
      },
    ],
    [260, { lean: 44, right: [0.12, 0.6, 0.26], left: [-0.12, 0.6, 0.26], head: [0, 26] }],
    [580, { lean: 44, right: [0.12, 0.6, 0.24], left: [-0.12, 0.6, 0.24] }],
    [660, { lean: 34, right: [0.24, 0.48, 0.52], left: [-0.24, 0.48, 0.52] }],
    [840, { lean: 46, right: [0.12, 0.6, 0.24], left: [-0.12, 0.6, 0.24] }],
    [1060, { lean: 44 }],
    [1240, { lean: 20, head: [0, 4], right: [0.3, 0.3, 0.8], left: [-0.3, 0.3, 0.8] }],
    [1900, { lean: 18, head: [0, -4] }],
  ],
};
export const STAB: Move = {
  free: "left",
  firm: 40,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 10,
        yaw: 24,
        head: [-20, 0],
        left: [-0.422, 0.143, 1.176],
        leftElbow: [-0.74, -0.71, -0.65],
        right: [0.2, 0.3, 1.1],
        both: 0,
        aim: [0.3, 0.6, 0.4],
      },
    ],
    [121, { yaw: 34, left: [-0.476, 0.073, 1.288], hip: [0, -0.06, 0.82] }],
    [161, { yaw: 12, hipYaw: 0, left: [-0.347, 0.398, 1.391], leftElbow: [-0.69, -0.24, -0.65] }],
    [
      209,
      {
        hip: [0, 0.196, 0.815],
        lean: 20,
        yaw: -26,
        hipYaw: -14,
        head: [18, 0],
        left: [-0.056, 0.769, 1.47],
        leftFoot: [-0.13, 0.36, 0.08],
      },
    ],
    [620, { left: [-0.058, 0.741, 1.448] }],
    [780, { ...BRACED, lean: 4, yaw: 0, left: [-0.3, 0.2, 1.04] }],
  ],
};
/** Everything they have got, thrown at the back of the room. */
export const SHOUT: Move = {
  free: "left",
  firm: 26,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0, -0.05, 0.8],
        lean: 28,
        head: [0, 28],
        right: [0.186, 0.319, 1.016],
        left: [-0.227, 0.387, 1.11],
        leftElbow: [-0.45, -0.54, -0.741],
        both: 0,
        aim: [0.1, 0.5, -0.8],
      },
    ],
    [260, { hip: [0, -0.06, 0.74], lean: 34 }],
    [
      370,
      {
        hip: [0, 0.06, 0.92],
        lean: -14,
        head: [0, -16],
        right: [0.62, 0.1, 1.44],
        left: [-0.631, 0.241, 1.401],
        rightElbow: [0.7, -0.4, -0.6],
        leftElbow: [-0.7, -0.4, -0.6],
        rightFoot: [0.26, -0.16, 0.08],
        leftFoot: [-0.26, 0.2, 0.08],
        aim: [0.8, 0.2, 0.5],
      },
    ],
    [900, { lean: -11, right: [0.6, 0.12, 1.38], left: [-0.6, 0.12, 1.38] }],
    [1080, { lean: 6, head: [0, 2], right: [0.32, 0.12, 0.98], left: [-0.34, 0.12, 1.0] }],
  ],
};
/** Two fingers to the ear, a word, and there. */
export const CALL: Move = {
  // Two fingers on the earpiece, then point out the target.
  fingers: (ms) => [
    0,
    0,
    0,
    0,
    0.985,
    0.09 + 0.817 * Math.max(0, Math.min(1, (645 - ms) / 117)),
    0.18,
    0.12,
  ],
  free: "left",
  firm: 22,
  keys: [
    [
      0,
      {
        lean: 3,
        yaw: 10,
        head: [-22, 12],
        left: [-0.141, 0.179, 1.455],
        leftElbow: [-0.465, 0.609, -1],
        right: [0.26, 0.08, 0.96],
        both: 0,
        aim: [0.2, 0.4, -0.9],
      },
    ],
    [520, { left: [-0.132, 0.172, 1.466], head: [-26, 14] }],
    [680, { yaw: 22, lean: 7, head: [-20, 0], left: [-0.2, 0.66, 1.4], leftElbow: [-1, 0, -0.4] }],
    [960, { left: [-0.19, 0.68, 1.42] }],
  ],
};
/** Nothing up the sleeve but money. */
export const OFFER: Move = {
  fingers: () => [0, 0, 0, 0, 0.89, 0.74, 0.595, 0.41],
  free: "left",
  firm: 17,
  keys: [
    [
      0,
      {
        hip: [0.02, 0, 0.93],
        lean: -3,
        yaw: 8,
        head: [-8, -4],
        left: [-0.28, 0.2, 1.08],
        right: [0.24, 0.02, 0.9],
        both: 0,
        aim: [0.1, 0.1, -1],
      },
    ],
    [360, { left: [-0.2, 0.5, 1.26], yaw: 18, head: [-18, 2] }],
    [720, { left: [-0.12, 0.6, 1.32], lean: 4 }],
    [1100, { left: [-0.16, 0.56, 1.3], head: [-14, -6] }],
  ],
};
/** Never quite where they were. */
export const WEAVE: Move = {
  guard: "always",
  firm: 40,
  keys: [
    [0, { ...BRACED, hip: [-0.14, -0.02, 0.78], roll: -16, lean: 12, yaw: 14, head: [-10, 0] }],
    [110, { hip: [0.16, 0, 0.76], roll: 18, yaw: -18, head: [16, 0] }],
    [230, { hip: [-0.12, 0.04, 0.72], roll: -14, lean: 20, yaw: 12, head: [-8, 6] }],
    [360, { hip: [0.02, -0.02, 0.8], roll: 0, lean: 12, yaw: 0, head: [0, 0] }],
  ],
};

// --- by hand ----------------------------------------------------------------------------------
// A compact guard leaves room to bring the rear shoulder through.
// The free hand travels with the jaw as the hips and ribs turn.
const SQUARED = {
  ...BRACED,
  hip: [0.012, -0.026, 0.85],
  hipYaw: -9,
  lean: 9,
  roll: 1,
  yaw: -20,
  head: [17, -3],
  right: [0.184, 0.242, 1.43],
  left: [-0.093, 0.407, 1.401],
  both: 0,
  rightElbow: [0.44, -0.17, -1],
  leftElbow: [-0.48, -0.05, -1],
  aim: [0, 0.66, 0.76],
} as const satisfies Stand;
/** One to find them with, and one that means it. */
export const PUNCH: Move = {
  firm: 48,
  loose: true,
  keys: [
    [0, SQUARED],
    [
      95,
      {
        hip: [0, 0.04, 0.84],
        hipYaw: -18,
        yaw: -36,
        lean: 12,
        roll: -3,
        head: [29, -4],
        left: [-0.02, 0.764, 1.47],
        right: [0.206, 0.229, 1.402],
        leftElbow: [-0.77, 0.13, -0.75],
      },
    ],
    [
      205,
      {
        hip: [0.041, -0.045, 0.807],
        hipYaw: -12,
        yaw: -31,
        lean: 10,
        roll: 4,
        head: [26, -4],
        left: [-0.071, 0.365, 1.372],
        right: [0.279, 0.198, 1.321],
        rightElbow: [0.83, -0.63, -0.76],
        leftElbow: [-0.44, 0, -1],
        leftFoot: [-0.152, 0.254, 0.122],
        aim: [-0.21, 0.86, 0.47],
      },
    ],
    [
      311,
      {
        hip: [-0.037, 0.16, 0.805],
        hipYaw: 19,
        yaw: 36,
        lean: 17,
        roll: -5,
        head: [-28, -5],
        right: [0.006, 0.789, 1.452],
        left: [-0.257, 0.391, 1.362],
        rightElbow: [0.86, 0, -0.52],
        leftElbow: [-0.42, -0.08, -1],
        leftFoot: [-0.157, 0.397, 0.08],
        rightFoot: [0.157, -0.221, 0.117],
        rightToe: [0.051, 1, -0.54],
        aim: [0, 1, 0.16],
      },
    ],
    [401, { yaw: 44, right: [-0.041, 0.774, 1.414], lean: 18, left: [-0.291, 0.38, 1.342] }],
    [
      535,
      {
        yaw: 5,
        hipYaw: 0,
        hip: [-0.023, 0.085, 0.824],
        head: [-2, -3],
        lean: 12,
        right: [0.138, 0.454, 1.363],
        rightElbow: [0.69, -0.12, -0.8],
        left: [-0.164, 0.39, 1.354],
        rightFoot: BRACED.rightFoot,
        rightToe: BRACED.rightToe,
        aim: [-0.08, 0.73, 0.68],
      },
    ],
    [760, SQUARED],
  ],
};
/** Wind the hip, carry the elbow around at fist height, turn on the rear toe. */
export const HOOK: Move = {
  firm: 46,
  loose: true,
  keys: [
    [0, SQUARED],
    [
      184,
      {
        hip: [0.053, -0.085, 0.796],
        hipYaw: -27,
        yaw: -44,
        lean: 8,
        roll: 7,
        head: [38, -4],
        right: [0.473, 0.087, 1.265],
        left: [0.055, 0.298, 1.347],
        rightElbow: [0.81, -0.89, -0.07],
        leftFoot: [-0.141, 0.253, 0.115],
        aim: [-0.22, 0.937, 0.27],
      },
    ],
    [
      251,
      {
        hip: [0.006, 0.067, 0.813],
        hipYaw: 2,
        yaw: -5,
        right: [0.415, 0.529, 1.404],
        rightElbow: [1, -0.45, 0.21],
        head: [3, -4],
        left: [-0.121, 0.376, 1.385],
      },
    ],
    [
      313,
      {
        hip: [-0.034, 0.153, 0.798],
        hipYaw: 23,
        yaw: 33,
        lean: 16,
        roll: -5,
        head: [-26, -5],
        right: [0.06, 0.692, 1.462],
        left: [-0.249, 0.399, 1.369],
        rightElbow: [0.94, 0.33, 0.41],
        leftElbow: [-0.5, -0.1, -1],
        leftFoot: [-0.145, 0.416, 0.08],
        rightFoot: [0.18, -0.225, 0.11],
        rightToe: [0.02, 1, -0.53],
        aim: [-0.89, 0.45, 0.09],
      },
    ],
    [
      446,
      {
        yaw: 54,
        hipYaw: 31,
        head: [-45, -5],
        right: [-0.291, 0.612, 1.368],
        lean: 19,
        left: [-0.343, 0.348, 1.317],
        rightElbow: [0.51, 0.84, 0.28],
        aim: [-0.97, 0.17, -0.11],
      },
    ],
    [
      587,
      {
        yaw: 13,
        hipYaw: 6,
        hip: [-0.03, 0.084, 0.829],
        lean: 14,
        roll: -2,
        head: [-12, -4],
        right: [0.089, 0.468, 1.33],
        rightElbow: [0.91, 0, -0.6],
        left: [-0.164, 0.374, 1.393],
        aim: [-0.36, 0.8, 0.45],
      },
    ],
    [780, SQUARED],
  ],
};
/** Drive up from the legs with the other fist still protecting the chin. */
export const UPPERCUT: Move = {
  firm: 46,
  loose: true,
  keys: [
    [0, SQUARED],
    [
      190,
      {
        hip: [0.059, -0.03, 0.683],
        hipYaw: -23,
        yaw: -33,
        lean: 22,
        roll: 11,
        head: [29, -1],
        right: [0.361, 0.197, 0.991],
        left: [0.023, 0.382, 1.264],
        rightElbow: [0.81, -1, -0.46],
        aim: [-0.16, 0.774, 0.58],
        leftFoot: [-0.126, 0.267, 0.106],
      },
    ],
    [
      261,
      {
        hip: [0.001, 0.099, 0.725],
        hipYaw: 7,
        yaw: -1,
        roll: 2,
        lean: 14,
        head: [1, -4],
        right: [0.196, 0.526, 1.126],
        rightElbow: [0.65, -0.55, -0.95],
        left: [-0.14, 0.413, 1.268],
      },
    ],
    [
      322,
      {
        hip: [-0.027, 0.169, 0.851],
        hipYaw: 21,
        yaw: 29,
        lean: 6,
        roll: -4,
        head: [-24, -5],
        right: [0.026, 0.72, 1.467],
        left: [-0.218, 0.36, 1.398],
        rightElbow: [0.42, -0.28, -1],
        leftFoot: [-0.141, 0.391, 0.08],
        rightFoot: [0.157, -0.195, 0.137],
        rightToe: [0.029, 1, -0.86],
        aim: [-0.13, 0.32, 0.94],
      },
    ],
    [
      450,
      {
        right: [-0.044, 0.551, 1.76],
        left: [-0.241, 0.347, 1.421],
        yaw: 36,
        head: [-29, -4],
        lean: 2,
        hip: [-0.034, 0.145, 0.88],
      },
    ],
    [
      594,
      {
        right: [0.096, 0.397, 1.466],
        left: [-0.174, 0.359, 1.406],
        yaw: 7,
        hipYaw: 2,
        head: [-6, -4],
        lean: 9,
        hip: [-0.017, 0.088, 0.846],
      },
    ],
    [820, SQUARED],
  ],
};
/** A knee up, and then the rest of it. */
export const KICK: Move = {
  guard: "armed",
  firm: 40,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0, -0.04, 0.86],
        lean: 4,
        yaw: 18,
        head: [-12, 4],
        right: [0.34, 0.14, 1.12],
        left: [-0.26, 0.3, 1.26],
        both: 0,
        aim: [0.3, 0.7, -0.4],
      },
    ],
    [
      170,
      {
        hip: [-0.03, 0.02, 0.9],
        lean: -4,
        yaw: 34,
        rightFoot: [0.12, 0.28, 0.62],
        rightKnee: [0.2, 1, 0.6],
        rightToe: [0.1, 0.8, 0.5],
      },
    ],
    [
      325,
      {
        hip: [-0.04, 0.1, 0.88],
        lean: -20,
        yaw: -10,
        head: [6, 14],
        rightFoot: [0.02, 0.86, 1.06],
        rightKnee: [0.1, 1, 0.3],
        rightToe: [0, 0.5, 0.9],
        right: [0.46, -0.16, 1.0],
        left: [-0.4, 0.1, 1.2],
      },
    ],
    [430, { rightFoot: [0.06, 0.7, 0.94] }],
    [640, { rightFoot: [0.16, 0.3, 0.3], lean: 2, yaw: 10 }],
    [800, { ...BRACED, lean: 6, yaw: 0, right: [0.32, 0.16, 1.02], left: [-0.28, 0.24, 1.08] }],
  ],
};
/** Hold of them with both hands, and in under the jaw. */
export const BITE: Move = {
  fingers: () => [0.624, 0.45, 0.39, 0.28, 0.656, 0.504, 0.41, 0.363],
  free: "both",
  firm: 34,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 8,
        yaw: 0,
        head: [0, 6],
        right: [0.332, 0.3, 1.334],
        left: [-0.332, 0.3, 1.334],
        both: 0,
        aim: [0.2, 0.7, 0.2],
      },
    ],
    [
      200,
      {
        hip: [0, -0.08, 0.8],
        lean: -4,
        head: [-14, 22],
        right: [0.459, 0.176, 1.414],
        left: [-0.418, 0.229, 1.354],
      },
    ],
    [
      380,
      {
        hip: [0, 0.16, 0.82],
        lean: 34,
        head: [26, -18],
        roll: 8,
        right: [0.212, 0.688, 1.326],
        left: [-0.222, 0.664, 1.25],
        leftFoot: [-0.13, 0.36, 0.08],
      },
    ],
    [
      620,
      {
        right: [0.205, 0.647, 1.315],
        left: [-0.197, 0.629, 1.231],
        lean: 30,
        head: [-22, -14],
        roll: -6,
      },
    ],
    [
      860,
      {
        ...BRACED,
        lean: 4,
        roll: 0,
        head: [0, 10],
        right: [0.289, 0.24, 1.085],
        left: [-0.293, 0.22, 1.063],
      },
    ],
  ],
};
/** In under the ribs with a hand on their shoulder, out, and in again. */
export const THRUST: Move = {
  firm: 46,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0.02, -0.06, 0.8],
        lean: 14,
        yaw: 4,
        head: [-2, -8],
        right: [0.216, 0.319, 1.111],
        rightElbow: [0.65, -0.61, -0.57],
        left: [-0.173, 0.391, 1.27],
        leftElbow: [-0.53, -0.29, -1],
        both: 0,
        aim: [-0.173, 0.739, 0.611],
      },
    ],
    [
      185,
      {
        hip: [0.05, -0.12, 0.78],
        yaw: -34,
        lean: 10,
        head: [30, -6],
        right: [0.367, 0.006, 0.976],
        left: [0.011, 0.413, 1.355],
        hipYaw: -17,
        rightElbow: [0.9, -1, 0],
        aim: [-0.08, 0.962, 0.18],
      },
    ],
    [
      300,
      {
        hip: [-0.02, 0.114, 0.785],
        yaw: 21,
        lean: 16,
        head: [-26, -6],
        right: [0.017, 0.746, 1.14],
        left: [-0.246, 0.363, 1.315],
        hipYaw: 11,
        rightElbow: [0.7, -0.26, -0.64],
        aim: [-0.05, 0.96, 0.26],
        leftFoot: [-0.15, 0.44, 0.08],
        rightFoot: [0.17, -0.26, 0.11],
        rightToe: [0.3, 1, -0.5],
      },
    ],
    [
      420,
      {
        yaw: -4,
        hipYaw: -3,
        lean: 13,
        right: [0.288, 0.389, 1.04],
        left: [-0.171, 0.502, 1.364],
        head: [4, -4],
      },
    ],
    [
      510,
      {
        hip: [-0.02, 0.121, 0.788],
        yaw: 25,
        hipYaw: 13,
        lean: 16,
        head: [-27, -5],
        right: [0.008, 0.744, 1.197],
        left: [-0.268, 0.353, 1.353],
        aim: [-0.04, 0.9, 0.42],
      },
    ],
    [
      700,
      {
        yaw: 13,
        hipYaw: 5,
        lean: 13,
        head: [-9, -3],
        right: [0.217, 0.453, 1.123],
        left: [-0.238, 0.436, 1.298],
        aim: [-0.11, 0.725, 0.586],
      },
    ],
    [
      880,
      {
        ...BRACED,
        lean: 13,
        yaw: 9,
        head: [-6, -3],
        right: [0.156, 0.359, 1.151],
        left: [-0.193, 0.338, 1.288],
      },
    ],
  ],
};
/** Over the top, and down. */
export const CLUB: Move = {
  firm: 44,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        hip: [0.03, -0.06, 0.86],
        lean: 4,
        yaw: -24,
        head: [20, -2],
        right: [0.39, 0.139, 1.475],
        rightElbow: [0.9, -0.21, -0.66],
        left: [-0.124, 0.364, 1.265],
        leftElbow: [-0.5, -0.24, -1],
        both: 0,
        aim: [0.315, -0.233, 0.922],
      },
    ],
    [
      235,
      {
        hip: [0.05, -0.12, 0.9],
        lean: -10,
        yaw: -40,
        hipYaw: -21,
        roll: 7,
        head: [34, 2],
        right: [0.3, -0.16, 1.92],
        left: [-0.096, 0.46, 1.378],
        aim: [0.27, -0.747, 0.602],
        rightElbow: [1, 0.2, 0.2],
        leftFoot: [-0.13, 0.26, 0.13],
      },
    ],
    [
      320,
      {
        hip: [0, 0.08, 0.86],
        lean: 14,
        yaw: 8,
        roll: 0,
        head: [-4, -8],
        right: [0.2, 0.42, 1.78],
        left: [-0.209, 0.433, 1.382],
        hipYaw: 7,
        aim: [0.1, 0.596, 0.801],
        leftFoot: [-0.14, 0.44, 0.08],
      },
    ],
    [
      375,
      {
        hip: [-0.03, 0.17, 0.77],
        lean: 34,
        yaw: 34,
        head: [-28, -16],
        right: [0.02, 0.68, 1.26],
        left: [-0.461, 0.456, 1.251],
        hipYaw: 22,
        aim: [-0.08, 0.97, -0.2],
        rightElbow: [0.9, 0.2, -0.2],
      },
    ],
    [
      470,
      {
        lean: 40,
        yaw: 46,
        right: [-0.24, 0.652, 0.843],
        left: [-0.533, 0.429, 1.113],
        aim: [-0.4, 0.6, -0.7],
      },
    ],
    [
      860,
      {
        ...BRACED,
        lean: 10,
        yaw: -10,
        head: [8, -4],
        right: [0.322, 0.243, 1.2],
        hipYaw: -4,
        aim: [0.41, 0.77, 0.541],
        rightElbow: [0.69, -0.5, -0.86],
        left: [-0.26, 0.3, 1.12],
      },
    ],
  ],
};
/** The wrong end of whatever they were holding with both hands. */
export const BUTT: Move = {
  firm: 46,
  loose: true,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 8,
        yaw: 18,
        head: [-14, -4],
        right: [0.26, 0.16, 1.3],
        aim: [-0.35, 0.72, 0.6],
        both: 1,
      },
    ],
    [
      167,
      {
        hip: [0.05, -0.12, 0.82],
        hipYaw: -14,
        yaw: -30,
        lean: 4,
        head: [28, -4],
        right: [0.334, 0.109, 1.247],
        leftElbow: [-0.753, 0.26, -0.84],
        aim: [-0.5, 0.3, 0.82],
      },
    ],
    [
      301,
      {
        hip: [-0.03, 0.18, 0.8],
        yaw: 36,
        lean: 20,
        head: [-28, -8],
        right: [-0.198, 0.738, 1.469],
        aim: [-0.894, -0.369, 0.255],
        leftElbow: [-0.814, 0.607, -0.69],
        hipYaw: 18,
        leftFoot: [-0.14, 0.44, 0.08],
        rightFoot: [0.17, -0.27, 0.11],
      },
    ],
    [433, { yaw: 42, right: [-0.271, 0.702, 1.383] }],
    [
      780,
      {
        ...BRACED,
        lean: 6,
        yaw: 10,
        head: [-8, -4],
        right: [0.24, 0.26, 1.2],
        aim: [-0.1, 1, 0.1],
        leftElbow: [-0.54, 0.05, -1],
        hipYaw: 5,
      },
    ],
  ],
};
/** An arm round the neck from behind, and the other one to hold it there. */
export const CHOKE: Move = {
  firm: 34,
  keys: [
    [
      0,
      {
        ...BRACED,
        lean: 6,
        yaw: -10,
        head: [10, -4],
        right: [0.24, 0.32, 1.42],
        left: [-0.24, 0.34, 1.36],
        both: 0,
        rightElbow: [0.9, 0.2, -0.4],
        leftElbow: [-0.9, 0.1, -0.5],
      },
    ],
    [
      210,
      {
        hip: [0, -0.02, 0.86],
        lean: -4,
        yaw: 14,
        head: [-18, -8],
        right: [-0.13, 0.36, 1.5],
        left: [-0.14, 0.26, 1.58],
        rightElbow: [0.8, 0.7, -0.3],
      },
    ],
    [520, { hip: [0, -0.1, 0.8], lean: -12, roll: 4 }],
    [900, { hip: [0, -0.14, 0.76], lean: -15, roll: -3 }],
    [1100, { ...BRACED, lean: 12, yaw: 0, right: [0.2, 0.36, 1.0], left: [-0.2, 0.36, 1.0] }],
  ],
};
