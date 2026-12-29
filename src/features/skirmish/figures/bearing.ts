/** How people carry themselves. Everything is downstream of the
 * recorded action. The contacts in a stride and the muzzle during a shot
 * stay under the control of the original gait and action clips. */
import type { CharacterId, Injury } from "@/engine/skirmish";
import type { Wardrobe } from "@/engine/homeRoom/wardrobe";
import type { Likeness } from "@/engine/likeness";
import type { Equipment } from "../../likeness/equipment";
import type { V } from "../../play/people/frames";
import type { Pose } from "../../play/people/skeleton";
import type { HeldKind } from "../../play/people/figureParts";
import { character, ease, glance, hold, idleBeat, rhythm } from "./acting";
import { holdIt, type Mode } from "./moves";
import { AT, type Row, type Stand } from "./pose";
import { fittedRest, guardPosture, type Presence } from "../../likeness/models/stance";

export { expression, rhythm, type Expression } from "./acting";

type Mood = Exclude<Wardrobe["attitude"], "role">;
type Habit = {
  mood: Mood;
  gesture: string;
  /** Right and left soles (x,y), toe splay, head delta and wrist
   * offsets from the pelvis. Elbow and grip vectors are directions. */
  rest: Pick<Stand, "left" | "right" | "leftElbow" | "rightElbow" | "aim"> & {
    feet: [
      rightX: number,
      rightY: number,
      leftX: number,
      leftY: number,
      rightToe: number,
      leftToe: number,
    ];
    head: [number, number];
  };
  /** The gesture at full extension. Both hands are free at home. */
  pose: (beat: number, t: number, row: Readonly<Row>) => Stand;
};
const pressSwitch = (t: number) => hold(t, 2.58, 3.02, 0.14) + hold(t, 3.35, 3.84, 0.17);
export const HABITS: Record<CharacterId, Habit> = {
  solo: {
    rest: {
      feet: [0.139, -0.14, -0.128, 0.135, 0.84, 0.04],
      head: [7, -6],
      right: [0.162, 0.032, 0.046],
      aim: [-0.44, -1.3, -1],
      rightElbow: [0.52, -1, -0.22],
      left: [-0.243, 0.071, -0.026],
      leftElbow: [-0.36, -0.96, -0.43],
    },
    mood: "watchful",
    gesture: "Shoulder check",
    pose: (beat) => ({
      right: [-0.085, 0.2, 1.35 + 0.028 * beat],
      rightElbow: [0.86, 0.25, -0.7],
      left: [-0.31, 0.025, 0.95],
      yaw: 14,
      head: [-42, 6],
      roll: -5,
      aim: [-0.66, -0.46, 0.38],
    }),
  },
  netrunner: {
    rest: {
      feet: [0.095, 0.079, -0.119, -0.105, 0.14, -0.74],
      head: [-11, 3],
      left: [-0.127, 0.198, 0.269],
      leftElbow: [-1, 0.21, -1],
      right: [0.235, 0.027, -0.064],
    },
    mood: "restless",
    gesture: "Phantom keys",
    pose: (beat, t) => ({
      left: [-0.058, 0.333, 1.147],
      leftElbow: [-0.7, -0.25, -1],
      right: [0.072 + 0.043 * Math.sin(t * 5), 0.36, 1.306 + 0.024 * beat],
      rightElbow: [0.75, -0.25, -0.8],
      aim: [-0.65, 0, -0.78],
      lean: 8,
      yaw: -10,
      head: [12 - 10 * hold(t, 2.4, 4.01, 0.4), 34 + 3 * hold(t, 3.28, 3.93, 0.24)],
      roll: 3,
    }),
  },
  tech: {
    rest: {
      feet: [0.174, -0.068, -0.153, 0.061, 0.77, -0.45],
      head: [9, 2],
      left: [-0.174, 0.156, 0.093],
      leftElbow: [-0.96, -0.35, 0.07],
      right: [0.268, 0.048, -0.048],
    },
    mood: "restless",
    gesture: "Wrist calibration",
    pose: (_beat, t) => {
      const turn = hold(t, 2.12, 4.09, 0.54);
      const tap = pressSwitch(t);
      return {
        right: [0.231 - 0.018 * turn, 0.352, 1.357 + 0.023 * turn],
        rightElbow: [0.7, -0.25, -1],
        left: [0.112 + 0.035 * tap, 0.359 - 0.012 * tap, 1.268 + 0.042 * turn],
        leftElbow: [-0.8, 0.1, -1],
        aim: [0.53 - 0.35 * turn, 0.71, 0.63],
        head: [-34 + 3 * turn, 27 + 3 * tap],
        lean: 4,
        yaw: 4,
      };
    },
  },
  medtech: {
    rest: {
      feet: [0.127, 0.147, -0.104, -0.096, 0.16, -0.81],
      head: [-9, 1],
      right: [0.192, 0.025, 0.065],
      aim: [-0.43, -0.9, -1],
      rightElbow: [0.71, -1, -0.11],
    },
    mood: "steady",
    gesture: "Count a pulse",
    pose: (beat) => ({
      left: [0.1, 0.26, 1.13],
      leftElbow: [-1, -0.4, -0.7],
      right: [0.04, 0.31, 1.19 + 0.006 * beat],
      rightElbow: [1, -0.5, -0.6],
      lean: 5,
      head: [-13, 36],
      yaw: 5,
      aim: [-0.8, -0.1, -0.44],
    }),
  },
  rockerboy: {
    rest: {
      feet: [0.181, -0.105, -0.144, 0.107, 1.1, -0.29],
      head: [-15, -6],
      left: [-0.206, 0.041, 0.107],
      leftElbow: [-1, -0.34, 0.16],
      right: [0.26, 0.053, -0.041],
    },
    mood: "loose",
    gesture: "Offbeat",
    pose: (beat, t) => ({
      left: [-0.38, 0.27, 1.35 + beat * 0.035],
      leftElbow: [-0.43, -0.3, -1],
      right: [0.1, 0.24, 1.1 + 0.081 * beat],
      aim: [-0.49, 0.05, -0.87],
      rightElbow: [1, -0.25, -0.6],
      yaw: -18 + 5 * beat,
      roll: -4 + 4 * beat,
      lean: -3,
      head: [27, 6 + Math.sin(t * 8 - 1) * 9],
    }),
  },
  media: {
    rest: {
      feet: [0.091, -0.113, -0.136, 0.145, 0.84, 0.075],
      head: [5, -3],
      right: [0.101, 0.185, 0.27],
      rightElbow: [0.65, -0.13, -0.97],
      aim: [-0.59, 0.12, 0.7],
      left: [-0.271, 0.067, -0.05],
    },
    mood: "watchful",
    gesture: "Frame a shot",
    pose: (beat) => ({
      left: [-0.16, 0.43, 1.48],
      right: [0.15, 0.43, 1.49 + beat * 0.01],
      leftElbow: [-1, -0.2, -0.6],
      rightElbow: [1, -0.2, -0.6],
      lean: 6,
      yaw: -5,
      roll: 7,
      head: [8, 9],
      aim: [-0.45, 0.48, 0.78],
    }),
  },
  lawman: {
    rest: {
      feet: [0.169, -0.044, -0.153, 0.074, 0.55, -0.36],
      head: [8, -3],
      right: [-0.043, 0.216, 0.394],
      rightElbow: [1, 0.88, -0.82],
      left: [0.003, 0.202, 0.298],
      leftElbow: [-1, 0.76, -0.88],
      aim: [-0.84, -0.85, 0.06],
    },
    mood: "steady",
    gesture: "Listen in",
    pose: (_beat, t, row) => ({
      // Two fingers to the ear. Keep the elbow low and track the
      // wearer's weight so the hand stays clear of both coat and brim.
      left: [row[AT.hip]! - 0.205, row[AT.hip + 1]! + 0.124, row[AT.hip + 2]! + 0.639],
      leftElbow: [-0.53, 1, -0.91],
      right: [0.224, 0.05, 1.01],
      rightElbow: [0.65, -0.85, 0],
      lean: 2,
      yaw: -5,
      roll: -4,
      head: [9 - 7 * hold(t, 2.17, 4.04, 0.53), -4 + 9 * hold(t, 3.19, 3.97, 0.32)],
    }),
  },
  exec: {
    rest: {
      feet: [0.078, -0.121, -0.093, 0.125, 0.87, -0.015],
      head: [-10, -4],
      right: [0.037, -0.238, 0.2],
      left: [-0.049, -0.162, 0.154],
      rightElbow: [1, -0.97, -0.68],
      leftElbow: [-1, -0.86, -0.54],
      aim: [-0.82, 0.55, -0.46],
    },
    mood: "steady",
    gesture: "Straighten cuffs",
    pose: (beat) => ({
      right: [-0.062, 0.285, 1.24],
      rightElbow: [1, -0.4, -0.7],
      aim: [-0.92, 0.35, 0.05],
      left: [-0.035 + 0.04 * beat, 0.27, 1.18],
      leftElbow: [-1, -0.6, -0.35],
      yaw: 14,
      lean: -3,
      head: [-7, 31],
    }),
  },
  fixer: {
    rest: {
      feet: [0.103, 0.17, -0.097, -0.103, -0.08, -0.87],
      head: [-5, -3],
      right: [0.101, 0.162, 0.107],
      rightElbow: [0.92, -0.69, -0.1],
      left: [-0.196, 0.133, 0.129],
      leftElbow: [-1, -0.47, 0.19],
      aim: [-0.68, -0.42, -0.38],
    },
    mood: "loose",
    gesture: "Size them up",
    pose: (_beat, t) => ({
      right: [0.068, 0.173, 1.46],
      rightElbow: [0.32, 0.16, -1],
      left: [0.105, 0.21, 1.165],
      leftElbow: [-1, -0.45, -0.5],
      aim: [-0.28, -0.36, 0.9],
      lean: -4,
      roll: 2,
      yaw: -16,
      head: [26 + 6 * hold(t, 2.63, 4.23, 0.6), 9 - 12 * hold(t, 2.96, 4.32, 0.56)],
    }),
  },
  nomad: {
    rest: {
      feet: [0.177, 0.079, -0.176, -0.132, 0.32, -0.93],
      head: [12, -1],
      right: [0.165, 0.044, 0.068],
      rightElbow: [0.75, -1, -0.25],
      aim: [-0.5, -1, -1],
      left: [-0.269, 0.045, -0.032],
    },
    mood: "loose",
    gesture: "Neck stretch",
    pose: (beat) => ({
      right: [0.168, -0.121, 1.55],
      rightElbow: [1, 0, 0.38],
      left: [-0.175, 0.09, 1],
      leftElbow: [-0.75, -1, 0],
      yaw: 16,
      lean: -5,
      head: [-30 + 3 * beat, -9],
      roll: -8,
      aim: [-1, 0, 0],
    }),
  },
};
export type Bearing = {
  role: CharacterId;
  mood: Mood;
  load: number;
  coat: boolean;
  injury: Injury | null;
  hurt: number;
  /** Independent clocks for background movement only. */
  offset?: number;
  tempo?: number;
  waist?: number;
  /** Direction for the performer on the existing skeleton. */
  presence?: Presence;
  beltRig?: boolean;
  toolRoll?: boolean;
};
export function bearing(
  role: CharacterId,
  kit?: Equipment,
  attitude?: Wardrobe["attitude"],
  injury: Injury | null = null,
  hurt = 0,
  build?: Likeness["build"],
): Bearing {
  const armor = kit?.body?.id;
  const weight = armor
    ? {
        leathers: 0.18,
        kevlar: 0.21,
        light_armorjack: 0.4,
        bodyweight_suit: 0.12,
        medium_armorjack: 0.58,
        heavy_armorjack: 0.82,
        flak: 0.9,
        metalgear: 1,
      }[armor]
    : 0;
  return {
    role,
    ...(build && {
      waist:
        { lean: -0.016, regular: 0, athletic: 0.012, broad: 0.034 }[build] -
        (kit?.woman ? 0.009 : 0),
    }),
    ...(kit && (kit.deck || kit.weapons.some((w) => w.mount === "hip")) && { beltRig: true }),
    ...(kit && (kit.tools || kit.scanner) && { toolRoll: true }),
    coat: kit?.layer === "duster",
    mood: !attitude || attitude === "role" ? HABITS[role].mood : attitude,
    load: Math.min(
      1,
      weight + (kit?.bag ? 0.1 : 0) + (kit?.weapons.some((w) => w.mount === "sling") ? 0.11 : 0),
    ),
    injury,
    hurt,
  };
}
// Returning the endpoint exactly keeps a wrist target independent of
// the direction the hand approached it from.
const leanOn = (a: number, b: number, t: number) => (t === 1 ? b : a + (b - a) * t);
const moveHand = (row: Row, index: number, [x, y, z]: V, weight: number) => {
  row[index] = leanOn(row[index]!, x, weight);
  row[index + 1] = leanOn(row[index + 1]!, y, weight);
  row[index + 2] = leanOn(row[index + 2]!, z, weight);
};
const behindBack = (p: Bearing) =>
  p.presence !== "exec" && p.load === 0 && !p.coat && p.injury !== "arm";

/** Carry each wrist round the coat between the two poses. A straight
 * blend from the small of the back to a cuff would cross the torso. */
function reachRound(row: Row, p: Bearing, gesture: number) {
  const bend = 4 * gesture * (1 - gesture);
  if (p.role === "exec" && behindBack(p)) {
    row[AT.right]! += 0.289 * bend;
    row[AT.left]! -= 0.296 * bend;
    row[AT.right + 2]! -= 0.245 * bend;
    row[AT.left + 2]! -= 0.213 * bend;
  } else if (p.role === "lawman") {
    row[AT.left]! -= bend * 0.097;
    row[AT.left + 1]! += bend * 0.082;
    row[AT.right + 1]! += bend * 0.108;
  } else if (p.role === "solo" || p.role === "medtech") {
    row[AT.right + 1]! += bend * 0.118;
  }
}

/** The stride and rest targets have independent springs. During the
 * handoff a wrist may still be arriving from the other side of the coat.
 * Route that last bit around the waist before solving the elbow. */
export function clearWaist(pose: Pose, p: Bearing) {
  if (p.role !== "lawman" && (p.role !== "exec" || !behindBack(p))) return;
  for (const key of ["left", "right"] as const) {
    const side = key === "left" ? -1 : 1;
    const [x, y, z] = pose[key];
    const h = z - pose.hip[2];
    const depth = (y - pose.hip[1] - h * Math.sin(((pose.lean ?? 0) * Math.PI) / 180)) / 0.162;
    if (Math.abs(depth) >= 1 || h < -0.09) continue;
    // Above the shoulder the raised hand can come in to the earpiece.
    // Carrying the width of the coat up to eye level pushes it off the jaw.
    const taper = 1 - ease((h - 0.46) / 0.12);
    const edge = 0.224 * (1 - depth * depth) * ease((h + 0.09) / 0.096) * taper;
    const span = (x - pose.hip[0]) * side;
    if (span < edge && span > 0) pose[key] = [pose.hip[0] + edge * side, y, z];
  }
}

/** Feet are planted for a whole idle and its gesture. Wrists follow the
 * belt as weight transfers. A long coat or a full load keeps more space
 * between the hands and webbing. The moving stance uses its own targets. */
function rest(row: Row, p: Bearing, shift: number) {
  const pose = HABITS[p.role].rest;
  const { feet, head } = pose;
  const [rx, ry, lx, ly, rt, lt] = feet;
  const wide = p.load * 0.042;
  const skew = p.offset === undefined ? 0 : Math.sin(p.offset * 8.7);
  moveHand(row, AT.rightFoot, [rx + wide, ry + 0.019 * skew, 0.08], 1);
  moveHand(row, AT.leftFoot, [lx - wide, ly - 0.022 * skew, 0.08], 1);
  moveHand(row, AT.rightToe, [rt + 0.12 * skew, 1, 0], 1);
  moveHand(row, AT.leftToe, [lt - 0.09 * skew, 1, 0], 1);
  row[AT.rightKnee] = rt * 0.53;
  row[AT.leftKnee] = lt * 0.53;
  row[AT.head]! += head[0] + skew * 4;
  row[AT.head + 1]! += head[1];
  // A gun sling or full coat occupies the small of the back. Keep the
  // wrists either side, never halfway between those two positions.
  if (p.role === "exec" && !behindBack(p)) return;
  const free = p.role === "exec" ? 1 : Math.max(0, 1 - p.load * 1.16 - (p.coat ? 0.4 : 0));
  if (free <= 0) return;
  const pocket = p.role === "solo" || p.role === "nomad";
  for (const key of ["left", "right"] as const) {
    const target = pose[key];
    if (!target) continue;
    const [x, y, z] = target;
    // Keep a wrist clear of kit instead of aiming for a covered
    // pocket. The free wrist can follow the slanted opening with the hip.
    const hip = row[AT.hip]!;
    if (pocket && key === "right" && !p.beltRig && !p.coat && p.waist !== undefined) {
      moveHand(
        row,
        AT.right,
        [
          hip + x + p.waist + 0.005 + 0.244 * Math.max(0, p.waist),
          0.028 + 0.16 * shift + 0.9 * p.waist + (p.role === "nomad" ? 0.004 : 0),
          row[AT.hip + 2]! + 0.089,
        ],
        free,
      );
      continue;
    }
    if (key === "right" && p.beltRig && Math.abs(x) > 0.121 && Math.abs(z) < 0.11) {
      moveHand(row, AT.right, [hip + 0.284 + (p.waist ?? 0), 0.107 + shift, 0.919], free);
      continue;
    }
    if (key === "left" && p.toolRoll && x < -0.112 && Math.abs(z) < 0.11) {
      moveHand(row, AT.left, [hip - 0.273 - (p.waist ?? 0), 0.061 + shift, 0.925], free);
      continue;
    }
    // A Tech without tools rests the fingertips just below the buckle.
    // Follow the waist as the hips sway and leave the padded target for kit.
    if (
      key === "left" &&
      p.role === "tech" &&
      p.waist !== undefined &&
      free === 1 &&
      !p.beltRig &&
      !p.injury
    ) {
      moveHand(
        row,
        AT.left,
        [hip - 0.15 - 0.64 * p.waist, 0.12 + 0.5 * p.waist, row[AT.hip + 2]! + 0.082],
        free,
      );
      continue;
    }
    const handX = hip * (Math.abs(x) < 0.22 ? 1 : 0.65) + x;
    moveHand(row, AT[key], [handX, y + shift * 0.16, z + row[AT.hip + 2]!], free);
  }
  for (const key of ["aim", "rightElbow", "leftElbow"] as const)
    if (pose[key] && !(pocket && p.beltRig && key === "aim"))
      moveHand(row, AT[key], pose[key], free);
}

/** A place to rest, a glance, then an occasional familiar gesture. The
 * envelope dies away completely before it repeats. Starting to walk or
 * picking something up hands all the joints back to the locomotion rig. */
export function atEase(row: Row, p: Bearing, time: number, reduced = false) {
  const { load, mood, injury, hurt } = p;
  const style = character[mood];
  const { t, cycle, arrived, free, gesture } = idleBeat(p, time, reduced);
  // Load one leg and stay there long enough for the upper body to
  // settle. The feet stay on the floor throughout the transfer.
  const weight =
    arrived *
    (hold(cycle, 0.74, 5.76, 0.94) -
      hold(cycle, 6.63, 10.78, 1.18) +
      0.82 * hold(cycle, 12.12, 16.95, 0.95));
  const sink = Math.abs(weight) * (1 - 0.45 * load);
  const shift = (0.48 * Math.sin(t * 0.78) + 0.91 * weight) * style.shift;
  const lean = style.hip + shift * 0.73;
  row[AT.hip] = lean * (1 - 0.35 * load);
  row[AT.hip + 2]! -= load * 0.024 + hurt * 0.015 + 0.011 * sink;
  row[AT.hipYaw] = style.twist * -0.48 + weight * 4.6;
  row[AT.yaw] = style.twist + 4 * Math.sin(t * 0.86);
  row[AT.lean] = style.forward + load * 3 + hurt * 8 + sink * 1.72;
  row[AT.roll] = -lean * 72 + hurt * 3;
  row[AT.head] = -row[AT.yaw]! * 0.8;
  row[AT.head + 1] = (mood === "loose" ? -3 : 1) + hurt * 6;
  // Give the hand on the planted side somewhere to rest.
  const near = -1 * (mood === "loose" || mood === "watchful" ? 1 : -1);
  for (const s of [-1, 1]) {
    const side = s === 1 ? AT.right : AT.left;
    const belt = s === near && mood !== "restless";
    moveHand(
      row,
      side,
      [
        lean * 0.42 + s * ((belt ? 0.213 : 0.262) + load * 0.055 + (p.coat ? 0.032 : 0)),
        belt ? 0.124 : 0.056 + s * shift,
        (belt ? 1.006 : 0.918) + load * 0.025 + shift * s * 0.45,
      ],
      1,
    );
    moveHand(
      row,
      s === 1 ? AT.rightElbow : AT.leftElbow,
      [s * (belt ? 0.9 : 0.55), -0.95, belt ? 0 : -0.6],
      1,
    );
  }
  moveHand(row, AT.aim, [0, 0.3, -1], 1);
  if (mood === "restless") {
    row[AT.left + 1]! += 0.076 + 0.055 * Math.sin(4.3 * t);
    row[AT.left + 2]! += 0.064 + 0.025 * Math.sin(4.3 * t + 1);
  }
  rest(row, p, shift);
  const glanceAt = arrived * glance(cycle, 0, 0, 0.59, 0.7);
  const turn = 8 * arrived * glance(cycle, 0.16, 0.17, 0.74, 0.79);
  if (p.presence) fittedRest(row, p, p.presence, t, shift, turn);
  row[AT.head]! += style.gaze * glanceAt;
  row[AT.head + 1]! += (mood === "watchful" ? 3.6 : -3.2) * Math.abs(glanceAt);
  row[AT.yaw]! += turn;

  // Look where the hands are going before they get there. A shift of
  // attention back to the room releases the hands on the way down.
  const look = free * hold(cycle, 1.46, 4.81, 0.66);
  if (gesture > 0 || look > 0) {
    const wave = Math.sin(cycle * (p.role === "rockerboy" ? 8 : 6));
    const pose = HABITS[p.role].pose(wave, cycle, row);
    for (const key of ["yaw", "lean", "roll"] as const)
      if (pose[key] !== undefined) row[AT[key]] = leanOn(row[AT[key]]!, pose[key], gesture);
    for (const key of ["left", "right", "leftElbow", "rightElbow", "aim"] as const)
      if (pose[key]) moveHand(row, AT[key], pose[key], gesture);
    if (pose.head) {
      row[AT.head] = leanOn(row[AT.head]!, pose.head[0], look);
      row[AT.head + 1] = leanOn(row[AT.head + 1]!, pose.head[1], look);
    }
    reachRound(row, p, gesture);
    // Clear the webbing on a bulky jacket. The radio hand passes
    // above the jacket and returns to the ear at full extension.
    row[AT.left + 1]! += 0.042 * gesture * load * (p.role === "lawman" ? 1 - gesture : 1);
    row[AT.right + 1]! += 0.042 * gesture * load;
  }
  if (injury === "leg") {
    row[AT.hip] = -0.057;
    row[AT.hip + 2]! -= 0.026 + shift * 0.19;
    row[AT.rightFoot + 1] = 0.15;
  }
  if (injury === "eye") row[AT.head]! += 12;
  if (injury === "arm") cradle(row);
}
function cradle(row: Row) {
  moveHand(row, AT.right, [-0.065, 0.215, 1.09], 1);
  moveHand(row, AT.rightElbow, [0.75, -0.75, -1], 1);
  moveHand(row, AT.aim, [-1, 0.12, 0.05], 1);
  row[AT.roll]! += 4;
}
/** Add a little mass over the planted feet, then let the shoulders
 * counter-rotate. Foot timing and distance continue to come from the path. */
export function inStride(
  row: Row,
  p: Bearing,
  turn: number,
  walking: boolean,
  kind: HeldKind | null,
  behind: boolean,
) {
  const { load, injury, mood, hurt } = p;
  const phase = 2 * Math.PI * turn;
  const roll = Math.cos(phase - 1.86);
  const sway = Math.sin(phase - 1.86);
  const energy = mood === "restless" ? 1 : mood === "steady" ? -0.5 : 0;
  row[AT.lean]! += load * (walking ? 3.6 : 5.7) + hurt * 5 + energy * 2.8;
  row[AT.hip + 2]! -= load * (0.019 + 0.008 * Math.cos(2 * phase)) + hurt * 0.015;
  row[AT.roll]! += roll * (mood === "loose" ? 3.2 : 1.4) + load * roll;
  row[AT.yaw]! += (mood === "loose" ? 5 : 2) * sway * (1 - load * 0.67);
  row[AT.head]! -= (mood === "loose" ? 4 : 1.8) * sway;
  if (walking) {
    const swing = 1 + energy * 0.23 - 0.38 * load;
    for (const key of [AT.left, AT.right]) {
      row[key]! += (key === AT.left ? -1 : 1) * (load * 0.05 + (p.coat ? 0.033 : 0));
      row[key + 1] = 0.09 + (row[key + 1]! - 0.09) * swing;
      row[key + 2]! += 0.035 * load + 0.03 * energy;
    }
    if (injury === "leg") {
      const sore = Math.max(0, roll) ** 1.6;
      row[AT.hip + 2]! -= sore * 0.063;
      row[AT.lean]! += sore * 7;
      row[AT.roll]! += sore * 9;
      row[AT.rightFoot + 2] = 0.08 + (row[AT.rightFoot + 2]! - 0.08) * 0.6;
    }
    if (injury === "arm") cradle(row);
  } else if (!behind && holdIt(kind) === "pistol") {
    // Running with a pistol, keep the elbow tucked and the muzzle down.
    moveHand(row, AT.right, [0.23, 0.31 + 0.055 * sway, 1.11 + 0.05 * roll], 1);
    moveHand(row, AT.aim, [0.13, 0.64, -0.75], 1);
  }
}
/** A second, much shorter expression of the same habits while armed.
 * Shift the chest and chin around the held weapon. The director still
 * owns the target, sight line and both grips. */
function checkGuard(row: Row, role: CharacterId, t: number, weight: number) {
  const beat = Math.sin(t * 8);
  const brace = (yaw: number, roll: number, pitch: number, lean: number) => {
    row[AT.yaw]! += yaw * weight;
    row[AT.roll]! += roll * weight;
    row[AT.head + 1]! += pitch * weight;
    row[AT.lean]! += lean * weight;
  };
  switch (role) {
    case "solo":
      return brace(12, -4, -5, 4); // Lead with the shoulder.
    case "netrunner":
      return brace(-6, 5 + beat, 9, 3);
    case "tech":
      return brace(8, 3, 12 + beat * 2, 0); // Glance at the receiver.
    case "medtech":
      return brace(-7, -4, 6, 2);
    case "rockerboy":
      return brace(-10 + beat * 3, 5, beat * 6, -3);
    case "media":
      return brace(7, -6, -4, 2);
    case "lawman":
      return brace(-5, 5, -3, -2);
    case "exec":
      return brace(5, 1, -5, -5);
    case "fixer":
      return brace(-14, -3, -3, -3);
    case "nomad":
      return brace(7, 6 * beat, 1 + 3 * beat, 1); // Roll the shoulders.
  }
}
/** In combat the eyes come back to the threat before the weight follows.
 * No changes during aim, cover transitions, shield work, hits or attacks. */
export function onGuard(
  row: Row,
  p: Bearing,
  time: number,
  mode: Mode,
  kind: HeldKind | null,
  behind: boolean,
  quiet = false,
) {
  if (behind || (mode !== "ready" && mode !== "calm" && mode !== "low")) return;
  const { load, hurt, injury, mood } = p;
  const style = character[mood];
  const t = quiet ? 0 : rhythm(p, time) * style.cadence;
  const shift = Math.sin(t * 1.17);
  const settle = hold(t % 7.9, 2.15, 4.25, 0.63);
  const down = mode === "low";
  row[AT.hip]! += shift * style.shift * (down ? 0.4 : 0.78);
  row[AT.hip + 2]! -= (load * 0.022 + 0.013 * settle + hurt * 0.017) * (down ? 0.55 : 1);
  row[AT.lean]! += load * 4 + 0.49 * style.forward + hurt * 6;
  row[AT.roll]! += shift * (1 + hurt * 3) + (injury === "leg" ? -4 : 0);
  row[AT.yaw]! += 0.48 * style.twist + shift * 2;
  row[AT.head + 1]! += settle * (mood === "watchful" ? -3 : 4) + (injury === "eye" ? 5 : 0);
  if (p.presence && !down && !injury) guardPosture(row, p, t, settle);
  if (holdIt(kind) === "pistol") {
    row[AT.right + 1]! -= (down ? 0.015 : 0.042) * settle;
    row[AT.right + 2]! += 0.078 * settle;
    row[AT.aim + 2]! += 0.18 * settle;
  } else if (holdIt(kind) === "long" || holdIt(kind) === "light") {
    row[AT.right + 2]! += 0.036 * settle;
    row[AT.aim]! += 0.14 * settle;
  } else if (kind === "sword") {
    row[AT.right]! += 0.043 * settle;
    row[AT.aim + 2]! += 0.32 * settle;
  }
  if (!down && !injury && settle > 0)
    checkGuard(row, p.role, t, settle * (1 - load * 0.34) * (1 - hurt * 0.57));
  if (injury === "arm") row[AT.right + 2]! -= 0.047;
}

/** Extension at the four knuckles, from index to little finger, right
 * hand then left. Only a hand free of equipment gets the gesture. */
// A hanging hand curls progressively, little finger first. Leave the
// fingers in contact with the belt flatter than those beside the thigh.
const relaxed = [0.574, 0.462, 0.316, 0.218, 0.675, 0.546, 0.411, 0.356];
const atBuckle = [0.831, 0.703, 0.592, 0.504];
const signs: Record<CharacterId, readonly number[]> = {
  solo: [0.73, 0.8, 0.77, 0.67, 0.38, 0.33, 0.32, 0.31],
  netrunner: [1, 0.78, 0.49, 0.26, 1, 1, 0.98, 0.97],
  tech: [0.91, 0.43, 0.21, 0.15, 0.97, 0.18, 0.06, 0.12],
  medtech: [0.99, 0.98, 0.08, 0.05, 0.83, 0.84, 0.78, 0.73],
  rockerboy: [0.62, 0.17, 0.19, 0.28, 0.87, 0.08, 0.15, 0.61],
  media: [1, 0.04, 0, 0.08, 1, 0.04, 0, 0.08],
  lawman: [0.48, 0.41, 0.26, 0.25, 0.91, 0.94, 0.31, 0.19],
  exec: [0.48, 0.21, 0.16, 0.13, 0.81, 0.93, 0.92, 0.79],
  fixer: [0.69, 0.34, 0.1, 0.06, 0.41, 0.48, 0.4, 0.38],
  nomad: [0.73, 0.78, 0.69, 0.51, 0.61, 0.56, 0.49, 0.44],
};
export function freeHands(p: Bearing, idleAt: number | null, quiet: boolean, out: Float32Array) {
  const { t, cycle, arrived, gesture } = idleBeat(p, idleAt, quiet);
  for (let i = 0; i < 8; i++) {
    let extend = signs[p.role][i]!;
    if (p.role === "netrunner" && i < 3)
      extend -= 0.41 * Math.max(0, Math.sin(cycle * 10 - 2.1 * i)) ** 2;
    if (p.role === "tech" && i === 4) extend -= 0.52 * pressSwitch(cycle);
    if (p.role === "media" && i === 0) extend -= 0.56 * hold(cycle, 3.04, 3.47, 0.16);
    if (p.role === "medtech" && i <= 1) extend -= 0.13 * hold(cycle, 2.32, 3.97, 0.32);
    if (p.role === "rockerboy" && i >= 4) extend += 0.08 * Math.sin(cycle * 8 - i * 0.43);
    let rest = relaxed[i]!;
    if (
      idleAt !== null &&
      p.injury !== "arm" &&
      p.load === 0 &&
      !p.beltRig &&
      !p.toolRoll &&
      !p.coat
    ) {
      // The last fingers close first at a zipper or lapel. Leave the
      // index and thumb loose until the gesture takes over.
      const hook =
        i < 4
          ? p.presence === "exec" || p.presence === "media" || p.presence === "fixer"
          : p.presence === "netrunner" || p.presence === "tech";
      if (hook) rest -= 0.046 + 0.042 * (i % 4);
      else if (p.role === "tech" && i >= 4 && p.waist !== undefined && !p.injury)
        rest = atBuckle[i - 4]!;
    }
    if (!quiet && idleAt !== null && p.injury !== "arm") {
      const relax = Math.sin(0.97 * t) * Math.sin(1.86 * t - 0.42 * i);
      rest += relax * (0.021 + 0.009 * (i % 4)) * arrived;
    }
    out[i] = leanOn(p.injury === "arm" && i < 4 ? 0.19 : rest, extend, gesture);
  }
}
