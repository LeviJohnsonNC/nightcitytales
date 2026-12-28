import { add, at, turned, WORLD, type V } from "@/features/play/people/frames";
import { AT, type Row, type Stand } from "@/features/skirmish/figures/pose";
import type { Bearing } from "@/features/skirmish/figures/bearing";
import type { CastId, Look } from "@/features/skirmish/skirmishCast";

/** Clothes, gestures and weight belong to the wearer. A stock character
 * and a saved face from the same source do not borrow one another's pose. */
export type Presence = CastId | "personal" | "visitor";
export function presenceOf(look: Look): Presence {
  return look.likeness || look.style ? "personal" : (look.signature ?? "visitor");
}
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

/** Follow the turn of the coat through an idle glance. Both the wrist
 * and the direction the elbow bends are measured in the spine frame,
 * so the fingers stay at the fastening when the chest turns or tips. */
function fastener(row: Row, side: "left" | "right", turn: number, hand: V, elbow: V) {
  const spine = turned(WORLD, WORLD.o, row[AT.yaw]! + turn, row[AT.lean]!, row[AT.roll]!);
  const hip: V = [row[AT.hip]!, row[AT.hip + 1]!, row[AT.hip + 2]!];
  row.set(add(hip, at(spine, hand)), AT[side]);
  row.set(at(spine, elbow), side === "left" ? AT.leftElbow : AT.rightElbow);
}

/** Give each silhouette a clear weight-bearing side. These are resting
 * targets only. The same walk, gesture, glance, injury override, reach
 * and arm springs still own the transition out of each pose. */
export function fittedRest(
  row: Row,
  p: Bearing,
  id: Presence,
  t: number,
  shift: number,
  turn: number,
) {
  const scan = Math.sin(t * 0.79);
  const rise = Math.sin(t * 1.46);
  const clear = p.injury !== "arm" && !p.coat && !p.beltRig && !p.toolRoll && p.load === 0;
  const hip = row[AT.hip]!;
  const height = row[AT.hip + 2]!;
  switch (id) {
    case "netrunner": {
      // Null rests the alloy fingertips on the fastener under the collar.
      row[AT.hip]! += 0.016;
      row[AT.hipYaw] = -8;
      row[AT.roll]! -= 1.2;
      row[AT.yaw] = 11 + 3 * scan;
      row[AT.lean]! -= 3;
      row[AT.head] = -8 + 3.5 * scan;
      row[AT.head + 1] = -14 + rise * 1.31 + p.hurt * 6;
      row.set([0.12, 0.135, 0.08], AT.rightFoot);
      row.set([-0.139, -0.108, 0.08], AT.leftFoot);
      if (clear && p.injury !== "leg") {
        row.set([hip + 0.238, 0.089 + shift * 0.45, height - 0.042], AT.right);
        fastener(
          row,
          "left",
          turn,
          [-0.092, 0.145, 0.368 + rise * 0.004],
          [-0.948, -0.123, -0.956],
        );
        row.set([0.41, -0.89, -0.65], AT.rightElbow);
        row.set([-0.16, 0.32, -1], AT.aim);
      }
      break;
    }
    case "exec": {
      // Sterling holds the right lapel with her weight on one heel.
      row[AT.hip]! += 0.015;
      row[AT.roll]! -= 1.4;
      row[AT.yaw] = -4 + scan * 2.3;
      row[AT.hipYaw] = 5;
      row[AT.head] = 5 + 2.9 * scan;
      row[AT.head + 1] = -12.7 + rise * 0.84 + p.hurt * 6;
      row.set([0.102, -0.121, 0.08], AT.rightFoot);
      row.set([-0.088, 0.136, 0.08], AT.leftFoot);
      if (clear && p.injury !== "leg") {
        fastener(
          row,
          "right",
          turn,
          [0.127, 0.162, 0.328 + rise * 0.0035],
          [0.642, -0.626, -1.027],
        );
        row.set([hip - 0.254, 0.067 + shift * 0.45, height - 0.057], AT.left);
        row.set([-0.35, -0.76, -1], AT.leftElbow);
        row.set([-0.31, -0.35, 0.97], AT.aim);
      }
      break;
    }
    case "nomad": {
      // Diesel braces through the back boot, fingertips at the thigh pouch.
      row[AT.hip]! += 0.019;
      row[AT.hipYaw] = -5;
      row[AT.yaw] = 7 + 2 * scan;
      row[AT.lean]! += 2;
      row[AT.roll]! += 1.64;
      row[AT.head] = 10 + 3.4 * scan;
      row[AT.head + 1] = -12 + rise * 1.2 + p.hurt * 6;
      row.set([0.197, 0.103, 0.08], AT.rightFoot);
      row.set([-0.16, -0.122, 0.08], AT.leftFoot);
      if (clear) {
        row.set([hip + 0.262, 0.104 + shift * 0.26, height - 0.016], AT.right);
        row.set([hip - 0.249, 0.131 + shift * 0.34, height - 0.019], AT.left);
        row.set([0.5, -0.742, -0.48], AT.rightElbow);
        row.set([-0.42, -1, -0.54], AT.leftElbow);
        row.set([-0.146, -0.34, -1], AT.aim);
      }
      break;
    }
    case "personal": {
      // A personal likeness may have any Role or wardrobe. Retain their
      // chosen stance and clearance around the rig, including a sidearm.
      row[AT.head + 1]! -= 8.6 + rise * 1.16;
      if (p.role === "solo" && clear) {
        row[AT.hip]! += 0.056;
        row[AT.hipYaw] = 8;
        row[AT.yaw] = -9 + 2 * scan;
        row[AT.head]! -= 3.9 + 2 * scan;
        row[AT.head + 1]! -= 3;
        row.set([0.112, -0.089, 0.08], AT.rightFoot);
        row.set([-0.163, 0.158, 0.08], AT.leftFoot);
        row[AT.roll]! -= 3.6;
        row.set([0.99, -0.34, 0.04], AT.rightElbow);
        row.set([-0.49, 0.33, -1], AT.aim);
        row.set([hip + 0.235 + (p.waist ?? 0), 0.096 + shift * 0.16, height + 0.154], AT.right);
        row.set([hip - 0.199 - (p.waist ?? 0), 0.108 + shift * 0.35, height - 0.05], AT.left);
        row.set([-0.51, -0.81, -0.38], AT.leftElbow);
      }
    }
  }
}

/** A small counter-rotation while checking the room. Never touch the
 * aim track, muzzle, recorded action or combat positions. */
export function guardPosture(row: Row, id: Presence, t: number, hold: number) {
  const breath = Math.sin(t * 1.22);
  const turn = id === "netrunner" ? -6 : id === "exec" ? 5 : id === "nomad" ? -4 : 3;
  const ease = 1 - 0.6 * hold;
  row[AT.yaw]! += turn * ease;
  row[AT.head]! -= (turn + breath * 2.2) * ease;
  row[AT.head + 1]! -= ease * (5.24 + breath * 1.7);
  row[AT.roll]! += turn * 0.28 * ease;
}
