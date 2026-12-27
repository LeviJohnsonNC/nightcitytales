/** What somebody does with themselves at home, as poses for as long as they do it. Metres and
 * degrees, for somebody 1.8 m tall facing along y with x to their right (`people/skeleton.ts`);
 * `z` is how high off the floor whatever they are on is, and `t` is seconds. */
import type { Use } from "@/engine/homeRoom";
import type { Stand } from "@/features/skirmish/figures/pose";

export type PropId = "guitar" | "book" | "cup" | "can" | "pan" | "blanket" | "popcorn";
export type Puff = "steam" | "water" | "drops" | "zed" | "note" | "sweat";
/** Something heard as it happens: which, and how hard. */
export type Heard = (
  what:
    "strum" | "punch" | "stir" | "pour" | "sip" | "page" | "snore" | "button" | "splash" | "key",
  hard: number,
) => void;
export type Act = {
  pose: (t: number, z: number) => Stand;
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
/** On something `z` high: low things put their knees up, high ones leave their feet off the floor. */
const seated = (t: number, z: number): Stand => {
  const way = turns(t, 9, 3);
  const deep = z < 0.36,
    tall = z > 0.6;
  const hip = z + 0.095;
  const foot = tall ? 0.3 : 0.08;
  const out = tall ? 0.26 : deep ? 0.5 : 0.44;
  const base: Stand = {
    hip: [0, -0.02, hip],
    lean: deep ? -24 : tall ? 6 : -13,
    yaw: wave(t, 0.07) * 4,
    head: [wave(t, 0.06) * 16, deep ? 8 : 4],
    right: [0.2, 0.3, hip + 0.14],
    left: [-0.2, 0.3, hip + 0.14],
    rightElbow: [0.9, -0.5, -0.3],
    leftElbow: [-0.9, -0.5, -0.3],
    rightFoot: [0.14, out, foot],
    leftFoot: [-0.14, out + 0.03, foot],
    rightToe: [0.25, 1, 0],
    leftToe: [-0.25, 1, 0],
    rightKnee: [0.2, 0.6, 1],
    leftKnee: [-0.2, 0.6, 1],
  };
  if (way === 1 && !tall)
    // An arm along the back of it.
    return {
      ...base,
      left: [-0.5, -0.12, hip + 0.52],
      leftElbow: [-0.6, -0.3, -1],
      yaw: -8,
      lean: -16,
    };
  if (way === 2 && !tall && !deep)
    // One foot up on the other knee.
    return {
      ...base,
      rightFoot: [-0.05, 0.36, hip + 0.12],
      rightKnee: [1, 0.5, 0.35],
      rightToe: [-0.7, 0.8, 0.2],
      lean: -18,
    };
  return base;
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
const soaking = (t: number, z: number): Stand => {
  const breath = wave(t, 0.16) * 0.012;
  const wash = turns(t, 7, 3) === 2;
  return {
    hip: [0, 0.02, z + 0.11],
    lean: -44,
    yaw: 0,
    head: [wave(t, 0.05) * 14, 20 + breath * 100],
    right: wash ? [0.02, 0.3 + wave(t, 0.7) * 0.05, z + 0.52] : [0.36, -0.12, z + 0.62],
    left: [-0.36, -0.12, z + 0.62],
    rightElbow: wash ? [1, 0, 0] : [1, -0.4, 0.2],
    leftElbow: [-1, -0.4, 0.2],
    rightFoot: [0.1, 0.62, z + 0.1],
    leftFoot: [-0.1, 0.6, z + 0.12],
    rightToe: [0.3, 0.4, 1],
    leftToe: [-0.3, 0.4, 1],
    rightKnee: [0.3, 0.2, 1],
    leftKnee: [-0.3, 0.2, 1],
  };
};
/** Astride it: sat up with a hand on the pole, or down over the bars. */
const astride = (t: number, z: number): Stand => {
  const bike = z < 0.9;
  const hip = z + 0.09;
  const bob = bike ? wave(t, 7) * 0.003 : wave(t, 0.55) * 0.035;
  return {
    hip: [0, 0, hip + bob],
    lean: bike ? 24 + wave(t, 0.2) * 5 : 1 + wave(t, 0.55) * 4,
    roll: bike ? wave(t, 0.17) * 7 : 0,
    yaw: 0,
    head: [bike ? wave(t, 0.11) * 10 : wave(t, 0.08) * 26, bike ? 14 : 5],
    right: bike ? [0.27, 0.56, 1.03] : [0.05, 0.3, hip + 0.5],
    left: bike
      ? [-0.27, 0.56, 1.03]
      : turns(t, 6, 3) === 1
        ? [-0.42, 0.1, hip + 0.82 + wave(t, 1.4) * 0.06]
        : [-0.04, 0.3, hip + 0.32],
    rightElbow: [0.8, -0.4, -0.6],
    leftElbow: [-0.8, -0.4, -0.6],
    rightFoot: [0.24, bike ? 0 : 0.14, z - 0.52],
    leftFoot: [-0.24, bike ? 0 : 0.14, z - 0.52],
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
      lean: -30,
      head: [wave(t, 0.7) * 2, 14],
      right: [0.3, 0.2, z + 0.27],
      left: [-0.3, 0.2, z + 0.27],
      rightFoot: [0.13, 0.62, 0.2],
      leftFoot: [-0.13, 0.62, 0.2],
    }),
    beat: { what: "key", every: 1.7 },
  },
  soak: {
    pose: soaking,
    puff: { what: "steam", every: 0.5, at: [0.1, 0.35, 0.72] },
    beat: { what: "splash", every: 6.5 },
  },
  ride: { pose: astride },
  keys: {
    pose: (t, z) => ({
      ...seated(0, z),
      lean: 5 + wave(t, 0.5) * 3,
      yaw: wave(t, 0.25) * 6,
      head: [wave(t, 0.25) * 10, -8 + wave(t, 1) * 5],
      right: [0.22 + wave(t, 0.4) * 0.12, 0.43, 0.82 + Math.max(0, wave(t, 2)) * 0.03],
      left: [-0.22 + wave(t, 0.23) * 0.1, 0.43, 0.82 + Math.max(0, wave(t, 1)) * 0.03],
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
  sit: { pose: seated },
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
