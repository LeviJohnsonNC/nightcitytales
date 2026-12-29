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
    case "tech": {
      // Keep her weight over the tool side. The left hand hooks a thumb
      // over the edge of the apron, clear of the row of socket wrenches.
      row[AT.hip]! += 0.021;
      row[AT.yaw] = 13 + 3.4 * scan;
      row[AT.roll]! -= 1.5;
      row[AT.lean]! -= 2.45;
      row[AT.head] = -4.5 + 5 * scan;
      row[AT.head + 1] = -10.7 + 1.7 * rise + p.hurt * 6;
      row.set([0.158, -0.132, 0.08], AT.rightFoot);
      row.set([-0.119, 0.159, 0.08], AT.leftFoot);
      if (clear) {
        row.set([hip + 0.272, 0.08 + shift * 0.42, height - 0.017], AT.right);
        row.set([0.46, -0.92, -0.43], AT.rightElbow);
        fastener(row, "left", turn, [-0.131, 0.137, 0.243 + rise * 0.004], [-1, -0.27, -0.64]);
        row.set([0.2, -0.58, -1], AT.aim);
      }
      break;
    }
    case "medtech": {
      // Sit into the rear heel, a thumb under the belt at the side of
      // the pouch. Leave the opposite palm clear for the pulse check.
      row[AT.hip]! -= 0.035;
      row[AT.hipYaw] = 6;
      row[AT.yaw] = -9 + 2.5 * scan;
      row[AT.head] = 5 + 3.9 * scan;
      row[AT.head + 1] = -10.4 + rise * 1.08 + p.hurt * 6;
      row[AT.roll]! += 2.4;
      row.set([0.133, 0.161, 0.08], AT.rightFoot);
      row.set([-0.14, -0.091, 0.08], AT.leftFoot);
      if (clear) {
        row.set([hip + 0.174, 0.103 + shift * 0.16, height + 0.094], AT.right);
        row.set([0.91, -0.61, -0.12], AT.rightElbow);
        row.set([-0.57, -0.72, -1], AT.aim);
        row.set([hip - 0.272, 0.077 + shift * 0.58, height - 0.028], AT.left);
        row.set([-0.44, -0.85, -0.59], AT.leftElbow);
      }
      break;
    }
    case "rockerboy": {
      // One hip forward against the belt, shoulder hanging low under
      // the jacket. Leave the opposite hand free for the downbeat.
      row[AT.hip]! -= 0.016;
      row[AT.hipYaw] = 11;
      row[AT.yaw] = -17 + 3.1 * scan;
      row[AT.head] = 13 + 6 * scan;
      row[AT.head + 1] = -14.2 + rise * 1.7 + p.hurt * 6;
      row[AT.roll]! += 1.4;
      row.set([0.203, -0.148, 0.08], AT.rightFoot);
      row.set([-0.128, 0.142, 0.08], AT.leftFoot);
      if (clear) {
        row.set([hip + 0.269, 0.145 + shift * 0.32, height - 0.027], AT.right);
        row.set([0.56, -0.96, -0.29], AT.rightElbow);
        row.set([hip - 0.201, 0.049 + shift * 0.14, height + 0.12], AT.left);
        row.set([-0.93, -0.66, -0.086], AT.leftElbow);
        row.set([0.36, -0.89, -1], AT.aim);
      }
      break;
    }
    case "media": {
      // Fingers above the camera grip and the other arm free. Keep the
      // wrist on the strap through the glance, even on a high collar.
      row[AT.hip]! -= 0.013;
      row[AT.hipYaw] = -11;
      row[AT.yaw] = 9 + 3.8 * scan;
      row[AT.head] = -5 + 5.3 * scan;
      row[AT.head + 1] = -14.9 + rise * 1.7 + p.hurt * 6;
      row[AT.lean]! -= 3.5;
      row.set([0.107, -0.154, 0.08], AT.rightFoot);
      row.set([-0.101, 0.13, 0.08], AT.leftFoot);
      if (clear) {
        fastener(row, "right", turn, [0.126, 0.178, 0.302 + rise * 0.003], [0.77, -0.58, -1]);
        row.set([-0.49, -0.17, 0.86], AT.aim);
        row.set([hip - 0.23, 0.075 + shift * 0.36, height - 0.049], AT.left);
        row.set([-0.51, -0.86, -0.61], AT.leftElbow);
      }
      break;
    }
    case "lawman":
      // The folded arms already carry the weight. Lift the brim over
      // the eyes, widen the boot stance and turn toward the open side.
      row[AT.hip]! += 0.019;
      row[AT.roll]! -= 1.5;
      row[AT.yaw] = 6 + scan * 2.45;
      row[AT.head] = 4 + 5.4 * scan;
      row[AT.head + 1] = -11.8 + rise * 0.97 + p.hurt * 6;
      row.set([0.194, -0.116, 0.08], AT.rightFoot);
      row.set([-0.159, 0.089, 0.08], AT.leftFoot);
      break;
    case "fixer": {
      // Hold the turned lapel on the inside of the fur, with the other
      // hand just outside the flare of the coat.
      row[AT.hip]! += 0.018;
      row[AT.hipYaw] = 9;
      row[AT.yaw] = -10 + scan * 3.8;
      row[AT.head] = 3.5 + 4.3 * scan;
      row[AT.head + 1] = -15.5 + rise * 1.1 + p.hurt * 6;
      row[AT.roll]! -= 2.1;
      row.set([0.083, 0.145, 0.08], AT.rightFoot);
      row.set([-0.11, -0.137, 0.08], AT.leftFoot);
      if (clear) {
        fastener(row, "right", turn, [0.119, 0.174, 0.352 + rise * 0.0035], [0.71, -0.68, -1]);
        row.set([-0.52, -0.26, 0.94], AT.aim);
        row.set([hip - 0.24, 0.123 + shift * 0.54, height - 0.014], AT.left);
        row.set([-0.42, -0.96, -0.77], AT.leftElbow);
      }
      break;
    }
    case "personal": {
      // A personal likeness may have any Role or wardrobe. Retain their
      // chosen stance and clearance around the rig, including a sidearm.
      // Keep the gaze near eye level so the jaw rests in front of
      // the throat instead of lifting away from it.
      row[AT.head + 1]! -= 1.4 + rise * 1.16;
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
      break;
    }
    case "solo":
      break;
    default:
      castRest(row, p, scan, rise, turn);
  }
}

/** The role gesture is shared. The resting shoulder, leading foot and
 * eyeline still belong to this particular guest or opposing fighter.
 * Use their existing clock as a stable seed, including when posed still. */
function castRest(row: Row, p: Bearing, scan: number, rise: number, turn: number) {
  const mark = p.offset ?? 0;
  const lead = Math.cos(3.82 * mark);
  const counter = Math.sin(5.73 * mark);
  const loaded = Math.max(p.load, p.coat ? 0.35 : 0);
  const relax = 1 - loaded * 0.67;
  const stance = (0.049 + 0.021 * counter) * lead;
  // Plant both boots independently of the animation time. A heavy guard
  // sinks between them. A lightly dressed visitor leans on one leg.
  row[AT.rightFoot + 1]! += stance;
  row[AT.leftFoot + 1]! -= stance;
  row[AT.hipYaw]! -= 6.3 * lead;
  row[AT.roll]! += relax * (2.9 * counter + 0.68 * scan);
  row[AT.yaw]! += 7.5 * lead + 1.54 * scan;
  row[AT.lean]! += 2.5 * counter + 1.32 * loaded;
  row[AT.head]! += -6.2 * lead + 3.6 * scan;
  row[AT.head + 1]! += -9 + 2.8 * counter + 1.2 * rise;
  if (p.injury || p.toolRoll || p.beltRig) return;
  const hip = row[AT.hip]!;
  const height = row[AT.hip + 2]!;
  if (p.load >= 0.33) {
    // Keep the hands visibly outside the skirt of a ballistic vest.
    // The stance is released as soon as the weapon animation takes over.
    const out = 0.235 + 0.063 * loaded;
    row.set([hip + out, 0.109 + 0.045 * lead, height + 0.013 + 0.033 * counter], AT.right);
    row.set([hip - out, 0.111 - 0.047 * lead, height + 0.021 - 0.034 * counter], AT.left);
    row.set([0.66, -0.87, -0.45], AT.rightElbow);
    row.set([-0.59, -0.89, -0.43], AT.leftElbow);
    row.set([-0.18, -0.46, -1], AT.aim);
    if (p.presence === "bulwark" || p.presence === "aegis") {
      // Clasp the outer lip of the vest on the side away from the
      // shield. The gauntlet travels with the chest through the scan.
      const h = p.presence === "aegis" ? 0.379 : 0.31;
      fastener(row, "right", turn, [0.117, 0.204, h + 0.003 * rise], [0.88, -0.16, -0.96]);
      row.set([-0.47, -0.35, 0.86], AT.aim);
    } else if (p.presence === "reyes" || p.presence === "boyd") {
      // Patrol waits with hands low over the belt. Boyd covers the
      // opposite wrist higher on the ballistic panel.
      const h = p.presence === "boyd" ? 0.277 : 0.184;
      fastener(row, "left", turn, [-0.085, 0.209, h], [-0.84, -0.29, -0.8]);
      fastener(row, "right", turn, [0.046, 0.19, h - 0.053], [0.86, -0.36, -0.89]);
      row.set([-0.86, -0.31, 0.1], AT.aim);
    } else if (p.presence === "ash" || p.presence === "kiln" || p.presence === "ox") {
      const h = p.presence === "ox" ? 0.212 : 0.115;
      fastener(row, "left", turn, [-0.179, 0.155, h], [-0.91, -0.42, -0.23]);
    }
    return;
  }
  // Don't pull a folded arm apart or drag a wrist through a coat.
  if (p.role === "exec" || p.role === "lawman" || p.coat) return;
  if (p.role === "solo" || p.role === "nomad" || p.role === "medtech") {
    if (lead < -0.46) {
      row.set([hip + 0.247, 0.127 + counter * 0.054, height - 0.029], AT.right);
      row.set([0.46, -0.91, -0.52], AT.rightElbow);
      row.set([hip - 0.216, 0.096, height + 0.11 + counter * 0.026], AT.left);
      row.set([-0.97, -0.56, -0.11], AT.leftElbow);
      row.set([-0.22, -0.49, -1], AT.aim);
    } else {
      row.set([hip + 0.18, 0.053 + 0.03 * lead, height + 0.071 + 0.018 * counter], AT.right);
      row[AT.left + 1]! += 0.027 + 0.03 * counter;
    }
  }
}

const shoulder: Record<Bearing["role"], number> = {
  solo: 3,
  netrunner: -6,
  tech: -4,
  medtech: 5.5,
  rockerboy: -7.2,
  media: 4.8,
  lawman: 6,
  exec: 5,
  fixer: -5.5,
  nomad: -4,
};

/** A small counter-rotation while checking the room. Never touch the
 * aim track, muzzle, recorded action or combat positions. */
export function guardPosture(row: Row, p: Bearing, t: number, hold: number) {
  const breath = Math.sin(t * 1.22);
  const variation = p.offset === undefined ? 0 : Math.sin(3.82 * p.offset);
  const turn = (p.presence === "personal" ? 3 : shoulder[p.role]) + 2.85 * variation;
  const ease = 1 - 0.6 * hold;
  row[AT.yaw]! += turn * ease;
  row[AT.head]! -= (turn + breath * 2.2) * ease;
  row[AT.head + 1]! -= ease * (5.24 + breath * 1.7);
  row[AT.roll]! += turn * 0.28 * ease;
  row[AT.lean]! += variation * (2.4 - p.load) * ease;
}
