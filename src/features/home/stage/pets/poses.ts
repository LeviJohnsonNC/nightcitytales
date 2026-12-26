/** How the two of them hold themselves, and how they walk. The numbers are a cat's; a dog is
 * the same but longer in the leg (`forDog`). */
import type { Foot, PetPose } from "./rig";

export const STAND: PetPose = {
  y: 0.13,
  z: 0.238,
  tip: 0,
  lean: 0,
  yaw: 0,
  arch: 0,
  bend: 0,
  neck: 0,
  neckYaw: 0,
  head: 0,
  headYaw: 0,
  headRoll: 0,
  tail: 18,
  tailCurl: 60,
  tailYaw: 0,
  tailBend: 0,
  ears: 0,
  lids: 1,
  jaw: 0,
  fl: [-0.041, -0.138, 0.012, 47],
  fr: [0.041, -0.138, 0.012, 47],
  hl: [-0.043, 0.136, 0.012, 62],
  hr: [0.043, 0.136, 0.012, 62],
};
const like = (p: Partial<PetPose>, from: PetPose = STAND): PetPose => ({ ...from, ...p });

export const SIT = like({
  y: 0.075,
  z: 0.083,
  tip: 47,
  arch: 14,
  neck: -2,
  head: -30,
  tail: -52,
  tailCurl: -8,
  tailYaw: 30,
  tailBend: 200,
  fl: [-0.026, -0.112, 0.012, 60],
  fr: [0.026, -0.112, 0.012, 60],
  hl: [-0.058, -0.02, 0.012, 6],
  hr: [0.058, -0.02, 0.012, 6],
});
/** Feet away under it, like a loaf. */
export const LOAF = like({
  y: 0.12,
  z: 0.083,
  tip: 6,
  arch: 10,
  neck: -4,
  head: -8,
  tail: -34,
  tailCurl: 10,
  tailYaw: 34,
  tailBend: 175,
  fl: [-0.032, -0.128, 0.012, 170],
  fr: [0.032, -0.128, 0.012, 170],
  hl: [-0.056, 0.055, 0.012, 5],
  hr: [0.056, 0.055, 0.012, 5],
});
/** Lying, front feet out ahead. */
export const LIE = like(
  {
    fl: [-0.034, -0.232, 0.012, 4],
    fr: [0.034, -0.232, 0.012, 4],
  },
  LOAF,
);
/** Round, nose under its tail. */
export const CURL = like({
  y: 0.075,
  z: 0.062,
  tip: 0,
  lean: 12,
  yaw: -52,
  arch: 16,
  bend: 128,
  neck: -34,
  neckYaw: 42,
  head: -20,
  headYaw: 22,
  headRoll: 26,
  tail: -12,
  tailCurl: 4,
  tailYaw: -48,
  tailBend: -190,
  ears: 8,
  lids: 0,
  fl: [0.03, -0.072, 0.014, 10],
  fr: [0.052, -0.045, 0.014, 10],
  hl: [0.07, 0.035, 0.014, 8],
  hr: [0.078, 0.015, 0.014, 8],
});
/** On its side, all of it at once. */
export const FLOP = like({
  z: 0.06,
  lean: 78,
  arch: -8,
  neck: -8,
  neckYaw: 6,
  head: 0,
  headRoll: -30,
  tail: -4,
  tailCurl: 0,
  tailYaw: 10,
  tailBend: 60,
  lids: 0.2,
  fl: [0.13, -0.2, 0.06, 20],
  fr: [0.15, -0.16, 0.016, 20],
  hl: [0.13, 0.2, 0.05, 30],
  hr: [0.15, 0.16, 0.016, 30],
});
/** Rump up, front down, and all its toes. */
export const STRETCH = like({
  y: 0.12,
  z: 0.24,
  tip: -20,
  arch: -46,
  neck: 38,
  head: 14,
  tail: 70,
  tailCurl: 30,
  lids: 0.1,
  jaw: 26,
  ears: 24,
  fl: [-0.05, -0.27, 0.012, 14],
  fr: [0.05, -0.27, 0.012, 14],
  hl: [-0.046, 0.15, 0.012, 66],
  hr: [0.046, 0.15, 0.012, 66],
});
/** Low, and looking at something. */
export const STALK = like({
  y: 0.13,
  z: 0.15,
  tip: -7,
  arch: 2,
  neck: -20,
  head: 16,
  tail: -14,
  tailCurl: 20,
  ears: -6,
  lids: 1.15,
  fl: [-0.045, -0.165, 0.012, 30],
  fr: [0.045, -0.15, 0.012, 30],
  hl: [-0.055, 0.1, 0.012, 24],
  hr: [0.055, 0.1, 0.012, 24],
});
export const EAT = like({
  y: 0.12,
  z: 0.16,
  tip: -16,
  arch: 6,
  neck: -34,
  head: -26,
  tail: -10,
  tailCurl: 24,
  tailYaw: 10,
  tailBend: 60,
  lids: 0.6,
  fl: [-0.045, -0.13, 0.012, 50],
  fr: [0.045, -0.13, 0.012, 50],
  hl: [-0.055, 0.075, 0.012, 12],
  hr: [0.055, 0.075, 0.012, 12],
});
/** Up on its back feet, against something tall. */
export const REAR = like({
  y: 0.08,
  z: 0.17,
  tip: 62,
  arch: -8,
  neck: -8,
  head: -26,
  tail: -44,
  tailCurl: 20,
  ears: 14,
  lids: 0.7,
  fl: [-0.036, -0.17, 0.4, -60],
  fr: [0.036, -0.17, 0.36, -60],
  hl: [-0.05, 0.05, 0.012, 34],
  hr: [0.05, 0.05, 0.012, 34],
});
/** Off the ground. */
export const LEAP = like({
  z: 0.25,
  tip: 14,
  arch: -20,
  neck: 10,
  head: -10,
  tail: 6,
  tailCurl: 6,
  ears: 18,
  fl: [-0.04, -0.26, 0.17, 60],
  fr: [0.04, -0.25, 0.15, 60],
  hl: [-0.045, 0.28, 0.06, 130],
  hr: [0.045, 0.27, 0.05, 130],
});
/** Sat, with a paw up to its mouth. */
export const WASH = like(
  { neck: -24, head: -44, headYaw: 14, lids: 0.15, jaw: 10, fr: [0.012, -0.15, 0.195, 200] },
  SIT,
);
/** Tail up, glad of it: rubbed along somebody's leg. */
export const GLAD: Partial<PetPose> = { tail: 82, tailCurl: 26, head: 8, lids: 0.35 };

/** One stride of a walk. `p` goes round once for each foot's step, and `pace` is metres. */
export const STEP = { walk: 0.2, trot: 0.27, run: 0.42 };
export type Gait = keyof typeof STEP;
const WHEN: Record<Gait, readonly [number, number, number, number]> = {
  // Back left, front left, back right, front right: a cat's own order.
  walk: [0.25, 0.75, 0, 0.5],
  trot: [0, 0.5, 0.5, 0],
  run: [0.05, 0.15, 0.55, 0.62],
};
const DOWN: Record<Gait, number> = { walk: 0.62, trot: 0.5, run: 0.36 };
/** How far it goes in one round. */
export const roundOf = (gait: Gait, size = 1) => (STEP[gait] / DOWN[gait]) * size;
export function going(gait: Gait, p: number, from: PetPose = STAND): PetPose {
  const [long, down] = [STEP[gait], DOWN[gait]];
  const lift = { walk: 0.032, trot: 0.045, run: 0.07 }[gait];
  const foot = (home: Foot, when: number, front: boolean): Foot => {
    const t = (((p + when) % 1) + 1) % 1;
    if (t < down) {
      const k = t / down;
      // Rolling up onto its toes as it leaves it behind.
      const heel = home[3] + (front ? 30 : 22) * Math.max(0, k - 0.6) * 2.5;
      return [home[0] * 0.8, home[1] + (k - 0.5) * long, home[2], heel];
    }
    const k = (t - down) / (1 - down);
    const e = k * k * (3 - 2 * k);
    const up = Math.sin(Math.PI * Math.min(1, k * 1.08));
    return [
      home[0] * 0.8,
      home[1] + (0.5 - e) * long,
      home[2] + up * lift,
      home[3] + (front ? 70 : 34) * Math.sin(Math.PI * k) + (front ? 30 : 22) * (1 - e),
    ];
  };
  const a = p * Math.PI * 2;
  const big = gait === "run";
  const w = WHEN[gait];
  return {
    ...from,
    z: from.z + (big ? Math.sin(a) * 0.022 : Math.cos(a * 2) * 0.004) - (big ? 0.012 : 0.004),
    tip: from.tip + (big ? Math.cos(a) * 9 : Math.sin(a * 2) * 1),
    arch: from.arch + (big ? 4 + Math.sin(a + 0.6) * 26 : 0),
    yaw: big ? 0 : Math.sin(a) * 3.5,
    bend: big ? 0 : -Math.sin(a) * 7,
    lean: big ? 0 : Math.cos(a) * 2.5,
    neck: from.neck - (big ? Math.cos(a) * 6 : 2),
    head: from.head - (big ? 4 : 0) + Math.sin(a * 2) * 1.2,
    headYaw: from.headYaw + (big ? 0 : Math.sin(a) * 3.5),
    tailYaw: from.tailYaw + Math.sin(a) * (big ? 2 : 6),
    tailBend: from.tailBend + Math.sin(a - 0.9) * (big ? 6 : 16),
    fl: foot(from.fl, w[0], true),
    fr: foot(from.fr, w[1], true),
    hl: foot(from.hl, w[2], false),
    hr: foot(from.hr, w[3], false),
  };
}
