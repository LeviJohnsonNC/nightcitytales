/** Walking, with nothing in their hands and nobody after them: a walk and not a slow run.
 *
 * One foot is always down. It comes down on its heel, rolls flat, and leaves off its toe, and
 * the ankle goes round whichever of those is on the floor, so that nobody skates. Everything
 * grows with the pace, so setting off and pulling up are the same walk, only shorter. */
import { at, rad, type V } from "@/features/play/people/frames";
import type { Manner } from "./moves";
import { AT, rowOf, type Row } from "./pose";
import {
  armReach,
  chestFrame,
  shoulderOffset,
  type Proportions,
} from "@/features/play/people/skeleton";
import { inStride, type Bearing } from "./bearing";

/** How each of them carries it: how far the arms go, how far forward they lean, how much of it
 * is up and down, how much in the hips, and how far apart their feet are. */
type Air = { arms: number; lean: number; bounce: number; hips: number; wide: number };
const AIRS: Record<Manner, Air> = {
  runner: { arms: 1, lean: 2, bounce: 1, hips: 1, wide: 0.075 },
  rusher: { arms: 1.1, lean: 3.5, bounce: 1.35, hips: 1.1, wide: 0.08 },
  heavy: { arms: 0.85, lean: 2, bounce: 1.15, hips: 0.7, wide: 0.105 },
  ghost: { arms: 0.8, lean: 3, bounce: 0.6, hips: 1.25, wide: 0.055 },
  suit: { arms: 0.75, lean: -0.5, bounce: 0.7, hips: 0.8, wide: 0.065 },
  shield: { arms: 0.7, lean: 2, bounce: 0.9, hips: 0.7, wide: 0.1 },
};
/** Slower than this they are only shuffling, one foot at a time. */
export const AMBLE = 0.2;
/** How long both steps are together, at so many metres a second. */
export const strollOf = (speed: number) => 0.52 + 0.58 * Math.min(2, speed);

/** How much of each stride a foot is down for: more than half, or it is running. */
const DOWN = 0.62;
/** The ankle from the heel and from the ball of the foot, ahead and up. */
const HEEL = [0.05, 0.08] as const,
  BALL = [-0.125, 0.08] as const;
// Sample the same two pivots in the posed foot for contact shadows.
export const heel: V = [0, -HEEL[0], -HEEL[1]];
export const ball: V = [0, -BALL[0], -BALL[1]];
const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
/** One foot: how far ahead of them its ankle is, how high, and how far its toe is tipped up. */
type Foot = readonly [ahead: number, up: number, tip: number];
function planted(u: number, stride: number, full: number): Foot {
  const strike = 0.303 * full * (1 - smooth(u / 0.1)),
    leave = 1.02 * full * smooth((u - 0.33) / (DOWN - 0.33)) ** 1.35;
  const flat = (0.5 * DOWN - u) * stride - 0.055;
  return rollFoot(flat, strike - leave);
}
/** Keep the contact point stationary as the boot rolls through a step. */
export function rollFoot(flat: number, tip: number): Foot {
  const from = tip > 0 ? HEEL : BALL;
  const [sin, cos] = [Math.sin(tip), Math.cos(tip)];
  return [flat - from[0] + from[0] * cos - from[1] * sin, from[0] * sin + from[1] * cos, tip];
}
function footAt(turn: number, stride: number, full: number): Foot {
  const u = turn - Math.floor(turn);
  if (u < DOWN) return planted(u, stride, full);
  const [off, on] = [planted(DOWN, stride, full), planted(0, stride, full)];
  const t = (u - DOWN) / (1 - DOWN);
  // It leaves and lands going the way the floor does, and hurries through in between.
  const back = -stride * (1 - DOWN) * 0.55;
  const [t2, t3] = [t * t, t * t * t];
  const ahead =
    (2 * t3 - 3 * t2 + 1) * off[0] +
    (t3 - 2 * t2 + t) * -back * 0.6 +
    (-2 * t3 + 3 * t2) * on[0] +
    (t3 - t2) * back;
  // Up behind them as the knee bends, low past the other foot, and the toe up to land.
  const up =
    off[1] +
    (on[1] - off[1]) * smooth(t * 1.15) +
    full * (0.05 * Math.sin(Math.PI * Math.min(1, t / 0.62)) + 0.02 * Math.sin(Math.PI * t));
  const tip =
    t < 0.18
      ? off[2] - 0.12 * full * Math.sin((Math.PI * t) / 0.18)
      : off[2] + (on[2] + 0.05 * full - off[2]) * smooth((t - 0.18) / 0.62);
  return [ahead, up, t > 0.8 ? tip + (on[2] - tip) * smooth((t - 0.8) / 0.2) : tip];
}
/** Hands move in opposition to the leading leg. The elbow leads the
 * wrist by a small fraction of a step and opens behind the hip. Measure
 * the arc from each moving shoulder, after the load and turn are known. */
function swingArms(row: Row, spec: Proportions, p: Bearing | null, reach: number, lead: number) {
  const hip: V = [row[AT.hip]!, row[AT.hip + 1]!, row[AT.hip + 2]!];
  const chest = chestFrame(hip, row[AT.yaw]!, row[AT.lean]!, row[AT.roll]!, row[AT.hipRoll]!);
  const load = p?.load ?? 0;
  const energy = p?.mood === "restless" ? 1 : p?.mood === "steady" ? -0.35 : 0;
  const room = load * 0.038 + (p?.coat ? 0.026 : 0);
  const wide = shoulderOffset(spec);
  for (const side of [1, -1] as const) {
    const right = side === 1;
    if (right && p?.injury === "arm") continue;
    const from = at(chest, [side * wide, -0.01, 0.108]);
    const stride = side * reach * (1 + energy * 0.12 - load * 0.31);
    const bend = 26 + 8 * stride + 3.5 * side * lead + 5 * energy + 6 * load;
    const swing = (5 + 20 * stride + 1.8 * energy) * rad;
    const kit = right ? p?.beltRig : p?.toolRoll;
    const clear = 0.053 + (kit ? 0.048 : room) + (p?.waist ?? 0) * 0.52;
    const x = hip[0] + side * (wide + clear - 0.028 * Math.max(0, stride));
    const span = Math.sqrt(armReach(bend) ** 2 - (x - from[0]) ** 2);
    // The shoulder slides a little when reaching forward. Let the
    // wrist follow so the elbow keeps its bend at the end of the arc.
    const y = span * Math.sin(swing);
    row.set(
      [x, from[1] + y * 1.09, from[2] - span * Math.cos(swing) - 0.006],
      right ? AT.right : AT.left,
    );
    row.set([side * (0.32 + 0.09 * stride), -1, -0.17], right ? AT.rightElbow : AT.leftElbow);
  }
}

/** Somebody walking, with turn measured in full strides. */
export function stroll(
  turn: number,
  speed: number,
  manner: Manner = "runner",
  spec: Proportions = {},
  p: Bearing | null = null,
): Row {
  const air = AIRS[manner];
  const stride = strollOf(speed);
  const full = Math.min(1, speed / 1.35);
  const [r, l] = [footAt(turn, stride, full), footAt(turn + 0.5, stride, full)];
  const beat = turn - DOWN / 2;
  const wave = (by: number) => Math.cos((beat + by) * Math.PI * 2);
  const twice = (by: number) => Math.cos((beat + by) * Math.PI * 4);
  const swing = wave(-0.2) * full;
  const weight = wave(-0.012) * air.hips * full;
  const yaw = 6.6 * swing * air.arms;
  const row = rowOf({
    // Rise over the planted foot. The belt tips toward the leg in
    // flight while the chest and eyes counter the tilt and rotation.
    hip: [0.034 * weight, 0, 0.94 - 0.022 * full + 0.015 * full * air.bounce * twice(-0.007)],
    hipRoll: -3.6 * weight,
    hipYaw: -7.7 * swing * air.hips,
    lean: 2.3 + air.lean * full + 0.52 * twice(0.067) * full,
    yaw,
    roll: 0.35 * weight,
    head: [-yaw * 0.91, -0.73 + 0.91 * twice(0.1) * full],
    rightFoot: [air.wide, r[0], r[1]],
    leftFoot: [-air.wide, l[0], l[1]],
    rightToe: [0.12, Math.cos(r[2]), Math.sin(r[2])],
    leftToe: [-0.12, Math.cos(l[2]), Math.sin(l[2])],
    rightKnee: [0.1, 1, 0.1],
    leftKnee: [-0.1, 1, 0.1],
    aim: [0, 0.2, -1],
  });
  if (p) inStride(row, p, turn, true, null, false);
  swingArms(row, spec, p, wave(-0.236) * full * air.arms, wave(0.015) * full);
  return row;
}
