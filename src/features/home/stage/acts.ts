/** What somebody does with themselves at home, as poses for as long as they do it. Metres and
 * degrees, for somebody 1.8 m tall facing along y with x to their right (`people/skeleton.ts`);
 * `z` is how high off the floor whatever they are on is, and `t` is seconds. */
import type { Use } from "@/engine/homeRoom";
import { ease, hold } from "@/features/skirmish/figures/acting";
import { mix, type V } from "@/features/play/people/frames";
import { mixRows, poseOf, rowOf, type Stand } from "@/features/skirmish/figures/pose";

export type PropId = "guitar" | "book" | "cup" | "can" | "pan" | "blanket" | "popcorn";
export type Puff = "steam" | "water" | "drops" | "zed" | "note" | "sweat";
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
  beat?: { what: Parameters<Heard>[0]; every: number };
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
/** Hands in their pockets, and their weight on one leg. */
const POCKETS: Stand = {
  ...STANDING,
  hip: [0.045, 0, 0.94],
  lean: -2,
  yaw: 5,
  roll: -2.5,
  right: [0.215, 0.075, 0.955],
  left: [-0.17, 0.085, 0.955],
  rightElbow: [0.75, -1, 0],
  leftElbow: [-0.75, -1, 0],
  aim: [-0.25, 0.3, -1],
};
const HIPS: Stand = {
  ...STANDING,
  hip: [-0.03, 0, 0.94],
  roll: -2,
  yaw: -5,
  right: [0.17, 0.02, 1.0],
  rightElbow: [1, -0.5, 0],
};
/** A hand over the projector, weight on the back foot. */
export const PROJECT: Stand = {
  ...HIPS,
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
  hip: [0, -0.06, 0.42],
  lean: 22,
  yaw: -4,
  head: [wave(t, 0.09) * 8, -14],
  right: [0.08, 0.45, 0.4],
  left: [-0.17, 0.26, 0.5],
  rightElbow: [0.8, -0.4, -0.5],
  leftElbow: [-0.9, -0.3, -0.2],
  rightFoot: [0.13, -0.3, 0.1],
  leftFoot: [-0.14, 0.2, 0.08],
  rightKnee: [0.25, 1, -0.2],
  leftKnee: [-0.3, 1, 0.4],
  rightToe: [0.15, 1, -0.5],
  leftToe: [-0.2, 1, 0],
});
/** Match the change in height to the trip to the seat or bed. The
 * torso gets ahead of the hips, then straightens as they come up.
 * The feet travel with the furniture pose, including a crossed ankle. */
export function settling(pose: Stand, fraction: number) {
  const t = ease(fraction);
  const target = poseOf(mixRows(rowOf(STANDING), rowOf(pose), t));
  target.lean = (target.lean ?? 0) + 12 * 4 * t * (1 - t);
  return { ...target, loose: true };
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
const lying = (t: number, z: number): Stand => {
  const breath = wave(t, 0.2) * 0.012;
  return {
    hip: [0, -0.04, z + 0.115],
    lean: -86,
    yaw: 0,
    head: [22, 8],
    // An arm across the eyes, against the light.
    right: [-0.13, -0.73, z + 0.36 + breath],
    left: [-0.33, -0.78, z + 0.12],
    rightElbow: [1, 0.35, 0.5],
    leftElbow: [-1, 0, 0],
    rightFoot: [0.14, 0.8, z + 0.09],
    leftFoot: [-0.12, 0.72, z + 0.1],
    rightToe: [1, 0.35, 0.35],
    leftToe: [-1, 0.35, 0.35],
    rightKnee: [0.4, 0, 1],
    leftKnee: [-0.7, 0, 1],
  };
};
const reading = (t: number): Stand => ({
  ...STANDING,
  hip: [0.02, 0, 0.945],
  lean: 2,
  yaw: 0,
  head: [wave(t, 0.19) * 7, -20],
  right: [0.13, 0.32, 1.12],
  left: [-0.13, 0.32, 1.12],
  rightElbow: [0.8, -0.3, -1],
  leftElbow: [-0.8, -0.3, -1],
});
const DANCES: readonly ((b: number) => Stand)[] = [
  // Hands up.
  (b) => ({
    hip: [wave(b, 0.5) * 0.07, 0, 0.9 - Math.abs(wave(b, 0.5)) * 0.05],
    roll: wave(b, 0.5) * 7,
    yaw: wave(b, 0.25) * 16,
    head: [0, 6 - Math.abs(wave(b, 0.5)) * 14],
    right: [0.3 + wave(b, 0.5) * 0.08, 0.16, 1.78 + wave(b, 1) * 0.07],
    left: [-0.3 + wave(b, 0.5) * 0.08, 0.16, 1.78 - wave(b, 1) * 0.07],
    rightElbow: [1, 0.2, -0.4],
    leftElbow: [-1, 0.2, -0.4],
  }),
  // Side to side.
  (b) => ({
    hip: [wave(b, 0.25) * 0.12, 0, 0.88 - Math.abs(wave(b, 0.5)) * 0.04],
    roll: wave(b, 0.25) * -9,
    yaw: wave(b, 0.25) * 26,
    head: [wave(b, 0.25) * -20, -4 + wave(b, 1) * 7],
    right: [0.3, 0.28 + wave(b, 0.5) * 0.12, 1.16 + wave(b, 0.5) * 0.1],
    left: [-0.3, 0.28 - wave(b, 0.5) * 0.12, 1.16 - wave(b, 0.5) * 0.1],
    rightElbow: [0.6, -0.8, -1],
    leftElbow: [-0.6, -0.8, -1],
  }),
  // All shoulders, and one arm for the crowd.
  (b) => ({
    hip: [0.03, -0.02 + wave(b, 1) * 0.02, 0.86 + wave(b, 1) * 0.025],
    lean: 8 + wave(b, 1) * 9,
    roll: 3,
    yaw: -14 + wave(b, 0.5) * 8,
    head: [0, -8 + wave(b, 1, 0.1) * 18],
    right: [0.24, 0.3, 1.62 + wave(b, 1) * 0.13],
    left: [-0.28, 0.06, 0.98],
    rightElbow: [1, 0, -0.6],
    leftElbow: [-1, -0.7, 0],
  }),
];
/** Beats a second of whatever is on the radio. */
export const BEAT = 2;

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
  (t: number): Stand => ({
    ...STANDING,
    lean: 12,
    head: [wave(t, 0.11) * 12, -17],
    right: [0.13 + wave(t, hz) * 0.05, near + wave(t, hz, 0.25) * 0.04, 1.08],
    left: turns(t, 4, 3) === 1 ? [-0.3, near - 0.02, 1.22] : [-0.14, near, 1.07],
    rightElbow: [0.7, -0.6, -0.9],
    leftElbow: [-0.7, -0.6, -0.9],
  });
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
    pose: (t) => ({
      ...HIPS,
      head: [wave(t, 0.13) * 9, 3 + wave(t, 0.4) * 3],
      left: turns(t, 2.6, 3) === 1 ? [-0.34, 0.3, 1.2 + wave(t, 0.8) * 0.05] : [-0.16, 0.26, 1.12],
      leftElbow: [-0.8, -0.4, -0.8],
      yaw: wave(t, 0.1) * 7,
    }),
  },
  call: {
    pose: (t) => ({
      ...POCKETS,
      right: [0.14, 0.1, 1.6],
      rightElbow: [0.9, 0.1, -1],
      head: [-6 + wave(t, 0.1) * 12, -2],
      yaw: 8 + wave(t, 0.06) * 10,
    }),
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
      const up = t % 2.2 > 1.1 && t % 2.2 < 1.7;
      return {
        ...HIPS,
        left: [-0.05, 0.3, 1.1],
        leftElbow: [-0.6, -0.5, -1],
        right: up ? [0.05, 0.19, 1.56] : [0.02, 0.3, 1.26],
        rightElbow: [0.7, -0.2, -1],
        head: [wave(t, 0.1) * 12, up ? 6 : -10],
      };
    },
    prop: "popcorn",
    away: true,
    beat: { what: "page", every: 2.2 },
    ends: 15,
  },
  fortune: {
    pose: (t) => ({
      ...POCKETS,
      lean: 9,
      head: [wave(t, 0.13) * 8, 2],
      ...(t % 6 < 1.4 ? { right: [0.2, 0.4, 1.05], rightElbow: [0.6, -0.5, -1] } : {}),
    }),
    beat: { what: "button", every: 6 },
    ends: 13,
  },
  feed: {
    pose: (t) => {
      const snap = t % 3 > 2.1;
      return {
        ...STANDING,
        lean: snap ? -9 : 9,
        head: [0, snap ? 4 : -8],
        right: snap ? [0.22, 0.12, 1.36] : [0.06, 0.38, 1.28 + wave(t, 1.5) * 0.02],
        rightElbow: [0.7, -0.5, -1],
        left: [-0.28, 0.1, 0.95],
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
    pose: (t) => ({ ...low(t), right: [0.1, 0.44, 0.3], head: [wave(t, 0.23) * 24, -12] }),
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
        head: [0, -24],
        right: hand,
        rightElbow: [0.7, -0.5, -0.8],
        left: [-0.24, 0.2, 0.82],
      };
    },
    ends: 4.2,
  },
  // Hands going, and a nod for the end of it.
  talk: {
    pose: (t) => {
      const big = turns(t, 1.9, 3);
      return {
        ...(big === 2 ? HIPS : STANDING),
        lean: 2 + wave(t, 0.4) * 2,
        yaw: wave(t, 0.23) * 6,
        head: [wave(t, 0.31) * 7, 2 + wave(t, 0.8) * 4],
        left:
          big === 1
            ? [-0.3 + wave(t, 0.9) * 0.05, 0.34, 1.16 + wave(t, 1.1) * 0.05]
            : [-0.2, 0.22, 1.04],
        leftElbow: [-0.8, -0.6, -0.7],
        right: [0.27 + wave(t, 0.8, 0.2) * 0.06, 0.33, 1.14 + wave(t, 1.2) * 0.06],
        rightElbow: [0.8, -0.6, -0.7],
      };
    },
    ends: 9,
  },
  // Arms folded, and somebody else's turn.
  listen: {
    pose: (t) => ({
      ...HIPS,
      lean: -1 + wave(t, 0.09) * 2,
      right: [-0.15, 0.225, 1.19],
      left: [0.13, 0.255, 1.15],
      rightElbow: [0.8, -0.2, -0.8],
      leftElbow: [-0.8, -0.2, -0.8],
      head: [wave(t, 0.11) * 9, 1 + Math.max(0, wave(t, 0.33)) * 7],
    }),
    ends: 13,
  },
  sit: { pose: seated, fingers: () => [0.74, 0.68, 0.58, 0.51, 0.72, 0.66, 0.56, 0.47] },
  sleep: {
    pose: lying,
    prop: "blanket",
    puff: { what: "zed", every: 1.5, at: [0.05, -0.62, 0.3] },
    beat: { what: "snore", every: 4.4 },
  },
  watch: {
    pose: (t) => ({ ...POCKETS, head: [wave(t, 0.1) * 5, 2] }),
  },
  read: { pose: reading, prop: "book", beat: { what: "page", every: 5.2 } },
  play: {
    pose: (t) => ({
      ...STANDING,
      hip: [0.03 + wave(t, 1) * 0.02, -0.02, 0.9 + wave(t, 2) * 0.012],
      lean: 6 + wave(t, 1) * 5,
      yaw: -10,
      head: [-14, -10 + wave(t, 2, 0.1) * 13],
      right: [0.14, 0.31, 1.0 + wave(t, 2) * 0.07],
      left: [-0.36 + (turns(t, 1, 3) - 1) * 0.045, 0.27, 1.25 - (turns(t, 1, 3) - 1) * 0.02],
      rightElbow: [1, -0.6, 0.1],
      leftElbow: [-0.8, 0, -1],
      rightFoot: [0.22, -0.12, 0.08],
      leftFoot: [-0.2, 0.16, 0.08],
      rightToe: [0.7, 1, 0],
    }),
    prop: "guitar",
    away: true,
    puff: { what: "note", every: 0.62, at: [-0.1, 0.35, 1.5] },
    beat: { what: "strum", every: 1 },
  },
  cook: {
    pose: (t) => ({
      ...STANDING,
      lean: 7,
      head: [wave(t, 0.09) * 14, -16],
      right: [0.1 + wave(t, 0.9) * 0.06, 0.44 + wave(t, 0.9, 0.25) * 0.05, 1.13],
      left: turns(t, 5, 3) === 1 ? [-0.22, 0.42, 1.02] : [-0.26, 0.06, 0.9],
      rightElbow: [0.6, -0.5, -1],
    }),
    prop: "pan",
    puff: { what: "steam", every: 0.16, at: [0.04, 0.6, 1.05] },
    beat: { what: "stir", every: 0.55 },
    ends: 14,
  },
  punch: {
    pose: (t) => ({
      hip: [wave(t, 0.8) * 0.03, -0.03, 0.86 + Math.abs(wave(t, 1.6)) * 0.02],
      lean: 11,
      yaw: -26,
      head: [22, -4],
      right: [0.13, 0.22, 1.42],
      left: [-0.1, 0.4, 1.4],
      rightElbow: [0.7, -0.2, -1],
      leftElbow: [-0.6, 0, -1],
      rightFoot: [0.2, -0.24, 0.08],
      leftFoot: [-0.14, 0.2, 0.08],
      rightToe: [0.7, 1, 0],
      leftToe: [-0.05, 1, 0],
    }),
    puff: { what: "sweat", every: 0.9, at: [0, 0.1, 1.65] },
  },
  shower: {
    pose: (t) => ({
      ...STANDING,
      lean: -4,
      head: [wave(t, 0.12) * 20, 14],
      yaw: wave(t, 0.11) * 14,
      right: [0.12, 0.05 + wave(t, 1.3) * 0.04, 1.77],
      left: [-0.12, 0.05 - wave(t, 1.3) * 0.04, 1.77],
      rightElbow: [1, 0.6, 0],
      leftElbow: [-1, 0.6, 0],
    }),
    puff: { what: "water", every: 0.03, at: [0, 0, 2.05] },
    beat: { what: "splash", every: 0.5 },
    ends: 16,
  },
  look: {
    pose: (t) =>
      turns(t, 4.5, 2)
        ? {
            ...STANDING,
            lean: 4,
            right: [0.09, 0.14, 1.52],
            rightElbow: [0.6, 0, -1],
            head: [8, 2],
          }
        : { ...POCKETS, head: [wave(t, 0.12) * 10, 4] },
    ends: 13,
  },
  drink: {
    pose: (t) => {
      const up = t % 4.2 > 1.7 && t % 4.2 < 3.1;
      return {
        ...HIPS,
        right: up ? [0.06, 0.2, 1.55] : [0.2, 0.33, 1.14],
        rightElbow: up ? [0.6, 0, -1] : [0.5, -0.5, -1],
        left: [-0.26, 0.07, 0.88],
        lean: up ? -6 : 0,
        head: [0, up ? 17 : 0],
      };
    },
    prop: "cup",
    away: true,
    beat: { what: "sip", every: 4.2 },
    ends: 13,
  },
  dance: {
    pose: (t) => {
      const b = t * BEAT;
      const step = turns(b, 2, 2);
      return {
        ...STANDING,
        ...DANCES[turns(b, 16, DANCES.length)]!(b),
        rightFoot: [step ? 0.24 : 0.15, 0.02, 0.08],
        leftFoot: [step ? -0.14 : -0.25, 0.04, 0.08],
      };
    },
    puff: { what: "note", every: 0.9, at: [0.3, 0.1, 1.7] },
  },
  water: {
    pose: (t) => ({
      ...STANDING,
      lean: 12,
      head: [0, -18],
      right: [0.12, 0.4, 1.12 + wave(t, 0.4) * 0.03],
      rightElbow: [0.6, -0.5, -1],
    }),
    prop: "can",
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
      head: [0, -5],
      right: [0.17 + wave(t, 5.3) * 0.012, 0.42, 1.07 + Math.max(0, wave(t, 5.3)) * 0.02],
      left: [-0.17 + wave(t, 1.7) * 0.035, 0.42 + wave(t, 1.1) * 0.03, 1.09],
      rightElbow: [0.55, -0.6, -1],
      leftElbow: [-0.55, -0.6, -1],
    }),
    beat: { what: "button", every: 0.42 },
  },
  wash: {
    pose: (t) => ({
      ...STANDING,
      lean: 15,
      head: [0, -18],
      right: [0.06 + wave(t, 1.6) * 0.04, 0.45, 0.97],
      left: [-0.06 - wave(t, 1.6) * 0.04, 0.45, 0.97],
      rightElbow: [1, -0.4, -0.4],
      leftElbow: [-1, -0.4, -0.4],
    }),
    puff: { what: "drops", every: 0.05, at: [0, 0.52, 1.05] },
    beat: { what: "splash", every: 0.7 },
    ends: 8,
  },
};
