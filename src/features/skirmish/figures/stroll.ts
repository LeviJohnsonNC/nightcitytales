/** Walking, with nothing in their hands and nobody after them: a walk and not a slow run.
 *
 * One foot is always down. It comes down on its heel, rolls flat, and leaves off its toe, and
 * the ankle goes round whichever of those is on the floor, so that nobody skates. Everything
 * grows with the pace, so setting off and pulling up are the same walk, only shorter. */
import type { V } from "@/features/play/people/frames";
import type { Manner } from "./moves";
import { rowOf, type Row, type Stand } from "./pose";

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
  const strike = 0.36 * full * (1 - smooth(u / 0.1)),
    leave = 1.02 * full * smooth((u - 0.33) / (DOWN - 0.33)) ** 1.35;
  const flat = (0.5 * DOWN - u) * stride - 0.055;
  const [from, tip] = strike > 0 ? [HEEL, strike] : [BALL, -leave];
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
/** The upper arm and the forearm, as long as they are. */
const [UPPER, FORE] = [0.285, 0.262];

/** Somebody walking: `turn` is how many strides in. */
export function stroll(turn: number, speed: number, manner: Manner = "runner", build = 1): Row {
  const air = AIRS[manner];
  const stride = strollOf(speed);
  const full = Math.min(1, speed / 1.35);
  const [r, l] = [footAt(turn, stride, full), footAt(turn + 0.5, stride, full)];
  // From the middle of the right foot's time on the floor.
  const beat = turn - DOWN / 2;
  const wave = (by: number) => Math.cos((beat + by) * Math.PI * 2);
  const twice = (by: number) => Math.cos((beat + by) * Math.PI * 4);
  /** One with the left foot furthest forward, and so the right arm. */
  const swing = Math.cos((beat - 0.22) * Math.PI * 2) * full;
  const lean = air.lean * full;
  const hip: V = [
    0.02 * wave(-0.02) * air.hips,
    0,
    // Highest over a straight leg, and lowest with one out in front and one behind.
    0.938 - 0.019 * full + 0.016 * full * air.bounce * twice(-0.02),
  ];
  const yaw = 7 * swing * air.arms;
  const radians = Math.PI / 180;
  /** From the hips to the shoulders. */
  const top = 0.51;
  const arm = (side: 1 | -1, k: number): V => {
    // From the shoulder, a pendulum; and the elbow gives as it comes forward.
    const wide = 0.192 * (1 + (build - 1) * 0.55);
    const from: V = [
      side * wide + hip[0],
      Math.sin(lean * radians) * top + side * Math.sin(yaw * radians) * wide - 0.01,
      hip[2] + Math.cos(lean * radians) * top,
    ];
    const at = (1 + 19 * k) * radians,
      bent = at + (15 + 10 * Math.max(-0.6, k)) * radians;
    return [
      from[0] + side * (0.065 - 0.035 * Math.max(0, k)),
      from[1] + UPPER * Math.sin(at) + FORE * Math.sin(bent),
      from[2] - UPPER * Math.cos(at) - FORE * Math.cos(bent) + 0.012,
    ];
  };
  const a = swing * air.arms;
  const pose: Stand = {
    hip,
    lean,
    yaw,
    hipYaw: -6 * swing * air.hips,
    roll: -1.6 * wave(0) * air.hips * full,
    // Their eyes stay where they are going.
    head: [-yaw * 0.9, 1 + 0.8 * twice(0.1)],
    right: arm(1, a),
    left: arm(-1, -a),
    // Back, and a little out: never up.
    rightElbow: [0.3, -1, -0.1],
    leftElbow: [-0.3, -1, -0.1],
    rightFoot: [air.wide, r[0], r[1]],
    leftFoot: [-air.wide, l[0], l[1]],
    rightToe: [0.12, Math.cos(r[2]), Math.sin(r[2])],
    leftToe: [-0.12, Math.cos(l[2]), Math.sin(l[2])],
    rightKnee: [0.1, 1, 0.1],
    leftKnee: [-0.1, 1, 0.1],
    aim: [0, 0.35, -1],
  };
  return rowOf(pose);
}
