/** One of the two of them, in the room: where it is, what it has made up its mind to do, and how
 * it gets there. It lives by the same floor the person does and jumps the rest. Nothing here
 * decides what it is worth to it: that is the engine's (`engine/homeRoom/pets.ts`). */
import {
  COLLARS,
  goodOf,
  groundOfHome,
  openAt,
  perchesIn,
  petStage,
  petWill,
  wayTo,
  wayUpTo,
  type Doing,
  type HomeRoom,
  type Perch,
  type Pet,
  type Spot,
} from "@/engine/homeRoom";
import { Builder } from "../build";
import { lit } from "../models/kit";
import type { Live } from "../painter";
import { placed, times, type V3 } from "../view";
import { moved, type Coat } from "./body";
import { CAT, CAT_SIZE, catCollar } from "./cat";
import { DOG, DOG_SIZE, dogMade, forDog } from "./dog";
import {
  CURL,
  EAT,
  FLOP,
  GLAD,
  going,
  LEAP,
  LIE,
  LOAF,
  REAR,
  roundOf,
  SIT,
  STALK,
  STAND,
  STRETCH,
  WASH,
  type Gait,
} from "./poses";
import { blended, type PetPose } from "./rig";

export type PetNoise = "meow" | "chirp" | "purr" | "bark" | "whir" | "crunch" | "scratch" | "paws";
/** What it can tell about the rest of the room. */
export type Around = {
  home: HomeRoom;
  who: { at: Spot; using: Doing | null; walking: boolean };
  night: boolean;
  /** Something small and red on the floor. */
  dot: Spot | null;
};
type Step =
  | { do: "go"; way: Spot[]; gait: Gait; z?: number; up?: boolean }
  | { do: "hop"; to: V3; high?: number; perch?: Perch; t?: number; from?: V3 }
  | { do: "face"; way: number }
  | {
      do: "be";
      pose: (t: number) => PetPose;
      for: number;
      t?: number;
      beat?: { what: PetNoise; every: number; hard?: number; at?: number };
      /** What it is doing it with is a person, and it stops when they do. */
      lap?: true;
      rest?: true;
    }
  | { do: "then"; run: () => void };

const PACE: Record<Gait, number> = { walk: 0.62, trot: 1.35, run: 2.5 };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const wave = (t: number, hz: number, by = 0) => Math.sin((t * hz + by) * Math.PI * 2);
const off = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
/** What somebody has their lap free for. */
const LAPS = new Set(["sit", "watch", "read"]);

const breathing =
  (pose: PetPose, by = 1) =>
  (t: number): PetPose => ({
    ...pose,
    arch: pose.arch + wave(t, 0.32) * 2.2 * by,
    z: pose.z + wave(t, 0.32) * 0.0016 * by,
  });
const sitting = (t: number): PetPose => ({
  ...breathing(SIT, 0.6)(t),
  headYaw: wave(t, 0.06) * 26 + wave(t, 0.023, 0.4) * 14,
  ears: wave(t, 0.11) * 6,
  tailBend: SIT.tailBend + wave(t, 0.14) * 26,
});
const washing = (t: number): PetPose => ({
  ...WASH,
  neck: WASH.neck + wave(t, 1.5) * 5,
  head: WASH.head + wave(t, 1.5, 0.2) * 9,
  jaw: 8 + wave(t, 1.5) * 8,
});
const eating = (t: number): PetPose => ({
  ...EAT,
  head: EAT.head + wave(t, 2.2) * 5,
  jaw: 9 + wave(t, 2.2) * 9,
  tailBend: 60 + wave(t, 0.3) * 24,
});
const scratching = (t: number): PetPose => {
  const at = (by: number) => 0.36 - Math.max(0, wave(t, 1.6, by)) * 0.09;
  return {
    ...REAR,
    fl: [-0.034, -0.165, at(0), -60],
    fr: [0.034, -0.165, at(0.5), -60],
    arch: -8 + wave(t, 1.6) * 5,
    lids: 0.4,
  };
};
const glad = (t: number): PetPose => ({
  ...STAND,
  ...GLAD,
  arch: 10 + wave(t, 0.7) * 9,
  lean: wave(t, 0.7) * 9,
  bend: wave(t, 0.35) * 16,
  headYaw: wave(t, 0.7) * 18,
  headRoll: wave(t, 0.7) * 14,
  tailBend: wave(t, 0.5) * 40,
});
const wiggle = (t: number): PetPose => ({
  ...STALK,
  yaw: wave(t, 3.2) * 5,
  tailYaw: wave(t, 1.6) * 16,
});
const heart = () => {
  const b = new Builder();
  const skin = lit({ glow: "#ff3d7f", on: true }, 3);
  const n = 18;
  const mid = b.corner([0, 0, 0.004], [0, 0, 1], skin);
  const ring = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3,
      y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return b.corner([x / 17, y / 17, 0], [0, 0, 1], skin);
  });
  ring.forEach((p, i) => b.tri(mid, p, ring[(i + 1) % n]!));
  return b.done();
};

export class Animal {
  at: { x: number; y: number; z: number };
  heading: number;
  /** Not anybody's yet, and waiting to be asked. */
  stray = false;
  hear: (what: PetNoise, hard: number) => void = () => {};
  /** It has got to its food, or to what it was after. */
  ate: () => void = () => {};
  caught: () => void = () => {};
  private steps: Step[] = [];
  private pose: PetPose = STAND;
  private walked = 0;
  private speed = 0;
  private stepped = 0;
  private perch: Perch | null = null;
  /** The floor it got up here from. */
  private foot: Spot;
  private t = rnd(0, 20);
  private blink = 2;
  private look = 0;
  private held = 0;
  private wag = 0;
  private quiet = 0;
  private lastPerch = -1;
  private hearts: { at: V3; t: number; way: number }[] = [];
  private made: { key: string; coat: Coat; collar: Coat | null } | null = null;

  constructor(
    public pet: Pet,
    at: Spot,
    private readonly still: boolean,
    private light = "#35e0ff",
  ) {
    this.at = { ...at, z: 0 };
    this.foot = { ...at };
    this.heading = rnd(-Math.PI, Math.PI);
  }
  get size() {
    return this.pet.kind === "cat" ? CAT_SIZE : DOG_SIZE;
  }
  get perchedOn() {
    return this.perch?.item;
  }
  get resting() {
    const s = this.steps[0];
    return !!this.perch || (s?.do === "be" && !!s.rest);
  }
  /** Where a hand would go, or a name. */
  get top(): V3 {
    return [this.at.x, this.at.y, this.at.z + (this.resting ? 0.16 : 0.3) * this.size];
  }
  shine(light: string) {
    this.light = light;
  }

  // --- being told things ---------------------------------------------------------------------
  /** Somebody is coming over: stay where it is, for as long as that takes. */
  hold(who: Spot) {
    this.held = 14;
    if (this.resting && this.steps[0]?.do === "be") return;
    if (this.steps[0]?.do === "hop") this.steps = [this.steps[0]];
    else this.steps = [];
    if (this.pet.kind === "cat" || !this.at.z)
      this.steps.push(
        { do: "face", way: Math.atan2(who.y - this.at.y, who.x - this.at.x) },
        { do: "be", pose: sitting, for: 14 },
      );
  }
  letGo() {
    if (!this.held) return;
    this.held = 0;
    if (!this.perch) this.steps = [];
  }
  /** They are being made a fuss of. */
  fussed(long: number, sulking: boolean) {
    this.held = 0;
    if (sulking) {
      // Not having it. Not yet.
      this.hear(this.pet.kind === "cat" ? "meow" : "whir", 0.4);
      this.steps = [
        { do: "face", way: this.heading + Math.PI * 0.8 },
        {
          do: "be",
          pose: (t) => ({ ...SIT, ears: 34, tailBend: 200 + wave(t, 0.8) * 40 }),
          for: long + 3,
        },
      ];
      return;
    }
    this.wag = long + 2;
    const s = this.steps[0];
    const purr = { what: this.pet.kind === "cat" ? "purr" : "whir", every: 1.5 } as const;
    if (this.resting && s?.do === "be") {
      s.for = Math.max(s.for, (s.t ?? 0) + long + 6);
      s.beat = { ...purr, hard: 0.8 };
    } else
      this.steps = [
        {
          do: "be",
          pose: this.pet.kind === "cat" ? glad : (t) => ({ ...sitting(t), head: -18, jaw: 14 }),
          for: long,
          beat: purr,
        },
      ];
    this.hear(this.pet.kind === "cat" ? "chirp" : "bark", 0.6);
    for (let i = 0; i < 5; i++) this.hearts.push({ at: this.top, t: -i * 0.35, way: rnd(-1, 1) });
  }
  /** Something it likes has just happened here. */
  come(steps: Step[] | null) {
    if (!steps || this.pet.sulk > 0) return;
    this.held = 0;
    this.steps = [...this.down(), ...steps];
  }
  eatAt(home: HomeRoom, id: number) {
    const way = this.beside(home, id);
    if (!way) return;
    const it = home.items.find((i) => i.id === id)!;
    const end = way.at(-1)!;
    this.come([
      { do: "go", way, gait: "trot" },
      { do: "face", way: Math.atan2(it.y - end.y, it.x - end.x) },
      { do: "then", run: () => this.ate() },
      {
        do: "be",
        pose: this.pet.kind === "cat" ? eating : (t) => ({ ...eating(t), z: 0.18 }),
        for: 7,
        beat: { what: "crunch", every: 0.55, hard: 0.5 },
      },
      { do: "be", pose: washing, for: this.pet.kind === "cat" ? 5 : 0.1 },
    ]);
  }
  /** To the door as they come in. */
  greet(home: HomeRoom, who: Spot) {
    const way = this.near(home, who, 0.55);
    if (!way) return;
    this.wag = 8;
    this.come([
      { do: "go", way, gait: "trot", up: true },
      { do: "face", way: Math.atan2(who.y - way.at(-1)!.y, who.x - way.at(-1)!.x) },
      {
        do: "be",
        pose: this.pet.kind === "cat" ? glad : sitting,
        for: 4,
        beat: { what: this.pet.kind === "cat" ? "chirp" : "bark", every: 2.6, hard: 0.7 },
      },
    ]);
  }
  /** Out, and gone. */
  leave(home: HomeRoom, door: Spot, gone: () => void) {
    this.held = 0;
    const way = wayTo(home, this.at, door) ?? [this.at, door];
    this.steps = [
      { do: "go", way, gait: "walk" },
      { do: "then", run: gone },
    ];
  }
  /** The shop's copy of the room. Walk from the actual perch to the
   * reachable bit of floor beside the dock, then wait where we can see it. */
  showDock(perch: Perch, floor: Spot) {
    this.heading = Math.atan2(floor.y - perch.at.y, floor.x - perch.at.x);
    this.foot = { ...floor };
    this.at = this.still ? { ...floor, z: 0 } : { ...perch.at };
    this.pose = this.still ? sitting(0) : LOAF;
    this.wag = this.still ? 0 : 6;
    this.steps = [
      ...(!this.still
        ? [
            { do: "be" as const, pose: () => STRETCH, for: 0.95 },
            { do: "go" as const, way: [floor], gait: "walk" as const, z: 0 },
          ]
        : []),
      { do: "be", pose: sitting, for: Infinity },
    ];
  }
  /** Just switched on. */
  wake() {
    this.hear("whir", 1);
    this.steps = [
      { do: "be", pose: () => ({ ...LOAF, lids: 0 }), for: 1.4 },
      { do: "be", pose: () => STRETCH, for: 1.6 },
      { do: "then", run: () => ((this.wag = 6), this.hear("bark", 0.8)) },
      { do: "be", pose: () => STAND, for: 2 },
    ];
  }
  /** The room is not what it was. */
  check(home: HomeRoom) {
    const { perch } = this;
    const it = perch && home.items.find((i) => i.id === perch.item);
    const same = it && perchesIn(home, this.pet).some((p) => far(p.at, perch.at) < 0.02);
    if (perch && !same) {
      this.perch = null;
      this.steps = [];
      const to = this.floor(home, this.at);
      if (to) this.steps = [{ do: "hop", to: [to.x, to.y, 0] }];
      this.hear(this.pet.kind === "cat" ? "meow" : "whir", 0.7);
      return;
    }
    if (perch || this.at.z > 0.02) return;
    if (!openAt(groundOfHome(home), this.at)) {
      const to = this.floor(home, this.at);
      this.steps = to ? [{ do: "go", way: [this.at, to], gait: "run" }] : [];
    } else if (this.steps.some((s) => s.do === "go" || s.do === "hop")) this.steps = [];
  }

  // --- finding its way -----------------------------------------------------------------------
  private floor(home: HomeRoom, from: Spot): Spot | null {
    return wayTo(home, from, from)?.at(-1) ?? null;
  }
  /** To so far short of somebody. */
  private near(home: HomeRoom, who: Spot, short: number): Spot[] | null {
    const way = wayTo(home, this.foot0(), who);
    if (!way || way.length < 2) return null;
    let left = short;
    while (way.length > 1) {
      const [a, b] = [way.at(-2)!, way.at(-1)!];
      const long = far(a, b);
      if (long > left) {
        const k = (long - left) / long;
        way[way.length - 1] = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        return way;
      }
      left -= long;
      way.pop();
    }
    return null;
  }
  private foot0(): Spot {
    return this.at.z > 0.02 ? this.foot : { x: this.at.x, y: this.at.y };
  }
  private beside(home: HomeRoom, id: number): Spot[] | null {
    const it = home.items.find((i) => i.id === id);
    return it ? wayUpTo(home, this.foot0(), { item: id, at: { x: it.x, y: it.y, z: 0 } }) : null;
  }
  private somewhere(home: HomeRoom, test: (p: Spot) => boolean = () => true): Spot | null {
    const g = groundOfHome(home);
    for (let i = 0; i < 24; i++) {
      const p = { x: rnd(0.4, g.cols * 0.125 - 0.4), y: rnd(0.4, g.rows * 0.125 - 0.4) };
      if (openAt(g, p) && test(p)) return p;
    }
    return null;
  }
  /** Off whatever it is on, if it is on anything. */
  private down(): Step[] {
    const on = this.at.z > 0.02;
    const low = this.at.z < 0.13;
    this.perch = null;
    if (!on) return [];
    const { foot } = this;
    return low
      ? [{ do: "go", way: [{ ...this.at }, foot], gait: "walk", z: 0 }]
      : [
          { do: "face", way: Math.atan2(foot.y - this.at.y, foot.x - this.at.x) },
          { do: "hop", to: [foot.x, foot.y, 0] },
        ];
  }
  private upTo(home: HomeRoom, perch: Perch): Step[] | null {
    const way = wayUpTo(home, this.foot0(), perch);
    if (!way) return null;
    const { at } = perch;
    const foot = way.at(-1)!;
    const boxed = perch.sort === "snug";
    const on: Step =
      at.z < 0.13 && !boxed
        ? { do: "go", way: [foot, at], gait: "walk", z: at.z }
        : { do: "hop", to: [at.x, at.y, at.z], perch, ...(boxed ? { high: 0.42 } : {}) };
    return [
      ...this.down(),
      { do: "go", way, gait: "walk" },
      { do: "face", way: Math.atan2(at.y - foot.y, at.x - foot.x) },
      on,
      {
        do: "then",
        run: () => {
          this.perch = perch;
          this.foot = foot;
          this.lastPerch = perch.item;
        },
      },
      { do: "face", way: Math.atan2(perch.face.y, perch.face.x) + rnd(-0.5, 0.5) },
    ];
  }

  // --- making up its mind --------------------------------------------------------------------
  private nap(long = rnd(28, 60), snug = false): Step[] {
    const dog = this.pet.kind === "dog";
    const how = snug ? [CURL] : dog ? [LOAF, LIE] : [CURL, CURL, LOAF, FLOP];
    const pose = how[Math.floor(Math.random() * how.length)]!;
    return [
      {
        do: "be",
        pose: breathing({ ...(snug ? CURL : LOAF), lids: 0.5 }),
        for: rnd(2, 5),
        rest: true,
      },
      {
        do: "be",
        pose: breathing({ ...pose, lids: 0 }, dog ? 0.3 : 1),
        for: long,
        rest: true,
        beat: { what: dog ? "whir" : "purr", every: rnd(5, 8), hard: 0.3 },
      },
      { do: "be", pose: () => (pose === FLOP ? LOAF : STRETCH), for: 1.8, rest: true },
    ];
  }
  private idle(): Step[] {
    const cat = this.pet.kind === "cat";
    const n = Math.random();
    const sit: Step = { do: "be", pose: sitting, for: rnd(5, 11) };
    if (cat && n < 0.35) return [sit, { do: "be", pose: washing, for: rnd(4, 7) }];
    if (n < 0.5) return [{ do: "be", pose: () => STRETCH, for: 2 }, sit];
    if (n < 0.7) return [{ do: "be", pose: breathing(LIE), for: rnd(8, 16), rest: true }];
    return [sit];
  }
  private decide({ home, who, night }: Around): Step[] {
    const { pet } = this;
    const cat = pet.kind === "cat";
    const will = petWill(pet);
    const near = far(this.at, who.at);
    if (this.stray)
      return [
        { do: "face", way: Math.atan2(who.at.y - this.at.y, who.at.x - this.at.x) },
        {
          do: "be",
          pose: sitting,
          for: rnd(5, 8),
          beat: { what: "meow", every: 20, hard: 0.8, at: 1.5 },
        },
      ];
    if (pet.sulk > 0) {
      // As far off as the room allows, with its back to them.
      const away =
        near < 1.6 ? this.somewhere(home, (p) => far(p, who.at) > Math.min(3, near + 1)) : null;
      const way = away && wayTo(home, this.foot0(), away);
      const back = Math.atan2(this.at.y - who.at.y, this.at.x - who.at.x);
      return [
        ...(way ? [...this.down(), { do: "go", way, gait: "walk" } as Step] : []),
        { do: "face", way: away ? Math.atan2(away.y - who.at.y, away.x - who.at.x) : back },
        { do: "be", pose: (t) => ({ ...sitting(t), headYaw: 0, ears: 26 }), for: rnd(6, 12) },
      ];
    }
    const lap = who.using && LAPS.has(who.using.use) ? who.using : null;
    if (cat && lap && will.lap && !this.lapped(who) && Math.random() < 0.75) {
      const { at, face, stand } = lap;
      const way = wayTo(home, this.foot0(), stand);
      const long = Math.hypot(face.x, face.y) || 1;
      if (way && far(way.at(-1)!, stand) < 0.4)
        return [
          ...this.down(),
          { do: "go", way, gait: "trot", up: true },
          { do: "face", way: Math.atan2(at.y - stand.y, at.x - stand.x) },
          {
            do: "hop",
            to: [at.x + (face.x / long) * 0.27, at.y + (face.y / long) * 0.27, at.z + 0.17],
          },
          { do: "then", run: () => (this.foot = way.at(-1)!) },
          { do: "face", way: Math.atan2(face.x, -face.y) },
          {
            do: "be",
            pose: breathing({ ...CURL, lids: 0 }),
            for: 90,
            lap: true,
            rest: true,
            beat: { what: "purr", every: 3.2, hard: 0.6 },
          },
        ];
    }
    const perches = perchesIn(home, pet);
    if (who.using?.use === "sleep" && will.bed) {
      const bed = perches.find((p) => p.item === who.using!.item);
      const on = bed && this.upTo(home, bed);
      if (on) return [...on, ...this.nap(80)];
    }
    // On a lap that has stood up.
    if (this.at.z > 0.02 && !this.perch) return this.down();
    if (this.perch && Math.random() < 0.3) return this.nap(undefined, this.perch.sort === "snug");
    const posts = home.items.filter((i) => goodOf(i.good)!.pet?.scratch);
    const bowls = home.items.filter((i) => i.good === "bowls");
    const go = (to: Spot | null, gait: Gait, then: Step[], up = false): Step[] | null => {
      const way = to && wayTo(home, this.foot0(), to);
      return way && [...this.down(), { do: "go", way, gait, up }, ...then];
    };
    const list: [number, () => Step[] | null][] = [
      [3, () => go(this.somewhere(home), "walk", this.idle())],
      [
        night ? 3.5 : 4.5,
        () => {
          // The one it likes, nearly always, and somewhere else for a change.
          const best = perches.slice(0, 5);
          const pick =
            Math.random() < 0.62 ? best[0] : best[Math.floor(Math.random() * best.length)];
          if (!pick || (pick.item === this.lastPerch && Math.random() < 0.4)) return null;
          const on = this.upTo(home, pick);
          return on && [...on, ...this.nap(undefined, pick.sort === "snug")];
        },
      ],
      [
        will.follow && near > 1.3 ? (cat ? 3 : 7) : 0,
        () => {
          const way = this.near(home, who.at, 0.7);
          return (
            way && [
              ...this.down(),
              { do: "go", way, gait: "trot", up: true },
              { do: "face", way: Math.atan2(who.at.y - way.at(-1)!.y, who.at.x - way.at(-1)!.x) },
              ...this.idle(),
            ]
          );
        },
      ],
      [
        will.follow && near < 1.6 && !who.using ? 1.6 : 0,
        () => {
          // Round their ankles.
          const way = this.near(home, who.at, 0.34);
          return (
            way && [
              ...this.down(),
              { do: "go", way, gait: "walk", up: true },
              {
                do: "be",
                pose: cat ? glad : sitting,
                for: 3.4,
                beat: { what: cat ? "purr" : "whir", every: 1.6, hard: 0.6 },
              },
            ]
          );
        },
      ],
      [
        cat && posts.length ? 1.4 : 0,
        () => {
          const post = posts[Math.floor(Math.random() * posts.length)]!;
          const way = this.beside(home, post.id);
          const end = way?.at(-1);
          return (
            way && [
              ...this.down(),
              { do: "go", way, gait: "walk" },
              { do: "face", way: Math.atan2(post.y - end!.y, post.x - end!.x) },
              {
                do: "be",
                pose: scratching,
                for: 4.5,
                beat: { what: "scratch", every: 1.3, hard: 0.7 },
              },
            ]
          );
        },
      ],
      [
        cat && bowls.length ? 0.7 : 0,
        () => {
          const it = bowls[0]!;
          const way = this.beside(home, it.id);
          const end = way?.at(-1);
          return (
            way && [
              ...this.down(),
              { do: "go", way, gait: "walk" },
              { do: "face", way: Math.atan2(it.y - end!.y, it.x - end!.x) },
              {
                do: "be",
                pose: eating,
                for: 5,
                beat: { what: "crunch", every: 0.6, hard: 0.35 },
              },
            ]
          );
        },
      ],
      [
        // For no reason at all.
        petStage(pet) > 0 && !this.still ? (night ? 0.9 : 0.35) : 0,
        () => {
          const spots = [0, 1, 2, 3].flatMap(() => this.somewhere(home) ?? []);
          const out: Step[] = this.down();
          let from = this.foot0();
          for (const p of spots) {
            const way = wayTo(home, from, p);
            if (!way) continue;
            out.push({ do: "go", way, gait: "run" });
            from = way.at(-1)!;
          }
          return [...out, { do: "be", pose: wiggle, for: 1 }, ...this.idle()];
        },
      ],
    ];
    while (list.some(([w]) => w > 0)) {
      let n = Math.random() * list.reduce((s, [w]) => s + w, 0);
      const i = list.findIndex(([w]) => (n -= w) <= 0);
      const steps = i >= 0 && list[i]![0] > 0 ? list[i]![1]() : null;
      if (steps) return steps;
      if (i >= 0) list[i]![0] = 0;
    }
    return this.idle();
  }
  private lapped(who: Around["who"]) {
    const s = this.steps[0];
    return s?.do === "be" && !!s.lap && !!who.using;
  }
  private chase({ home, dot }: Around): Step[] | null {
    if (!dot) return null;
    const d = far(this.at, dot);
    const way = wayTo(home, this.foot0(), dot);
    if (!way) return null;
    const face: Step = { do: "face", way: Math.atan2(dot.y - this.at.y, dot.x - this.at.x) };
    if (d > 0.75) {
      const short = this.near(home, dot, 0.5);
      if (short) return [...this.down(), { do: "go", way: short, gait: "run" }];
    }
    const end = way.at(-1)!;
    return [
      ...this.down(),
      face,
      { do: "be", pose: wiggle, for: rnd(0.4, 0.9) },
      { do: "hop", to: [end.x, end.y, 0], high: 0.2 },
      { do: "then", run: () => this.caught() },
      { do: "be", pose: () => STALK, for: 0.35 },
    ];
  }

  // --- every frame ---------------------------------------------------------------------------
  update(dt: number, around: Around) {
    this.t += dt;
    this.wag = Math.max(0, this.wag - dt);
    this.quiet = Math.max(0, this.quiet - dt);
    this.hearts.forEach((h) => (h.t += dt / 1.5));
    this.hearts = this.hearts.filter((h) => h.t < 1);
    if (this.held > 0) this.held -= dt;
    const { who } = around;
    if (around.dot && this.pet.sulk === 0 && !this.chasing) {
      this.chasing = true;
      this.held = 0;
      this.steps = [];
    }
    if (!around.dot) this.chasing = false;
    const lap = this.steps[0];
    if (lap?.do === "be" && lap.lap && !(who.using && LAPS.has(who.using.use))) this.steps = [];
    if (!this.steps.length)
      this.steps = (this.chasing ? this.chase(around) : null) ?? this.decide(around);
    const { pose, quick } = this.go(dt);
    let want = this.pet.kind === "dog" ? forDog(pose) : pose;
    if (this.wag > 0 && this.pet.kind === "dog")
      want = { ...want, tailYaw: Math.sin(this.t * 24) * 34, tailBend: Math.sin(this.t * 24) * 40 };
    // Looking at them, if they are about and it is not asleep.
    const to = off(Math.atan2(who.at.y - this.at.y, who.at.x - this.at.x), this.heading);
    const watch =
      this.pet.sulk === 0 && want.lids > 0.45 && far(who.at, this.at) < 3 && Math.abs(to) < 1.9;
    const turn = watch ? Math.max(-62, Math.min(62, (to * 180) / Math.PI)) : 0;
    const on = this.steps[0];
    const heed = on?.do === "be" && Math.sin(this.t * 0.7) > -0.25 ? turn : 0;
    this.look += (heed - this.look) * Math.min(1, dt * 5);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = rnd(2, 6);
    this.pose = blended(this.pose, want, this.still ? 1 : 1 - Math.exp(-dt * quick));
  }
  private chasing = false;
  private go(dt: number): { pose: PetPose; quick: number } {
    const s = this.steps[0];
    const next = () => void this.steps.shift();
    if (!s) return { pose: STAND, quick: 6 };
    switch (s.do) {
      case "then":
        next();
        s.run();
        return { pose: this.pose, quick: 0 };
      case "face": {
        const by = off(s.way, this.heading);
        const most = dt * 5.5;
        if (Math.abs(by) < 0.12) next();
        this.heading += Math.max(-most, Math.min(most, by));
        this.walked += dt * 0.5;
        // On its feet to turn round, if it is on the floor.
        return Math.abs(by) > 0.4 && this.at.z < 0.02
          ? { pose: going("walk", this.walked / roundOf("walk")), quick: 9 }
          : { pose: this.at.z > 0.02 ? { ...LOAF, z: 0.12 } : STAND, quick: 6 };
      }
      case "go":
        return this.walk(s, dt, next);
      case "hop":
        return this.hop(s, dt, next);
      case "be": {
        s.t = (s.t ?? 0) + dt;
        this.speed = 0;
        if (s.beat && s.t >= (s.beat.at ??= s.beat.every * 0.4)) {
          s.beat.at += s.beat.every;
          this.hear(s.beat.what, s.beat.hard ?? 1);
        }
        if (s.t >= s.for) next();
        return { pose: s.pose(s.t), quick: s.rest ? 3.2 : 6 };
      }
    }
  }
  private walk(s: Extract<Step, { do: "go" }>, dt: number, next: () => void) {
    const { way, gait } = s;
    const run = PACE[gait] * (this.size / CAT_SIZE) ** 0.5;
    let left = 0;
    for (let i = 0; i < way.length; i++) left += far(i ? way[i - 1]! : this.at, way[i]!);
    if (left < 0.02 || !way.length) {
      if (s.z !== undefined) this.at.z = s.z;
      next();
      return { pose: STAND, quick: 9 };
    }
    // A little way along it, so that corners are curves.
    let [ahead, look, was] = [0.2, way.at(-1)!, this.at as Spot];
    for (const p of way) {
      const long = far(was, p);
      if (ahead <= long && long > 0) {
        look = {
          x: was.x + ((p.x - was.x) * ahead) / long,
          y: was.y + ((p.y - was.y) * ahead) / long,
        };
        break;
      }
      ahead -= long;
      was = p;
    }
    const by = off(Math.atan2(look.y - this.at.y, look.x - this.at.x), this.heading);
    this.heading += by * Math.min(1, dt * (gait === "run" ? 14 : 9));
    const want = Math.min(
      run * Math.max(0.12, Math.cos(by) * 1.2 - 0.2),
      0.2 + Math.sqrt(left * (gait === "run" ? 9 : 4)),
    );
    this.speed += Math.max(-9 * dt, Math.min((gait === "run" ? 9 : 4) * dt, want - this.speed));
    let go = Math.min(left, this.speed * dt);
    this.walked += go;
    const z0 = this.at.z;
    if (s.z !== undefined) this.at.z += (s.z - z0) * Math.min(1, go / Math.max(0.02, left - 0.08));
    while (go > 0 && way.length) {
      const d = far(this.at, way[0]!);
      if (d <= go) {
        Object.assign(this.at, { x: way[0]!.x, y: way[0]!.y });
        way.shift();
        go -= d;
        continue;
      }
      this.at.x += ((way[0]!.x - this.at.x) / d) * go;
      this.at.y += ((way[0]!.y - this.at.y) / d) * go;
      go = 0;
    }
    const round = roundOf(gait, this.size);
    const step = Math.floor((this.walked / round) * 2);
    if (step !== this.stepped && gait === "run") this.hear("paws", 0.35);
    if (step !== this.stepped && this.pet.kind === "dog" && gait !== "run") this.hear("paws", 0.22);
    this.stepped = step;
    const glad = s.up ? { ...STAND, tail: 72, tailCurl: 30 } : STAND;
    const pose = going(gait, this.walked / round, glad);
    // Its steps get shorter as it slows, and not slower.
    const k = Math.min(1, this.speed / (PACE[gait] * 0.45));
    return { pose: blended(glad, pose, k), quick: 24 };
  }
  private hop(s: Extract<Step, { do: "hop" }>, dt: number, next: () => void) {
    s.from ??= [this.at.x, this.at.y, this.at.z];
    s.t = (s.t ?? 0) + dt;
    const [a, b] = [s.from, s.to];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ready = this.still ? 0 : 0.24;
    const fly = this.still ? 0.001 : 0.3 + Math.abs(b[2] - a[2]) * 0.12 + long * 0.08;
    if (long > 0.05) {
      const by = off(Math.atan2(b[1] - a[1], b[0] - a[0]), this.heading);
      this.heading += by * Math.min(1, dt * 12);
    }
    if (s.t < ready) {
      const up = (b[2] - a[2]) * 60;
      return { pose: { ...STALK, neck: Math.max(-20, Math.min(24, up)), ears: 0 }, quick: 16 };
    }
    const t = Math.min(1, (s.t - ready) / fly);
    const high = s.high ?? 0.1 + Math.max(0, a[2] - b[2]) * 0.05;
    this.at.x = a[0] + (b[0] - a[0]) * t;
    this.at.y = a[1] + (b[1] - a[1]) * t;
    // Over the edge of it before it is across.
    const rise = b[2] > a[2] ? 1 - (1 - t) ** 2.2 : 1 - (1 - (1 - t) ** 2) * 1;
    const k = b[2] > a[2] ? rise : 1 - rise;
    this.at.z = a[2] + (b[2] - a[2]) * k + Math.sin(Math.PI * t) * high;
    if (t >= 1) {
      this.at.z = b[2];
      this.hear("paws", 0.6);
      next();
      return { pose: STALK, quick: 20 };
    }
    const up = b[2] > a[2] ? 26 * (1 - t) : -34 * t + 8;
    return { pose: { ...LEAP, tip: up }, quick: 20 };
  }

  // --- to look at ----------------------------------------------------------------------------
  private body(prepared?: Coat | null): NonNullable<Animal["made"]> {
    const { kind, coat, collar } = this.pet;
    const key = `${kind}/${coat}/${this.light}`;
    if (this.made?.key !== key) {
      if (kind === "cat" && !prepared) throw new Error("The cat couldn't be drawn.");
      this.made = {
        key,
        coat: kind === "cat" ? prepared! : dogMade(coat, this.light),
        collar: null,
      };
    }
    const band = collar === null || kind === "dog" ? null : COLLAR(collar);
    if (this.made.collar !== band) this.made.collar = band;
    return this.made;
  }
  /** Built before anybody sees it, so that nothing stops while it is. */
  ready(prepared: Coat | null) {
    this.body(prepared);
  }
  draw(live: Live, mark: number) {
    const made = this.body();
    const shut = this.blink < 0 ? 0.1 : 1;
    const p = this.pose;
    const posed = (this.pet.kind === "cat" ? CAT : DOG).pose({
      ...p,
      lids: Math.min(p.lids, p.lids > 0.4 ? shut : 1),
      neckYaw: p.neckYaw + this.look * 0.4,
      headYaw: p.headYaw + this.look * 0.6,
    });
    const { gl } = live;
    const put = placed(this.at.x, this.at.y, this.at.z, this.heading + Math.PI / 2, this.size);
    const parts = [made.coat, ...(made.collar ? [made.collar] : [])].map((c, i) => {
      moved(c, posed);
      return live.moving(`${i ? "collar" : ""}${made.key}${i ? this.pet.collar : ""}`, c);
    });
    // A shade under it from each of the two lamps that matter, onto what it is on.
    const at: V3 = [this.at.x, this.at.y, this.at.z + 0.14];
    const on = this.at.z + 0.012;
    const { lamps } = live.lampsNear(at);
    const each = lamps
      .map((l) => {
        const d = Math.hypot(l.at[0] - at[0], l.at[1] - at[1], l.at[2] - at[2]);
        const fall = Math.max(0, 1 - (d / (l.reach * 1.25)) ** 4) ** 2 / (d * d + 0.42);
        return { l, power: fall * Math.max(...l.color) };
      })
      .sort((a, b) => b.power - a.power);
    const total = each.reduce((n, e) => n + e.power, 0.4);
    // And one from the room, where it is on it.
    const [rx, ry, r] = [at[0], at[1], 0.2 * this.size];
    live.flat(
      [
        [rx - r, ry - r, on],
        [rx + r, ry - r, on],
        [rx + r, ry + r, on],
        [rx - r, ry + r, on],
      ],
      "shade",
      [0, 0, 0, 0.42],
    );
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.STENCIL_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const { l, power } of each.slice(0, live.lean ? 1 : 2)) {
      const dark = Math.min(0.6, (power / total) * 0.8);
      if (dark < 0.06) continue;
      const many = live.lean ? 1 : 3;
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2;
        const radius = many === 1 ? 0 : 0.08;
        const [lx, ly] = [l.at[0] + Math.cos(a) * radius, l.at[1] + Math.sin(a) * radius];
        const up = Math.max(0.5, l.at[2] - on);
        const [fx, fy] = [(at[0] - lx) / up, (at[1] - ly) / up];
        const k = Math.min(1, 1.5 / (Math.hypot(fx, fy) || 1));
        // prettier-ignore
        const flat = new Float32Array([
          1, 0, 0, 0,
          0, 1, 0, 0,
          fx * k, fy * k, 0, 0,
          -fx * k * this.at.z, -fy * k * this.at.z, on, 1,
        ]);
        gl.stencilFunc(gl.NOTEQUAL, mark++, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        parts[0]!.shade(times(flat, put), 1 - (1 - dark) ** (1 / many));
      }
    }
    gl.disable(gl.STENCIL_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (const one of parts) one.draw(put, { at, edge: 1 });
    const { right, up, to } = live.view;
    for (const h of this.hearts) {
      if (h.t < 0) continue;
      const k = 0.05 * Math.min(1, h.t * 6) * (1 - h.t ** 4);
      const p: V3 = [
        h.at[0] + right[0] * h.way * (0.06 + h.t * 0.1),
        h.at[1] + right[1] * h.way * (0.06 + h.t * 0.1),
        h.at[2] + h.t * 0.42,
      ];
      const m = new Float32Array(
        [right, up, to].flatMap((v) => [v[0] * k, v[1] * k, v[2] * k, 0]).concat([...p, 1]),
      );
      live.mesh("heart", heart, m);
    }
    return mark;
  }
}
const collars = new Map<number, Coat>();
const COLLAR = (n: number): Coat => {
  let c = collars.get(n);
  if (!c) collars.set(n, (c = catCollar(COLLARS[n]!)));
  return c;
};
