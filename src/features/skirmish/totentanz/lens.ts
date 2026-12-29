import { add, cross, dot, len, mix, mul, sub, unit, type V } from "@/features/play/people/frames";
import type { Tableau } from "./actors";
import { beat, ease, type Moment } from "./score";

/** All lenses stay on the crowd's side of the two leads. The frame shifts
 * on its gate for portrait screens, keeping faces above the live choices. */
export const near = 0.046,
  far = 30;
type Lens = {
  eye: V;
  target: V;
  height: number;
  wide?: boolean;
  x?: number;
  y?: number;
  focus?: V;
  aperture?: number;
  roll?: number;
  key?: V;
};
const head = (p: V, mark: V) => mix(mark, p, 0.39);

function block({ you, krail, pin }: Tableau, m: Moment, n: number): Lens {
  const { clip, t, clock, alone, first } = m;
  const her = head(you.eye, [-0.511, 0.02, 1.637]);
  const his = head(krail.eye, [0.292, -0.04, 1.68]);
  const hero = (r: number, push = 0): Lens => ({
    eye: [0.962 - 0.225 * r - 0.11 * push, -0.663 + 0.102 * r - 0.024 * push, 1.629 + 0.026 * r],
    target: her,
    height: 0.58 - 0.151 * r - 0.042 * push + 0.328 * n,
    x: 0.364 + 0.128 * n,
    y: 0.398 - 0.103 * n,
    key: [0.87, -0.51, 0.52],
    roll: -0.018 + 0.03 * r,
  });
  const heavy = (r: number, hard = 0): Lens => ({
    eye: [-1.112 + 0.163 * r + 0.09 * hard, -0.532 + 0.119 * r, 1.63 + 0.056 * r],
    target: his,
    height: 0.552 - 0.126 * r - 0.056 * hard + 0.334 * n,
    x: 0.61 - 0.106 * n,
    y: 0.376 - 0.069 * n,
    key: [-0.91, -0.48, 0.58],
    roll: 0.016 - 0.044 * r,
  });
  const lookout = (r: number): Lens => ({
    eye: [0.128 + 0.114 * r, -0.552 + 0.102 * r, 1.52 + 0.123 * r],
    target: head(pin.eye, [1.056, -0.674, 1.681]),
    height: 0.594 + 0.018 * r + 0.37 * n,
    x: 0.63 - 0.119 * n,
    y: 0.395 - 0.051 * n,
    key: [-0.68, -0.33, 0.67],
    roll: 0.031,
  });
  // A portrait opening needs to introduce the lookout, too. Start
  // square to the club sign, then move inside to isolate the two leads.
  const group = (r: number, wide = 0): Lens => ({
    eye: [
      -1.034 + 0.79 * r - 1.51 * n + 3.45 * wide,
      -2.866 + 1.153 * r - 0.146 * n - 1.43 * wide,
      1.231 - 0.131 * r + 0.523 * n + 0.53 * wide,
    ],
    target: [-0.003 + 0.359 * wide, -0.003 - 0.15 * wide, 1.585 - 0.128 * r],
    wide: true,
    height: 2.025 - 0.882 * r + 1.419 * n + 1.823 * wide,
    x: 0.458 + 0.038 * n,
    y: 0.48 - 0.1 * n + 0.045 * wide,
    focus: krail.eye,
    aperture: 0.23 + 0.44 * r,
    roll: -0.037 + 0.042 * r,
  });
  if (m.title)
    return {
      eye: [0.529, -0.625, 1.681 + 0.018 * n],
      target: her,
      height: 0.448 + 0.465 * n,
      x: 0.71 - 0.155 * n,
      y: 0.394 - 0.153 * n,
      key: [0.81, -0.44, 0.58],
      roll: -0.032,
    };
  if (clip === "enter") {
    if (t < 2.95) return group(ease(-0.69, 3.47, t), n ** 4 * (1 - ease(0.46, 3.32, t)));
    if (t < 5.79) return heavy(ease(2, 6.56, t));
    if (t < 7.26 && !alone) return lookout(ease(5.18, 7.73, t));
    if (t < 8.79) {
      const r = ease(6.77, 9.23, t);
      const hand = add(you.wrist, [0.093, 0.002, -0.014]);
      return {
        eye: [0.106 - 0.155 * r, -0.154, 1.333 - 0.065 * r],
        target: hand,
        height: 0.28 + 0.53 * n,
        x: 0.394 + 0.013 * n,
        y: 0.532 - 0.091 * n,
        roll: -0.094 + 0.045 * r,
        focus: mix([-0.092, 0.47, 1.12], hand, ease(7.23, 7.85, t)),
        key: [0.28, -0.23, 1],
      };
    }
    return hero(ease(8.11, 11.79, t) + Math.sin(Math.max(0, t - 11.69) * 0.51) * 0.083);
  }
  // Match Ember's stare to the resolving look. A failed Facedown
  // catches the blink at precisely the same stage of the move.
  if ((clip === "win" || clip === "split" || clip === "warn") && t < 0.865) {
    const p = ease(-0.19, 1.24, t);
    if (m.talk) return hero(0.83, p * 0.61);
    return {
      eye: [0.115 - 0.058 * p, -0.212 + 0.054 * p, 1.615 + 0.032 * p],
      target: add(you.eye, [0, 0, 0.004]),
      height: 0.192 - 0.052 * p + 0.194 * n,
      x: 0.419 + 0.053 * n,
      y: 0.453 - 0.053 * n,
      roll: -0.045 + 0.051 * p,
      key: [0.761, -0.24, 0.421],
      aperture: 0.59,
    };
  }
  if (clip === "win") {
    if (t < 2.67) return heavy(1 - ease(0.71, 3.5, t), 1 - ease(1.05, 2.67, t));
    if (t < 5.61) {
      const r = ease(2.06, 6.49, t);
      const widen = ease(2.51, 4.22, t);
      return {
        eye: [-1.73 + 0.21 * r, -0.57 - 0.47 * r, 1.626 - 0.24 * r + 0.281 * n],
        target: [0.646 + r * 0.65, -0.57 - 0.17 * n, 1.39 - 0.323 * widen],
        wide: true,
        height: 1.56 + 0.435 * r + 0.625 * widen + (1.91 - 0.97 * widen) * n,
        x: 0.541 - 0.022 * r + n * (0.141 - 0.174 * ease(2.56, 4.21, t) - 0.27 * r),
        y: 0.451 + 0.053 * widen - 0.042 * n,
        focus: mix(krail.eye, you.eye, ease(4.92, 5.66, t) * (1 - n)),
        aperture: 0.268 + 0.19 * ease(4.88, 5.57, t),
        roll: -0.014,
      };
    }
    return hero(0.49 + 0.151 * Math.sin((clock - 5.61) * 0.51));
  }
  if (clip === "split") {
    if (t < 1.956) return lookout(ease(0.73, 2.1, t));
    if (t < 4.19) {
      const r = ease(1.45, 4.61, t);
      return {
        eye: [-0.361 - 0.413 * n, -0.749 - 0.114 * r + 0.446 * n, 1.598 + 0.192 * r],
        target: [0.921 + 0.372 * r, -0.398 - 0.186 * r, 1.41],
        wide: true,
        height: 1.37 + 0.38 * r + 1.92 * n,
        x:
          0.482 -
          0.044 * n +
          0.047 * n * ease(2.32, 3.21, t) +
          (0.151 + 0.246 * n) * ease(3.24, 4.36, t),
        y: 0.49 - 0.057 * n,
        focus: mix(pin.eye, krail.eye, ease(2.87, 3.56, t)),
        aperture: 0.54,
      };
    }
    return heavy(0.18 + 0.34 * ease(3.61, 6.44, t) + 0.069 * Math.sin(0.72 * t));
  }
  if (clip === "warn") return heavy(0.72 + 0.27 * ease(0.64, 3, t), 0.69 - 0.54 * ease(1, 2.95, t));
  if (clip === "flee") return group(1 - ease(0, 2.87, t));
  if (first && t < 0.938) return hero(0.635, 0.61);
  if (t < 1.11 && !first) {
    const r = ease(-0.36, 1.35, t);
    return {
      ...heavy(0.94),
      height: 0.31 - 0.079 * r + 0.194 * n,
      y: 0.433 - 0.047 * n,
      target: krail.eye,
      eye: [-0.467, -0.255 - 0.12 * r, 1.581 + 0.04 * r],
      roll: 0.033 - 0.09 * r,
    };
  }
  if (t < 2.08 && !m.door && !first) {
    const r = ease(1.13, 2.05, t);
    return {
      eye: [-0.228 - 0.066 * r, -0.006 - 0.285 * r, 1.264 + 0.103 * r],
      target: mix([0.473, 0.18, 1.038], [0.135, 0.091, 1.378], r),
      height: 0.422 + 0.088 * r + 0.441 * n,
      focus: krail.gun,
      x: 0.527 + 0.065 * n,
      y: 0.46 - 0.109 * n,
      roll: 0.053 - 0.12 * r,
    };
  }
  if (t < 3.15) {
    if (m.door) return group(0.351);
    const r = ease(1.65, 3.47, t);
    const actor = first ? you : krail;
    return {
      eye: first ? [0.32 + 0.228 * n, -0.749 + 0.152 * n, 1.347] : [-0.716, -0.386, 1.395],
      target: mix(actor.eye, actor.gun, 0.276),
      height: 0.61 + 0.16 * r + (first ? 0.671 : 0.42) * n,
      x: first ? 0.422 - 0.061 * n : 0.57 + 0.056 * n,
      y: 0.42 - 0.099 * n,
      focus: mix(actor.gun, actor.eye, ease(2.26, 2.96, t)),
      aperture: 0.52,
      roll: 0.081 - 0.038 * r,
      key: [first ? 1 : -1, -0.72, 0.68],
    };
  }
  const r = ease(3.112, 4.366, t);
  return {
    eye: mix([-0.47, -1.91, 1.34], [-2.425, -3.32, 5.63], r),
    target: [0.04, -0.091, 0.92 - 0.17 * r],
    wide: true,
    height: 1.87 + r * 2.57 + 1.43 * n,
    y: 0.5 - 0.129 * n,
    aperture: 0.19,
    roll: -0.1 * r,
  };
}

export function film(scene: Tableau, m: Moment, aspect: number) {
  const narrow = 1 - ease(0.48, 1.49, aspect);
  const shot = block(scene, m, narrow);
  const { target, height, roll = 0, x = 0.5, y = 0.5, focus = target, aperture = 1 } = shot;
  const quake = m.clip === "draw" ? beat(m.t, 1.49, 2.29, 0.097, 0.481) : 0;
  const slow = m.clock;
  const eye = add(shot.eye, [
    0.004 * Math.sin(slow * 1.64),
    0.003 * Math.cos(slow * 1.081),
    0.005 * Math.sin(slow * 1.33) + 0.008 * quake * Math.sin(slow * 42),
  ]);
  const to = unit(sub(eye, target));
  const side = unit(cross([0, 0, 1], to));
  const right = add(mul(side, Math.cos(roll)), mul(cross(to, side), Math.sin(roll)));
  const up = cross(to, right);
  const scale = (2 * len(sub(eye, target))) / height;
  const row = (axis: V, k: number) => [...mul(axis, k), -dot(eye, axis) * k];
  const a = row(right, scale / aspect),
    b = row(up, scale),
    w = row(to, -1);
  const view: number[] = [];
  for (let i = 0; i < 4; i++) {
    const d = w[i]!;
    view.push(
      a[i]! + (2 * x - 1) * d,
      b[i]! + (1 - 2 * y) * d,
      ((far + near) * d - (i === 3 ? 2 * far * near : 0)) / (far - near),
      d,
    );
  }
  return {
    view,
    close: !shot.wide,
    eye,
    to,
    right,
    up,
    key: unit(shot.key ?? [0.17, -0.71, 0.71]),
    distance: Math.max(0.15, dot(sub(eye, focus), to)),
    aperture,
  };
}
export type Shot = ReturnType<typeof film>;
