/** How people carry themselves. Everything is downstream of the
 * recorded action. The contacts in a stride and the muzzle during a shot
 * stay under the control of the original gait and action clips. */
import type { CharacterId, Injury } from "@/engine/skirmish";
import type { Wardrobe } from "@/engine/homeRoom/wardrobe";
import type { Likeness } from "@/engine/likeness";
import { buildBulk, strapDepthMm } from "../../likeness/models/loadout";
import { gestureAt, reachForGesture, roleAtRest } from "../../likeness/performance/roles";
import { keyTargets, phantomKeys, tapDirection } from "../../likeness/performance/keys";
import type { Equipment } from "../../likeness/equipment";
import type { V } from "../../play/people/frames";
import type { Pose, Proportions } from "../../play/people/skeleton";
import type { HeldKind } from "../../play/people/figureParts";
import { character, ease, glance, hold, idleBeat, rhythm } from "./acting";
import { holdIt, type Mode } from "./moves";
import { AT, type Row, type Stand } from "./pose";
import {
  behindBack,
  fittedRest,
  guardPosture,
  type Presence,
  type Rest,
} from "../../likeness/models/stance";

export { expression, rhythm, type Expression } from "./acting";

type Mood = Exclude<Wardrobe["attitude"], "role">;
type Habit = {
  mood: Mood;
  gesture: string;
  rest: Rest;
  /** The gesture at full extension. Both hands are free at home. */
  pose: (beat: number, t: number, row: Readonly<Row>) => Stand;
};
const pressSwitch = (t: number) => hold(t, 2.58, 3.02, 0.14) + hold(t, 3.35, 3.84, 0.17);
export const HABITS: Record<CharacterId, Habit> = {
  solo: {
    rest: {
      feet: [0.153, -0.108, -0.132, 0.129, 0.54, -0.1],
      weight: 0.062,
      yaw: -10,
      look: 5,
      nod: -0.8,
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
      feet: [0.112, 0.144, -0.129, -0.071, 0.07, -0.51],
      weight: -0.051,
      yaw: 11,
      look: -5,
      nod: 1,
    },
    mood: "restless",
    gesture: "Phantom keys",
    pose: (beat, t) => ({
      left: [-0.129, 0.346, 1.178],
      leftElbow: [-0.88, -0.28, -0.76],
      right: [0.133 + 0.033 * Math.sin(t * 4.6), 0.384, 1.348 + 0.012 * beat],
      rightElbow: [0.88, -0.14, -0.56],
      aim: [-0.77, 0.192, -0.735],
      lean: 8,
      yaw: -10,
      head: [12 - 10 * hold(t, 2.4, 4.01, 0.4), 34 + 3 * hold(t, 3.28, 3.93, 0.24)],
      roll: 3,
    }),
  },
  tech: {
    rest: {
      feet: [0.154, -0.101, -0.142, 0.147, 0.59, -0.14],
      weight: 0.067,
      yaw: -9,
      look: 4,
      nod: 0.6,
    },
    mood: "restless",
    gesture: "Wrist calibration",
    pose: (_beat, t) => {
      const turn = hold(t, 2.12, 4.09, 0.54);
      const tap = pressSwitch(t);
      return {
        right: [0.231 - 0.018 * turn, 0.352, 1.357 + 0.023 * turn],
        rightElbow: [0.7, -0.25, -1],
        left: [0.054 + 0.032 * tap, 0.388 - 0.02 * tap, 1.26 + 0.037 * turn + 0.005 * tap],
        leftElbow: [-0.68, 0.45, -0.72],
        aim: [0.53 - 0.35 * turn, 0.71, 0.63],
        head: [-34 + 3 * turn, 27 + 3 * tap],
        lean: 4,
        yaw: 4,
      };
    },
  },
  medtech: {
    rest: {
      feet: [0.139, 0.138, -0.127, -0.074, 0.12, -0.53],
      weight: -0.062,
      yaw: 8,
      look: -5,
      nod: 0.2,
    },
    mood: "steady",
    gesture: "Count a pulse",
    pose: (beat) => ({
      left: [0.041, 0.312, 1.169],
      leftElbow: [-1, -0.45, -0.86],
      right: [0.151, 0.299, 1.283 + 0.004 * beat],
      rightElbow: [1, 0.33, -0.62],
      lean: 5,
      head: [-13, 36],
      yaw: 5,
      aim: [-0.699, -0.346, -0.665],
    }),
  },
  rockerboy: {
    rest: {
      feet: [0.179, -0.129, -0.122, 0.149, 0.77, -0.09],
      weight: 0.076,
      yaw: -15,
      look: -7,
      nod: -1.7,
    },
    mood: "loose",
    gesture: "Offbeat",
    pose: (beat, t, row) => ({
      // Throw the sign on the backbeat. Keep the other hand low
      // so the shoulder leads a nod instead of playing air guitar.
      left: [-0.314 + 0.012 * beat, 0.246, 1.494 + 0.035 * beat],
      leftElbow: [-0.53, 0.11, -1],
      right: [row[AT.hip]! + 0.219, 0.109, row[AT.hip + 2]! - 0.019 + 0.022 * beat],
      aim: [-0.19, 0, -1],
      rightElbow: [0.58, -0.82, 0],
      yaw: -17 + 4 * beat,
      roll: -6 + 2.6 * beat,
      lean: -1,
      head: [19, 4 + Math.sin(t * 8 - 1) * 7],
    }),
  },
  media: {
    rest: {
      feet: [0.116, -0.112, -0.094, 0.141, 0.66, -0.08],
      weight: 0.043,
      yaw: -7,
      look: 6,
      nod: 1.3,
    },
    mood: "watchful",
    gesture: "Frame a shot",
    pose: (beat) => ({
      left: [-0.151, 0.463, 1.507],
      right: [0.203, 0.462, 1.515 + beat * 0.006],
      leftElbow: [-0.82, -0.1, -0.96],
      rightElbow: [0.75, -0.1, -1],
      lean: 6,
      yaw: -5,
      roll: 2,
      head: [7, 9],
      aim: [-0.45, 0.48, 0.78],
    }),
  },
  lawman: {
    rest: {
      feet: [0.182, -0.084, -0.168, 0.101, 0.49, -0.24],
      weight: 0.04,
      yaw: -5,
      look: 6,
      nod: -1.6,
    },
    mood: "steady",
    gesture: "Listen in",
    pose: (_beat, t, row) => ({
      // Two fingers to the ear. Keep the elbow low and track the
      // wearer's weight so the hand stays clear of both coat and brim.
      left: [row[AT.hip]! - 0.205, row[AT.hip + 1]! + 0.124, row[AT.hip + 2]! + 0.639],
      leftElbow: [-0.53, 1, -0.91],
      right: [row[AT.hip]! + 0.206, 0.107, row[AT.hip + 2]! + 0.025],
      aim: [-0.105, -0.07, -0.98],
      rightElbow: [0.65, -0.85, 0],
      lean: 2,
      yaw: -5,
      roll: -4,
      head: [9 - 7 * hold(t, 2.17, 4.04, 0.53), -4 + 9 * hold(t, 3.19, 3.97, 0.32)],
    }),
  },
  exec: {
    rest: {
      feet: [0.092, -0.118, -0.092, 0.118, 0.56, -0.045],
      weight: 0.052,
      yaw: -6,
      look: -6,
      nod: -1.4,
    },
    mood: "steady",
    gesture: "Straighten cuffs",
    pose: (beat) => ({
      right: [0.055 + 0.012 * beat, 0.302, 1.255],
      rightElbow: [1, -0.4, -0.7],
      aim: [-0.84, -0.53, -0.47],
      left: [0.006 + 0.019 * beat, 0.312, 1.19],
      leftElbow: [-1, -0.6, -0.35],
      yaw: 14,
      lean: -3,
      head: [-7, 31],
    }),
  },
  fixer: {
    rest: {
      feet: [0.115, 0.154, -0.129, -0.09, 0.052, -0.54],
      weight: -0.071,
      yaw: 12,
      look: 5,
      nod: -1.6,
    },
    mood: "loose",
    gesture: "Size them up",
    pose: (_beat, t) => ({
      right: [0.039, 0.149, 1.435],
      rightElbow: [0.34, 0.32, -1],
      left: [0.086, 0.14, 1.148],
      leftElbow: [-1, -0.25, -0.52],
      aim: [-0.39, -0.57, 0.795],
      lean: -4,
      roll: 2,
      yaw: -16,
      head: [26 + 6 * hold(t, 2.63, 4.23, 0.6), 9 - 12 * hold(t, 2.96, 4.32, 0.56)],
    }),
  },
  nomad: {
    rest: {
      feet: [0.173, 0.111, -0.159, -0.102, 0.18, -0.62],
      weight: -0.055,
      yaw: 7,
      look: 9,
      nod: 0.1,
    },
    mood: "loose",
    gesture: "Neck stretch",
    pose: (beat, _, row) => ({
      // Palm on the nape, on the far side of the raised shoulder.
      right: [row[AT.hip]! + 0.126, row[AT.hip + 1]! - 0.116, row[AT.hip + 2]! + 0.644],
      rightElbow: [1, 0.82, -0.31],
      left: [row[AT.hip]! - 0.245, 0.076, row[AT.hip + 2]! - 0.047],
      leftElbow: [-0.75, -1, 0],
      yaw: 9,
      lean: 4.4,
      head: [-21 + 4 * beat, 13 - 3 * beat],
      roll: -5,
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
  /** Distance from the spine to the wearer's jacket or chest plate in metres. */
  front?: number;
  /** Direction for the performer on the existing skeleton. */
  presence?: Presence;
  beltRig?: boolean;
  toolRoll?: boolean;
};
/** Offset in metres from the reference cut at the wearer's belt. */
export function beltAllowance(build: Likeness["build"], woman: boolean) {
  return { lean: -0.016, regular: 0, athletic: 0.012, broad: 0.034 }[build] - (woman ? 0.009 : 0);
}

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
    ...(kit && { front: 0.001 * strapDepthMm(kit, build ? buildBulk[build] : 0) }),
    ...(build && { waist: beltAllowance(build, !!kit?.woman) }),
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
  } else if (p.role === "fixer" && p.presence !== "fixer") {
    // Turn the palm under the chin as it rises from beside the thigh.
    row[AT.aim + 1]! += 0.78 * bend;
    row[AT.right + 1]! += 0.069 * bend;
    row[AT.rightElbow + 2]! -= 0.46 * bend;
  } else if (p.role === "nomad") {
    // Pass in front of the shoulder on the way up and down. A straight
    // path folds the forearm back on the bicep and inverts the wrist.
    row[AT.right]! += 0.153 * bend;
    row[AT.right + 1]! += (0.18 + gesture * 0.194) * bend;
    row[AT.right + 2]! += (0.041 + 0.489 * gesture * gesture) * bend;
    row[AT.rightElbow + 2]! -= 0.77 * bend;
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

/** A place to rest, a glance, then an occasional familiar gesture. The
 * envelope dies away completely before it repeats. Starting to walk or
 * picking something up hands all the joints back to the locomotion rig. */
export function atEase(
  row: Row,
  p: Bearing,
  time: number,
  reduced = false,
  spec: Proportions = {},
) {
  const { load, mood, injury } = p;
  const style = character[mood];
  const { t, cycle, arrived, free, gesture } = idleBeat(p, time, reduced);
  // Load one leg and stay there long enough for the upper body to
  // settle. The feet stay on the floor throughout the transfer.
  const weight =
    arrived *
    (hold(cycle, 0.74, 5.76, 0.94) -
      hold(cycle, 6.63, 10.78, 1.18) +
      0.82 * hold(cycle, 12.12, 16.95, 0.95));
  const shift = (0.48 * Math.sin(t * 0.78) + 0.91 * weight) * style.shift;
  const glanceAt = arrived * glance(cycle, 0, 0, 0.59, 0.7);
  const turn = 8 * arrived * glance(cycle, 0.16, 0.17, 0.74, 0.79);
  const runner = phantomKeys(p);
  const tap = runner ? free * hold(cycle, 1.8, 4.92, 0.73) : gesture;
  const support = runner ? free * hold(cycle, 1.49, 5.14, 0.84) : gesture;
  const role = roleAtRest(p);
  const action = role && free ? gestureAt(role, cycle) : undefined;
  fittedRest(row, p, HABITS[p.role].rest, spec, t, shift, turn, action?.lift ?? support, action);
  row[AT.head]! += style.gaze * glanceAt;
  row[AT.head + 1]! += (mood === "watchful" ? 3.6 : -3.2) * Math.abs(glanceAt);

  // Look where the hands are going before they get there. A shift of
  // attention back to the room releases the hands on the way down.
  const look = free * hold(cycle, 1.46, 4.81, 0.66);
  if (role) {
    if (action) reachForGesture(row, p, action);
  } else if (runner) {
    if (support || look) {
      const { left, right, index } = keyTargets(cycle, load);
      // The palm opens first. The other hand unhooks from the pocket,
      // clears the waistband and reaches over the keys from above.
      if (row[AT.pocket]) row[AT.pocket] = 1 - ease(2 * tap);
      row.set([tap, support, index], AT.wrists);
      moveHand(row, AT.left, left, support);
      moveHand(row, AT.leftElbow, [-0.21 - 0.13 * load, -0.29, -1], support);
      moveHand(row, AT.right, right, tap);
      moveHand(row, AT.rightElbow, [0.53 + 0.09 * load, -0.31, -1], tap);
      moveHand(row, AT.aim, tapDirection, tap);
      const release = 4 * tap * (1 - tap);
      row[AT.left + 1]! += 0.077 * 4 * support * (1 - support);
      row[AT.right + 1]! += 0.087 * release;
      row[AT.right]! += (0.04 + 0.03 * load) * release;
      row[AT.yaw] = leanOn(row[AT.yaw]!, 7, support);
      row[AT.lean] = leanOn(row[AT.lean]!, 5.5 + 2 * load + 6 * p.hurt, support);
      row[AT.roll] = leanOn(row[AT.roll]!, -1.8, support);
      row[AT.head] = leanOn(row[AT.head]!, -5 + 2.8 * hold(cycle, 2.88, 3.63, 0.26), look);
      row[AT.head + 1] = leanOn(row[AT.head + 1]!, 35 + 1.85 * hold(cycle, 2.52, 3.89, 0.42), look);
    }
  } else if (gesture > 0 || look > 0) {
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
  row[AT.lean]! += load * (walking ? 3.6 : 5.7) + hurt * 5 + energy * (walking ? 1.7 : 2.8);
  row[AT.hip + 2]! -= load * (0.019 + 0.008 * Math.cos(2 * phase)) + hurt * 0.015;
  row[AT.roll]! += roll * (mood === "loose" ? 3.2 : 1.4) + load * roll;
  row[AT.yaw]! += (mood === "loose" ? 5 : 2) * sway * (1 - load * 0.67);
  row[AT.head]! -= (mood === "loose" ? 4 : 1.8) * sway;
  if (walking) {
    if (injury === "leg") {
      const sore = Math.max(0, roll) ** 1.6;
      row[AT.hip + 2]! -= sore * 0.063;
      row[AT.lean]! += sore * 7;
      row[AT.roll]! += sore * 9;
      row[AT.rightFoot + 2] = 0.08 + (row[AT.rightFoot + 2]! - 0.08) * 0.6;
    }
    if (injury === "arm") cradle(row);
  } else if (kind && !behind && holdIt(kind) !== "pistol") {
    // Keep some of the counter-rotation in the hips under a heavy load.
    row[AT.hipYaw]! -= sway * (1.4 + 1.8 * load);
  }
}
/** A second, much shorter expression of the same habits while armed.
 * Shift the chest and chin around the held weapon. The director still
 * owns the target, sight line and both grips. */
function checkGuard(row: Row, role: CharacterId, t: number, weight: number) {
  const beat = Math.sin(t * 8);
  const brace = (yaw: number, roll: number, pitch: number, lean: number) => {
    row[AT.yaw]! += yaw * 0.67 * weight;
    row[AT.head]! -= yaw * 0.36 * weight;
    row[AT.roll]! += roll * 0.72 * weight;
    row[AT.head + 1]! += pitch * weight;
    row[AT.lean]! += lean * 0.74 * weight;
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
  const grip = holdIt(kind);
  if (!down) {
    // Dip into the lead leg, then let the belt take the turn.
    const lead = row[AT.leftFoot + 1]! - row[AT.rightFoot + 1]!;
    row[AT.hip + 1]! += 0.016 * settle;
    row[AT.hipRoll]! -= 1.4 * shift;
    row[AT.hipYaw]! -= 5 * lead * settle;
  }
  if (grip === "pistol") {
    row[AT.right + 1]! -= (down ? 0.015 : 0.042) * settle;
    const high = !down && row[AT.aim + 2]! > 0;
    row[AT.right + 2]! += (high ? 0.044 : 0.078) * settle;
    row[AT.aim + 2]! += (high ? -0.16 : 0.18) * settle;
  } else if (grip === "long" || grip === "light") {
    row[AT.right + 2]! += 0.036 * settle;
    row[AT.aim]! += (down ? 0.14 : 0.053) * settle;
  } else if (kind === "sword") {
    row[AT.right]! += 0.043 * settle;
    row[AT.aim + 2]! += 0.32 * settle;
    if (!down) row[AT.left]! += 0.035 * settle;
  }
  if (!down && !injury && settle > 0)
    checkGuard(row, p.role, t, settle * (1 - load * 0.34) * (1 - hurt * 0.57));
  if (injury === "arm") row[AT.right + 2]! -= 0.047;
}

/** Extension at the four knuckles, from index to little finger, right
 * hand then left. Only a hand free of equipment gets the gesture. */
// A hanging hand curls progressively, little finger first. At a pocket
// the index hooks under the lip and the others follow the diagonal seam.
const relaxed = [0.634, 0.442, 0.339, 0.265, 0.667, 0.54, 0.421, 0.353];
const onCamera = [0.493, 0.264, 0.168, 0.084];
const atBuckle = [0.626, 0.772, 0.805, 0.771];
const signs: Record<CharacterId, readonly number[]> = {
  solo: [0.73, 0.8, 0.77, 0.67, 0.38, 0.33, 0.32, 0.31],
  netrunner: [1, 0.78, 0.49, 0.26, 0.7, 0.55, 0.42, 0.34],
  tech: [0.91, 0.43, 0.21, 0.15, 0.97, 0.18, 0.06, 0.12],
  medtech: [0.99, 0.98, 0.08, 0.05, 0.71, 0.64, 0.53, 0.45],
  rockerboy: [0.62, 0.42, 0.33, 0.25, 0.97, 0.032, 0.035, 0.965],
  media: [1, 0.04, 0, 0.08, 1, 0.04, 0, 0.08],
  lawman: [0.48, 0.41, 0.26, 0.25, 0.91, 0.94, 0.31, 0.19],
  exec: [0.48, 0.21, 0.16, 0.13, 0.81, 0.93, 0.92, 0.79],
  fixer: [0.69, 0.34, 0.1, 0.06, 0.41, 0.48, 0.4, 0.38],
  nomad: [0.73, 0.78, 0.69, 0.51, 0.61, 0.56, 0.49, 0.44],
};
export function freeHands(
  p: Bearing,
  idleAt: number | null,
  quiet: boolean,
  out: Float32Array,
  pocket = 0,
) {
  const { t, cycle, arrived, gesture: moving } = idleBeat(p, idleAt, quiet);
  const gesture = phantomKeys(p) || roleAtRest(p) ? 0 : moving;
  for (let i = 0; i < 8; i++) {
    let extend = signs[p.role][i]!;
    if (p.role === "netrunner" && i < 3)
      extend -= 0.41 * Math.max(0, Math.sin(cycle * 10 - 2.1 * i)) ** 2;
    if (p.role === "tech" && i === 4) extend -= 0.448 * pressSwitch(cycle);
    if (p.role === "media" && i === 0) extend -= 0.56 * hold(cycle, 3.04, 3.47, 0.16);
    if (p.role === "medtech" && i <= 1) extend -= 0.13 * hold(cycle, 2.32, 3.97, 0.32);
    if (p.role === "rockerboy" && i >= 4) extend += 0.027 * Math.sin(cycle * 8 - i * 0.43);
    let rest = relaxed[i]!;
    if (
      idleAt !== null &&
      p.presence !== "inspection" &&
      p.injury !== "arm" &&
      p.load === 0 &&
      !p.beltRig &&
      !p.toolRoll &&
      !p.coat
    ) {
      // The last fingers close first at a zipper or lapel. Leave the
      // index and thumb loose until the gesture takes over.
      const hook =
        i < 4 ? p.presence === "exec" || p.presence === "fixer" : p.presence === "netrunner";
      if (i < 4 && p.presence === "media") rest = onCamera[i]!;
      else if (hook) rest -= 0.046 + 0.042 * (i % 4);
      else if (
        p.role === "tech" &&
        p.mood !== "restless" &&
        i >= 4 &&
        p.waist !== undefined &&
        !p.injury
      )
        rest = atBuckle[i - 4]!;
    }
    // Let the last two fingers sit flush on the cloth as the thumb
    // catches the belt. The spring carries them back into a walk.
    if (pocket && p.injury !== "arm") {
      const contact = Math.max(0, Math.min(1, pocket * (i < 4 ? 1 : -1)));
      rest += (atBuckle[i % 4]! - rest) * contact;
    }
    if (!quiet && idleAt !== null && p.injury !== "arm") {
      const relax = Math.sin(0.97 * t) * Math.sin(1.86 * t - 0.42 * i);
      rest += relax * (0.021 + 0.009 * (i % 4)) * arrived;
    }
    out[i] = leanOn(p.injury === "arm" && i < 4 ? 0.19 : rest, extend, gesture);
  }
}
