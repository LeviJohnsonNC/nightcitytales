/** Running, as one unbroken turn of the legs rather than a row of drawings.
 *
 * A foot that is down stays where it was put: how much of a stride it is on the floor for
 * comes out of how far it reaches and how long the stride is, so nobody skates. */
import type { HeldKind } from "@/features/play/people/figureParts";
import { at, rad, type V } from "@/features/play/people/frames";
import { armReach, shoulderOffset, type Proportions } from "@/features/play/people/skeleton";
import { inStride, type Bearing } from "./bearing";
import { holdIt, stance, type Manner } from "./moves";
import { AT, carryGuard, ribCage, rowOf, type Row, type Stand } from "./pose";
import { rollFoot } from "./stroll";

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
  const down = downOf(hard, stride);
  const u = ((turn % 1) + 1) % 1;
  // On the floor: it goes back as fast as they go forward, and the heel comes up last.
  const planted = (t: number): V => {
    const off = Math.max(0, (t / down - 0.5) / 0.5);
    const tip = 0.16 * Math.max(0, 1 - t / down / 0.22) - 0.96 * off ** 1.75;
    return rollFoot(land - t * stride, tip);
  };
  if (u < down) return planted(u);
  const lift = (0.35 + 0.65 * hard) * way.knee;
  const [a, b] = [planted(down * 0.92), planted(down)];
  const [c, d] = [planted(0), planted(down * 0.08)];
  const swing: Spot[] = [
    [-0.06, ...a] as unknown as Spot,
    [0, ...b] as unknown as Spot,
    [0.15, -push - 0.108 * hard, 0.178 + 0.13 * lift, -1.19],
    [0.37, -push * 0.51, 0.14 + 0.34 * lift, -1.19],
    [0.55, land * 0.29, 0.135 + 0.285 * lift, -0.55],
    [0.74, land * 1.037, 0.104 + 0.112 * lift, 0.033],
    [0.91, land * 1.18, 0.096 + 0.034 * lift, 0.255],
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
  kind: HeldKind | null,
  low = 0,
  manner: Manner = "runner",
  /** How much of their weight one leg will not take. */
  limp = 0,
  behind = manner === "shield",
  spec: Proportions = {},
  bearing?: Bearing | null,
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
  const hold = holdIt(kind);
  const carry = !behind && kind && kind !== "knife" && kind !== "claws";
  const grip = carry ? stance("ready", manner, kind, false) : undefined;
  const far = hard * way.arms;
  const lean = 8 + hard * (5 + 8 * way.lean) + low * 10;
  const yaw = grip ? grip[AT.yaw]! + 5 * swing * far : (behind ? -14 : 0) + 11 * swing * far;
  const hip: V = [
    0.022 * wave(0),
    0.012,
    0.886 - low * 0.077 - 0.012 * hard - (0.012 + 0.021 * hard) * way.bounce * twice(0.03),
  ];
  const pose: Stand = {
    hip,
    lean,
    yaw,
    hipRoll: -2.4 * wave(0),
    hipYaw: -10 * swing * hard,
    roll: 2.2 * wave(0.5),
    head: [-yaw * 0.96, -1.25 - low * 4 + 1.52 * twice(0.1)],
    rightFoot: [0.078 - 0.019 * hard, r[0], r[1]],
    leftFoot: [-0.078 + 0.019 * hard, l[0], l[1]],
    rightToe: [0.08, Math.cos(r[2]), Math.sin(r[2])],
    leftToe: [-0.08, Math.cos(l[2]), Math.sin(l[2])],
    rightKnee: [0.08, 1, 0.12],
    leftKnee: [-0.08, 1, 0.12],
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

  const row = rowOf(pose, grip);
  if (bearing) inStride(row, bearing, turn, false, kind, behind);
  const ride = 0.012 * twice(-0.045) * way.bounce;
  if (grip) {
    // Keep the support hand on the same surface as they break into
    // a run. The prop bobs a beat after the shoulders change direction.
    const ahead = hold === "slung" ? 0.102 : hold === "pistol" ? -0.019 : 0.024;
    for (const hand of [AT.right, AT.left]) {
      row[hand + 1]! += ahead + 0.014 * swing;
      row[hand + 2]! += (hold === "pistol" ? 0.082 : 0.028) - ride;
    }
    if (hold === "pistol") row[AT.aim + 2]! += 0.28;
    if (hold === "slung") row.set([0.86, 0.96, -1], AT.rightElbow);
    carryGuard(row, ribCage(grip));
    return row;
  }

  const chest = ribCage(row);
  if (behind) {
    row.set([-0.04 + 0.015 * swing, chest.o[1] + 0.33, chest.o[2] - 0.18 - ride], AT.left);
    row.set([-1, -0.1, -0.2], AT.leftElbow);
    row.set([0.3, chest.o[1] + 0.09 - 0.05 * swing, chest.o[2] - 0.05 - ride], AT.right);
    row.set([0.65, -0.5, -1], AT.rightElbow);
    row.set(hold === "melee" ? [0.29, 0.4, 0.87] : [0, 0.93, -0.36], AT.aim);
    return row;
  }

  // Bring the wrist round the shoulder, folding the elbow on the way
  // up. Leave space by the waist for a belt and a flaring coat.
  const wide = shoulderOffset(spec);
  const arm = (s: 1 | -1) => {
    const step = swing * s * (0.33 + 0.67 * far) * (1 - 0.2 * (bearing?.load ?? 0));
    const joint = at(chest, [s * wide, -0.01, 0.108]);
    const angle = (38 + 56 * step) * rad;
    const x = hip[0] + s * (wide + 0.025 - 0.067 * step + (bearing?.coat ? 0.025 : 0));
    const reach = armReach(101 + 13 * step + 3.4 * s * wave(0));
    const span = Math.sqrt(Math.max(0, reach ** 2 - (x - joint[0]) ** 2));
    const y = span * Math.sin(angle);
    row.set(
      [x, joint[1] + y * 1.09, joint[2] - span * Math.cos(angle) - 0.006],
      s > 0 ? AT.right : AT.left,
    );
    row.set([s * 0.27, -1, -0.78 - 0.55 * step], s > 0 ? AT.rightElbow : AT.leftElbow);
  };
  arm(-1);
  if (kind === "knife") {
    row.set(
      [wide + 0.043, chest.o[1] + 0.226 + 0.041 * swing, chest.o[2] - 0.164 + 0.056 * swing - ride],
      AT.right,
    );
    row.set([0.4, -0.52, -1], AT.rightElbow);
    row.set([-0.23, 0.55, 0.82], AT.aim);
  } else {
    arm(1);
    row.set([-0.12, 1, -0.18 + 0.86 * swing], AT.aim);
  }
  return row;
}
