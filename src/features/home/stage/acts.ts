/** What somebody does with themselves at home, as poses for as long as they do it. Metres and
 * degrees, for somebody 1.8 m tall facing along y with x to their right (`people/skeleton.ts`);
 * `z` is how high off the floor whatever they are on is, and `t` is seconds. */
import type { Use } from "@/engine/homeRoom";
import { ease, hold } from "@/features/skirmish/figures/acting";
import { foldArms } from "@/features/likeness/models/stance";
import { instrument } from "./grasp";
import { add, at, mix, type V } from "@/features/play/people/frames";
import { mixRows, poseOf, ribCage, rowOf, type Stand } from "@/features/skirmish/figures/pose";

export type PropId = "guitar" | "book" | "cup" | "can" | "pan" | "popcorn";
export type Puff = "steam" | "drops" | "zed" | "note" | "sweat";
/** Something heard as it happens: which, and how hard. */
export type Heard = (
  what:
    "strum" | "punch" | "stir" | "pour" | "sip" | "page" | "snore" | "button" | "splash" | "key",
  hard: number,
) => void;
// Finger extension from index to pinky, right hand first.
type Fingers = readonly [number, number, number, number, number, number, number, number];
export type Act = {
  fingers?: (t: number) => Fingers;
  pose: (t: number, z: number, seat?: string, size?: number) => Stand;
  prop?: PropId;
  puff?: { what: Puff; every: number; at: readonly [number, number, number] };
  /** Heard this often, in seconds. */
  beat?: { what: Parameters<Heard>[0]; every: number; first?: number };
  /** It ends by itself after this many seconds. Anything else goes on until told. */
  ends?: number;
  /** With their back to it, facing the room. */
  away?: boolean;
};
const wave = (t: number, hz: number, by = 0) => Math.sin((t * hz + by) * Math.PI * 2);
/** Holds each of these a while, and goes from one to the next without a jerk. */
const turns = (t: number, every: number, n: number) => Math.floor(t / every) % n;

const STANDING: Stand = {
  hip: [0.02, 0, 0.945],
  yaw: 3,
  roll: 1,
  head: [0, 2],
  right: [0.27, 0.05, 0.87],
  left: [-0.26, 0.07, 0.88],
  rightElbow: [0.7, -0.8, -0.6],
  leftElbow: [-0.7, -0.8, -0.6],
  rightFoot: [0.14, -0.03, 0.08],
  leftFoot: [-0.12, 0.05, 0.08],
  rightToe: [0.4, 1, 0],
  leftToe: [-0.3, 1, 0],
};
/** One thumb at the pocket, one shoulder open towards the room. */
const POCKETS: Stand = {
  ...STANDING,
  hip: [-0.046, -0.018, 0.941],
  hipRoll: 4.9,
  hipYaw: 7,
  lean: 2.6,
  yaw: -9,
  roll: -2.6,
  right: [0.219, 0.061, 0.921],
  left: [-0.24, 0.092, 0.952],
  rightElbow: [0.56, -1, -0.39],
  leftElbow: [-0.59, -1, 0],
  rightFoot: [0.15, 0.135, 0.08],
  leftFoot: [-0.11, -0.09, 0.08],
  rightToe: [0.23, 1, 0],
  leftToe: [-0.53, 1, 0],
  aim: [-0.05, 0.23, -1],
  pocket: -1,
};
const HIPS: Stand = {
  ...STANDING,
  hip: [0.05, -0.014, 0.936],
  hipYaw: -6,
  hipRoll: -5,
  roll: 3,
  yaw: 8,
  lean: 2.8,
  right: [0.246, 0.101, 0.965],
  rightElbow: [0.72, -1, 0],
  left: [-0.21, 0.055, 0.916],
  leftFoot: [-0.14, 0.126, 0.08],
  rightFoot: [0.124, -0.114, 0.08],
  aim: [-0.19, 0.17, -1],
  pocket: 1,
};
/** A hand over the projector, weight on the back foot. */
export const PROJECT: Stand = {
  ...STANDING,
  aim: [-0.16, 0.72, -0.6],
  hip: [-0.036, -0.018, 0.934],
  lean: 4,
  yaw: -12,
  head: [5, -8],
  right: [0.195, 0.422, 1.205],
  rightElbow: [0.63, -0.46, -1],
  left: [-0.202, 0.066, 0.979],
  leftElbow: [-0.7, -1, 0.04],
  rightFoot: [0.15, 0.175, 0.08],
  leftFoot: [-0.15, -0.15, 0.08],
};
/** With nothing to do, and nobody watching. */
export const IDLE = (t: number): Stand => {
  const pose = [STANDING, HIPS, STANDING, POCKETS][turns(t, 6.5, 4)]!;
  return { ...pose, head: [wave(t, 0.071) * 34 + wave(t, 0.031, 0.3) * 18, 1 + wave(t, 0.05) * 4] };
};

/** Down on one knee, to something on the floor. */
const low = (t: number): Stand => ({
  hip: [-0.02, -0.023, 0.44],
  lean: 29,
  yaw: -4,
  head: [wave(t, 0.09) * 9, 27],
  aim: [-0.16, 0.63, -0.75],
  right: [0.08, 0.45, 0.4],
  left: [-0.17, 0.26, 0.5],
  rightElbow: [0.8, -0.4, -0.5],
  leftElbow: [-0.9, -0.3, -0.2],
  rightFoot: [0.14, -0.36, 0.197],
  leftFoot: [-0.14, 0.2, 0.08],
  rightKnee: [0.25, 1, -0.2],
  leftKnee: [-0.3, 1, 0.4],
  rightToe: [0.13, 1, -0.73],
  leftToe: [-0.2, 1, 0],
});
/** Come up over the feet when leaving a seat. On the way to a
 * headset or hairline, send the hand out past the shoulder first. */
export function settling(pose: Stand, fraction: number, supported = true) {
  const t = ease(fraction);
  const bend = 4 * t * (1 - t);
  const target = poseOf(mixRows(rowOf(STANDING), rowOf(pose), t));
  if (supported) {
    target.lean = (target.lean ?? 0) + 12 * bend;
    if ((pose.lean ?? 0) < -60) {
      // Take the arm off the face and over the chest as the other
      // elbow props the sleeper up. A straight line cuts through the
      // ribs halfway between the mattress and the standing pose.
      target.right = add(target.right, [0.13 * bend, 0.444 * bend, 0.216 * bend]);
      // Draw the knees up so the heels clear the foot of the bed on
      // both the way in and the way out.
      for (const foot of ["leftFoot", "rightFoot"] as const) {
        target[foot] = add(target[foot], [0, -0.12 * bend, 0.27 * bend]);
      }
    }
  } else {
    for (const hand of ["left", "right"] as const) {
      const end = pose[hand];
      if (!end) continue;
      const up = ease((end[2] - 1.23) / 0.32);
      const side = hand === "right" ? 1 : -1;
      const above = up * 0.105;
      const round = 0.058 + up * 0.214;
      target[hand] = add(target[hand], [side * above * bend, round * bend, 0.035 * up * bend]);
    }
  }
  return { ...target, loose: supported };
}

/** Sit on the cushion. Lean into the conversation, open one shoulder
 * as the weight goes back, then rest an ankle on the other knee. */
const seated = (t: number, z: number, seat?: string, size = 1): Stand => {
  const chair = seat === "barber" || seat === "gamer" || seat === "r_exec";
  const high = seat === "stool" || z * size > 0.6;
  const deep = z * size < 0.36;
  const stool = high || seat === "crate" || seat === "folding";
  const cycle = t % 27;
  const lounge = seat === "lounger";
  const sitBack = lounge ? 1 : hold(cycle, 8, 26.6, 1.45);
  const cross = deep || chair || stool || lounge ? 0 : hold(cycle, 17.1, 25.6, 1.13);
  const lift = 4 * cross * (1 - cross);
  const sway = wave(t, 0.071);
  const hip = z + (lounge ? 0.135 : 0.098);
  // The high back and the teddy's snout leave little room to recline.
  const recline = seat === "teddy" ? 8 : stool ? -1 : lounge ? -22 : deep ? -13 : -9;
  const lean = 21 + (recline - 21) * sitBack + 1.1 * sway;
  const knee = high ? -0.095 : Math.max(-0.043, 0.445 - z);
  const atDesk = seat === "r_exec";
  const foot: V = lounge
    ? [0.107, 0.84, 0.47 / size]
    : high
      ? [0.136, 0.093, 0.341 / size]
      : seat === "barber"
        ? [0.115, 0.52, 0.205 / size]
        : [0.209, (deep ? 0.47 : 0.331) + 0.082 * sitBack, 0.08];
  const over: V = [-0.117, 0.38 + 0.237 * lift, hip + 0.089 + lift * 0.165];
  const near: V = [0.095, 0.485, hip + 0.098 + knee * 0.69];
  const far: V = [0.215, 0.297, hip + 0.1 + 0.83 * knee];
  return {
    hip: [0.014 * (1 - 2 * sitBack), seat === "teddy" ? 0.098 : 0.047 - 0.042 * sitBack, hip],
    hipYaw: -6 + 8 * sitBack,
    yaw: 7 - 16 * sitBack + 2.1 * sway,
    lean,
    roll: 3.1 - 6.3 * sitBack,
    head: [-5 + 13 * sitBack + wave(t, 0.063) * 9, 1.7 - lean * 0.34 + wave(t, 0.15) * 1.7],
    right: lounge
      ? [0.403, 0.1, 0.61 / size]
      : atDesk
        ? [0.23, 0.402, 0.825 / size]
        : mix(mix(near, far, sitBack), [0.262, 0.254, hip + 0.188 + 0.074 * lift], cross),
    left: lounge
      ? [-0.394, 0.116, 0.629 / size]
      : atDesk
        ? [-0.19, 0.419, 0.826 / size]
        : mix(
            [-0.106, 0.425, hip + 0.114 + 0.66 * knee],
            [-0.193, 0.304, hip + 0.113 + 0.81 * knee + 0.066 * cross + 0.092 * lift],
            sitBack,
          ),
    aim: [-0.52 + 0.365 * sitBack, 0.65, -0.69 + 0.17 * sitBack],
    rightElbow: [0.77, -0.6, -1],
    leftElbow: [-0.92, -0.47, -1 + 0.63 * sitBack],
    rightFoot: mix(foot, over, cross),
    leftFoot: lounge
      ? [-0.131, 0.805, 0.46 / size]
      : high
        ? [-0.19, 0.313, 0.255 / size]
        : seat === "barber"
          ? [-0.104, 0.53, 0.205 / size]
          : [-0.176, deep ? 0.624 : 0.535 - 0.102 * cross, 0.08],
    rightToe: mix([0.38, 1, lounge ? 0.76 : 0], [-0.9, 0.32, 0.51], cross),
    leftToe: [-0.23, 1, lounge ? 1 : 0],
    rightKnee: [0.45 + 0.63 * cross, 0.63, 1 - 0.77 * cross],
    leftKnee: [-0.24, 0.57, 1],
  };
};
const lying = (t: number, z: number, seat?: string, size = 1): Stand => {
  const breath = wave(t, 0.2) * 0.012;
  return {
    hip: [0, -0.04, z + 0.102],
    lean: -86,
    yaw: 0,
    head: [22, 8],
    // An arm across the eyes, against the light.
    right: [-0.13, -0.73, z + 0.36 + breath],
    left: seat === "pod" ? [-0.26, -0.13, z + 0.17] : [-0.31, -0.78, z + 0.12],
    rightElbow: [1, 0.35, 0.5],
    leftElbow: [-1, 0, 0],
    // Rest the heels side by side instead of splaying the boots through
    // the sides of a narrow cot. Keep the ankles back from the footboard.
    rightFoot: [0.088, Math.min(0.82, 0.8 / size), z + 0.068],
    leftFoot: [-0.088, Math.min(0.79, 0.79 / size), z + 0.072],
    rightToe: [0.35, 0.14, 1],
    leftToe: [-0.35, 0.14, 1],
    rightKnee: [0.06, 0, 1],
    leftKnee: [-0.1, 0, 1],
  };
};
const reading = (t: number, _z: number, _seat?: string, size = 1): Stand => {
  const turn = hold(t % 5.2, 4.47, 5.19, 0.32);
  const sway = wave(t, 0.092);
  return {
    ...STANDING,
    hip: [-0.028, -0.03, 0.94],
    hipRoll: 3.9,
    hipYaw: 7,
    lean: 6.6,
    roll: -1.3,
    yaw: 3,
    head: [-3 + wave(t, 0.19) * 8, 30 + 2 * sway - 3 * turn],
    right: [0.154 / size - 0.023 * turn, 0.336, 1.274 + 0.017 * sway + 0.021 * turn],
    left: [-0.171 / size, 0.33, 1.268 + 0.017 * sway],
    aim: [-0.57, 0.72, 0.39],
    rightElbow: [0.69, -0.39, -1],
    leftElbow: [-0.72, -0.34, -1],
  };
};
// Both wrist marks travel on the instrument. Frets and bridge stay the
// same physical distances apart when a different person picks it up.
const playing = (t: number, _z: number, _seat?: string, size = 1): Stand => {
  const b = t * BEAT;
  const shift = wave(b, 0.125);
  const accent = wave(b, 1, 0.09);
  const loop = b % 8;
  const fret = 0.366 + 0.063 * hold(loop, 1.65, 4.28, 0.38) - 0.044 * hold(loop, 5.49, 7.88, 0.43);
  const stance: Stand = {
    ...STANDING,
    hip: [0.04 + 0.047 * shift, -0.027, 0.878 - 0.014 * accent],
    hipRoll: -4 * shift,
    hipYaw: -6 + shift * 8,
    lean: 5.4 + wave(b, 0.5) * 3.1,
    roll: 3.7 + 3 * shift,
    yaw: -13 + 5 * shift,
    head: [18 + 10 * wave(b, 0.125, 0.28), 8 + 7.5 * wave(b, 1, -0.06)],
    aim: [-0.58, -0.33, -0.75 + 0.41 * wave(b, 0.5)],
    rightElbow: [0.65, -0.27, -0.21],
    leftElbow: [-0.52, -0.37, -1],
    rightFoot: [0.213, -0.137, 0.08],
    leftFoot: [-0.177, 0.183, 0.08],
    rightToe: [0.65, 1, 0],
    leftToe: [-0.24, 1, 0],
  };
  const guitar = instrument(ribCage(rowOf(stance)));
  return {
    ...stance,
    right: at(guitar, [-0.088 + (0.052 * wave(b, 0.5)) / size, -0.031 / size - 0.061, -0.088]),
    left: at(guitar, [0.095, 0.003, (fret + 0.012) / size]),
  };
};
/** Beats a second of whatever is on the radio. */
export const BEAT = 2;

// Three sixteen-beat phrases. The bass lands in the knees, the hips
// change sides and the shoulders follow half a beat later. Only move
// the unweighted boot, even when both hands are high.
function dance(seconds: number): Stand {
  const b = seconds * BEAT;
  const phrase = b % 48;
  const side = wave(b, 0.25, -0.04);
  const shoulders = wave(b, 0.25, -0.14);
  const hit = wave(b, 1, 0.18);
  const clap = wave(b, 0.5);
  const lift = hold(phrase, 1, 16, 2.5);
  const point = hold(phrase, 32, 47, 2.15);
  const push = wave(b, 0.125);
  const foot = (s: number): V => {
    const tap = ease((-s * side - 0.21) / 0.79);
    return [s * (0.161 + 0.087 * tap), s * 0.049 + 0.144 * push * tap, 0.08 + 0.058 * tap];
  };
  const right: V = [0.194 + 0.094 * shoulders, 0.269 + 0.062 * clap, 1.156 + 0.092 * clap];
  const left: V = [-0.239 + 0.116 * shoulders, 0.248 - 0.052 * clap, 1.251 - 0.074 * clap];
  return {
    hip: [0.087 * side, -0.018 + 0.014 * clap, 0.889 - 0.021 * hit - 0.017 * point],
    hipRoll: -6 * side,
    hipYaw: 11 * side,
    roll: 5.5 * shoulders - 3 * point,
    yaw: -17 * shoulders + 6 * clap - 12 * point,
    lean: 6 - 2 * lift + 3 * hit + point * 3,
    head: [11 * shoulders - 9 * push + 18 * point, 4 - 7 * lift + 5 * wave(b, 1, -0.08)],
    left: mix(
      mix(left, [-0.319 + 0.075 * side, 0.213, 1.696 - 0.068 * clap], lift),
      [-0.285 + 0.054 * side, 0.149, 0.957 + 0.064 * clap],
      point,
    ),
    right: mix(
      mix(right, [0.248 + 0.12 * side, 0.257, 1.553 + 0.087 * clap], lift),
      [0.167 + 0.12 * shoulders, 0.316, 1.71 + 0.081 * hit],
      point,
    ),
    leftElbow: [-0.77, 0.34 * lift - 0.17, -0.92],
    rightElbow: [0.86, 0.39 * point - 0.13, -0.84],
    aim: mix([-0.67, 0.67, 0.25], [-0.21, 0.18, 1], lift + point),
    rightFoot: foot(1),
    leftFoot: foot(-1),
    rightToe: [0.49, 1, 0],
    leftToe: [-0.34, 1, 0],
  };
}

/** Back against the end of it, with their arms along the sides. */
const soaking = (t: number, z: number, _seat?: string, size = 1): Stand => {
  const breath = wave(t, 0.16) * 0.012;
  const wash = hold(t % 21, 13.8, 20.91, 0.84);
  return {
    hip: [0, -0.126, z + 0.121],
    lean: -44,
    yaw: 0,
    head: [wave(t, 0.05) * 14, 20 + breath * 100],
    right: mix(
      [0.325 / size, -0.133, 0.686 / size],
      [0.115, 0.215 + wave(t, 0.7) * 0.036, z + 0.462],
      wash,
    ),
    left: [-0.331 / size, -0.104, 0.688 / size],
    rightElbow: [0.64, -0.3, 0.059 - 0.49 * wash],
    leftElbow: [-0.64, -0.29, 0.05],
    rightFoot: [0.07, 0.369 / size, z + 0.251],
    leftFoot: [-0.073, 0.341 / size, z + 0.238],
    rightToe: [0.09, 0.31, 1],
    leftToe: [-0.09, 0.31, 1],
    rightKnee: [0.3, 0.2, 1],
    leftKnee: [-0.3, 0.2, 1],
  };
};
/** Astride it: sat up with a hand on the pole, or down over the bars. */
const astride = (t: number, z: number, _seat?: string, size = 1): Stand => {
  // Use the height in the room. A short rider still sits on the bike.
  const bike = z * size < 0.9;
  const hip = z + 0.09;
  const bob = bike ? wave(t, 7) * 0.003 : wave(t, 0.55) * 0.026;
  const salute = bike ? 0 : hold(t % 18, 6, 11.9, 0.86);
  // The bars slope back towards the rider. The hands stay with
  // the grips even as the shoulders roll and the chin turns.
  const bar = (s: number): V => [(s * 0.309) / size, 0.585 / size - 0.059, 1.024 / size + 0.053];
  const pole = 0.17 / size;
  return {
    hip: [0, bike ? 0.034 : -0.071, hip + bob],
    lean: bike ? 28 + wave(t, 0.2) * 3 : -2 + wave(t, 0.55) * 2,
    roll: bike ? wave(t, 0.17) * 6 : -4 * salute,
    yaw: bike ? 3 : -9 * salute,
    head: [bike ? wave(t, 0.11) * 13 : wave(t, 0.08) * 19, bike ? -5 : 5],
    right: bike ? bar(1) : [0.076, pole - 0.031, hip + 0.445],
    left: bike
      ? bar(-1)
      : mix(
          [-0.079, pole - 0.021, hip + 0.313],
          [-0.405, 0.218, hip + 0.753 + wave(t, 1.4) * 0.043],
          salute,
        ),
    aim: bike ? [0, 0.83, -0.55] : [-0.82, 0.32, 0.37],
    rightElbow: [0.82, -0.64, -0.41],
    leftElbow: bike ? [-0.87, -0.7, -0.62] : [-0.95, 0.14, -0.84],
    rightFoot: [0.246, bike ? 0.031 : 0.14, z - 0.47],
    leftFoot: [-0.246, bike ? -0.032 : 0.14, z - 0.47],
    rightToe: [0.25, 1, 0],
    leftToe: [-0.25, 1, 0],
    rightKnee: [0.6, 1, 0.3],
    leftKnee: [-0.6, 1, 0.3],
  };
};
/** Both hands busy at something about waist high. */
const working =
  (hz: number, near = 0.42) =>
  (t: number): Stand => {
    const reach = hold(t % 12, 3.6, 8.1, 0.52);
    const press = wave(t, hz);
    return {
      ...STANDING,
      hip: [-0.035 + 0.033 * reach, -0.027, 0.927],
      hipYaw: 6,
      hipRoll: 3 - 3 * reach,
      lean: 15 + 2 * press,
      yaw: 7 - 14 * reach,
      head: [-11 + 21 * reach + wave(t, 0.11) * 6, 24 + 3 * press],
      right: [0.084 + press * 0.043, near + wave(t, hz, 0.25) * 0.037, 1.045 + 0.018 * press],
      left: mix([-0.117, near, 1.068], [-0.274, near - 0.03, 1.212], reach),
      rightElbow: [0.82, -0.55, -1],
      leftElbow: [-0.84, -0.39, -1],
      rightFoot: [0.127, -0.137, 0.08],
      leftFoot: [-0.143, 0.084, 0.08],
      aim: [-0.27, 0.79, -0.45],
    };
  };
export const ACTS: Record<Use, Act> = {
  build: { pose: working(1.3), beat: { what: "button", every: 0.9 } },
  fix: { pose: working(0.7, 0.46), beat: { what: "button", every: 1.4 } },
  clean: { pose: working(1.9, 0.36), beat: { what: "button", every: 1.7 }, ends: 14 },
  mix: {
    pose: working(0.8),
    puff: { what: "steam", every: 0.35, at: [0.1, 0.55, 1.25] },
    beat: { what: "pour", every: 2.6 },
    ends: 16,
  },
  record: {
    pose: (t) => {
      const cue = hold(t % 7.8, 1.48, 5.33, 0.77);
      return {
        ...HIPS,
        lean: 3.2 + 2.7 * cue,
        yaw: 6 - 16 * cue,
        head: [-6 + 14 * cue + 6 * wave(t, 0.15), 1 + wave(t, 0.44) * 3],
        left: mix(
          HIPS.left!,
          [-0.217 + 0.045 * wave(t, 0.42), 0.34, 1.266 + 0.061 * wave(t, 0.8)],
          cue,
        ),
        leftElbow: [-0.74, -0.38, -0.94],
      };
    },
  },
  call: {
    pose: (t) => ({
      ...POCKETS,
      right: [0.167, 0.128, 1.581],
      rightElbow: [0.49, 1, -0.91],
      aim: [-0.38, -0.75, 0.49],
      lean: 2.6,
      head: [-7 + wave(t, 0.1) * 8, 1 + Math.max(0, wave(t, 0.31)) * 7],
      yaw: 5 + wave(t, 0.06) * 4,
      roll: 3,
    }),
    fingers: () => [0.91, 0.92, 0.31, 0.19, 0.57, 0.48, 0.39, 0.28],
    ends: 18,
  },
  jack: {
    pose: (t, z) => ({
      ...seated(0, z),
      hip: [0, 0.091, z + 0.109],
      lean: -31,
      yaw: 2,
      roll: -2,
      head: [wave(t, 0.17) * 3, 15],
      right: [0.328, 0.168, z + 0.155],
      left: [-0.335, 0.131, z + 0.17],
      rightElbow: [1, -0.65, -0.36],
      leftElbow: [-1, -0.64, -0.32],
      aim: [0, 1, -0.42],
      rightFoot: [0.11, 0.777, 0.325],
      leftFoot: [-0.1, 0.789, 0.309],
      rightToe: [0.55, 1, 1],
      leftToe: [-0.47, 1, 1],
    }),
    beat: { what: "key", every: 1.7 },
  },
  soak: {
    pose: soaking,
    puff: { what: "steam", every: 0.5, at: [0.1, 0.35, 0.72] },
    beat: { what: "splash", every: 6.5 },
  },
  ride: { pose: astride, fingers: () => [0.28, 0.21, 0.17, 0.2, 0.26, 0.18, 0.16, 0.2] },
  keys: {
    fingers: (t) => {
      const press = (n: number) => 0.83 - 0.23 * Math.max(0, wave(t, n < 4 ? 2 : 1, n * 0.31));
      return [press(0), press(1), press(2), press(3), press(4), press(5), press(6), press(7)];
    },
    pose: (t, z, _seat, size = 1) => ({
      ...seated(0, z),
      hip: [0, 0, z + 0.098],
      lean: 18 + wave(t, 0.5) * 3,
      yaw: wave(t, 0.25) * 6,
      head: [wave(t, 0.25) * 10, 17 + wave(t, 1) * 5],
      right: [
        0.22 + wave(t, 0.4) * 0.12,
        0.352 / size,
        0.737 / size + Math.max(0, wave(t, 2)) * 0.03,
      ],
      left: [
        -0.22 + wave(t, 0.23) * 0.1,
        0.352 / size,
        0.737 / size + Math.max(0, wave(t, 1)) * 0.03,
      ],
      aim: [0.04, 0.99, -0.25],
      rightElbow: [0.6, -0.8, -0.8],
      leftElbow: [-0.6, -0.8, -0.8],
    }),
    away: true,
    puff: { what: "note", every: 0.7, at: [0.2, 0.4, 1.4] },
    beat: { what: "key", every: 0.42 },
  },
  eat: {
    pose: (t) => {
      const up = hold(t % 2.2, 0.55, 2.13, 0.61);
      const arc = 4 * up * (1 - up);
      return {
        ...STANDING,
        hip: [0.036, -0.018, 0.924],
        hipRoll: -4.5,
        hipYaw: -9,
        roll: 2,
        lean: 6 - up * 3,
        yaw: -6,
        head: [5 + wave(t, 0.11) * 9 * (1 - up), 18 - 11 * up],
        left: [-0.156, 0.251, 1.154],
        leftElbow: [-0.75, -0.42, -1],
        right: add(mix([0.023, 0.354, 1.372], [0.116, 0.237, 1.502], up), [
          0.059 * arc,
          0.046 * arc,
          0,
        ]),
        rightElbow: mix([0.95, -0.21, 0.26], [0.79, -0.25, -1], up),
        aim: mix([-0.59, 0.06, -0.83], [-0.5, -0.68, 0.48], up),
      };
    },
    fingers: (t) => [
      0.56 - 0.21 * hold(t % 2.2, 0.53, 1.17, 0.16),
      0.41,
      0.26,
      0.21,
      0.42,
      0.32,
      0.31,
      0.34,
    ],
    prop: "popcorn",
    away: true,
    beat: { what: "page", every: 2.2, first: 0.25 },
    ends: 15,
  },
  fortune: {
    pose: (t) => {
      const reach = 1 - hold(t % 6, 0.76, 6, 0.77);
      return {
        ...POCKETS,
        lean: 5 + 6 * reach,
        head: [8 + wave(t, 0.13) * 6, 6 + 11 * reach],
        right: mix(POCKETS.right!, [0.187, 0.413, 1.052], reach),
        rightElbow: [0.67, -0.51, -1],
        aim: mix(POCKETS.aim!, [0, 0.89, -0.51], reach),
      };
    },
    beat: { what: "button", every: 6 },
    ends: 13,
  },
  feed: {
    pose: (t) => {
      const snap = hold(t % 3, 1.87, 3, 0.37);
      return {
        ...POCKETS,
        lean: 10 - 18 * snap,
        yaw: -4 + 11 * snap,
        head: [4 - 8 * snap, 15 - 13 * snap],
        right: mix([0.075, 0.39, 1.267 + 0.021 * wave(t, 1.5)], [0.21, 0.16, 1.372], snap),
        rightElbow: [0.65, -0.2, -1],
        aim: mix([-0.35, 0.79, -0.49], [-0.62, 0.42, 0.56], snap),
      };
    },
    beat: { what: "stir", every: 3 },
    ends: 9,
  },
  fill: {
    pose: (t) => ({ ...low(t), right: [0.08, 0.42, 0.34 + wave(t, 0.5) * 0.04] }),
    prop: "can",
    beat: { what: "pour", every: 0.9 },
    ends: 3.4,
  },
  tease: {
    pose: (t) => ({ ...low(t), right: [0.1, 0.44, 0.3], head: [wave(t, 0.23) * 18, 25] }),
    beat: { what: "button", every: 4 },
    ends: 15,
  },
  // Down to it if it is on the floor, and leaning over if it is on the couch.
  fuss: {
    pose: (t, z) => {
      const hand: readonly [number, number, number] = [
        0.05 + wave(t, 0.9) * 0.07,
        0.45 + wave(t, 0.9, 0.2) * 0.05,
        z + 0.36 + wave(t, 1.8) * 0.012,
      ];
      if (z < 0.3) return { ...low(t), right: hand };
      return {
        ...STANDING,
        lean: 26 - z * 14,
        head: [0, 29],
        right: hand,
        rightElbow: [0.7, -0.5, -0.8],
        left: [-0.24, 0.2, 0.82],
      };
    },
    ends: 4.2,
  },
  // Give the line a point, open the second hand and let it land.
  talk: {
    pose: (t) => {
      const say = hold(t, 0.69, 4.1, 0.63) + hold(t, 5, 8.06, 0.68);
      const answer = hold(t, 2.23, 5.24, 0.83);
      const emphasis = hold(t, 1.1, 1.93, 0.37) + hold(t, 5.34, 6.38, 0.42);
      return {
        ...POCKETS,
        hip: [-0.046 + 0.052 * answer, -0.011, 0.939],
        hipRoll: 4.5 - 5 * answer,
        lean: 2.3 + 4 * emphasis,
        roll: -2.5 + 3.5 * answer,
        yaw: -8 - 8 * answer + 18 * say,
        head: [9 + 7 * answer - 16 * say + wave(t, 0.31) * 3, 1 + 4 * emphasis + 2 * wave(t, 0.7)],
        left: mix(POCKETS.left!, [-0.253, 0.344, 1.166 + wave(t, 0.61) * 0.022], answer),
        leftElbow: [-0.69, -0.41, -0.88],
        right: mix(
          POCKETS.right!,
          [
            0.11 + 0.094 * emphasis,
            0.328 + 0.061 * emphasis,
            1.162 + 0.163 * emphasis + 0.023 * wave(t, 0.78),
          ],
          say,
        ),
        rightElbow: [0.78, -0.37, -1],
        aim: mix(POCKETS.aim!, [-0.54, 0.72, 0.16 + 0.54 * emphasis], say),
        pocket: answer - 1,
      };
    },
    fingers: (t) => [0.74 + 0.22 * hold(t, 1, 2, 0.35), 0.54, 0.49, 0.39, 0.67, 0.64, 0.62, 0.49],
    ends: 9,
  },
  listen: {
    pose: (t) => {
      const row = rowOf({
        ...HIPS,
        lean: 1.3 + wave(t, 0.09) * 2,
        yaw: 14 + 3 * wave(t, 0.076),
        pocket: 0,
        head: [-12 + wave(t, 0.11) * 6, 1 + Math.max(0, wave(t, 0.33)) * 6],
      });
      foldArms(row, ribCage(row), 0.014);
      return poseOf(row);
    },
    ends: 13,
  },
  sit: { pose: seated, fingers: () => [0.74, 0.68, 0.58, 0.51, 0.72, 0.66, 0.56, 0.47] },
  sleep: {
    pose: lying,
    puff: { what: "zed", every: 1.5, at: [0.05, -0.62, 0.3] },
    beat: { what: "snore", every: 4.4 },
  },
  watch: {
    pose: (t) => ({ ...POCKETS, head: [9 + wave(t, 0.1) * 5, -2], yaw: -9 + 2 * wave(t, 0.1) }),
  },
  read: {
    pose: reading,
    fingers: (t) => [
      0.5 + 0.34 * hold(t % 5.2, 4.47, 5.19, 0.32),
      0.47,
      0.42,
      0.37,
      0.49,
      0.46,
      0.39,
      0.34,
    ],
    prop: "book",
    beat: { what: "page", every: 5.2, first: 4.88 },
  },
  play: {
    pose: playing,
    prop: "guitar",
    away: true,
    fingers: (t) => [
      0.39,
      0.3,
      0.27,
      0.23,
      0.16,
      0.12 + 0.088 * wave(t, 1),
      0.2 + 0.08 * wave(t, 1, 0.3),
      0.31,
    ],
    puff: { what: "note", every: 0.62, at: [-0.1, 0.35, 1.5] },
    beat: { what: "strum", every: 1 },
  },
  cook: {
    pose: (t, _z, _seat, size = 1) => {
      const reach = hold(t, 4.2, 10.3, 0.76);
      const check = wave(t, 0.087);
      return {
        ...STANDING,
        hip: [0.016 + 0.027 * check, -0.009, 0.921],
        hipRoll: -3 * check,
        roll: 2.1 * check,
        yaw: -7 + 5 * check,
        lean: 10 + reach * 5,
        head: [3 + check * 9, 27],
        aim: [-0.26, 0.51, -0.9],
        right: [
          0.118 + wave(t, 0.91) * 0.054,
          0.429 + wave(t, 0.91, 0.25) * 0.051,
          1.141 + 0.738 * (1 / size - 1),
        ],
        left: mix([-0.237, 0.058, 0.931], [-0.213, 0.425, 1.049 + 0.79 * (1 / size - 1)], reach),
        rightElbow: [0.87, -0.31, -0.51],
        leftElbow: [-0.69, -0.61, -0.78],
      };
    },
    fingers: () => [0.22, 0.16, 0.13, 0.13, 0.71, 0.62, 0.53, 0.42],
    prop: "pan",
    puff: { what: "steam", every: 0.16, at: [0.04, 0.6, 1.05] },
    beat: { what: "stir", every: 0.55 },
    ends: 14,
  },
  punch: {
    pose: (t) => ({
      hip: [wave(t, 0.8) * 0.03, -0.03, 0.86 + Math.abs(wave(t, 1.6)) * 0.02],
      hipYaw: -15,
      lean: 12,
      yaw: -27,
      head: [22, -4],
      right: [0.15, 0.259, 1.425],
      aim: [-0.29, 0.16, 0.92],
      left: [-0.105, 0.373, 1.402],
      rightElbow: [0.7, -0.2, -1],
      leftElbow: [-0.6, 0, -1],
      rightFoot: [0.2, -0.24, 0.08],
      leftFoot: [-0.14, 0.2, 0.08],
      rightToe: [0.7, 1, 0],
      leftToe: [-0.05, 1, 0],
    }),
    fingers: () => [0.05, 0.04, 0.02, 0.02, 0.06, 0.04, 0.04, 0.02],
    puff: { what: "sweat", every: 0.9, at: [0, 0.1, 1.65] },
  },
  shower: {
    pose: (t) => {
      const reach = hold(t % 6.6, 1.15, 5.5, 0.83);
      return {
        ...STANDING,
        hip: [0.04 - 0.082 * reach, 0, 0.934],
        hipRoll: -4 + 7 * reach,
        lean: -4 + 5 * reach,
        head: [wave(t, 0.12) * 15, -9 + 21 * reach],
        yaw: 9 * wave(t, 0.116),
        roll: 2.4 - 6 * reach,
        right: [0.173, 0.095 + 0.047 * wave(t, 1.07), 1.739 + 0.044 * wave(t, 0.58)],
        left: mix([-0.202, 0.226, 1.218], [-0.17, 0.092 - 0.054 * wave(t, 0.85), 1.741], reach),
        aim: [-0.62, -0.42, 0.48],
        rightElbow: [1, 0.81, -0.53],
        leftElbow: [-1, 0.53, -0.68],
      };
    },
    fingers: () => [0.83, 0.84, 0.81, 0.71, 0.76, 0.79, 0.72, 0.69],
    puff: { what: "steam", every: 0.13, at: [0, 0.14, 0.84] },
    beat: { what: "splash", every: 0.5 },
    ends: 16,
  },
  look: {
    pose: (t) => {
      const chin = hold(t % 9, 4.01, 8.85, 0.95);
      return {
        ...POCKETS,
        lean: 2 + 3 * chin,
        right: add(mix(POCKETS.right!, [0.046, 0.203, 1.47], chin), [
          0.025 * chin * (1 - chin),
          0.51 * chin * (1 - chin),
          0,
        ]),
        rightElbow: [0.65, 0.11, -1],
        aim: mix(POCKETS.aim!, [-0.42, -0.44, 0.94], chin),
        head: [9 + wave(t, 0.12) * 11, 2 - 6 * chin],
      };
    },
    ends: 13,
  },
  drink: {
    pose: (t, _z, _seat, size = 1) => {
      const up = hold(t % 4.2, 1.14, 3.55, 0.78);
      const arc = 4 * up * (1 - up);
      return {
        ...POCKETS,
        lean: 2.8 - 2.6 * up,
        yaw: -9 + 3 * up,
        head: [6 + wave(t, 0.14) * 4 * (1 - up), 7 - 15 * up + 6 * arc],
        right: add(
          mix(
            [0.222, 0.277, 1.167],
            [
              0.073 + 0.07 * (1 / size - 1),
              0.17 + 0.038 * (1 / size - 1),
              1.544 - 0.032 * (1 / size - 1),
            ],
            up,
          ),
          [0.032 * arc, 0.102 * arc, 0],
        ),
        rightElbow: mix([0.54, -0.6, -1], [0.81, 0.26, -1], up),
        aim: mix([-0.11, 0.94, 0.19], [-0.56, -0.44, 0.63], up),
      };
    },
    fingers: () => [0.17, 0.11, 0.22, 0.33, 0.61, 0.49, 0.38, 0.29],
    prop: "cup",
    away: true,
    beat: { what: "sip", every: 4.2, first: 2.25 },
    ends: 13,
  },
  dance: {
    pose: dance,
    fingers: (t) => [
      0.54 + 0.44 * hold((t * BEAT) % 48, 32, 47, 2.15),
      0.41,
      0.3,
      0.26,
      0.69,
      0.59,
      0.37,
      0.29,
    ],
    puff: { what: "note", every: 0.9, at: [0.3, 0.1, 1.7] },
  },
  water: {
    pose: (t) => ({
      ...POCKETS,
      lean: 14 + wave(t, 0.2) * 3,
      roll: 2,
      yaw: -12,
      head: [4, 28],
      aim: [-0.42, 0.64, -0.56],
      right: [0.126 + wave(t, 0.27) * 0.047, 0.399, 1.165 + wave(t, 0.4) * 0.026],
      rightElbow: [0.72, -0.46, -1],
    }),
    prop: "can",
    fingers: () => [0.26, 0.17, 0.12, 0.14, 0.63, 0.47, 0.41, 0.36],
    puff: { what: "drops", every: 0.05, at: [0.08, 0.68, 1.02] },
    beat: { what: "pour", every: 0.8 },
    ends: 6,
  },
  game: {
    pose: (t) => ({
      ...STANDING,
      hip: [0.02 + wave(t, 0.31) * 0.03, -0.02, 0.92],
      lean: 13 + wave(t, 0.23) * 4,
      yaw: wave(t, 0.4) * 7,
      roll: wave(t, 0.31) * 5,
      head: [0, 3],
      aim: [-0.11, 0.94, -0.48],
      right: [0.17 + wave(t, 5.3) * 0.012, 0.42, 1.07 + Math.max(0, wave(t, 5.3)) * 0.02],
      left: [-0.17 + wave(t, 1.7) * 0.035, 0.42 + wave(t, 1.1) * 0.03, 1.09],
      rightElbow: [0.55, -0.6, -1],
      leftElbow: [-0.55, -0.6, -1],
    }),
    fingers: (t) => [0.81 - 0.21 * wave(t, 5.3), 0.77, 0.62, 0.47, 0.33, 0.25, 0.22, 0.16],
    beat: { what: "button", every: 0.42 },
  },
  wash: {
    pose: (t) => ({
      ...STANDING,
      lean: 15,
      head: [0, 27],
      aim: [-0.68, 0.61, -0.57],
      right: [0.065 + 0.019 * wave(t, 1.6), 0.403 + 0.022 * wave(t, 1.6), 1.035],
      left: [-0.069, 0.408 - 0.012 * wave(t, 1.6), 1.003],
      rightElbow: [1, -0.4, -0.4],
      leftElbow: [-1, -0.4, -0.4],
    }),
    puff: { what: "drops", every: 0.05, at: [0, 0.52, 1.05] },
    beat: { what: "splash", every: 0.7 },
    ends: 8,
  },
};
