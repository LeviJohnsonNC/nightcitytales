/** What comes off somebody, and where it goes.
 *
 * Nobody is made of separate pieces: a limb comes off by not being drawn on them any more
 * and being drawn on its own instead, from the same skin, the way it was at that moment
 * (`Sitter.gone`, `Sitter.only`). What is thrown is a hard lump of about the right size. */
import { BONES, type Bone, type Bones } from "@/features/play/people/bones";
import {
  add,
  cross,
  dot,
  len,
  mul,
  sub,
  unit,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import type { Solid } from "./ragdoll";

type Cut = {
  bones: readonly Bone[];
  /** Where it comes away. */
  joint: Bone;
  /** Half as wide, long and deep as it is. */
  size: V;
  /** Which end of it is the far one. */
  tip: Bone;
};
const arm = (s: "R" | "L", all: boolean): readonly Bone[] => [
  ...(all ? ([`arm${s}`] as Bone[]) : []),
  `fore${s}`,
  `hand${s}`,
];
const leg = (s: "R" | "L", all: boolean): readonly Bone[] => [
  ...(all ? ([`thigh${s}`] as Bone[]) : []),
  `shin${s}`,
  `foot${s}`,
];
export const CUTS = {
  head: { bones: ["head"], joint: "head", tip: "head", size: [0.085, 0.1, 0.115] },
  armR: { bones: arm("R", true), joint: "armR", tip: "handR", size: [0.055, 0.29, 0.055] },
  armL: { bones: arm("L", true), joint: "armL", tip: "handL", size: [0.055, 0.29, 0.055] },
  foreR: { bones: arm("R", false), joint: "foreR", tip: "handR", size: [0.05, 0.16, 0.05] },
  foreL: { bones: arm("L", false), joint: "foreL", tip: "handL", size: [0.05, 0.16, 0.05] },
  legR: { bones: leg("R", true), joint: "thighR", tip: "footR", size: [0.075, 0.44, 0.075] },
  legL: { bones: leg("L", true), joint: "thighL", tip: "footL", size: [0.075, 0.44, 0.075] },
  shinR: { bones: leg("R", false), joint: "shinR", tip: "footR", size: [0.06, 0.24, 0.07] },
  shinL: { bones: leg("L", false), joint: "shinL", tip: "footL", size: [0.06, 0.24, 0.07] },
  /** Everything below the belt. */
  legs: {
    bones: ["pelvis", ...leg("R", true), ...leg("L", true), "hemFR", "hemFL", "hemBL", "hemBR"],
    joint: "pelvis",
    tip: "shinR",
    size: [0.17, 0.44, 0.11],
  },
} as const satisfies Record<string, Cut>;
export type Limb = keyof typeof CUTS;
/** Whatever has already gone with it. */
export const within = (limb: Limb, gone: ReadonlySet<Bone>) =>
  CUTS[limb].bones.some((b) => gone.has(b));

const G = 9.81;
/** Six corners held stiffly apart: enough to tumble, bounce, lie down and stay there. */
export class Lump {
  private readonly at: [number, number, number][];
  private readonly was: [number, number, number][];
  private readonly far: number[] = [];
  private spare = 0;
  private still = 0;
  asleep = false;
  /** Set for as long as it takes to be heard. */
  landed = 0;

  constructor(
    from: Frame,
    half: V,
    speed: V,
    /** Turns a second round each of its own ways, as radians. */
    spin: V,
    private readonly solid: Solid,
  ) {
    const around = add(add(mul(from.x, spin[0]), mul(from.y, spin[1])), mul(from.z, spin[2]));
    const tips = [from.x, from.y, from.z].flatMap((axis, i) => [
      mul(axis, half[i as 0]),
      mul(axis, -half[i as 0]),
    ]);
    this.at = tips.map((t) => [...add(from.o, t)]);
    this.was = tips.map((t) => {
      const v = add(speed, cross(around, t));
      return [...sub(add(from.o, t), mul(v, 1 / 120))];
    });
    this.pairs((a, b) => this.far.push(len(sub(this.at[a]!, this.at[b]!))));
  }
  private pairs(each: (a: number, b: number, n: number) => void) {
    let n = 0;
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) each(a, b, n++);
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
    let moved = 0;
    for (const [i, p] of this.at.entries()) {
      const q = this.was[i]!;
      for (const c of [0, 1, 2] as const) {
        const v = (p[c] - q[c]) * 0.998;
        q[c] = p[c];
        p[c] += v - (c === 2 ? G * h * h : 0);
        moved = Math.max(moved, Math.abs(v));
      }
    }
    for (let n = 0; n < 5; n++) {
      this.pairs((a, b, i) => {
        const [p, q] = [this.at[a]!, this.at[b]!];
        const d = sub(q, p),
          l = len(d) || 1e-6;
        const by = mul(d, ((l - this.far[i]!) / l) * 0.5);
        for (const c of [0, 1, 2] as const) {
          p[c] += by[c];
          q[c] -= by[c];
        }
      });
      for (const [i, p] of this.at.entries()) {
        const q = this.was[i]!;
        const out = this.solid(p[0], p[1], p[2], 0.01);
        if (out)
          for (const c of [0, 1, 2] as const) {
            p[c] += out[c];
            if (out[c]) q[c] = p[c] + (p[c] - q[c]) * 0.25;
          }
        if (p[2] >= 0.008) continue;
        const fell = q[2] - p[2];
        this.landed = Math.max(this.landed, fell);
        p[2] = 0.008;
        q[2] = 0.008 - Math.min(0.03, fell * 0.3);
        // It drags, and does not slide for long.
        for (const c of [0, 1] as const) q[c] += (p[c] - q[c]) * 0.16;
      }
    }
    this.still = moved < 0.0011 ? this.still + h : 0;
    if (this.still > 0.3) this.asleep = true;
  }
  frame(): Frame {
    const [r, l, f, b, t] = this.at as unknown as [V, V, V, V, V, V];
    const o = mul(
      this.at.reduce<V>((sum, p) => add(sum, p), [0, 0, 0]),
      1 / 6,
    );
    const y = unit(sub(f, b));
    let x = sub(r, l);
    x = unit(sub(x, mul(y, dot(x, y))));
    const z = cross(x, y);
    // Whichever way round the three of them were to begin with.
    const up = sub(t, o);
    return { o, x, y, z: dot(z, up) < 0 ? mul(z, -1) : z };
  }
}

/** One of them, on its own. */
export class Piece {
  private readonly lump: Lump;
  private readonly held: Bones;
  private readonly first: Frame;

  constructor(
    readonly limb: Limb,
    /** Where all their bones were as it came off, in the room. */
    bones: Bones,
    speed: V,
    spin: V,
    solid: Solid,
  ) {
    const { joint, tip, size } = CUTS[limb] as Cut;
    this.held = bones;
    const from = bones[joint];
    const to =
      limb === "head"
        ? add(from.o, mul(from.z, 0.2))
        : limb === "legs"
          ? mul(add(bones.footR.o, bones.footL.o), 0.5)
          : add(bones[tip].o, mul(bones[tip].y, 0.06));
    // Long the way it lies: a skull is not.
    const y = limb === "head" ? from.y : unit(sub(to, from.o));
    let x = sub(from.x, mul(y, dot(from.x, y)));
    if (len(x) < 0.2) x = sub(from.z, mul(y, dot(from.z, y)));
    x = unit(x);
    this.first = { o: mul(add(from.o, to), 0.5), x, y, z: cross(x, y) };
    this.lump = new Lump(this.first, size, speed, spin, solid);
  }
  get asleep() {
    return this.lump.asleep;
  }
  /** How hard it has just hit something, once. */
  hit() {
    const hard = this.lump.landed;
    this.lump.landed = 0;
    return hard;
  }
  step(dt: number) {
    this.lump.step(dt);
  }
  /** Where it is, and every one of its bones there, round that spot on the floor. */
  now(): { at: V; bones: Bones } {
    const f = this.lump.frame();
    const { first } = this;
    const turn = (v: V): V => {
      const [a, b, c] = [dot(v, first.x), dot(v, first.y), dot(v, first.z)];
      return add(add(mul(f.x, a), mul(f.y, b)), mul(f.z, c));
    };
    const at: V = [f.o[0], f.o[1], 0];
    const mine = new Set<Bone>(CUTS[this.limb].bones);
    const bones = Object.fromEntries(
      BONES.map((name) => {
        const b = this.held[name];
        // The ones it has not got are wherever the end of it is.
        const from = mine.has(name) ? b.o : this.held[CUTS[this.limb].joint].o;
        return [
          name,
          {
            o: sub(add(f.o, turn(sub(from, first.o))), at),
            x: turn(b.x),
            y: turn(b.y),
            z: turn(b.z),
          },
        ];
      }),
    ) as Bones;
    return { at: f.o, bones };
  }
}
