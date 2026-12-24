/** Nobody holding them up any more: a body as fifteen weights on sticks, falling the way it
 * was hit. It starts from wherever they were and however fast they were going. */
import {
  add,
  along,
  cross,
  dot,
  len,
  mix,
  mul,
  sub,
  unit,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import type { Bones } from "@/features/play/people/bones";

const POINTS = [
  "hipR",
  "hipL",
  "neck",
  "shoulderR",
  "shoulderL",
  "head",
  "elbowR",
  "wristR",
  "elbowL",
  "wristL",
  "kneeR",
  "ankleR",
  "kneeL",
  "ankleL",
  "belly",
] as const;
export type RagPoint = (typeof POINTS)[number];
type Spots = Record<RagPoint, V>;
/** How far off the floor each of them stops. */
const THICK: Record<RagPoint, number> = {
  hipR: 0.1,
  hipL: 0.1,
  neck: 0.1,
  shoulderR: 0.075,
  shoulderL: 0.075,
  head: 0.105,
  elbowR: 0.048,
  wristR: 0.042,
  elbowL: 0.048,
  wristL: 0.042,
  kneeR: 0.065,
  ankleR: 0.062,
  kneeL: 0.065,
  ankleL: 0.062,
  belly: 0.12,
};
const HEAVY: Record<RagPoint, number> = {
  hipR: 4,
  hipL: 4,
  neck: 3,
  shoulderR: 3,
  shoulderL: 3,
  head: 1.8,
  elbowR: 0.9,
  wristR: 0.7,
  elbowL: 0.9,
  wristL: 0.7,
  kneeR: 1.8,
  ankleR: 1.2,
  kneeL: 1.8,
  ankleL: 1.2,
  belly: 5,
};
/** Sticks: held apart exactly, or no nearer than so much of how far they began. */
const FIXED: [RagPoint, RagPoint][] = [
  ["hipR", "hipL"],
  ["hipR", "belly"],
  ["hipL", "belly"],
  ["belly", "neck"],
  ["shoulderR", "belly"],
  ["shoulderL", "belly"],
  ["shoulderR", "shoulderL"],
  ["neck", "shoulderR"],
  ["neck", "shoulderL"],
  ["neck", "head"],
  ["shoulderR", "elbowR"],
  ["elbowR", "wristR"],
  ["shoulderL", "elbowL"],
  ["elbowL", "wristL"],
  ["hipR", "kneeR"],
  ["kneeR", "ankleR"],
  ["hipL", "kneeL"],
  ["kneeL", "ankleL"],
];
const APART: [RagPoint, RagPoint, number][] = [
  ["head", "shoulderR", 0.19],
  ["head", "shoulderL", 0.19],
  ["head", "belly", 0.4],
  ["neck", "hipR", 0.4],
  ["neck", "hipL", 0.4],
  ["shoulderR", "hipR", 0.34],
  ["shoulderL", "hipL", 0.34],
  ["shoulderR", "hipL", 0.4],
  ["shoulderL", "hipR", 0.4],
  ["kneeR", "kneeL", 0.14],
  ["ankleR", "ankleL", 0.13],
  ["kneeR", "neck", 0.42],
  ["kneeL", "neck", 0.42],
  ["wristR", "belly", 0.17],
  ["wristL", "belly", 0.17],
  ["elbowR", "belly", 0.2],
  ["elbowL", "belly", 0.2],
  ["ankleR", "hipR", 0.36],
  ["ankleL", "hipL", 0.36],
  ["wristR", "shoulderR", 0.2],
  ["wristL", "shoulderL", 0.2],
];
const G = 9.81;
/** Pushes a spot out of whatever is solid there; says nothing where there is nothing. */
export type Solid = (
  x: number,
  y: number,
  z: number,
  by: number,
) => readonly [number, number, number] | null;

export class Ragdoll {
  readonly at = {} as Record<RagPoint, [number, number, number]>;
  private readonly was = {} as Record<RagPoint, [number, number, number]>;
  private readonly far = new Map<string, number>();
  private spare = 0;
  private still = 0;
  asleep = false;
  /** How hard it last came down, for whoever makes the noise. */
  landed = 0;

  /** `speed` is how fast each of them is going, in metres a second. */
  constructor(
    spots: Spots,
    speed: (name: RagPoint, at: V) => V,
    private readonly solid: Solid,
    /** How much of the strength to stand is left, going to nothing. */
    private slack = 0.5,
  ) {
    for (const name of POINTS) {
      const p = spots[name];
      const v = speed(name, p);
      this.at[name] = [...p];
      this.was[name] = [p[0] - v[0] / 120, p[1] - v[1] / 120, p[2] - v[2] / 120];
    }
    for (const [a, b] of FIXED) this.far.set(a + b, len(sub(spots[a], spots[b])));
    this.standing = spots;
  }
  private readonly standing: Spots;

  /** Knock it, as speed, round a spot on it. */
  push(at: V, speed: V, reach = 0.35) {
    this.asleep = false;
    this.still = 0;
    for (const name of POINTS) {
      const near = Math.exp(-((len(sub(this.at[name] as V, at)) / reach) ** 2));
      for (const i of [0, 1, 2] as const) this.was[name][i] -= (speed[i] * near) / 120;
    }
  }
  step(dt: number) {
    if (this.asleep) return;
    this.spare = Math.min(0.1, this.spare + dt);
    while (this.spare >= 1 / 120) {
      this.spare -= 1 / 120;
      this.tick(1 / 120);
    }
  }
  private tick(h: number) {
    const { at, was } = this;
    let moved = 0;
    for (const name of POINTS) {
      const [p, q] = [at[name], was[name]];
      const drag = 0.996;
      for (const i of [0, 1, 2] as const) {
        const v = (p[i] - q[i]) * drag;
        q[i] = p[i];
        p[i] += v - (i === 2 ? G * h * h : 0);
      }
    }
    // Nobody lies there with a hand in the air.
    for (const side of ["R", "L"] as const) {
      const [hand, elbow, belly] = [at[`wrist${side}`], at[`elbow${side}`], at.belly];
      if (elbow[2] > 0.32 || hand[2] < elbow[2] + 0.05) continue;
      const out = unit([hand[0] - belly[0] || 0.01, hand[1] - belly[1], 0]);
      for (const i of [0, 1] as const) hand[i] += out[i] * 5 * h * h;
    }
    // Knees give before backs do: for a moment they are still trying to stay up.
    if (this.slack > 0) {
      this.slack -= h * 1.9;
      const hold = Math.max(0, this.slack) * 0.05;
      for (const name of ["hipR", "hipL", "belly", "neck", "head"] as const)
        at[name][2] += (this.standing[name][2] - at[name][2]) * hold * 0.6;
    }
    for (let n = 0; n < 7; n++) {
      for (const [a, b] of FIXED) this.pull(a, b, this.far.get(a + b)!, false);
      for (const [a, b, least] of APART) this.pull(a, b, least, true);
      this.joints();
      for (const name of POINTS) {
        const p = at[name],
          q = was[name],
          r = THICK[name];
        if (p[2] < r) {
          const down = q[2] - p[2];
          if (down > this.landed) this.landed = down;
          p[2] = r;
          q[2] = r + Math.min(0, (q[2] - r) * 0.12);
          // Along the floor it drags.
          for (const i of [0, 1] as const) q[i] += (p[i] - q[i]) * 0.16;
        }
        // Settled with each other first, and then with what is round them.
        const out = n < 5 ? null : this.solid(p[0], p[1], p[2], r);
        if (out) {
          for (const i of [0, 1, 2] as const) {
            p[i] += out[i];
            q[i] += (p[i] - q[i]) * (out[i] ? 0.8 : 0.3);
          }
        }
      }
    }
    for (const name of POINTS)
      moved = Math.max(moved, len(sub(at[name] as V, was[name] as V)) * 120);
    this.still = moved < 0.09 ? this.still + h : 0;
    if (this.still > 0.35) this.asleep = true;
  }
  private pull(a: RagPoint, b: RagPoint, want: number, atLeast: boolean) {
    const [p, q] = [this.at[a], this.at[b]];
    const d: V = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = len(d) || 1e-6;
    if (atLeast && l >= want) return;
    const by = (l - want) / l;
    const [ma, mb] = [1 / HEAVY[a], 1 / HEAVY[b]];
    for (const i of [0, 1, 2] as const) {
      p[i] += (d[i] * by * ma) / (ma + mb);
      q[i] -= (d[i] * by * mb) / (ma + mb);
    }
  }
  /** Knees bend one way and elbows the other. */
  private joints() {
    const { x, y } = this.trunk();
    const bend = (a: RagPoint, joint: RagPoint, c: RagPoint, way: V, least: number) => {
      const [p, j, q] = [this.at[a], this.at[joint], this.at[c]];
      const line = unit(sub(q as V, p as V));
      const from = sub(j as V, p as V);
      const off = sub(from, mul(line, dot(from, line)));
      const side = unit(sub(way, mul(line, dot(way, line))));
      const out = dot(off, side);
      if (out >= least) return;
      const by = (least - out) * 0.5;
      for (const i of [0, 1, 2] as const) {
        j[i] += side[i] * by;
        p[i] -= side[i] * by * 0.25;
        q[i] -= side[i] * by * 0.5;
      }
    };
    bend("hipR", "kneeR", "ankleR", add(y, mul(x, 0.45)), 0.03);
    bend("hipL", "kneeL", "ankleL", add(y, mul(x, -0.45)), 0.03);
    bend("shoulderR", "elbowR", "wristR", add(mul(y, -1), mul(x, 0.5)), -0.02);
    bend("shoulderL", "elbowL", "wristL", add(mul(y, -1), mul(x, -0.5)), -0.02);
  }
  /** Which way the trunk faces now. */
  private trunk(): Frame {
    const p = this.at as unknown as Spots;
    const hips = mix(p.hipR, p.hipL, 0.5);
    const z = unit(sub(p.neck, hips));
    const across = unit(add(sub(p.hipR, p.hipL), sub(p.shoulderR, p.shoulderL)));
    const x = unit(sub(across, mul(z, dot(across, z))));
    return { o: hips, x, y: cross(z, x), z };
  }
  /** The bones as they lie, over the lengths they were. */
  bones(grip: Frame): Bones {
    const p = this.at as unknown as Spots;
    const trunk = this.trunk();
    const frame = (o: V, up: V, across: V): Frame => {
      const z = unit(up);
      const x = unit(sub(across, mul(z, dot(across, z))));
      return { o, x, y: cross(z, x), z };
    };
    const hipMid = mix(p.hipR, p.hipL, 0.5),
      shoulderMid = mix(p.shoulderR, p.shoulderL, 0.5);
    const pelvis = frame(
      add(hipMid, mul(trunk.z, 0.015)),
      sub(p.belly, hipMid),
      sub(p.hipR, p.hipL),
    );
    const chestUp = sub(p.neck, p.belly);
    const chest = frame(shoulderMid, chestUp, sub(p.shoulderR, p.shoulderL));
    const low = mix(add(shoulderMid, mul(chest.z, -0.108)), add(p.neck, mul(chest.z, -0.175)), 0.6);
    const face = frame(p.head, sub(p.head, p.neck), chest.x);
    const head: Frame = {
      o: add(p.neck, add(mul(face.z, 0.15), mul(face.y, 0.022))),
      x: mul(face.x, 1.09),
      y: mul(face.y, 1.09),
      z: mul(face.z, 1.09),
    };
    const limb = (a: V, j: V, b: V, way: V) => {
      const line = unit(sub(b, a));
      const off = sub(sub(j, a), mul(line, dot(sub(j, a), line)));
      const out = len(off) > 0.012 ? unit(off) : unit(sub(way, mul(line, dot(way, line))));
      return [along(a, sub(j, a), out), along(j, sub(b, j), out)] as const;
    };
    const back = mul(chest.y, -1);
    const [armR, foreR] = limb(p.shoulderR, p.elbowR, p.wristR, add(back, mul(chest.x, 0.4)));
    const [armL, foreL] = limb(p.shoulderL, p.elbowL, p.wristL, add(back, mul(chest.x, -0.4)));
    const [thighR, shinR] = limb(p.hipR, p.kneeR, p.ankleR, pelvis.y);
    const [thighL, shinL] = limb(p.hipL, p.kneeL, p.ankleL, pelvis.y);
    const foot = (o: V, shin: Frame, side: number) => {
      let toe = add(shin.z, add(mul(shin.y, 0.35), mul(pelvis.x, side * 0.3)));
      // No toe goes through the floor.
      if (o[2] + unit(toe)[2] * 0.16 < 0.035) toe = [toe[0], toe[1], (0.035 - o[2]) / 0.16];
      return along(o, toe, mul(shin.y, -1));
    };
    const hem = { ...pelvis, o: add(pelvis.o, mul(pelvis.z, 0.06)) };
    // A coat lies down with whoever has it on.
    const lie = (fx: number, fy: number): Frame => {
      const down: V = [0, 0, -1];
      const fall = sub(down, mul(pelvis.z, dot(down, pelvis.z)));
      const leg = unit(add(shinDir(p), [0, 0, 0]));
      const dir = unit(
        add(
          add(mul(pelvis.z, -0.7), mul(leg, 0.5)),
          add(mul(fall, 0.18), add(mul(pelvis.x, fx * 0.12), mul(pelvis.y, fy * 0.1))),
        ),
      );
      const z = mul(dir, -1);
      const x = unit(sub(pelvis.x, mul(z, dot(pelvis.x, z))));
      return { o: hem.o, x, y: cross(z, x), z };
    };
    return {
      pelvis,
      chest: { ...chest, o: low },
      head,
      armR,
      foreR,
      handR: { ...foreR, o: p.wristR },
      armL,
      foreL,
      handL: { ...foreL, o: p.wristL },
      thighR,
      shinR,
      footR: foot(p.ankleR, shinR, 1),
      thighL,
      shinL,
      footL: foot(p.ankleL, shinL, -1),
      hemFR: lie(1, 1),
      hemFL: lie(-1, 1),
      hemBL: lie(-1, -1),
      hemBR: lie(1, -1),
      grip,
    };
  }
  /** How far off the floor the lowest of them is. */
  get lowest() {
    return Math.min(...POINTS.map((name) => this.at[name][2] - THICK[name]));
  }
  /** Call somewhere else the middle of the room. */
  shift(x: number, y: number) {
    for (const p of Object.values(this.was)) {
      p[0] -= x;
      p[1] -= y;
    }
  }
  /** The middle of them, on the floor. */
  middle(): V {
    const p = this.at as unknown as Spots;
    return mix(mix(p.hipR, p.hipL, 0.5), p.neck, 0.5);
  }
}
const shinDir = (p: Spots): V => sub(mix(p.kneeR, p.kneeL, 0.5), mix(p.hipR, p.hipL, 0.5));
/** Where the weights are on somebody still standing. */
export function spotsOf(b: Bones): Spots {
  const chest = b.chest;
  const up = (f: Frame, z: number): V => add(f.o, mul(f.z, z));
  return {
    hipR: b.thighR.o,
    hipL: b.thighL.o,
    belly: up(b.pelvis, 0.2),
    neck: up(chest, 0.175),
    shoulderR: b.armR.o,
    shoulderL: b.armL.o,
    head: up(b.head, 0.02),
    elbowR: b.foreR.o,
    wristR: b.handR.o,
    elbowL: b.foreL.o,
    wristL: b.handL.o,
    kneeR: b.shinR.o,
    ankleR: b.footR.o,
    kneeL: b.shinL.o,
    ankleL: b.footL.o,
  };
}
