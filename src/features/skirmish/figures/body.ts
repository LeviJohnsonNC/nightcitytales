/** Somebody in a fight, as a body: where they are, what they are trying to do with
 * themselves, and what that looks like on the way there.
 *
 * Nothing is played back. Every part is pulled towards where it ought to be on a spring, so
 * one thing runs into the next, a knock goes through all of them, and a hand arrives after
 * the shoulder that threw it. Feet stay where they were put until they have to step. */
import type { Point } from "@/engine";
import type { HeldKind } from "@/features/play/people/figureParts";
import {
  BONES,
  REST,
  bonesOf,
  type Bone,
  type Bones,
  type Hems,
} from "@/features/play/people/bones";
import {
  add,
  along,
  dot,
  len,
  mul,
  rad,
  sub,
  unit,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import {
  skeleton,
  standingHeight,
  type Bent,
  type Skeleton,
} from "@/features/play/people/skeleton";
import {
  clearWaist,
  freeHands,
  atEase,
  onGuard,
  expression,
  rhythm,
  type Bearing,
} from "./bearing";
import { FollowThrough, coatBones } from "./drape";
import { onJacket } from "../../likeness/models/hands";
import type { Transfer } from "../../likeness/mounts";
import { gait, strideOf } from "./gait";
import { AMBLE, stroll, strollOf } from "./stroll";
import {
  holdIt,
  movingGuard,
  oneHand,
  stance,
  type Hold,
  type Manner,
  type Mode,
  type Move,
} from "./moves";
import {
  AT,
  CHANNELS,
  carryGuard,
  ribCage,
  poseOf,
  rowOf,
  type Channel,
  type Row,
  type Stand,
} from "./pose";
import { CUTS, Piece, within, type Limb } from "./gore";
import { Ragdoll, spotsOf, type RagPoint, type Solid } from "./ragdoll";
import { risen } from "./rise";
import { spotOn } from "./studio";
import { projectionOf } from "./projection";
import { gestureHands, lowerHands, roleAtRest } from "../../likeness/performance/roles";
import { keyHands, phantomKeys } from "../../likeness/performance/keys";

export type Build = { woman: boolean; build: number };
export const restOf = (spec: Build): Bones => bonesOf(skeleton(REST, spec));
/** Out of the way somebody is built, y ahead, into the room. */
export const turnBy = (heading: number) => {
  const [x, y] = [Math.cos(heading), Math.sin(heading)];
  return (v: V): V => [v[0] * y + v[1] * x, -v[0] * x + v[1] * y, v[2]];
};
const backBy = (heading: number) => {
  const [x, y] = [Math.cos(heading), Math.sin(heading)];
  return (v: V): V => [v[0] * y - v[1] * x, v[0] * x + v[1] * y, v[2]];
};
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The way a heading reads when there is nothing to turn: the room's own. */
export const SQUARE = Math.PI / 2;

const FEET = new Set<number>();
for (const c of ["rightFoot", "leftFoot", "rightToe", "leftToe"] as const)
  for (let i = 0; i < 3; i++) FEET.add(AT[c] + i);
/** Hands lead, hips and heads follow. */
const QUICK = new Float64Array(CHANNELS).fill(1);
for (const [c, n, by] of [
  ["hip", 3, 0.86],
  ["hipRoll", 1, 0.86],
  ["lean", 1, 0.86],
  ["roll", 1, 0.8],
  ["head", 2, 0.72],
  ["right", 3, 1.12],
  ["left", 3, 1.05],
  ["aim", 3, 1.15],
] as [Channel, number, number][])
  for (let i = 0; i < n; i++) QUICK[AT[c] + i] = by;

/** How far a wrist turns to point what is in it, as a cosine: a pistol goes nearly where the
 * arm does, and a blade can be laid right back. */
const WRIST: Record<Hold, number> = {
  pistol: 0.5,
  light: 0.1,
  long: 0,
  slung: 0,
  melee: -0.45,
  none: -1,
};

/** How far a back bends each way, and how low a knock sends them, in the channels' own units. */
const SPINE: Partial<Record<number, readonly [number, number]>> = {
  [AT.hip + 2]: [0.6, 0.98],
  [AT.hipRoll]: [-12, 12],
  [AT.lean]: [-24, 58],
  [AT.roll]: [-22, 22],
  [AT.yaw]: [-58, 58],
  [AT.head]: [-76, 76],
  [AT.head + 1]: [-34, 42],
};

type Foot = {
  at: V;
  toe: V;
  step: { from: V; toe: V; goal: V; way: V; lift: number; t: number; ms: number } | null;
};
type Loose = { kind: HeldKind; frame: Frame; speed: V; spin: V; down: boolean };

export class Body {
  /** Pull into the sights for the last breath before the trigger breaks. */
  brace = 0;
  heading: number;
  /** Where they are turning to, and how briskly. */
  face: number;
  brisk = 11;
  mode: Mode = "ready";
  /** Something else to do with themselves than any of those: sitting down, or asleep. */
  as: (Stand & { loose?: boolean }) | null = null;
  /** Hands occupied while the usual gait still owns the feet. */
  carrying: Stand | null = null;
  look: Point | null = null;
  /** Metres a second, and how far bent over, while they are running. */
  pace = 0;
  crouched = 0;
  /** Somebody at home, who walks everywhere: with this they never run. */
  strolls = false;
  bearing: Bearing | null = null;
  /** Only when the actor is standing free at home. */
  idleAt: number | null = null;
  quiet = false;
  sleeping = false;
  private lived = 0;
  fingers: Float32Array | undefined;
  get projection() {
    if (
      !this.bearing ||
      this.quiet ||
      !this.strolls ||
      this.idleAt === null ||
      this.pace > AMBLE ||
      this.kind ||
      this.sleeping ||
      this.move ||
      this.rag
    )
      return;
    return projectionOf(this.bones, this.bearing, this.idleAt, this.fingers?.[0]);
  }
  private sling: Transfer | undefined;
  private lettingGo = 0;
  get release() {
    if (this.rag) return 0;
    const clip = this.move;
    // Open both hands before the props trade places and close as the grip lands.
    if (clip?.move.swap) return Math.min(1, clip.t / 65, (clip.move.keys.at(-1)![0] - clip.t) / 98);
    return Math.min(1, this.lettingGo);
  }
  get stow() {
    if (!this.kind || this.kind === "claws" || this.rag || this.dropped) return;
    const clip = this.move;
    if (clip?.move.swap && clip.exchange) {
      const { at, to } = clip.move.swap;
      const returning = this.kind === to && (this.kind !== clip.exchange.from || clip.t >= at);
      const amount = returning ? (clip.move.keys.at(-1)![0] - clip.t) / 156 : clip.t / (at - 9);
      return {
        kind: this.kind,
        start: returning ? clip.exchange.end : clip.exchange.start,
        returning,
        amount: Math.min(1, amount),
      };
    }
    return this.sling?.kind === this.kind ? this.sling : undefined;
  }
  get sight() {
    return this.rag ? 0 : this.now[AT.sight]!;
  }
  get pocket() {
    return this.now[AT.pocket]!;
  }
  private follow?: FollowThrough | undefined;
  get drape() {
    return this.quiet || this.rag ? undefined : this.follow?.offset;
  }
  get hairTips() {
    return this.quiet || this.rag ? undefined : this.follow?.tips;
  }
  /** A fist folds to the palm. A grip leaves space for a handle. */
  get clenched() {
    return (
      !!this.bearing &&
      !this.strolls &&
      !this.kind &&
      !this.behind &&
      !this.rag &&
      !this.move?.move.fingers &&
      (!!this.move ||
        this.mode === "ready" ||
        this.mode === "aim" ||
        this.mode === "lowAim" ||
        this.mode === "low" ||
        this.mode === "tall")
    );
  }
  get expression() {
    if (!this.bearing) return;
    // When a particular person has the actor's attention the eyes
    // take up only the angle left over after the neck has turned.
    let subject: number | undefined;
    if (this.look) {
      const aim = Math.atan2(this.look.y - this.at.y, this.look.x - this.at.x);
      const forward = this.bones.head.y;
      const turn = wrap(aim - this.heading + Math.atan2(forward[0], forward[1]));
      subject = Math.abs(turn) < 2.23 ? Math.tanh(turn * 2.17) : 0;
    }
    return expression(
      this.bearing,
      this.lived,
      this.quiet,
      this.sleeping || !!this.rag,
      this.idleAt,
      this.strolls ? "home" : this.move ? "aim" : this.mode,
      this.bones,
      subject,
    );
  }
  /** Seconds they have been walking, this time. */
  private off = 0;
  private runningFor = 0;
  private turn = 0;
  private now: Row;
  private readonly speed = new Float64Array(CHANNELS);
  /** Dragging a leg. */
  lame = false;
  /** Metres off the floor, all of them, when something has put them there. */
  lift = 0;
  private feet: { r: Foot; l: Foot };
  private move: {
    move: Move;
    rows: Row[];
    t: number;
    rate: number;
    exchange?: { from: HeldKind | null; start: Bones; end: Bones } | undefined;
  } | null = null;
  private readonly hem = { FR: [0, 0], FL: [0, 0], BL: [0, 0], BR: [0, 0] } as Record<
    keyof Hems,
    [number, number]
  >;
  private readonly hemSpeed = { FR: [0, 0], FL: [0, 0], BL: [0, 0], BR: [0, 0] } as Record<
    keyof Hems,
    [number, number]
  >;
  private clock = Math.random() * 5000;
  private wasAt: Point;
  private wasSpots: ReturnType<typeof spotsOf> | null = null;
  private velocity: V = [0, 0, 0];
  private spotSpeed: ReturnType<typeof spotsOf> | null = null;
  /** Seconds in which nothing holds the arms up much. */
  private limp = 0;
  rag: Ragdoll | null = null;
  /** What they were holding, once they are not. */
  dropped: Loose | null = null;
  bones: Bones;
  readonly rest: Bones;
  /** What they have not got any more. */
  readonly gone = new Set<Bone>();
  /** A shield up in front of them. */
  behind: boolean;

  constructor(
    public at: Point,
    heading: number,
    readonly spec: Build,
    readonly manner: Manner,
    public kind: HeldKind | null,
    public size = 1,
  ) {
    this.heading = this.face = heading;
    this.rest = restOf(spec);
    this.behind = manner === "shield";
    this.now = stance("ready", manner, kind);
    this.wasAt = { ...at };
    const foot = (): Foot => ({ at: [0, 0, 0], toe: [0, 1, 0], step: null });
    this.feet = { r: foot(), l: foot() };
    this.plant();
    this.bones = bonesOf(this.frame(), undefined, WRIST[holdIt(kind)]);
  }

  // --- what they are told -----------------------------------------------------------------
  /** Do something from beginning to end, and then go back to waiting. */
  play(move: Move, rate = 1) {
    let last = move.swap
      ? this.now
      : stance(this.mode === "ready" ? "aim" : this.mode, this.manner, this.kind, this.behind);
    // A free hand can trail in a slide or catch a landing. A rifle
    // needs both hands on it through the same change of height.
    const grip =
      move.guard && (this.kind || this.behind || move.guard === "always")
        ? movingGuard(this.manner, this.kind, this.behind)
        : null;
    const secure =
      this.kind &&
      this.kind !== "claws" &&
      !!move.free &&
      (move.free === "both" || this.kind === "bow" || holdIt(this.kind) === "slung");
    if (secure && this.kind && !this.dropped) {
      if (this.sling?.kind !== this.kind)
        this.sling = { kind: this.kind, start: this.bones, amount: 0, returning: false };
    } else this.sling = undefined;
    if ((move.free || move.swap) && this.kind && this.now[AT.both]! > 0) {
      // Release at the current palm. The support point moves with
      // the gun, so fading it during the reach sweeps through the ribs.
      this.now.set(sub(this.bones.handL.o, [0, 0, this.lift]), AT.left);
      this.now[AT.both] = 0;
    }
    const rows = move.keys.map(([, pose]) => {
      last = rowOf(pose, last);
      if (move.swap && (this.mode === "low" || this.mode === "lowAim" || this.mode === "hunker")) {
        // A crouched fighter reaches for the same point on the jacket.
        const lower = Math.min(0, this.now[AT.hip + 2]! - 0.865);
        if (pose.right) last[AT.right + 2]! += lower;
        if (pose.left) last[AT.left + 2]! += lower;
      }
      if (grip) {
        last.set(grip.subarray(AT.right, AT.rightFoot), AT.right);
        last.set(grip.subarray(AT.aim, AT.pocket), AT.aim);
        carryGuard(last, ribCage(grip));
      } else if (!secure && move.free === "left" && this.kind) oneHand(last, this.kind);
      // Keep the knife upright until the palm actually lets go.
      // Turning across the forearm here flips the wrist on release.
      else if (secure && this.kind === "knife") last.set([-0.11, 0.77, 0.623], AT.aim);
      return last;
    });
    let exchange;
    if (move.swap) {
      this.lettingGo = 0;
      const target = stance(this.mode, this.manner, move.swap.to, this.behind);
      // Keep planted feet. Return to the right guard for the incoming prop.
      const finish = rows.at(-1)!;
      finish.set(target.subarray(AT.lean, AT.rightFoot), AT.lean);
      finish.set(target.subarray(AT.aim, AT.pocket), AT.aim);
      const end = bonesOf(
        skeleton({ ...poseOf(finish), give: 1 }, this.spec),
        undefined,
        WRIST[holdIt(move.swap.to)],
      );
      // A two-handed pose can omit the loose wrist in its authored key.
      // Lead it to the receiver before the support constraint takes over.
      if (finish[AT.both]! > 0) finish.set(end.handL.o, AT.left);
      exchange = { from: this.kind, start: this.bones, end };
    }
    this.move = { move, rows, t: 0, rate, exchange };
  }
  stop() {
    this.move = null;
  }
  get playing() {
    return !!this.move;
  }
  /** Where they stand now, without going there. */
  put(at: Point, heading = this.heading) {
    this.at = { ...at };
    this.wasAt = { ...at };
    this.heading = this.face = heading;
    this.plant();
  }
  /** Straight to how they would be standing. */
  settle() {
    this.follow = undefined;
    if (!this.move) {
      this.sling = undefined;
      this.lettingGo = 0;
    }
    this.now = this.wanted();
    this.speed.fill(0);
    this.plant();
    this.pull(1 / 60);
  }
  /** A jolt: so much a second onto each of these. */
  kick(by: Partial<Record<Channel, readonly number[]>>) {
    for (const [name, list] of Object.entries(by) as [Channel, readonly number[]][])
      list.forEach((v, i) => (this.speed[AT[name] + i]! += v));
  }
  /** Knocked by something coming from `way` (on the floor), so hard, at such a height. */
  jolt(way: Point, hard: number, side = 0) {
    const power = hard * 1.35;
    const [right, ahead] = backBy(this.heading)([way.x, way.y, 0]);
    this.limp = Math.max(this.limp, 0.1 + power * 0.12);
    this.kick({
      hip: [right * 1.7 * power, ahead * 1.7 * power, -0.9 * power],
      lean: [ahead * 420 * power],
      roll: [right * 360 * power],
      yaw: [(side || (right > 0 ? 1 : -1)) * 620 * power],
      head: [side * 220 * power, ahead * -420 * power],
      right: [right * 3 * power, ahead * 2.4 * power, 1.9 * power],
      left: [right * 2.4 * power - 1.5 * power, ahead * 1.8 * power, 2.6 * power],
      aim: [4 * power, -2 * power, 6 * power],
    });
  }
  /** The gun going off in their hands. */
  recoil(power: number) {
    // The wrist leads a handgun. A stock transfers most of the impulse
    // straight back through the firing shoulder, with the support hand on it.
    if (this.kind === "heavyPistol")
      return this.kick({
        right: [0.38 * power, -3.5 * power, 5.4 * power],
        left: [0, -2.8 * power, 3.4 * power],
        aim: [0.45 * power, -1.5 * power, 32 * power],
        lean: [-130 * power],
        yaw: [-95 * power],
        hip: [0, -0.42 * power, 0],
        head: [0, -55 * power],
      });
    if (this.kind === "gatling")
      return this.kick({
        right: [0, -2.6 * power, 1.1 * power],
        left: [0, -2.1 * power, 1.4 * power],
        aim: [0.16 * power, 0, 5.6 * power],
        hip: [0, -0.55 * power, 0],
        lean: [-105 * power],
        yaw: [-52 * power],
      });
    if (this.kind === "shotgun")
      return this.kick({
        right: [0.18 * power, -5.3 * power, 1.25 * power],
        left: [0, -4.8 * power, 1.5 * power],
        aim: [0, -0.7 * power, 5.2 * power],
        lean: [-318 * power],
        yaw: [-215 * power],
        hip: [0, -1.65 * power, -0.45 * power],
        head: [0, -100 * power],
      });
    const long = holdIt(this.kind) === "long" || holdIt(this.kind) === "light";
    this.kick(
      long
        ? {
            right: [0.5 * power, -4.6 * power, 1.7 * power],
            aim: [0, -1 * power, 7.5 * power],
            lean: [-250 * power],
            yaw: [-280 * power],
            hip: [0, -1.2 * power, -0.2 * power],
            head: [0, -110 * power],
          }
        : {
            right: [0.6 * power, -4.4 * power, 7 * power],
            left: [0.3 * power, -4 * power, 6 * power],
            aim: [0.8 * power, -2 * power, 24 * power],
            lean: [-230 * power],
            yaw: [-150 * power],
            hip: [0, -0.9 * power, 0],
            head: [0, -90 * power],
          },
    );
  }
  /** Nobody is holding them up any more. */
  drop(solid: Solid, push: V, at: V, o: { slack?: number; spin?: number; reach?: number } = {}) {
    if (this.rag) return;
    const to = turnBy(this.heading);
    const world = Object.fromEntries(
      BONES.map((b) => {
        const f = this.bones[b];
        return [b, { o: to(f.o), x: to(f.x), y: to(f.y), z: to(f.z) }];
      }),
    ) as Bones;
    const spots = spotsOf(world);
    // What they were doing as it hit them carries on in the arms and legs. It is not what
    // throws them: that is the push.
    const going = this.spotSpeed;
    const names = Object.keys(spots) as RagPoint[];
    const drift = going
      ? mul(
          names.reduce<V>((sum, n) => add(sum, going[n]), [0, 0, 0]),
          1 / names.length,
        )
      : ([0, 0, 0] as V);
    const base = this.velocity;
    const where: Solid = (x, y, z, by) => solid(x + this.at.x, y + this.at.y, z, by);
    this.rag = new Ragdoll(
      spots,
      (name) => {
        const own = going ? to(sub(going[name], mul(drift, 0.8))) : ([0, 0, 0] as V);
        const k = Math.min(1, 2.6 / (len(own) || 1));
        return add(mul(own, k * 0.7), base);
      },
      where,
      o.slack ?? 0.5,
    );
    this.rag.push(at, push, o.reach ?? 0.42);
    if (o.spin)
      for (const [name, s] of [
        ["shoulderR", 1],
        ["shoulderL", -1],
      ] as const) {
        const p = this.rag.at[name] as unknown as V;
        this.rag.push(p, mul(world.chest.y, s * o.spin), 0.15);
      }
    this.lose(add(mul(push, 0.18), base), world.grip);
    this.bones = this.rag.bones(world.grip);
    this.heading = this.face = SQUARE;
    this.move = null;
  }

  private rising: { from: Bones; t: number; ms: number } | null = null;
  /** Up off the floor again, from however they were lying, to face that way. */
  rise(face: number, ms: number) {
    if (!this.rag) return;
    this.rising = { from: this.bones, t: 0, ms };
    this.rag = null;
    this.mode = "stagger";
    this.look = null;
    this.wasSpots = this.spotSpeed = null;
    this.put(this.at, face);
    this.follow = undefined;
    this.now = this.wanted();
    this.settle();
  }
  /** What was in their hands is not in them any more. */
  lose(speed: V, frame?: Frame) {
    if (!this.kind || this.dropped) return;
    const to = turnBy(this.heading);
    const f = this.bones.grip;
    this.dropped = {
      kind: this.kind,
      frame: frame ?? { o: to(f.o), x: to(f.x), y: to(f.y), z: to(f.z) },
      speed: add(speed, [
        (Math.random() - 0.5) * 1.6,
        (Math.random() - 0.5) * 1.6,
        1.6 + Math.random() * 1.2,
      ]),
      spin: [(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10],
      down: false,
    };
  }

  // --- time going by ----------------------------------------------------------------------
  update(ms: number) {
    if (!(ms > 0.01)) return;
    // Spread the actual travel over the substeps. Jumping to the end in
    // the first one kicks hair and cloth twice and drops momentum on falls.
    const from = this.wasAt,
      to = this.at;
    const n = Math.ceil(ms / 42);
    for (let i = 1; i <= n; i++) {
      if (!this.rag && n > 1)
        this.at =
          i === n
            ? to
            : {
                x: from.x + (to.x - from.x) * (i / n),
                y: from.y + (to.y - from.y) * (i / n),
              };
      this.go(ms / n);
    }
  }
  private go(ms: number) {
    const dt = ms / 1000;
    this.clock += ms;
    this.lived += dt;
    if (this.rag) {
      this.rag.step(dt);
      this.fallen(dt);
      this.bones = this.rag.bones(this.bones.grip);
      // Sorted and shaded by where they really are.
      const [x, y] = this.rag.middle();
      if (Math.hypot(x, y) > 0.05) this.rebase(x, y);
      return;
    }
    const n = Math.ceil(dt / (1 / 120));
    this.velocity = [(this.at.x - this.wasAt.x) / dt, (this.at.y - this.wasAt.y) / dt, 0];
    if (this.dropped) {
      // It stays where it fell, wherever they go.
      const f = this.dropped.frame;
      this.dropped.frame = {
        ...f,
        o: [f.o[0] - this.velocity[0] * dt, f.o[1] - this.velocity[1] * dt, f.o[2]],
      };
      this.fallen(dt);
    }
    this.wasAt = { ...this.at };
    const turned = wrap(this.face - this.heading);
    const by = turned * (1 - Math.exp(-dt * this.brisk));
    this.heading = wrap(this.heading + by);
    const running = !this.strolls && this.pace > 0.3,
      walking = this.strolls && this.pace > AMBLE;
    if (running) this.turn += (this.pace * dt) / strideOf(this.pace);
    if (walking) {
      // Off on whichever foot is behind.
      if (!this.off)
        this.turn = this.now[AT.leftFoot + 1]! < this.now[AT.rightFoot + 1]! ? 0.2 : 0.7;
      this.turn += (this.pace * dt) / (strollOf(this.pace) * this.size);
    }
    this.off = walking ? this.off + dt : 0;
    const stopping = !running && this.runningFor > 0 && !this.move;
    this.runningFor = running ? this.runningFor + dt : 0;
    const going = running ? 1 : Math.min(1, this.off / 0.3);
    if (this.move) {
      this.move.t += ms * this.move.rate;
      if (this.move.t > this.move.move.keys.at(-1)![0]) this.move = null;
    }
    this.limp = Math.max(0, this.limp - dt);
    const hands = this.move?.move.free;
    // Roll off in about five frames at 60 Hz. On the way back wait for
    // the palm to approach the fore-end before curling around it.
    this.lettingGo = hands
      ? Math.min(1.3, this.lettingGo + dt / 0.075)
      : Math.max(0, this.lettingGo - dt / 0.196);
    if (this.sling) {
      this.sling.returning = !hands;
      this.sling.amount = Math.min(1, this.sling.amount + (hands ? dt / 0.195 : -dt / 0.232));
      if (this.sling.amount <= 0 || this.kind !== this.sling.kind) this.sling = undefined;
    }
    const want = this.wanted();
    // Into a corner like a motorbike.
    if (running) want[AT.roll]! += Math.max(-14, Math.min(14, (-by / dt) * 2.2));
    const firm = walking ? 15 + 37 * going * going : running ? 52 : (this.move?.move.firm ?? 16);
    // Give the shoulders time to leave the previous guard. Reach full
    // speed by the first hit, even when a new move interrupts another.
    const upper = this.move
      ? Math.min(firm, hands && this.kind ? 6 + this.move.t * 0.18 : 13 + this.move.t * 0.25)
      : running
        ? 15 + 37 * Math.min(1, this.runningFor / 0.2)
        : firm;
    // Brake the downswing once on a sudden stop. Letting it coast on
    // the much softer guard spring can throw a fist past the belt.
    if (stopping) for (let i = AT.lean; i < CHANNELS; i++) this.speed[i]! *= 0.34;
    const free = running || walking || !!this.move?.move.loose || !!this.as?.loose;
    if (!free) this.stepOn(want, dt);
    const lift =
      running || walking ? 20 + 75 * going : this.move ? Math.min(42, 13 + this.move.t * 0.29) : 42;
    let release = upper;
    if (
      this.strolls &&
      !this.quiet &&
      !this.kind &&
      !this.move &&
      this.bearing &&
      roleAtRest(this.bearing)
    ) {
      if (this.idleAt === null) release = lowerHands(this.now, want, upper);
      else if (this.idleAt < 0.32) release = Math.min(upper, 8 + 25 * this.idleAt);
    }
    const h = dt / n;
    for (let s = 0; s < n; s++)
      for (let i = 0; i < CHANNELS; i++) {
        if (FEET.has(i)) {
          if (free) this.now[i]! += (want[i]! - this.now[i]!) * (1 - Math.exp(-h * lift));
          continue;
        }
        const arm = i >= AT.right && i < AT.right + 6;
        const rate =
          (i >= AT.right && i < AT.rightFoot) || i >= AT.wrists
            ? release
            : (i >= AT.lean && i < AT.rightFoot) || i >= AT.aim
              ? upper
              : firm;
        const w = rate * QUICK[i]! * (arm && this.limp ? 0.6 : 1);
        const damp = running || walking ? 1 : 0.74;
        this.speed[i]! += (w * w * (want[i]! - this.now[i]!) - 2 * damp * w * this.speed[i]!) * h;
        const before = this.now[i]!;
        this.now[i] = before + this.speed[i]! * h;
        const most = SPINE[i];
        if (!most) continue;
        // A low landing can start outside these standing limits.
        // Cap any further overshoot but let the spring bring them back.
        const lo = Math.min(most[0], want[i]!, before);
        const hi = Math.max(most[1], want[i]!, before);
        if (this.now[i]! < lo || this.now[i]! > hi) {
          this.now[i] = Math.max(lo, Math.min(hi, this.now[i]!));
          this.speed[i] = 0;
        }
      }
    if (free) this.plant();
    this.pull(dt);
    if (this.rising) this.rose(this.rising, ms);
  }
  // The injured right leg takes less of each stride. Sound follows the
  // same phase as the rig, even around corners and while accelerating.
  private get runTurn() {
    return this.lame ? this.turn + 0.05 * (1 - Math.cos(this.turn * Math.PI * 2)) : this.turn;
  }
  get runningStep() {
    return Math.floor(this.runTurn * 2);
  }
  /** How many times a foot has come down, walking. */
  get footfalls() {
    return this.off ? Math.floor(this.turn * 2) : null;
  }
  private rose(rising: NonNullable<Body["rising"]>, ms: number) {
    rising.t += ms / rising.ms;
    if (rising.t >= 1) return void (this.rising = null);
    // They were lying in the room, and stand the way they face.
    const to = backBy(this.heading);
    const from = Object.fromEntries(
      BONES.map((b) => {
        const f = rising.from[b];
        return [b, { o: to(f.o), x: to(f.x), y: to(f.y), z: to(f.z) }];
      }),
    ) as Bones;
    this.bones = risen(from, this.bones, rising.t);
  }
  private rebase(x: number, y: number) {
    this.at = { x: this.at.x + x, y: this.at.y + y };
    const rag = this.rag!;
    for (const p of Object.values(rag.at)) {
      p[0] -= x;
      p[1] -= y;
    }
    rag.shift(x, y);
    if (this.dropped) {
      const f = this.dropped.frame;
      this.dropped.frame = { ...f, o: [f.o[0] - x, f.o[1] - y, f.o[2]] };
    }
    this.bones = rag.bones(this.bones.grip);
  }
  /** Some of them comes off, and goes its own way from here. */
  sever(limb: Limb, speed: V, spin: V, solid: Solid): Piece | null {
    if (within(limb, this.gone)) return null;
    const to = turnBy(this.heading);
    const { x, y } = this.at;
    const size = this.size;
    const world = Object.fromEntries(
      BONES.map((b) => {
        const f = this.bones[b];
        const o = mul(to(f.o), size);
        return [b, { o: [o[0] + x, o[1] + y, o[2]], x: to(f.x), y: to(f.y), z: to(f.z) }];
      }),
    ) as unknown as Bones;
    for (const b of CUTS[limb].bones) this.gone.add(b);
    return new Piece(limb, world, add(speed, this.velocity), spin, solid);
  }
  /** What was in their hand, on its own way down. */
  private fallen(dt: number) {
    const d = this.dropped;
    if (!d || d.down) return;
    d.speed = add(d.speed, [0, 0, -9.81 * dt]);
    const f = d.frame;
    const o = add(f.o, mul(d.speed, dt));
    const turn = (v: V): V => {
      const w = d.spin;
      return add(
        v,
        mul([w[1] * v[2] - w[2] * v[1], w[2] * v[0] - w[0] * v[2], w[0] * v[1] - w[1] * v[0]], dt),
      );
    };
    const y = unit(turn(f.y));
    let z = turn(f.z);
    z = unit(sub(z, mul(y, dot(z, y))));
    const next = along(o, y, z);
    if (o[2] < 0.05 && d.speed[2] < 0) {
      if (Math.abs(d.speed[2]) < 1.3) {
        // On its side, and still.
        let flat = unit([y[0], y[1], 0]);
        // Pointing straight away from the glass it looks stood on end, so it never settles so.
        const away = (flat[0] - flat[1]) * Math.SQRT1_2;
        if (Math.abs(away) > 0.8)
          flat =
            Math.abs(flat[0]) > Math.abs(flat[1])
              ? [Math.sign(flat[0]), 0, 0]
              : [0, Math.sign(flat[1]), 0];
        d.frame = { o: [o[0], o[1], 0.03], ...lay(flat) };
        d.down = true;
        return;
      }
      d.speed = [d.speed[0] * 0.5, d.speed[1] * 0.5, -d.speed[2] * 0.32];
      d.spin = mul(d.spin, 0.45);
      next.o = [o[0], o[1], 0.05];
    }
    d.frame = next;
  }
  private wanted(): Row {
    let row: Row;
    const clip = this.move;
    if (clip) row = along2(clip.move, clip.rows, clip.t);
    else if (this.strolls && this.pace > AMBLE)
      row = stroll(this.turn, this.pace, this.manner, this.spec, this.bearing);
    else if (!this.strolls && this.pace > 0.3)
      row = gait(
        this.runTurn,
        this.pace,
        this.kind,
        this.crouched,
        this.manner,
        this.lame ? 1 : 0,
        this.behind,
        this.spec,
        this.bearing,
      );
    else {
      row = this.as ? rowOf(this.as) : stance(this.mode, this.manner, this.kind, this.behind);
      const guard =
        !this.strolls &&
        !this.behind &&
        !this.as &&
        (this.mode === "ready" ||
          this.mode === "calm" ||
          this.mode === "low" ||
          this.mode === "hunker" ||
          this.mode === "tall")
          ? ribCage(row)
          : null;
      if (this.bearing) {
        if (this.strolls && this.idleAt !== null)
          atEase(row, this.bearing, this.idleAt, this.quiet, this.spec);
        else if (!this.strolls)
          onGuard(row, this.bearing, this.lived, this.mode, this.kind, this.behind, this.quiet);
      }
      if (!this.quiet) this.breathe(row);
      if (guard) carryGuard(row, guard);
      if (!this.as && !this.behind && (this.mode === "aim" || this.mode === "lowAim")) {
        row[AT.sight] = 1;
      }
      if (this.brace && !this.behind && (this.mode === "aim" || this.mode === "lowAim")) {
        const stock = holdIt(this.kind) === "long";
        // Draw the stock into the shoulder and meet it with the cheek.
        // A handgun comes up to the eye with the elbows nearly straight.
        const k = this.brace;
        row[AT.lean]! += k * 4;
        row[AT.roll]! += k * (stock ? -0.75 : 2);
        row[AT.head + 1]! += k * 4;
        row[AT.hip + 2]! -= k * 0.036;
        if (stock) row[AT.right]! += k * 0.031;
        row[AT.right + 1]! += k * (stock ? 0.005 : 0.04);
        row[AT.right + 2]! += k * (stock ? -0.012 : 0.062);
        row[AT.rightElbow + 2]! += k * 0.08;
      }
    }
    if (this.look && !(clip && !this.softLook)) {
      const angle = Math.atan2(this.look.y - this.at.y, this.look.x - this.at.x);
      const off = wrap(angle - this.heading) / rad - row[AT.yaw]!;
      const wide = ((((off + 180) % 360) + 360) % 360) - 180;
      if (Math.abs(wide) < 128) row[AT.head] = Math.max(-74, Math.min(74, wide));
    }
    return this.carrying ? rowOf(this.carrying, row) : row;
  }
  private softLook = false;
  /** Alive, even when nothing is happening to them. */
  private breathe(row: Row) {
    const t = this.bearing ? rhythm(this.bearing, this.lived) : this.clock / 1000;
    const hard =
      this.mode === "stagger" ? 2.6 : this.mode === "calm" ? 0.7 : 1 + (this.bearing?.hurt ?? 0);
    const fast = this.mode === "stagger" ? 6.4 : this.manner === "rusher" ? 3.4 : 2.05;
    const breath = Math.sin(t * fast);
    // A standing actor has already transferred weight and fitted the
    // pelvis to both feet. Breathe through the chest and carry the cuffs
    // with it. Reserve a fighter's bounce for the combat floor.
    if (this.strolls && this.idleAt !== null && this.bearing) {
      row[AT.lean]! += breath * 0.48 * hard;
      row[AT.hip + 2]! += breath * 0.0015;
      row[AT.right + 2]! += breath * 0.003;
      row[AT.left + 2]! += breath * 0.003;
      return;
    }
    row[AT.hip + 2]! += breath * 0.005 * hard;
    row[AT.lean]! += breath * 0.9 * hard;
    row[AT.right + 2]! += breath * 0.007 * hard;
    if (!row[AT.both]) row[AT.left + 2]! += breath * 0.008 * hard;
    // Weight from one foot to the other, never in time with it.
    const sway = Math.sin(t * 0.71) + 0.6 * Math.sin(t * 1.13 + 2);
    row[AT.hip]! += sway * 0.011 * hard;
    row[AT.yaw]! += sway * 1.3;
    row[AT.roll]! -= sway * 0.5;
    if (!this.strolls && this.manner === "rusher" && this.mode === "ready") {
      // Test the distance on the front foot. Keep a two-handed grip
      // together when a rusher picks up a longer weapon.
      const feint = Math.sin(t * 3.1) * Math.sin(t * 1.55);
      row[AT.hip + 1]! += feint * 0.022;
      row[AT.hip + 2]! -= feint * feint * 0.012;
      if (!this.kind || this.kind === "knife") {
        row[AT.left + 1]! += feint * 0.041;
        row[AT.right + 1]! += feint * 0.028;
      }
    }
  }
  private plant() {
    const to = turnBy(this.heading);
    for (const [side, foot, toe] of [
      ["r", "rightFoot", "rightToe"],
      ["l", "leftFoot", "leftToe"],
    ] as const) {
      const p = to(at3(this.now, AT[foot]));
      this.feet[side] = {
        at: [p[0] * this.size + this.at.x, p[1] * this.size + this.at.y, p[2]],
        toe: to(at3(this.now, AT[toe])),
        step: null,
      };
    }
  }
  /** Keep the feet where they are till that will not do, and then one at a time. */
  private stepOn(want: Row, dt: number) {
    const to = turnBy(this.heading),
      from = backBy(this.heading);
    const sides = [
      ["r", "rightFoot", "rightToe", "l"],
      ["l", "leftFoot", "leftToe", "r"],
    ] as const;
    const far = Object.fromEntries(
      sides.map(([side, foot, toe]) => {
        const p = to(at3(want, AT[foot]));
        const goal: V = [p[0] * this.size + this.at.x, p[1] * this.size + this.at.y, p[2]];
        const way = unit(to(at3(want, AT[toe])));
        const f = this.feet[side];
        const off =
          Math.hypot(goal[0] - f.at[0], goal[1] - f.at[1]) +
          Math.abs(goal[2] - f.at[2]) * 0.8 +
          Math.max(0, 0.9 - dot(way, unit(f.toe))) * 0.3;
        return [side, { goal, way, off }];
      }),
    ) as Record<"r" | "l", { goal: V; way: V; off: number }>;
    for (const [side, foot, toe, other] of sides) {
      const f = this.feet[side];
      const { goal, way, off } = far[side];
      if (!f.step && off > 0.1 && (!this.feet[other].step || off > 0.42)) {
        if (this.feet[other].step || off >= far[other].off - 0.02) {
          // A new pose may be requested with the boot still in
          // the air. Finish that step before starting another.
          f.step = {
            from: f.at,
            toe: f.toe,
            goal,
            way,
            lift: Math.min(0.13, 0.035 + off * 0.2),
            t: 0,
            ms: 135 + Math.min(120, off * 170),
          };
        }
      }
      if (f.step) {
        const s = f.step;
        s.t = Math.min(1, s.t + (dt * 1000) / s.ms);
        const e = s.t * s.t * (3 - 2 * s.t);
        const lift = Math.sin(s.t * Math.PI) * s.lift;
        const mixTo = (a: V, b: V): V => [
          a[0] + (b[0] - a[0]) * e,
          a[1] + (b[1] - a[1]) * e,
          a[2] + (b[2] - a[2]) * e,
        ];
        f.at = add(mixTo(s.from, s.goal), [0, 0, lift]);
        f.toe = mixTo(s.toe, s.way);
        if (s.t >= 1) {
          f.at = s.goal;
          f.toe = s.way;
          f.step = null;
        }
      } else if (off < 0.1) {
        // Heels settle.
        f.at = [f.at[0], f.at[1], f.at[2] + (goal[2] - f.at[2]) * Math.min(1, dt * 14)];
      }
      const p = from([
        (f.at[0] - this.at.x) / this.size,
        (f.at[1] - this.at.y) / this.size,
        f.at[2],
      ]);
      const q = from(f.toe);
      for (let i = 0; i < 3; i++) {
        this.now[AT[foot] + i] = p[i]!;
        this.now[AT[toe] + i] = q[i]!;
        this.speed[AT[foot] + i] = 0;
        this.speed[AT[toe] + i] = 0;
      }
    }
  }
  private bent: Bent | null = null;
  /** The skeleton as it is now, with every limb bent much as it was a moment ago. */
  private frame(): Skeleton {
    const pose = poseOf(this.now);
    if (
      this.strolls &&
      !this.kind &&
      !this.move &&
      this.bearing &&
      (this.idleAt !== null || (this.off > 0 && this.off < 0.34))
    ) {
      clearWaist(pose, this.bearing);
      // A hand comes off a lapel palm-up, then falls fingers down.
      // Round that turn through forward when the opposing directions
      // nearly cancel. Normalising a tiny vector would flick the cuff.
      if (pose.aim) {
        const arc = Math.max(0, 1 - len(pose.aim));
        if (arc) pose.aim = add(pose.aim, [-0.31 * arc, arc, 0]);
      }
    }
    // Make a short arc around the firing sleeve when lifting a
    // stock. It comes back into the shoulder at the top of the arc.
    // Leave the marks in an authored shot or reload alone.
    if (
      !this.move &&
      !this.behind &&
      pose.sight &&
      pose.sight < 1 &&
      this.kind !== "bow" &&
      holdIt(this.kind) === "long"
    ) {
      const swing = 4 * pose.sight * (1 - pose.sight);
      pose.right = add(pose.right, [0, 0.078 * swing, 0]);
    }
    if (this.strolls && !this.move && (this.pace > AMBLE || this.idleAt !== null)) {
      // The root and feet have different springs. After a long step or
      // a planted turn, yield at the knees instead of lifting a sole.
      const excess = Math.min(0.055, pose.hip[2] - standingHeight(pose, this.spec, 0.004));
      if (excess > 0) {
        const lower: V = [0, 0, excess];
        pose.hip = sub(pose.hip, lower);
        pose.right = sub(pose.right, lower);
        pose.left = sub(pose.left, lower);
      }
    }
    const k = skeleton({ ...pose, give: 1, bent: this.bent }, this.spec);
    this.bent = {
      ar: k.arms.r.bent,
      al: k.arms.l.bent,
      lr: k.legs.r.bent,
      ll: k.legs.l.bent,
    };
    return k;
  }
  /** Bones out of all that, and cloth after them. */
  private pull(dt: number) {
    const k = this.frame();
    const [right, ahead] = backBy(this.heading)(this.velocity);
    if (this.move?.move.fingers) {
      const hand = (this.fingers ??= new Float32Array(8));
      hand.set(this.move.move.fingers(this.move.t));
    } else if (this.bearing && this.strolls && !this.kind && !this.move) {
      freeHands(
        this.bearing,
        this.idleAt,
        this.quiet,
        (this.fingers ??= new Float32Array(8)),
        this.pocket,
      );
    } else if (
      this.bearing &&
      !this.kind &&
      !this.move &&
      !this.rag &&
      !this.behind &&
      (this.mode === "calm" ||
        this.mode === "fright" ||
        this.mode === "yield" ||
        this.mode === "hunker")
    ) {
      const hand = (this.fingers ??= new Float32Array(8));
      if (this.mode === "calm") freeHands(this.bearing, null, this.quiet, hand);
      else hand.fill(this.mode === "yield" ? 0.94 : 0.71);
    } else this.fingers = undefined;
    if (this.bearing && !this.quiet && !this.sleeping) {
      const { o, y } = k.head;
      const yaw = this.heading + Math.atan2(y[1], y[0]);
      (this.follow ??= new FollowThrough()).step(dt, yaw, o, ahead || this.pace, right);
    } else this.follow = undefined;
    const f = k.pelvis;
    const down: V = [0, 0, -1];
    const hang = [
      dot(down, f.y) / Math.max(0.35, -dot(down, f.z)),
      dot(down, f.x) / Math.max(0.35, -dot(down, f.z)),
    ] as const;
    const thigh = (leg: "r" | "l") => {
      const d = sub(k.legs[leg].knee, k.legs[leg].from);
      return dot(d, f.y) / Math.max(0.12, -dot(d, f.z));
    };
    const [tr, tl] = [thigh("r"), thigh("l")];
    // Cloth hangs on somebody walking, and flies on somebody running.
    const [wind, still, thick, slap, push] = this.off
      ? [0.05, 11, 0.02, 3, 0.72]
      : [0.13, 6.5, 0.1, 6, 1];
    for (const name of ["FR", "FL", "BL", "BR"] as const) {
      const front = name[0] === "F",
        leg = name[1] === "R" ? tr : tl,
        out = name[1] === "R" ? 1 : -1;
      const p = this.hem[name],
        v = this.hemSpeed[name];
      const want = [hang[0] - ahead * wind, hang[1] - right * wind + out * 0.03];
      const n = Math.max(1, Math.ceil(dt * 120)),
        h = dt / n;
      for (let i = 0; i < n; i++)
        for (const a of [0, 1] as const) {
          v[a] += (120 * (want[a]! - p[a]) - still * v[a]) * h;
          p[a] += v[a] * h;
        }
      // A leg goes in front of its half of the coat, never through it.
      const edge = front ? leg * push + thick : leg * push - thick - 0.02;
      if (front ? p[0] < edge : p[0] > edge) {
        v[0] += (edge - p[0]) * slap;
        p[0] = edge;
      }
      // Sitting down, it goes along with the knees.
      const most = this.as ? 4 : 1.9;
      p[0] = Math.max(-1.9, Math.min(most, p[0]));
      p[1] = Math.max(-1, Math.min(1, p[1]));
    }
    const wrist = WRIST[holdIt(this.kind)];
    this.bones = this.bearing?.coat ? coatBones(k, this.hem, wrist) : bonesOf(k, this.hem, wrist);
    if (this.strolls && !this.kind && this.fingers) {
      onJacket(this.bones, this.fingers, this.now[AT.cuffs]!, this.now[AT.cuffs + 1]!);
      if (
        (this.now[AT.wrists]! > 0.001 || this.now[AT.wrists + 1]! > 0.001) &&
        !this.move &&
        !this.quiet &&
        this.bearing
      ) {
        const action: V = [
          this.now[AT.wrists]!,
          this.now[AT.wrists + 1]!,
          this.now[AT.wrists + 2]!,
        ];
        const role = roleAtRest(this.bearing);
        if (role) gestureHands(this.bones, this.fingers, role, action);
        else if (phantomKeys(this.bearing)) keyHands(this.bones, this.fingers, action);
      }
    }
    if (this.lift)
      this.bones = Object.fromEntries(
        Object.entries(this.bones).map(([b, f]) => [b, { ...f, o: add(f.o, [0, 0, this.lift]) }]),
      ) as Bones;
    const spots = spotsOf(this.bones);
    if (this.wasSpots) {
      const was = this.wasSpots;
      this.spotSpeed = Object.fromEntries(
        Object.entries(spots).map(([name, p]) => [
          name,
          mul(sub(p, was[name as keyof typeof was]), 1 / dt),
        ]),
      ) as ReturnType<typeof spotsOf>;
    }
    this.wasSpots = spots;
  }

  /** Where on them, as they were cut, somebody coming from `way` would hit. */
  mark(way: Point, high = Math.random()): readonly [number, number, number] {
    const [right, ahead] = backBy(this.heading)([-way.x, -way.y, 0]);
    const at = spotOn(this.rest.chest, [
      right * 0.13 + (Math.random() - 0.5) * 0.14,
      ahead * 0.12,
      -0.22 + high * 0.36,
    ]);
    return at;
  }
  /** A spot on one of their bones, in the room: on the floor, and how high off it. */
  spot(bone: keyof Bones, p: V = [0, 0, 0]): Point & { z: number } {
    const [x, y, z] = turnBy(this.heading)(spotOn(this.bones[bone], p));
    return { x: this.at.x + x * this.size, y: this.at.y + y * this.size, z: z * this.size };
  }
}
const at3 = (row: Row, i: number): V => [row[i]!, row[i + 1]!, row[i + 2]!];
/** Lying on its side, pointing along `y`. */
const lay = (y: V) => {
  const z: V = [-y[1], y[0], 0];
  return { x: [0, 0, 1] as V, y, z };
};
/** Where a move has got to: on the curve through its keys. */
function along2(move: Move, rows: readonly Row[], t: number): Row {
  const keys = move.keys;
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1]![0]) i++;
  if (keys.length < 2 || t >= keys.at(-1)![0]) return rows.at(-1)!.slice();
  const [t1, t2] = [keys[i]![0], keys[i + 1]![0]];
  const [t0, t3] = [keys[i - 1]?.[0] ?? t1 - (t2 - t1), keys[i + 2]?.[0] ?? t2 + (t2 - t1)];
  const [a, b, c, d] = [
    rows[i - 1] ?? rows[i]!,
    rows[i]!,
    rows[i + 1]!,
    rows[i + 2] ?? rows[i + 1]!,
  ];
  const u = Math.max(0, Math.min(1, (t - t1) / (t2 - t1))),
    u2 = u * u,
    u3 = u2 * u,
    w = t2 - t1;
  const out = new Float64Array(CHANNELS);
  for (let n = 0; n < CHANNELS; n++) {
    const m1 = ((c[n]! - a[n]!) / (t2 - t0)) * w,
      m2 = ((d[n]! - b[n]!) / (t3 - t1)) * w;
    out[n] =
      (2 * u3 - 3 * u2 + 1) * b[n]! +
      (u3 - 2 * u2 + u) * m1 +
      (-2 * u3 + 3 * u2) * c[n]! +
      (u3 - u2) * m2;
  }
  return out;
}
