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
  ["wristR", "neck", 0.15],
  ["wristL", "neck", 0.15],
  ["wristR", "head", 0.16],
  ["wristL", "head", 0.16],
  ["wristR", "wristL", 0.09],
  ["wristR", "hipR", 0.13],
  ["wristL", "hipL", 0.13],
  ["wristR", "hipL", 0.15],
  ["wristL", "hipR", 0.15],
  ["elbowR", "neck", 0.24],
  ["elbowL", "neck", 0.24],
  ["ankleR", "kneeL", 0.12],
  ["ankleL", "kneeR", 0.12],
  ["ankleR", "hipL", 0.3],
  ["ankleL", "hipR", 0.3],
  ["ankleR", "hipR", 0.36],
  ["ankleL", "hipL", 0.36],
  ["wristR", "shoulderR", 0.2],
  ["wristL", "shoulderL", 0.2],
];
const LIMBS = new Set<RagPoint>([
  "elbowR",
  "wristR",
  "elbowL",
  "wristL",
  "kneeR",
  "ankleR",
  "kneeL",
  "ankleL",
]);
const G = 9.81;
/** What it takes to go over onto the other side: as much as lifts the whole of them 23 cm. Any
 * less, and somebody who came down on their head stays there. */
const ROLL = 75;

/** How somebody lies when nothing is holding them: to their right, to the front of them and
 * towards their head, in metres from the middle of their hips. Muscle never lets go all at
 * once, so whatever throws them about, this is what the arms and legs come back to. */
type Lying = Partial<Record<RagPoint, V>>;
const BACK: Lying[] = [
  {
    elbowR: [0.36, -0.04, 0.6],
    wristR: [0.44, 0.02, 0.84],
    elbowL: [-0.4, -0.05, 0.36],
    wristL: [-0.52, 0.02, 0.13],
    kneeR: [0.13, 0.05, -0.43],
    ankleR: [0.17, -0.04, -0.85],
    kneeL: [-0.3, 0.2, -0.31],
    ankleL: [-0.14, -0.02, -0.66],
  },
  {
    elbowR: [0.44, -0.05, 0.44],
    wristR: [0.68, 0, 0.52],
    elbowL: [-0.26, 0.1, 0.27],
    wristL: [-0.1, 0.18, 0.12],
    kneeR: [0.22, 0.08, -0.4],
    ankleR: [0.31, -0.05, -0.81],
    kneeL: [-0.15, 0.04, -0.43],
    ankleL: [-0.13, -0.05, -0.86],
  },
];
const FRONT: Lying[] = [
  {
    elbowR: [0.38, 0.03, 0.6],
    wristR: [0.24, 0.08, 0.82],
    elbowL: [-0.32, -0.03, 0.27],
    wristL: [-0.42, 0.03, 0.03],
    kneeR: [0.3, 0.12, -0.31],
    ankleR: [0.24, -0.02, -0.72],
    kneeL: [-0.1, 0, -0.43],
    ankleL: [-0.12, -0.04, -0.86],
  },
  {
    elbowR: [0.42, 0.02, 0.38],
    wristR: [0.52, 0.06, 0.62],
    elbowL: [-0.27, 0.08, 0.72],
    wristL: [-0.12, 0.1, 0.94],
    kneeR: [0.14, 0, -0.43],
    ankleR: [0.24, -0.05, -0.85],
    kneeL: [-0.17, 0.05, -0.42],
    ankleL: [-0.05, -0.12, -0.82],
  },
];
const SIDE: Lying[] = [
  {
    elbowR: [0.2, 0.2, 0.34],
    wristR: [0.08, 0.36, 0.5],
    elbowL: [-0.2, 0.24, 0.42],
    wristL: [-0.1, 0.34, 0.22],
    kneeR: [0.12, 0.34, -0.25],
    ankleR: [0.1, 0.08, -0.6],
    kneeL: [-0.1, 0.18, -0.39],
    ankleL: [-0.08, -0.1, -0.7],
  },
];
const mirrored = (one: Lying): Lying =>
  Object.fromEntries(
    Object.entries(one).map(([name, [x, y, z]]) => [
      name.slice(0, -1) + (name.endsWith("R") ? "L" : "R"),
      [-x, y, z],
    ]),
  );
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
  private readonly bent = new Map<string, V>();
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
    const pick = (list: Lying[]) => {
      const one = list[Math.floor(Math.random() * list.length)]!;
      return Math.random() < 0.5 ? one : mirrored(one);
    };
    this.lies = { back: pick(BACK), front: pick(FRONT), side: pick(SIDE) };
  }
  private readonly standing: Spots;
  private readonly lies: { back: Lying; front: Lying; side: Lying };
  private age = 0;
  /** How long they have been down since anything last threw them, in seconds. */
  private down = 0;
  /** The least there has been in them since then. */
  private least = Infinity;
  /** Whatever is no longer attached: nothing pulls on it and it holds nothing up. */
  readonly off = new Set<RagPoint>();

  /** Knock it, as speed, round a spot on it. */
  push(at: V, speed: V, reach = 0.35) {
    this.asleep = false;
    this.still = 0;
    this.down = 0;
    this.least = Infinity;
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
    this.age += h;
    // The way the whole of them is going, which nothing in here may add to.
    const whole = [0, 0, 0] as [number, number, number];
    for (const name of POINTS)
      for (const i of [0, 1, 2] as const) whole[i] += (at[name][i] - was[name][i]) / POINTS.length;
    // What holds a joint in and what keeps two bones apart can want opposite things, and would
    // go on throwing each other about for good. So a body that is down, on the floor or over
    // whatever it fell on, runs out of it.
    if (at.belly[2] < 0.55 || (this.age > 1 && len(whole) < 0.4 * h)) this.down += h;
    const spent = Math.min(1, Math.max(0, (this.down - 0.7) / 1.1));
    for (const name of POINTS) {
      const [p, q] = [at[name], was[name]];
      // An arm is heavy and joined on: it never whips about on its own for long.
      const own = 0.018;
      for (const i of [0, 1, 2] as const) {
        let v = (p[i] - q[i]) * (0.9965 - spent * 0.13);
        v += (whole[i] - v) * own;
        q[i] = p[i];
        p[i] += v - (i === 2 ? G * h * h : 0);
      }
    }
    this.lie(h);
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
      if (n % 2) this.limits(1 - spent * 0.85);
      this.joints(1 - spent * 0.7);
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
    // Nor may any of that put back what the fall has taken out of them, past what it takes to
    // roll over: they would spring up off the floor.
    const [moving, lifted] = this.energy(h);
    this.least = Math.min(this.least, moving + lifted);
    const left = this.least + ROLL - lifted;
    if (moving > left) {
      const by = Math.sqrt(Math.max(0, left) / moving);
      for (const name of POINTS)
        for (const i of [0, 1, 2] as const)
          was[name][i] = at[name][i] - (at[name][i] - was[name][i]) * by;
    }
    for (const name of POINTS)
      moved = Math.max(moved, len(sub(at[name] as V, was[name] as V)) * 120);
    this.still = moved < 0.09 + spent * 0.45 ? this.still + h : 0;
    if (this.still > 0.35) this.asleep = true;
  }
  /** What is in how fast they are going, and what is in how high up they are. */
  private energy(h: number) {
    let moving = 0;
    let lifted = 0;
    for (const name of POINTS) {
      const [p, q] = [this.at[name], this.was[name]];
      const speed = len(sub(p as V, q as V)) / h;
      moving += (HEAVY[name] * speed * speed) / 2;
      lifted += HEAVY[name] * G * p[2];
    }
    return [moving, lifted] as const;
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
  /** Arms and legs go back toward how anybody lies, a little at first and more once down. */
  private lie(h: number) {
    const f = this.trunk();
    const up = f.y[2];
    const near = Math.max(0, 1 - this.at.belly[2] / 0.75);
    const tired = Math.max(0, 1 - Math.max(0, this.age - 1.1) / 0.7);
    const much = (2.2 + 9 * near * near) * Math.min(1, this.age * 2.5) * tired * h;
    if (much <= 0) return;
    const moved = [0, 0, 0] as [number, number, number];
    const weigh = [
      [this.lies.back, Math.max(0, up)],
      [this.lies.front, Math.max(0, -up)],
      [this.lies.side, Math.max(0, 0.75 - Math.abs(up)) * 0.8],
    ] as const;
    const all = weigh.reduce((n, [, w]) => n + w, 0) || 1;
    for (const name of LIMBS) {
      let goal: V = [0, 0, 0];
      for (const [how, w] of weigh) goal = add(goal, mul(how[name]!, w / all));
      const to = add(f.o, add(mul(f.x, goal[0]), add(mul(f.y, goal[1]), mul(f.z, goal[2]))));
      const [p, q] = [this.at[name], this.was[name]];
      for (const i of [0, 1, 2] as const) {
        // Nobody is lifted by it.
        const by = (to[i] - p[i]) * much * (i === 2 && to[i] > p[i] ? 0.25 : 1);
        p[i] += by;
        q[i] += by * 0.75;
        moved[i] += by / 4;
      }
    }
    // What the arms and legs push against is the rest of them.
    for (const name of ["hipR", "hipL", "belly", "neck"] as const)
      for (const i of [0, 1] as const) {
        this.at[name][i] -= moved[i];
        this.was[name][i] -= moved[i] * 0.75;
      }
  }
  /** How far a hip, a neck and a back will go. */
  private limits(much: number) {
    const f = this.trunk();
    const { at } = this;
    const hipX = unit(sub(at.hipR as V, at.hipL as V));
    // The hips and the shoulders only turn so far against each other.
    const across = unit(sub(at.shoulderR as V, at.shoulderL as V));
    const twist = dot(cross(hipX, across), f.z);
    if (Math.abs(twist) > 0.62) {
      const by = (Math.abs(twist) - 0.62) * 0.1 * Math.sign(twist) * much;
      const [a, b] = [cross(f.z, across), cross(f.z, hipX)];
      for (const i of [0, 1, 2] as const) {
        at.shoulderR[i] -= a[i] * by;
        at.shoulderL[i] += a[i] * by;
        at.hipR[i] += b[i] * by;
        at.hipL[i] -= b[i] * by;
      }
    }
    const fwd = cross(f.z, hipX);
    const swing = (
      joint: RagPoint,
      from: RagPoint,
      side: 1 | -1,
      o: { back: number; out: number },
    ) => {
      if (this.off.has(joint)) return;
      const d = sub(at[joint] as V, at[from] as V);
      const l = len(d) || 1;
      let [x, y, z] = [(dot(d, hipX) / l) * side, dot(d, fwd) / l, dot(d, f.z) / l];
      const [x0, y0, z0] = [x, y, z];
      if (y < -o.back) y = -o.back;
      if (x > o.out) x = o.out;
      if (x < -0.22) x = -0.22;
      // Never up beside the ribs.
      if (z > 0.45) z = 0.45;
      if (x === x0 && y === y0 && z === z0) return;
      const m = Math.hypot(x, y, z) || 1;
      const to = add(
        mul(hipX, (x / m) * side * l),
        add(mul(fwd, (y / m) * l), mul(f.z, (z / m) * l)),
      );
      for (const i of [0, 1, 2] as const) {
        const by = (to[i] - d[i]) * 0.4 * much;
        at[joint][i] += by * 0.75;
        at[from][i] -= by * 0.25;
      }
    };
    swing("kneeR", "hipR", 1, { back: 0.42, out: 0.72 });
    swing("kneeL", "hipL", -1, { back: 0.42, out: 0.72 });
    // A head lolls and does not go round.
    const chestUp = unit(sub(at.neck as V, at.belly as V));
    const d = sub(at.head as V, at.neck as V);
    const l = len(d) || 1;
    const cos = dot(d, chestUp) / l;
    if (cos < 0.62) {
      const flat = unit(sub(d, mul(chestUp, cos * l)));
      const to = add(mul(chestUp, 0.62 * l), mul(flat, 0.785 * l));
      for (const i of [0, 1, 2] as const) {
        const by = (to[i] - d[i]) * 0.5 * much;
        at.head[i] += by * 0.8;
        at.neck[i] -= by * 0.2;
      }
    }
  }
  /** Knees bend one way and elbows the other. */
  private joints(much: number) {
    const { x, y } = this.trunk();
    const bend = (a: RagPoint, joint: RagPoint, c: RagPoint, way: V, least: number) => {
      const [p, j, q] = [this.at[a], this.at[joint], this.at[c]];
      const line = unit(sub(q as V, p as V));
      const from = sub(j as V, p as V);
      const off = sub(from, mul(line, dot(from, line)));
      const side = unit(sub(way, mul(line, dot(way, line))));
      const out = dot(off, side);
      if (out >= least) return;
      const by = (least - out) * 0.5 * much;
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
    const limb = (key: string, a: V, j: V, b: V, way: V) => {
      const line = unit(sub(b, a));
      const off = sub(sub(j, a), mul(line, dot(sub(j, a), line)));
      // The straighter it is the less it says about which way it bends, so the more of that
      // comes from how it was and from the way that joint goes.
      const last = this.bent.get(key) ?? way;
      const said = Math.min(1, len(off) / 0.05);
      let out = add(mul(unit(off), said), mul(add(mul(last, 0.8), mul(unit(way), 0.2)), 1 - said));
      out = unit(sub(out, mul(line, dot(out, line))));
      this.bent.set(key, out);
      return [along(a, sub(j, a), out), along(j, sub(b, j), out)] as const;
    };
    const back = mul(chest.y, -1);
    const [armR, foreR] = limb(
      "armR",
      p.shoulderR,
      p.elbowR,
      p.wristR,
      add(back, mul(chest.x, 0.4)),
    );
    const [armL, foreL] = limb(
      "armL",
      p.shoulderL,
      p.elbowL,
      p.wristL,
      add(back, mul(chest.x, -0.4)),
    );
    const [thighR, shinR] = limb("thighR", p.hipR, p.kneeR, p.ankleR, pelvis.y);
    const [thighL, shinL] = limb("thighL", p.hipL, p.kneeL, p.ankleL, pelvis.y);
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
