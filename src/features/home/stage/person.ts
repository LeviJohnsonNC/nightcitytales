import { presenceOf } from "@/features/likeness/models/stance";
import { shadowPlane, soleContact } from "./shadows";
import { skyOf } from "./lamps";
import { AMBLE, ball, heel } from "@/features/skirmish/figures/stroll";
import { pivot } from "@/features/likeness/models/stance";
import { clothing } from "@/features/likeness/dress";
/** Whoever lives here: walking about, using what there is, and lit by the room they are in. */
import { goodOf, HOME_TALL, wayTo, type HomeRoom, type Item, type Spot } from "@/engine/homeRoom";
import { BUILT } from "@/features/play/people/figureParts";
import { actFor, carrying, hands, laden, occupied } from "./guests/atTable";
import type { Motion } from "./guests/plan";
import { respond, type Glance, type Reaction } from "./guests/gestures";
import { grasp, fretting, servingGrip, strap } from "./grasp";
import { bather, spray } from "./bathing";
import { bearing, type Bearing } from "@/features/skirmish/figures/bearing";
import { castBearing } from "@/features/skirmish/figures/castBearing";
import { Body, SQUARE, turnBy, wrap } from "@/features/skirmish/figures/body";
import { HOOK, KICK, PUNCH, UPPERCUT } from "@/features/skirmish/figures/moves";
import { Studio, type Dressed, type Rgb, type Sitter } from "@/features/skirmish/figures/studio";
import { figureOf, type Part } from "@/features/skirmish/skirmishCast";
import { settling, IDLE, PROJECT, type Act, type Heard, type Puff } from "./acts";
import { Builder, type Mesh } from "./build";
import { chrome, curve, enamel, lit, matt, steel } from "./models/kit";
import { guitarShape, sling } from "./models/having";
import type { Live } from "./painter";
import { fan } from "./models/personal";
import { helpers } from "./models/chores";
import { COLORS, cupMesh } from "./models/cup";
import { unit, type V3 } from "./view";

const PACE = 1.5;
// Omit everything tucked under the quilt. Even with heavy boots or a
// different build the soles and knees can't break through it.
const ABOVE_QUILT = [
  "chest",
  "head",
  "armR",
  "foreR",
  "handR",
  "armL",
  "foreL",
  "handL",
  "grip",
] as const;
/** How fast they get going, and pull up, in metres a second every second. */
const PICK_UP = 5;
type Phase = "walk" | "in" | "back" | "do" | "out";
type Busy = {
  doing: Motion;
  act: Act;
  phase: Phase;
  t: number;
  release?: number;
  from: Spot & { z: number };
  beat: number;
  puff: number;
  blow: number;
  fromPose?: NonNullable<Body["as"]>;
};
type Bit = { what: Puff; at: V3; speed: V3; t: number; life: number; size: number };

function graspWeight(busy: Busy) {
  if (busy.phase === "do") return 1;
  if (busy.phase === "walk") return 0;
  return busy.phase === "out" ? 1 - Math.min(1, busy.t / 0.26) : Math.min(1, busy.t / 0.39);
}

/** Things in their hands, and things in the air. */
const PROPS: Record<string, (color?: string, empty?: boolean) => Mesh> = {
  book: () => {
    const b = new Builder();
    for (const s of [-1, 1])
      b.at(
        0,
        0,
        0,
        () => {
          b.box(s * 0.075, 0, 0, 0.15, 0.21, 0.012, matt("#7a2f2a"), 0.003);
          b.box(s * 0.072, 0, 0.011, 0.14, 0.2, 0.012, matt("#e6dcc4"), 0.003);
        },
        { roll: s * -16 },
      );
    return b.done();
  },
  bowl: () => {
    const b = new Builder();
    b.lathe(
      0,
      0,
      -0.045,
      [
        [0, 0],
        [0.049, 0],
        [0.095, 0.076],
        [0.095, 0.089],
        [0.082, 0.089],
        [0.045, 0.012],
        [0, 0.012],
      ],
      enamel("#d44738"),
      20,
    );
    b.drum(0, 0, 0.036, 0.095, 0.009, enamel("#ffe0a8"), { sides: 20 });
    b.ball(0, 0, 0.041, 0.078, matt("#ffdfa1"), 0.31);
    for (let i = 0; i < 13; i++) {
      const r = 0.013 + (0.047 * i) / 13;
      b.ball(
        Math.cos(i * 2.4) * r,
        Math.sin(i * 2.4) * r,
        0.062 - r * 0.15,
        0.011,
        matt(i % 3 ? "#92b354" : "#da5935"),
        0.7,
      );
    }
    return b.done();
  },
  cup: cupMesh,
  can: () => {
    const b = new Builder();
    b.lathe(
      0,
      0,
      -0.16,
      [
        [0, 0],
        [0.07, 0],
        [0.075, 0.01],
        [0.062, 0.13],
        [0.03, 0.14],
        [0, 0.14],
      ],
      enamel("#2f8f86"),
      18,
    );
    b.tube(
      curve(
        [
          [0, 0.06, -0.14],
          [0, 0.16, -0.08],
          [0, 0.26, -0.01],
        ],
        false,
        5,
      ),
      0.009,
      enamel("#2f8f86"),
    );
    b.lathe(
      0,
      0.27,
      -0.012,
      [
        [0, 0],
        [0.024, 0.004],
        [0.012, 0.03],
      ],
      chrome,
      12,
    );
    b.tube(
      curve(
        [
          [0, 0.05, -0.03],
          [0, 0.03, 0.02],
          [0, -0.06, 0],
          [0, -0.075, -0.1],
        ],
        false,
        5,
      ),
      0.008,
      enamel("#2f8f86"),
    );
    return b.done();
  },
  pan: () => {
    const b = new Builder();
    b.tube(
      [
        [0, 0.01, 0.03],
        [0, 0.1, -0.12],
      ],
      0.007,
      steel("#8d7a4a"),
    );
    b.cushion(0, 0.115, -0.15, 0.055, 0.014, 0.06, steel("#8d959d"), 2.6);
    return b.done();
  },
  popcorn: () => {
    const b = new Builder();
    for (let i = 0; i < 8; i++) {
      const [a, c] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
      const at = (t: number, r: number, z: number): V3 => [Math.cos(t) * r, Math.sin(t) * r, z];
      b.card(
        [at(a, 0.045, -0.09), at(c, 0.045, -0.09), at(c, 0.065, 0.06), at(a, 0.065, 0.06)],
        enamel(i % 2 ? "#c8452f" : "#f0e8d2"),
      );
    }
    for (let i = 0; i < 14; i++)
      b.ball(
        Math.cos(i * 2.4) * 0.042 * Math.sqrt(i / 14),
        Math.sin(i * 2.4) * 0.042 * Math.sqrt(i / 14),
        0.06 + (1 - i / 14) * 0.025,
        0.018,
        matt("#f6e3a4"),
      );
    return b.done();
  },
  guitar: () => {
    const b = new Builder();
    guitarShape(b, "#c8452f");
    return b.done();
  },
  zed: () => {
    const b = new Builder();
    const glow = lit({ glow: "#9fd8ff", on: true }, 1.6);
    for (const z of [-0.06, 0.04]) b.box(0, 0, z, 0.106, 0.012, 0.02, glow);
    b.at(0, 0, 0, () => b.box(0, 0, -0.066, 0.021, 0.012, 0.132, glow), { roll: 40 });
    return b.done();
  },
  ...Object.fromEntries(
    COLORS.map((c, i) => [
      `note${i}`,
      () => {
        const b = new Builder();
        const skin = lit({ glow: c, on: true }, 2.4);
        b.ball(-0.03, 0, -0.05, 0.026, skin, 0.75);
        b.tube(
          curve(
            [
              [-0.006, 0, -0.045],
              [-0.006, 0, 0.06],
              [0.05, 0, 0.03],
              [0.045, 0, 0.0],
            ],
            false,
            3,
          ),
          0.008,
          skin,
        );
        return b.done();
      },
    ]),
  ),
};

/** Who lives here: what they look like, and how they carry themselves. */
export type Dweller = Pick<Part, "look" | "manner"> & {
  street?: Part["look"];
  casual?: Part["look"];
  habit?: Bearing["role"];
  injury?: Bearing["injury"];
  hurt?: number;
};

export class Person {
  private readonly studio: Studio;
  private body: Body | null = null;
  private parts: Dressed[] = [];
  private fitting = 0;
  private busy: Busy | null = null;
  private way: Spot[] = [];
  private arrival: number | null = null;
  private step: number | null = null;
  /** Metres a second, now. */
  private speed = 0;
  private idle = 0;
  private bits: Bit[] = [];
  /** The bag, swinging on its chain: how far over, and how fast. */
  private readonly swing = { x: 0, y: 0, vx: 0, vy: 0 };
  private bag: number | null = null;
  /** Told each time a foot comes down, and when there is something to hear. */
  hear: Heard = () => {};
  footstep: () => void = () => {};
  /** They have got to it. */
  arrived: (doing: Motion) => void = () => {};
  done: () => void = () => {};

  constructor(
    gl: WebGL2RenderingContext,
    private readonly still = false,
  ) {
    this.studio = new Studio(0, 0, gl);
  }
  /** Come in as this person, or turn into them on the spot. */
  async become({ look, manner, injury, hurt, habit }: Dweller, at: Spot, clothesOnly = false) {
    const request = ++this.fitting;
    const { body, head } = figureOf(look, null);
    const layers = clothing(look, body, head);
    await this.studio.load(
      layers.map((p) => p.part),
      [look],
      "room",
    );
    if (request !== this.fitting) return false;
    const pose = look.style
      ? bearing(
          look.style.role,
          look.kit,
          look.style.wardrobe.attitude,
          injury,
          hurt,
          look.likeness?.build,
        )
      : castBearing(look, manner, "", habit);
    pose.presence = presenceOf(look);
    // An inventory refresh at the workbench should not make the player stand up.
    if (clothesOnly && this.body) {
      this.body.bearing = pose;
      this.parts = layers;
      return true;
    }
    const was = this.body;
    const next = new Body(
      was ? { ...was.at } : { ...at },
      was?.heading ?? SQUARE,
      BUILT[body]!,
      manner,
      null,
      look.size,
    );
    next.strolls = true;
    next.bearing = pose;
    next.quiet = this.still;
    next.idleAt = 0;
    next.as = IDLE(0);
    next.settle();
    this.body = next;
    this.parts = layers;
    if (this.busy) this.stop();
    return true;
  }
  get facing() {
    return this.body?.face ?? 0;
  }
  /** A conversation that's already happening when the room comes into
   * view. Plant both feet in the right direction before the first paint. */
  faceNow(toward: Spot) {
    const body = this.body;
    if (!body || this.busy || this.walking) return;
    this.arrival = null;
    body.heading = body.face = Math.atan2(toward.y - body.at.y, toward.x - body.at.x);
    body.settle();
  }
  private glance: Glance | null = null;
  react(target: Spot, reaction: Reaction, length = 2.6) {
    if (!this.still) this.glance = { target, reaction, length, t: 0 };
  }
  get at(): Spot {
    return this.busy && this.busy.phase !== "walk"
      ? this.busy.doing.stand
      : (this.body?.at ?? { x: 0, y: 0 });
  }
  /** What they are in the middle of, if it is anything. */
  get doing(): Motion | null {
    return this.busy?.doing ?? null;
  }
  get using() {
    return this.busy && this.busy.phase === "do" ? this.busy.doing : null;
  }
  get walking() {
    return this.way.length > 0;
  }
  get resting() {
    return this.idle;
  }
  /** Everywhere that is theirs just now: where they are, and where they are off to. */
  get holds(): Spot[] {
    const { busy } = this;
    if (busy) return [this.at, busy.doing.at, busy.doing.stand];
    return this.way.length ? [this.at, this.way.at(-1)!] : [this.at];
  }
  /** Which way they are, on the page and off the floor. */
  get tall() {
    const at = this.body?.at ?? { x: 0, y: 0 };
    const doing = this.using;
    const use = doing?.use;
    if (doing && (use === "sleep" || use === "soak")) {
      const feet = doing.at.z;
      return { at, feet, head: feet + (use === "sleep" ? 0.46 : 0.94), reclining: true };
    }
    if (use === "sit" && doing!.item < 0)
      return { at, feet: 0.03, head: 0.95 * (this.body?.size ?? 1) };
    const low = use === "sit" || use === "watch" || use === "keys" || use === "ride";
    return { at, feet: low ? 0.3 : 0.05, head: low ? 1.35 : 1.75 * (this.body?.size ?? 1) };
  }
  get aboveHead(): V3 {
    const { at, head, reclining } = this.tall;
    if (reclining && this.body) {
      const p = this.body.spot("head");
      return [p.x, p.y, p.z + 0.4];
    }
    return [at.x, at.y, head + 0.22];
  }
  /** Moved over a bit, for somebody else. */
  nudge(by: Spot, open: (p: Spot) => boolean) {
    const { body, busy } = this;
    if (!body || (busy && busy.phase !== "walk")) return;
    const to = { x: body.at.x + by.x, y: body.at.y + by.y };
    if (open(to)) body.at = to;
  }
  /** Things in the room that they are holding, or knocking about, and so are not where they were. */
  hides(home: HomeRoom): number[] {
    const { busy } = this;
    const out: number[] = [];
    if (busy && busy.doing.use === "play" && graspWeight(busy) > 0.5) out.push(busy.doing.item);
    if (this.bag !== null && home.items.some((it) => it.id === this.bag)) out.push(this.bag);
    return out;
  }
  goTo(home: HomeRoom, to: Spot, faceOnArrival: number | null = null): boolean {
    const way = wayTo(home, this.at, to);
    if (!way) return false;
    this.arrival = faceOnArrival;
    if (this.busy) this.leave(null, way);
    else this.way = way.slice(1);
    this.idle = 0;
    return true;
  }
  /** On opening the door a resident is already at the stove, on the
   * couch, etc. Subsequent changes still walk every step. */
  already(doing: Motion, home: HomeRoom) {
    const { body } = this;
    if (!body || this.busy) return this.use(doing);
    const busy = this.start({ ...doing, way: [doing.stand] });
    busy.phase = "do";
    body.at = { x: doing.at.x, y: doing.at.y };
    this.act(busy, 0, home);
    body.heading = body.face;
    body.settle();
  }
  /** A new question, a toast or the next hand of cards needn't make
   * somebody stand up and sit back down on the same cushion. */
  stay(doing: Motion) {
    const d = this.using;
    if (
      !d ||
      !this.busy ||
      d.use !== "sit" ||
      doing.use !== "sit" ||
      d.item !== doing.item ||
      Math.hypot(d.at.x - doing.at.x, d.at.y - doing.at.y) > 0.05
    )
      return false;
    this.busy.doing = doing;
    this.busy.act = actFor(doing);
    this.busy.t = this.busy.puff = 0;
    this.busy.beat = this.busy.act.beat?.first ?? 0;
    return true;
  }
  use(doing: Motion) {
    this.arrival = null;
    this.idle = 0;
    if (this.busy && this.busy.phase !== "walk") return this.leave(doing, doing.way);
    this.start(doing);
  }
  private next: { doing: Motion | null; way: Spot[] } | null = null;
  private start(doing: Motion): Busy {
    const act = actFor(doing);
    this.busy = {
      doing,
      act,
      phase: "walk",
      t: 0,
      from: { ...doing.stand, z: 0 },
      beat: act.beat?.first ?? 0,
      puff: 0,
      blow: 0,
    };
    this.way = doing.way.slice(1);
    return this.busy;
  }
  /** Up, and out of whatever it was. */
  stop() {
    this.arrival = null;
    if (this.busy) this.leave(null, []);
    this.way = [];
  }
  /** The room is not what it was: go on only if that can still be done. */
  check(home: HomeRoom) {
    const { busy, body } = this;
    // Something with a name is not on the list, and sees to itself.
    if (busy && busy.doing.item >= 0 && !home.items.some((it) => it.id === busy.doing.item)) {
      if (busy.phase === "walk") {
        this.busy = null;
        this.way = [];
      } else this.leave(null, []);
    }
    if (!body || !this.way.length || busy) return;
    const way = wayTo(home, body.at, this.way.at(-1)!);
    this.way = way?.slice(1) ?? [];
    if (!way) this.arrival = null;
  }
  /** Something heavy has been put down where they are standing. */
  shove(home: HomeRoom) {
    const { body } = this;
    if (!body || (this.busy && this.busy.phase !== "walk")) return;
    const way = wayTo(home, body.at, body.at);
    const to = way?.at(-1);
    if (to && Math.hypot(to.x - body.at.x, to.y - body.at.y) > 0.05 && !this.way.length)
      this.way = [to];
  }
  private leave(doing: Motion | null, way: Spot[]) {
    const { busy } = this;
    if (!busy) return;
    if (busy.phase === "walk") {
      this.busy = null;
      this.way = way.slice(1);
      if (doing) this.start(doing);
      return;
    }
    this.next = { doing, way };
    if (busy.phase === "in") {
      // Reverse the unfinished reach or sit from the current point. Starting
      // the usual exit here would snap the person all the way onto the seat.
      busy.phase = "back";
    } else if (busy.phase === "do") {
      // A sleep symbol belongs to the sleeper. Don't leave one hovering
      // over an empty bed or carry it into the next action.
      if (busy.doing.use === "sleep" || busy.doing.part?.role === "doze")
        this.bits = this.bits.filter((b) => b.what !== "zed");
      if (this.body?.as) busy.fromPose = this.body.as;
      busy.release = busy.t;
      busy.phase = "out";
      busy.t = 0;
    } else return; // Already leaving. Only the next destination changed.
    this.done();
  }

  update(ms: number, home: HomeRoom) {
    const { body } = this;
    if (!body) return;
    const dt = Math.min(0.05, ms / 1000);
    this.air(dt);
    this.swinging(dt);
    const { busy } = this;
    body.idleAt = null;
    const part = busy?.doing.part;
    body.carrying = busy?.phase === "walk" && part && carrying(part) ? laden(part) : null;
    body.sleeping = busy?.phase === "do" && (busy.doing.use === "sleep" || part?.role === "doze");
    if (busy && busy.phase !== "walk") this.act(busy, dt, home);
    else {
      if (this.way.length) this.walk(dt);
      else if (busy) {
        // There.
        busy.phase = "in";
        busy.t = 0;
        busy.from = { ...body.at, z: 0 };
        this.arrived(busy.doing);
      } else {
        this.idle += dt;
        this.speed = body.pace = 0;
        // Finish the entrance with a planted turn. The eyes and shoulders
        // lead while the foot IK catches up. A new route or action takes over.
        if (this.arrival !== null) {
          body.face = this.arrival;
          if (this.still) body.heading = this.arrival;
          this.arrival = null;
        }
        const turn = wrap(body.face - body.heading);
        if (!this.still && Math.abs(turn) > 0.09) this.pivot(body, turn);
        else {
          body.idleAt = this.idle;
          body.as = IDLE(0);
        }
      }
    }
    if (this.glance) {
      const g = this.glance;
      g.t += dt;
      if (g.t >= g.length) this.glance = null;
      else if (!this.walking && body.as && !body.sleeping && (!busy || busy.phase === "do")) {
        const free =
          !busy ||
          (!busy.act.prop &&
            (!part ||
              (["wait", "share"].includes(part.role) &&
                !part.meal &&
                part.cards === undefined &&
                !part.touch)));
        body.as = { ...body.as, ...respond(body.as, g, body.at, body.face, free) };
      }
    }
    body.update(dt * 1000);
    if (busy && busy.phase !== "walk" && body.fingers) {
      const fingers = busy.act.fingers;
      if (fingers) {
        const target = fingers(busy.release ?? (busy.phase === "do" ? busy.t : 0));
        const weight = graspWeight(busy);
        for (let i = 0; i < 8; i++) body.fingers[i]! += (target[i]! - body.fingers[i]!) * weight;
      }
    }
  }
  private pivot(body: Body, angle: number) {
    body.as = pivot(IDLE(0), angle);
    body.brisk = Math.min(9, 4.85 / Math.max(0.1, Math.abs(angle)));
  }
  private walk(dt: number) {
    const body = this.body!;
    this.idle = 0;
    // They look a little way along the path, so that a corner is a curve.
    const spots = [body.at, ...this.way];
    let [far, ahead] = [0, 0.32];
    let look = spots.at(-1)!;
    for (let i = 1; i < spots.length; i++) {
      const [a, b] = [spots[i - 1]!, spots[i]!];
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      far += long;
      if (ahead > 0 && ahead <= long)
        look = { x: a.x + ((b.x - a.x) * ahead) / long, y: a.y + ((b.y - a.y) * ahead) / long };
      ahead -= long;
    }
    if (far > 0.02) body.face = Math.atan2(look.y - body.at.y, look.x - body.at.x);
    // Round first and then off, and not all at once; and they slow down to stop.
    const off = Math.cos(body.face - body.heading);
    const want = Math.min(
      PACE * Math.max(0, Math.min(1, off * 1.5 - 0.3)),
      0.25 + Math.sqrt(far * 5),
    );
    this.speed += Math.max(-PICK_UP * 2 * dt, Math.min(PICK_UP * dt, want - this.speed));
    let left = this.speed * dt;
    while (left > 0 && this.way.length) {
      const to = this.way[0]!;
      const d = { x: to.x - body.at.x, y: to.y - body.at.y };
      const far = Math.hypot(d.x, d.y);
      if (far <= left) {
        body.at = { x: to.x, y: to.y };
        this.way.shift();
        left -= far;
        continue;
      }
      body.at = { x: body.at.x + (d.x / far) * left, y: body.at.y + (d.y / far) * left };
      left = 0;
    }
    body.pace = this.way.length ? this.speed : 0;
    if (body.pace <= AMBLE) this.pivot(body, wrap(body.face - body.heading));
    else {
      body.as = null;
      body.brisk = 9;
    }
    const step = body.footfalls;
    if (step !== null && this.step !== null && step !== this.step) this.footstep();
    this.step = step;
  }
  private act(busy: Busy, dt: number, home: HomeRoom) {
    const body = this.body!;
    const { doing } = busy;
    const { act } = busy;
    // Seats are placed in room metres. The skeleton is scaled when drawn.
    const z = doing.at.z / body.size;
    const seat =
      doing.use === "sit" || doing.use === "sleep"
        ? home.items.find((it) => it.id === doing.item)?.good
        : undefined;
    busy.t = busy.phase === "back" ? Math.max(0, busy.t - dt) : busy.t + dt;
    this.speed = body.pace = 0;
    const slow = doing.use === "sleep" ? 0.85 : 0.5;
    const supported =
      doing.use === "sit" ||
      doing.use === "jack" ||
      doing.use === "ride" ||
      doing.use === "keys" ||
      doing.use === "soak" ||
      doing.use === "sleep";
    const face = Math.atan2(doing.face.y, doing.face.x) + (act.away ? Math.PI : 0);
    const e = (t: number) => t * t * (3 - 2 * t);
    body.brisk = 7;
    if (busy.phase === "in" || busy.phase === "back") {
      const t = Math.min(1, busy.t / slow);
      if (busy.phase === "in") body.face = face;
      body.at = {
        x: busy.from.x + (doing.at.x - busy.from.x) * e(t),
        y: busy.from.y + (doing.at.y - busy.from.y) * e(t),
      };
      const pose = act.pose(0, z, seat, body.size);
      body.as = settling(pose, t * 1.17, supported);
      if (busy.phase === "back") {
        if (t === 0) this.resume(body, home);
      } else if (t >= 1) {
        busy.phase = "do";
        busy.t = 0;
      }
      return;
    }
    if (busy.phase === "out") {
      const t = Math.min(1, busy.t / slow);
      body.at = {
        x: doing.at.x + (doing.stand.x - doing.at.x) * e(t),
        y: doing.at.y + (doing.stand.y - doing.at.y) * e(t),
      };
      body.as = busy.fromPose ? settling(busy.fromPose, 1 - t * 1.23, supported) : IDLE(0);
      if (t >= 1) this.resume(body, home);
      return;
    }
    body.face = face;
    const pose = act.pose(busy.t, z, seat, body.size);
    body.as = supported || doing.use === "dance" ? { ...pose, loose: true } : pose;
    if (doing.use === "punch") this.box(busy, dt, home);
    if (act.beat && busy.t >= busy.beat) {
      this.hear(act.beat.what, busy.beat ? 1 : 0.6);
      busy.beat += act.beat.every;
    }
    if (act.puff && busy.t >= busy.puff) {
      busy.puff = busy.t + act.puff.every * (0.7 + Math.random() * 0.6);
      this.puff(act.puff.what, act.puff.at, doing.use === "sleep" ? doing.at.z : 0);
    }
    if (act.ends && busy.t > act.ends) this.leave(null, []);
  }
  private resume(body: Body, home: HomeRoom) {
    this.busy = null;
    const { next } = this;
    this.next = null;
    if (next?.doing) {
      const way = wayTo(home, body.at, next.doing.stand, true) ?? next.way;
      this.start({ ...next.doing, way });
    } else this.way = next?.way.slice(1) ?? [];
  }
  private box(busy: Busy, dt: number, home: HomeRoom) {
    const body = this.body!;
    this.bag = busy.doing.item;
    busy.blow -= dt;
    if (busy.blow > 0 || body.playing) return;
    const move = [PUNCH, HOOK, PUNCH, UPPERCUT, PUNCH, KICK][Math.floor(Math.random() * 6)]!;
    const hits = move.keys[Math.floor(move.keys.length * 0.45)]![0];
    body.play(move, 1);
    busy.blow = 0.75 + Math.random() * 0.7;
    const bag = home.items.find((it) => it.id === busy.doing.item);
    if (!bag) return;
    const d = { x: bag.x - body.at.x, y: bag.y - body.at.y };
    const far = Math.hypot(d.x, d.y) || 1;
    window.setTimeout(() => {
      const hard = 1.1 + Math.random() * 0.7;
      this.swing.vx += (d.x / far) * hard;
      this.swing.vy += (d.y / far) * hard;
      this.hear("punch", hard);
    }, hits);
  }
  private swinging(dt: number) {
    const s = this.swing;
    if (this.bag === null) return;
    s.vx += (-9 * s.x - 0.7 * s.vx) * dt;
    s.vy += (-9 * s.y - 0.7 * s.vy) * dt;
    s.x = Math.max(-0.34, Math.min(0.34, s.x + s.vx * dt));
    s.y = Math.max(-0.34, Math.min(0.34, s.y + s.vy * dt));
    const still = Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.vx) + Math.abs(s.vy) < 0.012;
    if (still && this.busy?.doing.item !== this.bag) {
      this.bag = null;
      s.x = s.y = s.vx = s.vy = 0;
    }
  }
  private puff(what: Puff, at: V3, z: number) {
    const body = this.body!;
    const r = (n: number) => (Math.random() - 0.5) * n;
    const p = turnBy(body.heading)([at[0] + r(0.05), at[1] + r(0.05), at[2] + z]);
    const bit: Bit = {
      what,
      at: [body.at.x + p[0], body.at.y + p[1], p[2]],
      speed: [0, 0, 0],
      t: 0,
      life: 1,
      size: 0.05,
    };
    if (what === "steam")
      Object.assign(bit, { speed: [r(0.1), r(0.1), 0.42], life: 1.7, size: 0.09 });
    else if (what === "drops")
      Object.assign(bit, { speed: [r(0.2), r(0.2), -0.4], life: 0.34, size: 0.012 });
    else if (what === "sweat")
      Object.assign(bit, { speed: [r(1.2), r(1.2), 1.1], life: 0.6, size: 0.012 });
    else
      Object.assign(bit, {
        speed: [r(0.16), r(0.16), 0.34],
        life: 2.4,
        size: 0.8 + Math.random() * 0.5,
      });
    this.bits.push(bit);
  }
  private air(dt: number) {
    for (const b of this.bits) {
      b.t += dt / b.life;
      const fall = b.what === "drops" || b.what === "sweat" ? -7 * dt : 0;
      b.speed = [b.speed[0], b.speed[1], b.speed[2] + fall];
      b.at = [
        b.at[0] + b.speed[0] * dt,
        b.at[1] + b.speed[1] * dt,
        Math.max(0.01, b.at[2] + b.speed[2] * dt),
      ];
    }
    this.bits = this.bits.filter((b) => b.t < 1);
  }

  /** Light as the room has it at this height, put the way the figures are painted. */
  private shine(live: Live, z: number) {
    const body = this.body!;
    const at: V3 = [body.at.x, body.at.y, z];
    const { lamps, low, high, sun, crossing } = live.lampsNear(at);
    const sum = [0, 1, 2].map((i) => (low[i as 0] + high[i as 0]) * 0.75);
    const way: [number, number, number] = [0, 0, 0.35];
    const each: { to: V3; power: number }[] = [];
    for (const l of lamps) {
      const d: V3 = [l.at[0] - at[0], l.at[1] - at[1], l.at[2] - at[2]];
      const far = Math.hypot(...d);
      const k = Math.max(0, 1 - (far / (l.reach * 1.25)) ** 4) ** 2 / (far * far + 0.42);
      const cone = l.down ? Math.max(0.07, Math.min(1, (d[2] / (far || 1) - 0.32) / 0.3)) : 1;
      const power = k * cone;
      l.color.forEach((c, i) => (sum[i]! += c * power * 0.42));
      const p = Math.max(...l.color) * power;
      d.forEach((v, i) => (way[i]! += (v / (far || 1)) * p));
      each.push({ to: l.at, power: p });
    }
    if (sun > 0) {
      const { way: dir, color } = skyOf(live.hour === "day").window;
      const weight = sun * (live.hour === "day" ? 0.19 * (1 - crossing * 0.15) : 0.28);
      if (live.hour === "night" && crossing > 0) {
        const k = sun * crossing;
        sum[0]! += k * 0.25;
        sum[1]! += k * 0.62;
        sum[2]! += k * 0.89;
      }
      color.forEach((c, i) => {
        sum[i]! += weight * c;
        way[i]! += dir[i as 0] * weight * Math.max(...color);
      });
      each.push({
        to: [at[0] + dir[0] * 8, at[1] + dir[1] * 8, at[2] + dir[2] * 8],
        power: Math.max(...color) * weight,
      });
    }
    // Compress exposure together, preserving the hue of nearby lamps.
    // The old channel-by-channel clamp turned the brightest rooms white.
    const lit = sum.map((v) => 0.29 + Math.sqrt(Math.max(0, v)) * 0.93);
    const peak = Math.max(...lit);
    const exposure = peak <= 1 ? 1 : (1 + 0.29 * (1 - Math.exp(1 - peak))) / peak;
    const tone = lit.map((v) => v * exposure) as unknown as Rgb;
    return { tone, way: unit(way), each };
  }
  // Pose only the held frame. Keep a seated person in their chair and
  // leave the original skeleton, walking path and carried items alone.
  private atProjector() {
    const b = this.body;
    if (!b || (this.busy && this.busy.phase !== "walk") || b.bearing?.injury === "arm") return b;
    const pose = new Body({ ...b.at }, b.face, b.spec, b.manner, null, b.size);
    pose.as = PROJECT;
    pose.quiet = true;
    pose.settle();
    pose.fingers = new Float32Array([1, 0.9, 0.51, 0.32, 0.7, 0.64, 0.52, 0.4]);
    return pose;
  }

  draw(live: Live, home: HomeRoom, now: number, projecting = false) {
    const body = projecting ? this.atProjector() : this.body;
    if (!body) return;
    const { busy } = this;
    if (busy && busy.phase !== "walk") {
      const { use, item } = busy.doing;
      // Change behind the screen, including on a reversed entrance. The
      // dressed figure stays intact for the walk out and the next action.
      const inside = busy.phase === "do" || (busy.phase === "out" ? busy.t < 0.26 : busy.t >= 0.24);
      if (inside && (use === "shower" || use === "soak")) {
        bather(live, body, use === "soak");
        if (use === "shower" && busy.phase === "do") {
          const stall = home.items.find((it) => it.id === item);
          if (stall) spray(live, stall, busy.t);
        }
        this.drawBits(live, now);
        return;
      }
    }
    this.drawBag(live, home);
    const { gl, view } = live;
    const sleeping = this.using?.use === "sleep" ? this.using : null;
    const covered = sleeping && home.items.find((it) => it.id === sleeping.item)?.good !== "pod";
    const sitter: Sitter = {
      id: "you",
      only: covered ? ABOVE_QUILT : undefined,
      fingers: body.fingers,
      projection: body.projection,
      pocket: body.pocket,
      sight: body.sight,
      drape: body.drape,
      hairTips: body.hairTips,
      expression: body.expression,
      parts: this.parts,
      bones:
        this.busy?.doing.use === "play" ? fretting(body.bones, graspWeight(this.busy)) : body.bones,
      rest: body.rest,
      heading: body.heading,
      size: body.size,
      low: [1, 1, 1],
      high: [1, 1, 1],
    };
    const [foot, head] = [this.shine(live, 0.35), this.shine(live, 1.45)];
    // Warm window return by day, cool sign light and a magenta
    // counterlight after dark. Lamps still choose the direction and hue.
    this.studio.rims =
      live.hour === "day"
        ? [
            [1.02, 0.68, 0.47],
            [0.24, 0.69, 1.04],
          ]
        : [
            [1.29, 0.16, 0.43],
            [0.1, 1.06, 1.36],
          ];
    const at: V3 = [body.at.x, body.at.y, 0];
    const from = {
      to: view.to,
      right: view.right,
      up: view.up,
      key: unit([
        head.way[0] + view.to[0] * 0.5,
        head.way[1] + view.to[1] * 0.5,
        head.way[2] + view.to[2] * 0.5 + 0.2,
      ]),
    } as const;
    // Down onto whatever they are on, away from the two lamps that matter most.
    const on =
      this.busy && this.busy.phase !== "walk" && this.busy.doing.use === "sleep"
        ? this.busy.doing.at.z + 0.02
        : 0.02;
    gl.disable(gl.CULL_FACE);
    if (on < 0.04) {
      for (const bone of ["footR", "footL"] as const) {
        const contact = soleContact(body.spot(bone, heel), body.spot(bone, ball));
        if (contact) live.flat(contact.corners, "sole", [0.01, 0.012, 0.026, contact.opacity]);
      }
    }
    const plane = shadowPlane(at, on, head.each, body.size, on > 0.04);
    if (plane)
      live.shadow(plane, (falls) => {
        // Render white to one mask channel, independent of how many
        // overlapping parts (or layers of armor) belong to this silhouette.
        this.studio.into(
          { ...sitter, falls, flat: { color: [1, 1, 1], by: 1 } },
          plane.view,
          [-on * falls.x, -on * falls.y, 0],
          from,
        );
      });
    gl.disable(gl.BLEND);
    this.studio.into(
      { ...sitter, low: foot.tone, high: head.tone, source: { way: head.way, color: head.tone } },
      live.matrix,
      at,
      from,
    );
    this.drawProp(live);
    this.drawBits(live, now);
  }
  private world(p: V3): V3 {
    const body = this.body!;
    const q = turnBy(body.heading)(p);
    return [body.at.x + q[0] * body.size, body.at.y + q[1] * body.size, q[2] * body.size];
  }
  /** Set down on them: where, and which ways its own x, y and z go, as they would call them. */
  private held(o: V3, x: V3, y: V3, z: V3): Float32Array {
    const to = turnBy(this.body!.heading);
    const [a, b, c] = [to(x), to(y), to(z)];
    const p = this.world(o);
    // prettier-ignore
    return new Float32Array([...a, 0, ...b, 0, ...c, 0, ...p, 1]);
  }
  private drawProp(live: Live) {
    const { busy } = this;
    const body = this.body!;
    if (!busy) return;
    const part = busy.doing.part;
    if (part?.work && busy.phase !== "walk") {
      const gear = helpers[part.work];
      for (const left of [true, false]) {
        const model = left ? gear.left : gear.right;
        if (!model) continue;
        const grip = servingGrip(body.bones, body.size, left, false);
        live.mesh(
          `prop/${part.work}/${left ? "left" : "right"}`,
          model,
          this.held(grip.o, grip.x, grip.y, grip.z),
          { clear: graspWeight(busy) },
        );
      }
      return;
    }
    if (part?.cards !== undefined && busy.phase !== "walk") {
      const grip = servingGrip(body.bones, body.size, true, false);
      live.mesh(
        "prop/hand-of-cards",
        fan,
        this.held(grip.o, grip.x, grip.z, [-grip.y[0], -grip.y[1], -grip.y[2]]),
        { clear: graspWeight(busy) },
      );
      return;
    }
    if (part && occupied(part) && (busy.phase !== "walk" || carrying(part))) {
      const held = hands(part);
      const cup = part.meal === "coffee";
      const kind = cup ? "cup" : "bowl";
      const clear = busy.phase === "out" && !this.next?.doing?.part ? graspWeight(busy) : 1;
      for (const left of [false, true]) {
        if (!(left ? held.left : held.right)) continue;
        const grip = servingGrip(body.bones, body.size, left, cup);
        const serving = part.role === "pass" || part.role === "brew";
        const theirs = serving ? (part.guest ? !left : left) : part.guest;
        const color = cup && theirs ? COLORS[part.mug ?? 0] : undefined;
        live.mesh(
          `prop/${kind}/${color ?? "plain"}`,
          () => PROPS[kind]!(color),
          this.held(grip.o, grip.x, grip.y, grip.z),
          { clear },
        );
      }
      return;
    }
    if (busy.phase === "walk") return;
    const { prop } = busy.act;
    if (!prop) return;
    // Wait for the reaching hand. On release let go before it moves away.
    const clear = Math.min(1, (graspWeight(busy) - 0.5) * 3);
    if (clear <= 0) return;
    const held = grasp(prop, body.bones, body.size);
    live.mesh(`prop/${prop}`, PROPS[prop]!, this.held(held.o, held.x, held.y, held.z), { clear });
    if (prop === "guitar")
      for (const back of [false, true]) {
        const { o, x, y, z } = strap(body.bones.chest, held, body.size, back);
        live.mesh(
          back ? "prop/sling-back" : "prop/sling-front",
          () => sling(back),
          this.held(o, x, y, z),
          { clear },
        );
      }
  }
  private drawBits(live: Live, now: number) {
    const { view } = live;
    this.bits.forEach((b, i) => {
      const fade = Math.sin(Math.PI * Math.min(1, b.t * 1.05)) ** 0.7;
      if (b.what === "steam")
        return live.spot(b.at, b.size * (1 + b.t * 1.8), [0.8, 0.86, 0.92, 0.13 * fade]);
      if (b.what === "drops" || b.what === "sweat")
        return live.spot(b.at, b.size, [0.72, 0.9, 1, 0.75]);
      const k = b.size * (b.what === "zed" ? 0.6 + b.t * 0.9 : 1);
      const lean = Math.sin(now / 420 + i) * 0.25;
      const { right, up, to } = view;
      const [c, s] = [Math.cos(lean) * k, Math.sin(lean) * k];
      const m = new Float32Array(16);
      for (let j = 0; j < 3; j++) {
        m[j] = right[j as 0] * c + up[j as 0] * s;
        m[4 + j] = -to[j as 0] * k;
        m[8 + j] = up[j as 0] * c - right[j as 0] * s;
        m[12 + j] = b.at[j as 0];
      }
      m[15] = 1;
      const key = b.what === "zed" ? "zed" : `note${i % COLORS.length}`;
      live.mesh(`prop/${key}`, PROPS[key]!, m, { clear: Math.min(1, fade * 1.4) });
    });
  }
  private drawBag(live: Live, home: HomeRoom) {
    const bag = this.bag !== null && home.items.find((it: Item) => it.id === this.bag);
    if (!bag) return;
    const tall = HOME_TALL;
    const { x, y } = this.swing;
    const z = unit([-x, -y, 1]);
    const right = unit([1, 0, x]);
    const ahead: V3 = [
      z[1] * right[2] - z[2] * right[1],
      z[2] * right[0] - z[0] * right[2],
      z[0] * right[1] - z[1] * right[0],
    ];
    // It hangs from the ceiling, so that is what stays put.
    const o: V3 = [bag.x - z[0] * tall, bag.y - z[1] * tall, tall - z[2] * tall];
    // prettier-ignore
    const m = new Float32Array([...right, 0, ...ahead, 0, ...z, 0, ...o, 1]);
    live.model(bag, m);
  }
  dispose() {
    this.clear();
  }
  /** Gone, and wherever they are next they walk in there. */
  clear() {
    this.glance = null;
    // An outstanding fitting for an actor who left must not put them back.
    this.fitting++;
    this.body = this.busy = this.next = this.bag = this.step = null;
    this.way = [];
    this.arrival = null;
    this.bits = [];
    this.speed = this.idle = 0;
  }
}
/** Whether somebody could be told to do anything with it at all. */
export const usable = (it: Item) => !!goodOf(it.good)?.uses?.length;
