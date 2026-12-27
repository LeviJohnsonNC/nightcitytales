/** Everything a fight throws about: flashes, rounds in the air, sparks, blood, brass, fire and
 * bits of the furniture. All of it is in metres, so a casing falls as far as a casing falls,
 * and what lands stays there for the rest of the fight. */
import type Phaser from "phaser";
import type { Arena, Point } from "@/engine";
import { standingWater } from "@/features/play/courtyard/afterRain";
import type { StageBoard } from "@/features/play/courtyard/boardStage";
import type { battlefieldProjection } from "@/features/play/battlefieldProjection";
import type { Surface } from "./impact";
import { drawContact, type Contact } from "@/features/play/courtyard/impactFlash";
import { wake, type Flight } from "./flight";
import { shardsOf } from "./shatter";
import { layGrime } from "./grime";
import { CELL, CLOUD, CLOUDS, FLAMES, GLOW, paintStains, STAIN, STAINS, FIRE } from "./stains";

export type Spot = Point & { z: number };
const FRAGMENTS: Record<Surface, readonly number[]> = {
  steel: [0x8599ac, 0x29384d, 0xc0d2de],
  masonry: [0xdacdb7, 0x928781, 0xb9afa5],
  wood: [0xd79d61, 0x8a5135, 0xedc68f],
  vinyl: [0xfbe5ac, 0x362139, 0xe9caab],
  glass: [0xd6ffff, 0x62c8dc, 0x98b9da],
};
type Bit = Spot & {
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: number;
  /** What it does when it reaches the floor, and how it is drawn on the way. */
  fragment?: Surface;
  kind: "blood" | "spark" | "ember" | "casing" | "chip";
};
type Puff = Spot & {
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  from: number;
  to: number;
  /** What color it is as it goes: the last of them is what it ends as. */
  colors: readonly number[];
  alpha: number;
  /** Burning: it lights what is behind it instead of covering it. */
  hot: boolean;
  /** Large blasts can pass behind a figure as well as in front of it. */
  inScene?: boolean;
  frame: string;
  turn: number;
  spin: number;
};
type Line = {
  a: Spot;
  b: Spot;
  age: number;
  life: number;
  width: number;
  color: number;
  /** All of it at once, end to end, and then none of it. */
  bolt?: true;
  flight?: Flight | undefined;
  lead?: boolean;
};
type Star = { at: () => Spot; way: Spot; big: number; age: number; life: number; turn: number };
type Glow = Spot & {
  r: number;
  color: number;
  age: number;
  life: number;
  alpha: number;
  floor: boolean;
};
type Lamp = Spot & {
  color: readonly [number, number, number];
  radius: number;
  power: number;
  age: number;
  life: number;
};
// A trigger can land partway through a long frame on a slow GPU.
// Integrate the pulse over the exposed interval, keeping its original
// end time (including fast-forward).
function powerAt(l: Lamp, exposure: number) {
  return l.power * (1 - Math.max(0, l.age - exposure * 0.5) / l.life) ** 1.4;
}
type Pool = { image: Phaser.GameObjects.Image; age: number; ms: number; wide: number };
type Scrap = { a: Point; b: Point; width: number; color: number };
type Flying = Spot & {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  flip: number;
  flop: number;
  scale: number;
  down: boolean;
};
/** Something that goes on burning until it is told to stop: a square of floor, a car, somebody.
 * It burns from each of `from`, which are asked every time, for people do not stand still. */
type Wire = { points: Spot[]; color: number; width: number; bright: boolean; fresh: boolean };
export type Burning = {
  from: readonly (() => Spot)[];
  big: number;
  /** How wide it is for its height. */
  wide?: number;
  smoke?: number;
  /** A road flare: no flames to speak of, and a great deal of red light. */
  flare?: boolean;
};
type Flame = {
  from: Burning["from"];
  /** How big it is just now, and how big it is on its way to being. */
  big: number;
  want: number;
  /** How much longer, where it is not for anybody else to say. */
  left: number;
  wide: number;
  smoke: number;
  flare: boolean;
  lit: Spot;
  next: number;
  glow: Phaser.GameObjects.Image;
  tongues: {
    image: Phaser.GameObjects.Image;
    kind: number;
    at: number;
    tall: number;
    flip: boolean;
  }[];
};
/** Something on its way over. */
export type Falling = { to: (t: number) => void; lands: () => void };
type Blade = { a: Spot; b: Spot; age: number; color: Edge };
/** What a blade leaves behind it, from the edge of it inwards. */
type Edge = readonly [number, number, number];
type Arc = { a: () => Spot; b: () => Spot; color: number; wild: number; age: number; life: number };
type Ring = {
  at: Point;
  far: number;
  color: number;
  wide: number;
  age: number;
  life: number;
  up?: { way: Point; z: number };
};
/** A light held on somewhere, for as long as it is asked for. */
export type Beam = { from: Spot; to: Point; wide: number; color: number; alpha: number };
export const EDGE = {
  steel: [0xff2d55, 0xff5a78, 0xfff1f4],
  claw: [0xb23cff, 0xe07bff, 0xfdf0ff],
} as const satisfies Record<string, Edge>;

const GRAVITY = 9.8;
export const COLORS = {
  blood: 0xb01522,
  flash: 0xffd9a0,
  spark: 0xffc36b,
  brass: 0xd8a84a,
  smoke: 0x9aa0ad,
  soot: 0x2b2528,
} as const;
/** What comes out of a nozzle: there is so much of it that any whiter is only white. */
const JET = [0xffb452, 0xff7a18, 0xf24a08, 0xb02808, 0x401008] as const;
const FLAME = [0xfff6d8, 0xffc24a, 0xff7a1c, 0xc83410, 0x5a1a10] as const;
/** What hangs in the air: its color, how much of it there is over each square, and how hard it
 * is to see through. Smoke is there to be hidden in. */
const HAZE = {
  smoke: { colors: [0xb4b8c2, 0x7d818c], thick: 3.2, alpha: 0.5 },
  gas: { colors: [0xc6bf62, 0x7f843c], thick: 2, alpha: 0.38 },
} as const;
type Haze = { kind: keyof typeof HAZE; over: readonly Point[]; next: number };
const { SQRT2 } = Math;
/** How long the light off a blade hangs there. */
const SWEPT = 210;
/** A smooth way from `b` to `c`, given where it came from and where it is going. */
const curve = (a: Point, b: Point, c: Point, d: Point, t: number): Point => {
  const on = (p: number, q: number, r: number, s: number) =>
    0.5 *
    (2 * q +
      (r - p) * t +
      (2 * p - 5 * q + 4 * r - s) * t * t +
      (3 * q - p - 3 * r + s) * t * t * t);
  return { x: on(a.x, b.x, c.x, d.x), y: on(a.y, b.y, c.y, d.y) };
};

export class Effects {
  private readonly scraps: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;
  private readonly bright: Phaser.GameObjects.Graphics;
  /** Lies on the floor: whatever is put in it is in metres and turns as the floor does. */
  private readonly lying: Phaser.GameObjects.Container;
  private readonly wet: ReturnType<typeof standingWater>;
  private readonly prints: { image: Phaser.GameObjects.Image; born: number; alpha: number }[] = [];
  private readonly lamps: Phaser.GameObjects.Image[] = [];
  private readonly clouds: Phaser.GameObjects.Image[] = [];
  private bits: Bit[] = [];
  private puffs: Puff[] = [];
  private lines: Line[] = [];
  private stars: Star[] = [];
  private glows: Glow[] = [];
  lean = false;
  private reflections: Phaser.GameObjects.Image[] = [];
  private lights: Lamp[] = [];
  private exposure = 0;
  private pools: Pool[] = [];
  private brass: Scrap[] = [];
  private flying: Flying[] = [];
  private readonly flames = new Map<string, Flame>();
  private blade: Blade[] = [];
  private arcs: Arc[] = [];
  private rings: Ring[] = [];
  private wires: Wire[] = [];
  private skids: Scrap[] = [];
  /** What is being lit from above just now. */
  beams: readonly Beam[] = [];
  /** Never the same spray twice, and never anything the rules look at. */
  private readonly random = Math.random;

  constructor(
    private readonly board: StageBoard,
    private readonly map: ReturnType<typeof battlefieldProjection>,
    arena: Arena,
    private readonly calm: () => boolean,
  ) {
    const { scene, depth } = board;
    paintStains(scene);
    this.wet = standingWater(arena);
    const [o, x] = [map.project({ x: 0, y: 0 }), map.project({ x: 1, y: 0 })];
    this.lying = scene.add
      .container(o.x, o.y)
      .setScale((x.x - o.x) * SQRT2, (x.y - o.y) * SQRT2)
      .setDepth(depth.floor - 1);
    // Not one of the stains: what a fight leaves is counted and cleared away, and this is not.
    // The tower starts its shift spotless. The fight leaves its own marks.
    if (arena.key !== "skirmish:tower")
      layGrime(
        scene,
        arena,
        (p) => map.project(p),
        (p) => board.light(p).low,
      ).setDepth(depth.floor - 2);
    this.scraps = scene.add.graphics().setDepth(depth.floor - 0.5);
    this.over = scene.add.graphics().setDepth(depth.over);
    this.bright = scene.add
      .graphics()
      .setDepth(depth.over + 1)
      .setBlendMode("ADD");
  }
  private at(s: Spot): Point {
    const p = this.map.project(s);
    return { x: p.x, y: p.y - s.z * this.map.pixelsPerMetre };
  }
  private spread(by: number) {
    return (this.random() - 0.5) * 2 * by;
  }
  private one(name: keyof typeof STAIN | keyof typeof CLOUD) {
    const most = { ...STAIN, ...CLOUD }[name];
    return `${name}${Math.floor(this.random() * most)}`;
  }
  /** As bright as the floor is there. */
  private shaded(at: Point, k = 1.12) {
    const [r, g, b] = this.board.light(at).low.map((v) => Math.round(Math.min(1, v * k) * 255));
    return (r! << 16) | (g! << 8) | b!;
  }
  /** Put a stain down, so many metres across, pointing along `way`. */
  private stain(
    name: keyof typeof STAIN,
    at: Point,
    wide: number,
    { way, long = 1, alpha = 1 }: { way?: Point; long?: number; alpha?: number } = {},
  ) {
    const { scene } = this.board;
    const image = scene.add
      .image((at.x + at.y) / SQRT2, (at.x - at.y) / SQRT2, STAINS, this.one(name))
      .setScale((wide / CELL) * long, wide / CELL)
      .setRotation(way ? Math.atan2(way.x - way.y, way.x + way.y) : this.random() * 7)
      .setTint(this.shaded(at))
      .setAlpha(alpha);
    this.lying.add(image);
    // The oldest go first: a long fight must not slow the board down.
    if (this.lying.length > 460) this.lying.removeAt(0, true);
    return image;
  }
  private puff(p: Partial<Puff> & Spot & { life: number; from: number; to: number }) {
    this.puffs.push({
      vx: 0,
      vy: 0,
      vz: 0.6,
      age: 0,
      colors: [COLORS.smoke],
      alpha: 0.5,
      hot: false,
      frame: this.one(p.hot ? "fire" : "smoke"),
      turn: this.random() * 360,
      spin: this.spread(60),
      ...p,
    });
  }
  private light(at: Spot, color: Lamp["color"], power: number, life: number, radius = 0) {
    this.lights.push({ ...at, color, power, life, age: 0, radius });
  }
  /** What is lighting somebody standing there for an instant, from where it is to them. */
  lightOn(at: Point) {
    let best: { color: Lamp["color"]; power: number; at: [number, number, number] } | null = null;
    let most = 0.03;
    for (const { big, lit, flare } of this.flames.values()) {
      const far = Math.hypot(lit.x - at.x, lit.y - at.y);
      if (far > (flare ? 5.2 : 4.5)) continue;
      // Never still, and never the same brightness.
      const flicker = this.calm() ? 0.8 : 0.7 + 0.3 * Math.sin(this.lived * 0.013 + lit.x * 7);
      const power = (flare ? 3.4 : 1.5) * big * flicker;
      const felt = power / (0.9 + far * far * (flare ? 0.25 : 1));
      if (felt <= most) continue;
      most = felt;
      best = {
        color: flare ? [1, 0.16, 0.12] : [1, 0.52, 0.2],
        power,
        at: [lit.x - at.x, lit.y - at.y, 0.5],
      };
    }
    for (const l of this.lights) {
      // The shader expects a point source. Keep its inverse square
      // falloff outside the fireball and limit exposure inside it.
      const square = 0.4 + (l.x - at.x) ** 2 + (l.y - at.y) ** 2;
      const felt =
        (powerAt(l, this.exposure) * (this.calm() ? 0.5 : 1)) / Math.max(square, l.radius ** 2);
      const power = felt * square;
      if (felt <= most) continue;
      most = felt;
      best = { color: l.color, power, at: [l.x - at.x, l.y - at.y, l.z] };
    }
    if (!best) return null;
    const [x, y, z] = best.at;
    return { ...best, cut: this.board.shadowHeight?.({ x: x + at.x, y: y + at.y, z }, at) ?? -1 };
  }

  /** The widest flash here can also pick out nearby cover. Do not
   * repeat it across a whole room when reduced motion is requested. */
  burst() {
    if (!this.lights.length || this.calm()) return null;
    let best: Lamp | null = null,
      power = 0.1;
    for (const l of this.lights) {
      const p = powerAt(l, this.exposure);
      if (p > power) {
        power = p;
        best = l;
      }
    }
    return best ? { ...best, power } : null;
  }

  glow(at: Spot, r: number, color: number, life: number, alpha = 1, floor = false) {
    this.glows.push({ ...at, r, color, life, alpha, floor, age: 0 });
  }
  /** A gun going off, from the end of the barrel along where it points. */
  muzzle(end: () => Spot, toward: Point, big: number) {
    const at = end();
    const [dx, dy] = unit(at, toward);
    this.glow(at, 1 * big, COLORS.flash, 80);
    this.glow({ ...at, z: 0 }, 3.6 * big, 0xff9a48, 110, 0.55, true);
    this.light(at, [1, 0.72, 0.4], 2.6 * big, 95);
    this.stars.push({
      at: end,
      way: { x: dx, y: dy, z: 0 },
      big,
      age: 0,
      life: 62,
      turn: this.random(),
    });
    for (let i = 0; i < 4; i++)
      this.puff({
        x: at.x + dx * (0.12 + i * 0.12),
        y: at.y + dy * (0.12 + i * 0.12),
        z: at.z,
        vx: dx * (2.2 - i * 0.4),
        vy: dy * (2.2 - i * 0.4),
        vz: 0.3,
        age: -i * 14,
        life: 620 + i * 150,
        from: 0.07,
        to: 0.36 * big,
        alpha: 0.42,
      });
    for (let i = 0; i < 5 * big; i++)
      this.bits.push({
        ...at,
        vx: dx * (4 + this.random() * 6) + this.spread(1.6),
        vy: dy * (4 + this.random() * 6) + this.spread(1.6),
        vz: this.spread(2),
        age: 0,
        life: 110 + this.random() * 130,
        size: 0.02,
        color: 0xffc27a,
        kind: "spark",
      });
  }
  casing(at: Spot, side: Point) {
    this.bits.push({
      ...at,
      vx: side.x * 1.7 + this.spread(0.5),
      vy: side.y * 1.7 + this.spread(0.5),
      vz: 2.6 + this.random(),
      age: 0,
      life: 5000,
      size: 0.042,
      color: COLORS.brass,
      kind: "casing",
    });
  }
  /** One round, drawn as the streak it leaves. */
  tracer(
    a: Spot,
    b: Spot,
    color: number,
    life: number,
    width = 0.05,
    flight?: Flight,
    lead = false,
  ) {
    this.lines.push({ a, b, age: 0, life, width, color, flight, lead });
  }
  /** The same, but it is already there. */
  bolt(a: Spot, b: Spot, color: number, life: number, width = 0.05) {
    this.lines.push({ a, b, age: 0, life, width, color, bolt: true });
  }
  /** Something thin, pulled tight or thrown out in a curve, for as long as it is asked for. */
  wire(points: Spot[], color: number, width: number, bright = false) {
    this.wires.push({ points, color, width, bright, fresh: true });
  }
  /** Out of the far side of them, the way it was going. */
  blood(at: Spot, toward: Point, much: number) {
    const n = Math.round(22 + much * 52);
    for (let i = 0; i < n; i++) {
      // Most of it goes with the round. Some comes straight back out.
      const back = i % 6 === 5 ? -0.45 : 1;
      const speed = (1.2 + this.random() ** 1.6 * (3.4 + much * 4.6)) * back;
      this.bits.push({
        ...at,
        z: at.z + this.spread(0.08),
        vx: toward.x * speed + this.spread(0.85),
        vy: toward.y * speed + this.spread(0.85),
        vz: 0.2 + this.random() * (1.8 + much * 1.3),
        age: 0,
        life: 3000,
        size: 0.007 + this.random() ** 2.4 * (0.02 + much * 0.018),
        color: i % 3 ? COLORS.blood : 0x7d0c16,
        kind: "blood",
      });
    }
    // The mist it goes into for an instant.
    for (let i = 0; i < 3 + much * 4; i++)
      this.puff({
        ...at,
        z: at.z + this.spread(0.08),
        vx: toward.x * (1 + i * 0.75),
        vy: toward.y * (1 + i * 0.75),
        vz: 0.25 - i * 0.12,
        life: 145 + i * 35 + much * 65,
        from: 0.06,
        to: 0.21 + much * 0.21,
        colors: [0xbe1931, 0x69101e],
        alpha: 0.43,
      });
    // And what it writes on the floor behind them.
    const far = 0.7 + much * 0.7 + this.random() * 0.4;
    const spot = { x: at.x + toward.x * far, y: at.y + toward.y * far };
    this.later(150, () =>
      this.stain("streak", spot, 0.9 + much * 0.85, {
        way: { x: toward.x + this.spread(0.15), y: toward.y + this.spread(0.15) },
        long: 1.25 + much * 0.5,
        alpha: 0.96,
      }),
    );
    if (much > 0.45)
      this.later(230, () => this.stain("splat", { x: at.x, y: at.y }, 0.5 + much * 0.5));
  }
  /** Somebody comes apart there: bits as well as blood. */
  gib(at: Spot, toward: Point, much = 1) {
    this.blood(at, toward, 1);
    this.blood(at, { x: -toward.y * 0.7, y: toward.x * 0.7 }, 0.5 * much);
    this.blood(at, { x: toward.y * 0.7, y: -toward.x * 0.7 }, 0.5 * much);
    for (let i = 0; i < 16 * much; i++) {
      const speed = 0.8 + this.random() * 4.6;
      this.bits.push({
        ...at,
        vx: toward.x * speed + this.spread(1.8),
        vy: toward.y * speed + this.spread(1.8),
        vz: 0.8 + this.random() * 3.4,
        age: 0,
        life: 3200,
        size: 0.022 + this.random() * 0.04,
        color: [0x7d0c16, 0x9c1a22, 0x5a0810, 0xc9a596][i % 4]!,
        kind: "chip",
      });
    }
    for (let i = 0; i < 5 * much; i++)
      this.puff({
        ...at,
        vx: this.spread(1.6) + toward.x,
        vy: this.spread(1.6) + toward.y,
        vz: 0.5 + this.random(),
        life: 210 + this.random() * 180,
        from: 0.08,
        to: 0.4,
        colors: [0xbe1931, 0x65101e],
        alpha: 0.35,
      });
    this.stain("splat", at, 0.95 * much + this.random() * 0.4);
  }
  /** It comes with every beat of a heart, so much of it, along `way`. */
  spurt(at: Spot, way: Spot, much: number, ms: number) {
    const far = Math.hypot(way.x, way.y, way.z) || 1;
    const count = much * ms * 0.17 + this.random();
    for (let i = 1; i < count; i++) {
      const speed = (0.9 + much * 2) * (0.7 + this.random() * 0.5);
      this.bits.push({
        ...at,
        vx: (way.x / far) * speed + this.spread(0.28),
        vy: (way.y / far) * speed + this.spread(0.28),
        vz: (way.z / far) * speed + 0.5 + this.spread(0.3),
        age: 0,
        life: 3000,
        size: 0.008 + this.random() ** 2 * 0.016,
        color: i % 3 ? COLORS.blood : 0x7d0c16,
        kind: "blood",
      });
    }
  }
  /** A drop off something going through the air. */
  drop(at: Spot) {
    this.bits.push({
      ...at,
      vx: this.spread(0.5),
      vy: this.spread(0.5),
      vz: this.spread(0.4),
      age: 0,
      life: 3000,
      size: 0.008 + this.random() * 0.012,
      color: COLORS.blood,
      kind: "blood",
    });
  }
  /** What has come off somebody reaches the floor. */
  slap(at: Spot, hard: number) {
    const much = Math.min(1, hard * 22);
    this.stain("splat", at, 0.24 + much * 0.4);
    for (let i = 0; i < 5 + much * 12; i++) {
      const way = this.random() * 7;
      this.bits.push({
        ...at,
        z: 0.05,
        vx: Math.cos(way) * (0.5 + this.random() * 1.6),
        vy: Math.sin(way) * (0.5 + this.random() * 1.6),
        vz: 0.5 + this.random() * 1.4,
        age: 0,
        life: 3000,
        size: 0.008 + this.random() * 0.012,
        color: COLORS.blood,
        kind: "blood",
      });
    }
  }
  /** A drop or two, off somebody who is still on their feet. */
  drip(at: Point) {
    this.stain(
      "drop",
      { x: at.x + this.spread(0.1), y: at.y + this.spread(0.1) },
      0.05 + this.random() * 0.07,
    );
    if (this.random() < 0.4)
      this.stain(
        "splat",
        { x: at.x + this.spread(0.15), y: at.y + this.spread(0.15) },
        0.16 + this.random() * 0.12,
      );
  }
  /** Out from under them, for as long as it takes. */
  pool(at: Point, wide = 1.5) {
    const image = this.stain("pool", at, 0.05);
    this.pools.push({ image, age: 0, ms: 5200, wide: wide * (0.85 + this.random() * 0.3) });
  }
  private stride: { born: number; points: Spot[] }[] = [];
  /** Expose the moving head and shoulders on the same frames as the
   * runner, in world space. No chord across the inside of a corner. */
  streak(now: number, points?: Spot[]) {
    const trail = this.stride;
    if (!points) {
      trail.length = 0;
      return;
    }
    while (trail.length && now - trail[0]!.born > 175) trail.shift();
    const last = trail.at(-1);
    if (!last || now - last.born >= 11) trail.push({ born: now, points });
    const m = this.map.pixelsPerMetre;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1]!,
        b = trail[i]!;
      const k = 1 - (now - a.born) / 175;
      const color = between([0xff1b70, 0x8825ff, 0x166dff, 0x3ffff1], k);
      for (let j = 0; j < (this.lean ? 1 : b.points.length); j++) {
        const p = this.at(a.points[j]!),
          q = this.at(b.points[j]!);
        const width = m * (j ? 0.021 : 0.044) * (0.5 + k / 2);
        this.bright.lineStyle(width * 4.5, color, 0.21 * k).lineBetween(p.x, p.y, q.x, q.y);
        this.bright.lineStyle(width, color, 0.99 * k).lineBetween(p.x, p.y, q.x, q.y);
      }
    }
  }
  private swing?: { left: number; sample: () => [Spot, Spot]; color: Edge };
  /** Trace the hilt and the tip after the body moves each frame. */
  sweep(ms: number, sample: () => [Spot, Spot], color: Edge = EDGE.steel) {
    this.sheathe();
    this.swing = { left: ms, sample, color };
    this.slash(...sample(), color);
  }
  private slash(a: Spot, b: Spot, color: Edge) {
    const last = this.blade.at(-1);
    if (last && Math.hypot(last.b.x - b.x, last.b.y - b.y, last.b.z - b.z) < 0.03) return;
    this.blade.push({ a, b, age: 0, color });
  }
  /** Where one cut ends and the next begins. */
  sheathe() {
    delete this.swing;
    this.blade = [];
  }
  /** Current jumping from one place to another, never the same way twice. */
  arc(a: () => Spot, b: () => Spot, color: number, life: number, wild = 0.16) {
    this.arcs.push({ a, b, color, wild, life, age: 0 });
  }
  /** Something going out along the floor, `far` metres. */
  ring(at: Point, far: number, color: number, life: number, wide = 0.1) {
    this.rings.push({ at, far, color, life, wide, age: 0 });
  }
  /** Noise, going `way`: a hoop of it standing across the line. */
  hoop(at: Spot, way: Point, far: number, color: number, life: number, wide = 0.05) {
    this.rings.push({ at, far, color, life, wide, age: 0, up: { way, z: at.z } });
  }
  /** The water that takes the light also takes a print. Reuse a small
   * number of the floor sheet's images and let rain wash them out. */
  stepOn(at: Point, angle: number) {
    const wet = this.wet?.(at.x, at.y) ?? 0;
    if (wet < 0.26) return;
    const alpha = 0.29 + 0.57 * wet;
    const count = this.lean ? 12 : 28;
    // A very long fight can also have cleared an old image via the
    // general stain cap. Never put a destroyed sprite back into use.
    while (this.prints.length > count) {
      const oldest = this.prints.shift()!.image;
      if (oldest.scene) oldest.destroy();
    }
    const old = this.prints.length === count ? this.prints.shift() : undefined;
    const image = old?.image.scene
      ? old.image
          .setVisible(true)
          .setPosition((at.x + at.y) / SQRT2, (at.x - at.y) / SQRT2)
          .setTint(this.shaded(at))
      : this.stain("tread", at, 0.46, { way: { x: 1, y: 0 } });
    image.setRotation(Math.PI / 4 - angle).setAlpha(alpha);
    this.prints.push({ image, born: this.lived, alpha });
    if (wet > 0.54 && !this.calm() && !this.lean) this.ring(at, 0.269, 0x6493ad, 320, 0.018);
  }

  /** Scuffs start at the slide and stop against the cover actually reached. */
  slide(a: Point, b: Point) {
    const way = { x: b.x - a.x, y: b.y - a.y };
    const long = Math.hypot(way.x, way.y);
    if (long < 0.18) return;
    this.stain("slide", { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 0.66, {
      way,
      long: long / 0.66,
      alpha: 0.78,
    });
  }

  /** Rubber on the floor. */
  skid(a: Point, b: Point, width = 0.24) {
    this.skids.push({ a, b, width, color: 0x0c0a0e });
    if (this.skids.length > 260) this.skids.shift();
  }
  /** Whatever was coming out of an engine, a box or a burnt wire. */
  smoke(at: Spot, n = 6, big = 1, colors: readonly number[] = [COLORS.smoke]) {
    for (let i = 0; i < n; i++)
      this.puff({
        ...at,
        x: at.x + this.spread(0.12),
        y: at.y + this.spread(0.12),
        vx: this.spread(0.5),
        vy: this.spread(0.5),
        vz: 0.5 + this.random() * 0.7,
        age: -i * 30,
        life: 700 + this.random() * 700,
        from: 0.08,
        to: 0.45 * big,
        colors,
        alpha: 0.45,
      });
  }
  /** The first spray comes back off the struck face. Only a confirmed break
   * sends the actual pieces of furniture downrange. */
  impact(at: Spot, from: Point, surface: Surface, breaks: boolean, shotgun: boolean) {
    const [dx, dy] = unit(at, from);
    const steel = surface === "steel",
      soft = surface === "vinyl",
      stone = surface === "masonry";
    const force = shotgun ? 1.32 : 1;
    const calm = this.calm();
    const count = calm ? 3 : this.lean ? 6 : Math.round((breaks ? 15 : 9) * force);
    const colors = FRAGMENTS[surface];
    for (let i = 0; i < count; i++) {
      const spark = steel && i % 3 !== 0;
      const speed =
        (calm ? 0.34 : force) * (spark ? 4 + this.random() * 5 : 0.8 + this.random() * 2.6);
      const side = this.spread(speed * 0.94);
      this.bits.push({
        ...at,
        vx: dx * speed - dy * side,
        vy: dy * speed + dx * side,
        vz: calm ? 0.3 : (0.5 + this.random() * (stone ? 1.8 : 3.2)) * force,
        age: 0,
        life: spark ? 175 + this.random() * 200 : 2800,
        size: spark ? 0.027 : (stone ? 0.035 : 0.065) + this.random() * 0.08,
        color: spark ? 0xff7b24 : colors[i % colors.length]!,
        kind: spark ? "spark" : "chip",
        fragment: surface,
      });
    }
    if (steel) {
      this.glow(at, 0.78 * force, 0xffad45, 125, 0.85);
      this.light(at, [1, 0.56, 0.2], 1.1, 125);
    }
    const clouds = calm ? 1 : stone ? 5 : soft ? 3 : 1;
    for (let i = 0; i < clouds; i++) {
      const side = this.spread(1.2);
      this.puff({
        ...at,
        vx: dx * 0.7 - dy * side,
        vy: dy * 0.7 + dx * side,
        vz: 0.15 + this.random() * 0.55,
        life: stone ? 820 : 480,
        from: 0.12,
        to: (stone ? 0.92 : 0.52) * force,
        alpha: stone ? 0.4 : 0.32,
        colors,
      });
    }
  }
  /** What comes off something that has been hit instead of somebody. */
  chips(at: Spot, color: number, n: number, hard: boolean) {
    for (let i = 0; i < n; i++) {
      const speed = 1 + this.random() * 3.6;
      const way = this.random() * Math.PI * 2;
      this.bits.push({
        ...at,
        vx: Math.cos(way) * speed,
        vy: Math.sin(way) * speed,
        vz: 0.8 + this.random() * 3.4,
        age: 0,
        life: hard ? 240 + this.random() * 320 : 2600,
        size: hard ? 0.022 : 0.03 + this.random() * 0.05,
        color,
        kind: hard ? "spark" : "chip",
      });
    }
    if (hard) {
      this.glow(at, 0.6, COLORS.spark, 90, 0.9);
      this.light(at, [1, 0.75, 0.4], 0.7, 80);
    }
    this.puff({ ...at, life: 620, from: 0.12, to: 0.62, alpha: 0.5 });
  }
  dust(at: Point, much = 1) {
    for (let i = 0; i < 4 + much * 3; i++) {
      const way = this.random() * 7;
      this.puff({
        x: at.x + this.spread(0.3),
        y: at.y + this.spread(0.3),
        z: 0.08,
        vx: Math.cos(way) * 0.8 * much,
        vy: Math.sin(way) * 0.8 * much,
        vz: 0.25,
        age: -i * 14,
        life: 620,
        from: 0.12,
        to: 0.5 * much,
        colors: [0x8b8791],
        alpha: 0.36,
      });
    }
  }
  /** Something standing about comes apart, thrown away from `from`. */
  shatter(coverId: string, from: Point, power: number) {
    if (this.calm()) return;
    const image = this.board.pictureOf(coverId);
    const { scene } = this.board;
    if (!image || image.getData("destroyed")) return;
    const cut = shardsOf(scene, image, 5, 5);
    if (!cut) return;
    const m = this.map.pixelsPerMetre;
    const [o, x] = [this.map.project({ x: 0, y: 0 }), this.map.project({ x: 1, y: 0 })];
    const [a, b] = [x.x - o.x, x.y - o.y];
    const rect = image.getData("sortRect") as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    const middle = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const p0 = this.map.project(middle);
    for (const shard of cut.shards) {
      // Across the picture is a direction on the floor, and up the picture is height.
      const d = (shard.x - p0.x) / (2 * a) + this.spread(0.12);
      const at = { x: middle.x + d, y: middle.y + d };
      let z = (this.map.project(at).y - shard.y) / m;
      if (z < 0.05) {
        const nearer = ((0.05 - z) * m) / (2 * b);
        at.x += nearer;
        at.y -= nearer;
        z = 0.05;
      }
      const [ax, ay] = unit(from, { x: at.x + this.spread(0.2), y: at.y + this.spread(0.2) });
      const away = Math.max(0.6, Math.hypot(at.x - from.x, at.y - from.y));
      const push = (power * (0.55 + this.random() * 0.9)) / away ** 0.6;
      this.flying.push({
        ...at,
        z,
        image: scene.add
          .image(shard.x, shard.y, cut.texture, shard.frame)
          .setScale(shard.scale)
          .setTint(image.tintTopLeft)
          .setDepth(this.board.depth.over - 2),
        vx: ax * push + this.spread(1),
        vy: ay * push + this.spread(1),
        vz: power * (0.25 + this.random() * 0.62) + z * 0.8,
        spin: this.spread(9) * (0.5 + power * 0.1),
        flip: 0,
        flop: this.spread(11),
        scale: shard.scale,
        down: false,
      });
    }
    while (this.flying.length > 220) this.flying.shift()!.image.destroy();
    this.dust(middle, 2.2);
  }
  /** Keeps burning there for a while. */
  burn(at: Point | (() => Spot), ms: number, big = 1) {
    const from = typeof at === "function" ? at : () => ({ ...at, z: 0.05 });
    const { x, y } = from();
    this.kindle(`left ${this.lived} ${x} ${y}`, { from: [from], big: big * 0.72 }, ms);
  }
  /** Set something going, or leave it as it is if it already is. */
  private kindle(
    key: string,
    { from, big, wide = 0.95, smoke = 0.3, flare = false }: Burning,
    left = Infinity,
  ) {
    const f = this.flames.get(key);
    if (f?.want) return void (f.want = big);
    const { scene } = this.board;
    if (f) this.snuff(key, f);
    this.flames.set(key, {
      from,
      big: 0.05,
      want: big,
      left,
      wide,
      smoke,
      flare,
      lit: from[0]!(),
      next: 0,
      glow: scene.add
        .image(0, 0, GLOW)
        .setBlendMode("ADD")
        .setTint(flare ? 0xff2a24 : 0xff7a2c),
      tongues: (flare ? [] : from).map(() => ({
        image: scene.add.image(0, 0, FLAMES, "0/0").setOrigin(0.5, 0.95).setVisible(false),
        kind: Math.floor(this.random() * FIRE.kinds),
        at: this.random() * FIRE.frames,
        tall: 0.75 + this.random() * 0.5,
        flip: this.random() < 0.5,
      })),
    });
  }
  private snuff(key: string, f: Flame) {
    f.glow.destroy();
    for (const { image } of f.tongues) image.destroy();
    this.flames.delete(key);
  }
  /** Everything that ought to be burning just now, by what it is: whatever else is goes out. */
  burning(all: ReadonlyMap<string, Burning>) {
    for (const [key, one] of all) this.kindle(key, one);
    for (const [key, f] of this.flames) {
      if (all.has(key) || !f.want || f.left < Infinity) continue;
      f.want = 0;
      this.smoke({ ...f.lit, z: 0.2 }, 5, 1.2 * f.big, [0x6a6468, 0x3a3638]);
      if (key.startsWith("floor")) this.stain("soot", f.lit, 2.1, { alpha: 0.75 });
    }
  }
  /** What is hanging in the air just now, and over where. */
  hanging(clouds: readonly { kind: keyof typeof HAZE; over: readonly Point[] }[]) {
    const had = this.haze;
    this.haze = clouds.map((c) => {
      const [first] = c.over;
      const same = had.find((h) => h.over[0]?.x === first?.x && h.over[0]?.y === first?.y);
      if (same) return { ...c, next: same.next };
      // It is all there from the start, and not a puff at a time.
      const { thick } = HAZE[c.kind];
      for (let i = 0; i < c.over.length * thick; i++) this.waft(c, this.random() * 0.7);
      return { ...c, next: 0 };
    });
  }
  private haze: Haze[] = [];
  /** Another puff of it, somewhere over the squares it is over. */
  private billow(ms: number) {
    for (const c of this.haze) {
      c.next -= ms;
      // As thick over a big one as over a small one.
      const every = 3000 / Math.max(6, c.over.length * HAZE[c.kind].thick);
      while (c.next <= 0) {
        c.next += every;
        this.waft(c);
      }
    }
  }
  /** One puff of what is hanging there, this much of the way through being one. */
  private waft({ kind, over }: Pick<Haze, "kind" | "over">, along = 0) {
    const { colors, alpha } = HAZE[kind];
    const at = over[Math.floor(this.random() * over.length)]!;
    const life = 2600 + this.random() * 900;
    this.puff({
      x: at.x + this.spread(0.9),
      y: at.y + this.spread(0.9),
      z: 0.15 + this.random() * 1.1,
      vx: this.spread(0.25),
      vy: this.spread(0.25),
      vz: 0.12,
      age: along * life,
      life,
      from: 0.6,
      to: 1.45 + this.random() * 0.4,
      colors,
      alpha,
      spin: this.spread(14),
    });
  }
  /** Light on everybody near, for an instant. */
  flash(at: Spot, color: Lamp["color"], power: number, life: number) {
    this.light(at, color, power, life);
  }
  /** Something standing about starts to go over, `way` along the floor: its own picture, tipped
   * further with `to` until it is lying down. */
  falling(coverId: string, way: Point): Falling | null {
    const image = this.board.pictureOf(coverId);
    if (!image || image.getData("destroyed")) return null;
    const { scene, depth } = this.board;
    const rect = image.getData("sortRect") as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    const centre = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const [o, on] = [this.map.project({ x: 0, y: 0 }), this.map.project(way)];
    const across = this.map.project({ x: -way.y, y: way.x });
    const a = this.map.project({ x: 1, y: 0 }).x - o.x;
    const m = this.map.pixelsPerMetre;
    const along = { x: on.x - o.x, y: on.y - o.y };
    // Whichever way along it does not turn it into its own reflection.
    const flip = across.x < o.x ? -1 : 1;
    const wide = {
      x: (flip * (across.x - o.x)) / (2 * a),
      y: (flip * (across.y - o.y)) / (2 * a),
    };
    const foot = this.map.project(centre);
    const { displayWidth: w, displayHeight: h } = image;
    const picture = scene.add
      .image(0, 0, image.texture.key, image.frame.name)
      .setOrigin(image.originX + (foot.x - image.x) / w, image.originY + (foot.y - image.y) / h)
      .setDisplaySize(w, h)
      .setTint(image.tintTopLeft, image.tintTopRight, image.tintBottomLeft, image.tintBottomRight);
    const held = scene.add.container(foot.x, foot.y, [picture]).setDepth(depth.over - 3);
    const to = (t: number) => {
      const [sin, cos] = [Math.sin((t * Math.PI) / 2), Math.cos((t * Math.PI) / 2)];
      // Where a pixel across the picture and a pixel down it go now.
      const x = { x: 1 + (wide.x - 1) * sin, y: wide.y * sin };
      const y = { x: (-along.x / m) * sin, y: cos - (along.y / m) * sin };
      const turned = decompose(x, y);
      held
        .setPosition(foot.x + along.x * sin, foot.y + along.y * sin)
        .setRotation(turned.after)
        .setScale(turned.x, turned.y);
      picture.setRotation(turned.before);
    };
    return {
      to,
      lands: () => {
        to(1);
        held.setDepth(depth.floor + 0.6);
        const spot = { x: centre.x + way.x * 2, y: centre.y + way.y * 2 };
        picture.setTint(this.shaded(spot, 0.8));
      },
    };
  }
  blast(at: Point, radius: number) {
    const middle = { ...at, z: 0.35 };
    this.glow({ ...at, z: 0.6 }, radius * 1.8, 0xffe5ab, 126, 0.82);
    this.glow({ ...at, z: 0 }, radius * 4.4, 0xff7a2c, 900, 0.95, true);
    this.glow({ ...at, z: 1 }, radius * 1.7, 0xff6a1c, 400, 0.32);
    this.light({ ...at, z: 0.44 }, [1, 0.52, 0.22], 11, 530, radius * 0.54);
    const round = (
      n: number,
      wide: number,
      make: (
        i: number,
        x: number,
        y: number,
      ) => Partial<Puff> & { life: number; from: number; to: number },
    ) => {
      for (let i = 0; i < n; i++) {
        const way = ((i + this.random()) / n) * Math.PI * 2,
          far = this.random() ** 0.6 * radius * wide;
        const [cx, cy] = [Math.cos(way), Math.sin(way)];
        this.puff({
          x: at.x + cx * far,
          y: at.y + cy * far,
          z: 0.3,
          inScene: true,
          ...make(i, cx, cy),
        });
      }
    };
    // Smoke first, so the fire is in front of it.
    round(20, 0.4, (i, x, y) => ({
      age: -90 - this.random() * 260,
      life: 1500 + this.random() * 2200,
      z: 0.5 + this.random() * 1.6,
      vx: x * (0.8 + this.random()),
      vy: y * (0.8 + this.random()),
      vz: 0.7 + this.random() * 0.9,
      from: 0.6,
      to: 1.7 + this.random() * 1.4,
      colors: i % 3 ? [0x5c3a2a, 0x2a2427, 0x3a363c] : [0x8a4a26, 0x4a3c3a, 0x4a464c],
      alpha: 0.62,
    }));
    // Dust, running out along the floor.
    const speed = radius * 5.4;
    round(30, 0.15, (_, x, y) => ({
      z: 0.1,
      vx: x * (speed + this.random() * 2),
      vy: y * (speed + this.random() * 2),
      vz: 0.2,
      life: 460 + this.random() * 380,
      from: 0.28,
      to: 1 + this.random() * 0.45,
      colors: [0xffedd2, 0xa78273, 0x726872],
      alpha: 0.57,
    }));
    // The ball of it, thrown up and out.
    round(24, 0.22, (i, x, y) => ({
      age: -this.random() * 60,
      z: 0.3 + this.random() * 0.7,
      vx: x * (2.2 + this.random() * 3.6),
      vy: y * (2.2 + this.random() * 3.6),
      vz: 1 + this.random() * 3.4,
      life: 340 + this.random() * 420,
      from: 0.45,
      to: 1.2 + this.random() * 0.8,
      colors: FLAME,
      alpha: i % 4 ? 0.43 : 0.76,
      hot: true,
      spin: this.spread(220),
    }));
    // Fingers of fire that get further than the rest.
    for (let i = 0; i < 7; i++) {
      const way = this.random() * 7,
        up = 2 + this.random() * 4,
        out = 4 + this.random() * 4;
      for (let k = 0; k < 6; k++)
        this.puff({
          ...middle,
          vx: Math.cos(way) * out * (0.4 + k * 0.14),
          vy: Math.sin(way) * out * (0.4 + k * 0.14),
          vz: up * (0.5 + k * 0.12),
          age: -k * 12,
          life: 380 + k * 40,
          from: 0.34 - k * 0.03,
          to: 0.5 - k * 0.05,
          colors: FLAME,
          alpha: 0.68,
          inScene: true,
          hot: true,
        });
    }
    this.chips(middle, 0xffb45c, 40, true);
    this.chips(middle, 0x4a4148, 30, false);
    for (let i = 0; i < 70; i++) {
      const way = this.random() * 7,
        speed = 2 + this.random() * 8;
      this.bits.push({
        ...middle,
        vx: Math.cos(way) * speed,
        vy: Math.sin(way) * speed,
        vz: 2 + this.random() * 7,
        age: 0,
        life: 900 + this.random() * 1700,
        size: 0.014 + this.random() * 0.02,
        color: i % 3 ? 0xff8a2c : 0xffd27a,
        kind: "ember",
      });
    }
    this.stain("soot", at, radius * 1.9);
    this.stain("soot", { x: at.x + this.spread(0.5), y: at.y + this.spread(0.5) }, radius * 1.1);
    for (let i = 0; i < 4; i++)
      this.burn(
        { x: at.x + this.spread(radius * 0.55), y: at.y + this.spread(radius * 0.55) },
        2600 + this.random() * 4200,
        0.5 + this.random() * 0.6,
      );
  }
  private waits: { left: number; do: () => void }[] = [];
  private later(ms: number, then: () => void) {
    this.waits.push({ left: ms, do: then });
  }

  private jets: { from: () => Spot; to: Spot; wide: number; left: number; next: number }[] = [];
  /** Fire out of the end of something, as far as there, for this long. */
  stream(from: () => Spot, to: Spot, ms: number, wide: number) {
    this.jets.push({ from, to, wide, left: ms, next: 0 });
  }
  /** Another tongue or two of it. It starts thin and white and ends wide and red. */
  private gush(ms: number) {
    this.jets = this.jets.filter((j) => (j.left -= ms) > 0);
    for (const j of this.jets) {
      j.next -= ms;
      if (j.next > 0) continue;
      j.next = 13;
      const at = j.from();
      const [dx, dy] = unit(at, j.to);
      const long = Math.hypot(j.to.x - at.x, j.to.y - at.y);
      for (let i = 0; i < 3; i++) {
        const life = 400 + this.random() * 260;
        // What it slows down by on the way is made up for at the start.
        const speed = (long * 4.2 * (0.72 + this.random() * 0.42)) / (1 - Math.exp(-0.0042 * life));
        const side = this.spread(j.wide * 3.4);
        this.puff({
          ...at,
          vx: dx * speed - dy * side,
          vy: dy * speed + dx * side,
          vz: ((j.to.z - at.z) * 1000) / life + this.spread(1.1),
          life,
          from: 0.07,
          to: 0.34 + j.wide * (0.34 + this.random() * 0.36),
          colors: JET,
          alpha: 0.44,
          hot: true,
          spin: this.spread(260),
        });
      }
      if (this.random() < 0.35) {
        const on = this.random() * long;
        this.glow({ x: at.x + dx * on, y: at.y + dy * on, z: 0 }, 2.8, 0xff7a2c, 200, 0.5, true);
        this.light({ x: at.x + dx * on, y: at.y + dy * on, z: 0.9 }, [1, 0.55, 0.22], 7, 150);
      }
      if (this.random() < 0.5) {
        const fast = 5 + this.random() * 7;
        this.bits.push({
          ...at,
          vx: dx * fast + this.spread(2.4),
          vy: dy * fast + this.spread(2.4),
          vz: this.random() * 3,
          age: 0,
          life: 700 + this.random() * 700,
          size: 0.014 + this.random() * 0.014,
          color: 0xffa24a,
          kind: "ember",
        });
      }
      if (this.random() < 0.16)
        this.smoke(
          { x: j.to.x + this.spread(1.2), y: j.to.y + this.spread(1.2), z: 1.1 },
          1,
          1.4,
          [0x5a4a44, 0x2c282a],
        );
    }
  }

  private lived = 0;
  /** What comes off it: smoke, and now and then an ember. */
  private lick(f: Flame) {
    const { big } = f;
    const at = f.from[Math.floor(this.random() * f.from.length)]!();
    if (f.flare) {
      // It spits, and what comes off it is as red as it is.
      this.chips({ ...at, z: 0.12 }, 0xff8a78, 2, true);
      this.smoke({ ...at, z: 0.2 }, 1, 1.7, [0xd06a62, 0x7a4044]);
      return this.glow({ ...at, z: 0.12 }, 0.75, 0xff6a58, 200, 1);
    }
    if (this.random() < f.smoke)
      this.puff({
        ...at,
        z: at.z + 1.25 * big,
        vx: this.spread(0.2),
        vy: this.spread(0.2),
        vz: 1.1,
        life: 1500 + this.random() * 900,
        from: 0.3 * big,
        to: 0.95 * big,
        colors: [0x3a3032, 0x26242a],
        alpha: 0.3,
      });
    if (this.random() < 0.3)
      this.bits.push({
        ...at,
        z: at.z + 0.3,
        vx: this.spread(0.7),
        vy: this.spread(0.7),
        vz: 2 + this.random() * 2.4,
        age: 0,
        life: 1100,
        size: 0.013,
        color: 0xff9a3c,
        kind: "ember",
      });
  }

  private contacts: (Contact & { at: Spot })[] = [];
  contact(at: Spot, direction: Point, size: number, color: number) {
    if (this.calm()) return;
    this.contacts.push({ at, direction, age: 0, ms: 138 + size * 93, size, color });
    this.glow(at, size * 0.74, color, 88, 0.6);
  }

  step(ms: number, exposure = ms) {
    this.contacts = this.contacts.filter((hit) => (hit.age += exposure) < hit.ms);
    if (ms <= 0) return;
    this.lived += ms;
    for (const track of this.prints) {
      if (!track.image.scene || !track.image.visible) continue;
      const fade = Math.min(1, Math.max(0, (this.lived - track.born - 5200) / 2100));
      if (fade >= 1) track.image.setVisible(false);
      else if (fade > 0) track.image.setAlpha(track.alpha * (1 - fade));
    }
    // Only as long as it is asked for again, every frame.
    this.wires = this.wires.filter((w) => w.fresh);
    for (const w of this.wires) w.fresh = false;
    const s = ms / 1000;
    for (const [key, f] of this.flames) {
      if ((f.left -= ms) <= 0) f.want = 0;
      f.big += (f.want - f.big) * (1 - Math.exp(-ms / 190));
      if (!f.want && f.big < 0.12) {
        this.snuff(key, f);
        continue;
      }
      for (const t of f.tongues) t.at += (ms / 1000) * (this.calm() ? 5 : 15);
      f.next -= ms;
      if (f.next > 0) continue;
      f.next = 110 + this.random() * 90;
      this.lick(f);
    }
    this.billow(ms);
    this.gush(ms);
    this.waits = this.waits.filter((w) => (w.left -= ms) > 0 || (w.do(), false));
    this.bits = this.bits.filter((b) => {
      b.age += ms;
      if (b.kind === "ember") {
        const drag = Math.exp(-s * 2.4);
        b.vx = b.vx * drag + this.spread(5) * s;
        b.vy = b.vy * drag + this.spread(5) * s;
        b.vz = b.vz * drag - GRAVITY * 0.22 * s;
      } else if (b.fragment === "vinyl") {
        // Foam and strips of covering lose their speed and flutter down.
        const drag = Math.exp(-s * 3.8);
        b.vx *= drag;
        b.vy *= drag;
        b.vz = b.vz * drag - GRAVITY * 0.55 * s;
      } else b.vz -= GRAVITY * s;
      b.x += b.vx * s;
      b.y += b.vy * s;
      b.z += b.vz * s;
      if (b.z > 0 || b.vz >= 0) return b.age < b.life;
      if (b.kind === "blood") {
        const fast = Math.hypot(b.vx, b.vy);
        const big = b.size > 0.019;
        this.stain(big ? "splat" : "drop", b, b.size * (big ? 11 : 5.5), {
          way: { x: b.vx, y: b.vy },
          long: 1 + Math.min(big ? 0.7 : 1.3, fast * 0.2),
        });
        return false;
      }
      if (b.kind === "spark" || b.kind === "ember") return false;
      b.z = 0;
      const bounce = b.fragment === "vinyl" ? 0 : b.fragment === "masonry" ? 0.21 : 0.34;
      b.vz = Math.abs(b.vz) > 1.4 ? -b.vz * bounce : 0;
      b.vx *= 0.42;
      b.vy *= 0.42;
      if (b.vz) return true;
      const way = this.random() * 7,
        half = b.size * (b.kind === "casing" ? 0.9 : 0.7);
      this.brass.push({
        a: { x: b.x - Math.cos(way) * half, y: b.y - Math.sin(way) * half },
        b: { x: b.x + Math.cos(way) * half, y: b.y + Math.sin(way) * half },
        width: b.kind === "casing" || b.fragment === "wood" ? 0.03 : b.size,
        color: this.dim(b.color, b),
      });
      if (this.brass.length > 160) this.brass.shift();
      return false;
    });
    for (const p of this.puffs) {
      if (p.age < 0) continue;
      const drag = Math.exp(-s * (p.hot ? 4.2 : 3.4));
      p.vx *= drag;
      p.vy *= drag;
      p.vz = p.vz * Math.exp(-s * 1.6) + (p.hot ? 1.5 : 0.25) * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.z = Math.max(0.02, p.z + p.vz * s);
      p.turn += p.spin * s;
    }
    for (const f of this.flying) {
      if (f.down) continue;
      f.vz -= GRAVITY * s;
      f.x += f.vx * s;
      f.y += f.vy * s;
      f.z += f.vz * s;
      f.image.rotation += f.spin * s;
      f.flip += f.flop * s;
      if (f.z > 0.02 || f.vz >= 0) continue;
      f.z = 0;
      f.vx *= 0.5;
      f.vy *= 0.5;
      f.spin *= 0.4;
      f.flop *= 0.3;
      if (f.vz < -1.7) {
        f.vz *= -0.3;
        continue;
      }
      f.down = true;
      f.flip = 0;
      f.image.setDepth(this.board.depth.floor + 1).setTint(this.shaded(f, 0.95));
    }
    for (const p of this.pools) {
      p.age += ms;
      const t = Math.min(1, p.age / p.ms);
      p.image.setScale(((0.12 + 0.88 * (1 - (1 - t) ** 2.6)) * p.wide) / CELL);
    }
    this.pools = this.pools.filter((p) => p.age < p.ms && p.image.active);
    const older = <T extends { age: number; life: number }>(list: T[]) =>
      list.filter((x) => (x.age += ms) < x.life);
    this.puffs = older(this.puffs);
    this.lines = this.lines.filter((l) => (l.flight ? l.flight.t < 1 : (l.age += ms) < l.life));
    this.stars = older(this.stars);
    this.glows = older(this.glows);
    this.exposure = ms;
    this.lights = older(this.lights);
    this.blade = this.blade.filter((b) => (b.age += ms) < SWEPT);
    if (this.swing) {
      this.slash(...this.swing.sample(), this.swing.color);
      if ((this.swing.left -= ms) <= 0) delete this.swing;
    }
    this.arcs = older(this.arcs);
    this.rings = older(this.rings);
  }
  private dim(color: number, at: Point) {
    const by = this.shaded(at, 1.3);
    return [16, 8, 0].reduce(
      (out, shift) =>
        out | (Math.round((((color >> shift) & 255) * ((by >> shift) & 255)) / 255) << shift),
      0,
    );
  }

  draw() {
    const { pixelsPerMetre: m } = this.map;
    const { over, bright, scraps } = this;
    scraps.clear();
    for (const s of this.skids) {
      const [p, q] = [this.map.project(s.a), this.map.project(s.b)];
      scraps.lineStyle(s.width * m, s.color, 0.34).lineBetween(p.x, p.y, q.x, q.y);
    }
    for (const s of this.brass) {
      const [p, q] = [this.map.project(s.a), this.map.project(s.b)];
      scraps.lineStyle(s.width * m, s.color, 1).lineBetween(p.x, p.y, q.x, q.y);
    }
    over.clear();
    bright.clear();
    for (const b of this.bits) {
      const at = this.at(b);
      const long = b.kind === "blood" ? 0.03 : b.kind === "ember" ? 0.02 : 0.035;
      const back = this.at({ x: b.x - b.vx * long, y: b.y - b.vy * long, z: b.z - b.vz * long });
      if (b.kind === "spark" || b.kind === "ember") {
        const fade = (1 - b.age / b.life) ** 0.7;
        const flicker = b.kind === "ember" ? 0.6 + 0.4 * Math.sin(b.age * 0.05 + b.size * 900) : 1;
        bright.lineStyle(b.size * 2.6 * m, b.color, 0.28 * fade * flicker);
        bright.lineBetween(back.x, back.y, at.x, at.y);
        bright.lineStyle(b.size * m, 0xfff0d0, fade * flicker);
        bright.lineBetween(back.x, back.y, at.x, at.y);
      } else if (b.kind === "casing") {
        const way = b.age * 0.03;
        const [x, y] = [Math.cos(way) * b.size * m, Math.sin(way) * b.size * m];
        over.lineStyle(0.034 * m, b.color, 1).lineBetween(at.x - x, at.y - y, at.x + x, at.y + y);
      } else if (b.kind === "chip") {
        const way = b.age * 0.012 + b.size * 900;
        const [x, y] = [Math.cos(way) * b.size * m, Math.sin(way) * b.size * m];
        const flat =
          b.fragment === "wood"
            ? 0.15
            : b.fragment === "masonry"
              ? 0.78
              : 0.35 + 0.3 * Math.sin(b.age * 0.02);
        over
          .fillStyle(b.color, 1)
          .fillTriangle(at.x - x, at.y - y, at.x + x, at.y + y, at.x - y * flat, at.y + x * flat);
      } else {
        // A drop of it, round at the front and drawn out behind.
        const [nx, ny] = unit(back, at);
        const w = b.size * m;
        over.fillStyle(b.color, 1).fillCircle(at.x, at.y, w);
        over.fillTriangle(
          back.x,
          back.y,
          at.x - ny * w,
          at.y + nx * w,
          at.x + ny * w,
          at.y - nx * w,
        );
      }
    }
    // The light a blade leaves: a curve through everywhere its point has been, thin at the
    // tail and widest where it has just been.
    const swept = this.blade.map((p) => ({ tip: this.at(p.b), grip: this.at(p.a), age: p.age }));
    const [far, inner, edge] = this.blade.at(-1)?.color ?? EDGE.steel;
    let last: { tip: Point; edge: Point; mid: Point; deep: Point; fade: number } | null = null;
    for (let i = 1; i < swept.length; i++)
      for (let k = i > 1 ? 1 : 0; k <= 6; k++) {
        const t = k / 6;
        const on = (of: (p: (typeof swept)[number]) => Point) =>
          curve(
            of(swept[Math.max(0, i - 2)]!),
            of(swept[i - 1]!),
            of(swept[i]!),
            of(swept[Math.min(swept.length - 1, i + 1)]!),
            t,
          );
        const tip = on((p) => p.tip),
          grip = on((p) => p.grip);
        const age = swept[i - 1]!.age + (swept[i]!.age - swept[i - 1]!.age) * t;
        const fade = Math.max(0, 1 - age / SWEPT);
        const into = (by: number) => ({
          x: tip.x + (grip.x - tip.x) * by * fade,
          y: tip.y + (grip.y - tip.y) * by * fade,
        });
        const now = { tip, edge: into(0.07), mid: into(0.24), deep: into(0.62), fade };
        if (last) {
          const quad = (p: Point, q: Point, r: Point, s: Point) =>
            bright
              .fillTriangle(p.x, p.y, q.x, q.y, r.x, r.y)
              .fillTriangle(p.x, p.y, r.x, r.y, s.x, s.y);
          bright.fillStyle(far, 0.22 * fade);
          quad(last.tip, now.tip, now.deep, last.deep);
          bright.fillStyle(inner, 0.4 * fade);
          quad(last.tip, now.tip, now.mid, last.mid);
          bright.fillStyle(edge, 0.95 * fade ** 0.6);
          quad(last.tip, now.tip, now.edge, last.edge);
        }
        last = now;
      }
    for (const l of this.lines) {
      const t = l.flight?.t ?? l.age / l.life;
      const a = this.at(l.a),
        b = this.at(l.b);
      if (l.bolt) {
        const thin = (1 - t) ** 1.4;
        for (const [w, alpha] of [
          [4.5, 0.12],
          [2.2, 0.3],
          [1, 1],
        ] as const)
          bright
            .lineStyle(l.width * w * thin * m, l.color, alpha * (1 - t * 0.6))
            .lineBetween(a.x, a.y, b.x, b.y);
        continue;
      }
      if (l.flight && l.lead) wake(bright, a, b, l.flight, m, l.color, this.lean);
      // The tail burns off first, so it reads as going somewhere.
      const head = l.flight?.head ?? Math.min(1, l.life > 100 ? t * 1.6 + 0.12 : 1);
      const tail = l.flight ? Math.max(0, head - 0.34) : Math.min(1, t * 1.25);
      const from = { x: a.x + (b.x - a.x) * tail, y: a.y + (b.y - a.y) * tail };
      const to = { x: a.x + (b.x - a.x) * head, y: a.y + (b.y - a.y) * head };
      const [nx, ny] = [-(to.y - from.y), to.x - from.x];
      const n = Math.hypot(nx, ny) || 1;
      // Thin at the back and fat at the front.
      for (const [w, color, alpha] of [
        [l.width * 3.4, l.color, 0.26],
        [l.width * 1.5, l.color, 0.6],
        [l.width * 0.8, 0xffffff, 1],
      ] as const) {
        const [ox, oy] = [(nx / n) * w * m * 0.5, (ny / n) * w * m * 0.5];
        bright
          .fillStyle(color, alpha * (1 - t * 0.7))
          .fillTriangle(from.x, from.y, to.x + ox, to.y + oy, to.x - ox, to.y - oy);
      }
    }
    const strung = this.wires.at(-1);
    if (strung) this.strung(strung, m);
    for (const r of this.rings) this.ripple(r, m);
    for (const a of this.arcs) this.crackle(a, m);
    for (const b of this.beams) this.shaft(b, m);
    for (const s of this.stars) this.star(s, m);
    for (const hit of this.contacts) drawContact(bright, this.at(hit.at), hit, m, this.lean);
    this.burns(m);
    this.fly(m);
    this.shine(m);
  }
  private ripple(r: Ring, m: number) {
    const t = r.age / r.life;
    const far = (1 - (1 - t) ** 2.2) * r.far;
    const round = Array.from({ length: 49 }, (_, i) => {
      const way = (i / 48) * Math.PI * 2;
      const [over, along] = [Math.cos(way) * far, Math.sin(way) * far];
      if (!r.up) return this.map.project({ x: r.at.x + over, y: r.at.y + along });
      const { way: going, z } = r.up;
      return this.at({ x: r.at.x - going.y * over, y: r.at.y + going.x * over, z: z + along });
    });
    for (const [w, alpha] of [
      [3.4, 0.16],
      [1, 0.8],
    ] as const)
      this.bright
        .lineStyle(r.wide * w * m * (1 - t * 0.6), r.color, alpha * (1 - t) ** 1.2)
        .strokePoints(round as Phaser.Math.Vector2[]);
  }
  private crackle(c: Arc, m: number) {
    const [a, b] = [this.at(c.a()), this.at(c.b())];
    const fade = 1 - (c.age / c.life) ** 2;
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(3, Math.round(long / (0.22 * m)));
    for (let k = 0; k < 2; k++) {
      const points = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        const by = i && i < n ? c.wild * m : 0;
        return {
          x: a.x + (b.x - a.x) * t + this.spread(by),
          y: a.y + (b.y - a.y) * t + this.spread(by) - Math.sin(t * Math.PI) * long * 0.06,
        };
      });
      this.bright
        .lineStyle(0.075 * m, c.color, 0.26 * fade)
        .strokePoints(points as Phaser.Math.Vector2[]);
      this.bright
        .lineStyle(0.02 * m, k ? 0xffffff : c.color, 0.95 * fade)
        .strokePoints(points as Phaser.Math.Vector2[]);
    }
  }
  /** Light coming down through the smoke, and the round of it on the floor. */
  private shaft(b: Beam, m: number) {
    const tip = this.at(b.from);
    const at = this.map.project(b.to);
    const [w, h] = [b.wide * m * 1.2247, b.wide * m * 0.7071];
    for (const k of [1, 0.72, 0.44]) {
      this.bright
        .fillStyle(b.color, b.alpha * 0.3)
        .fillTriangle(tip.x, tip.y, at.x - w * k, at.y, at.x + w * k, at.y)
        .fillStyle(b.color, b.alpha * 0.55)
        .fillEllipse(at.x, at.y, w * 2 * k, h * 2 * k, 40);
    }
  }
  /** What comes out of the end of a barrel: a tongue forward and spikes off it. */
  private star(s: Star, m: number) {
    // Match the lamp's exposure. Sampling the very end of the first
    // slow frame left two milliseconds of a 62 ms flash on screen.
    const t = Math.max(0, s.age - (this.calm() ? 0 : this.exposure * 0.5)) / s.life;
    const grow = (0.65 + 0.35 * Math.min(1, t * 4)) * (1 - t * 0.55);
    const end = s.at();
    const o = this.at(end);
    const f = this.at({ x: end.x + s.way.x, y: end.y + s.way.y, z: end.z });
    const [dx, dy] = [f.x - o.x, f.y - o.y];
    const way = Math.atan2(dy, dx);
    const long = Math.max(0.6, Math.hypot(dx, dy) / m);
    const spike = (off: number, far: number, wide: number, color: number, alpha: number) => {
      const [c, n] = [Math.cos(way + off), Math.sin(way + off)];
      const [r, w] = [far * s.big * grow * m, wide * s.big * m];
      this.bright
        .fillStyle(color, alpha * (1 - t ** 2))
        .fillTriangle(o.x - n * w, o.y + c * w, o.x + n * w, o.y - c * w, o.x + c * r, o.y + n * r);
    };
    const j = (k: number) => 0.8 + 0.4 * Math.abs(Math.sin(s.turn * 40 + k * 2.3));
    for (const [w, color, alpha, by] of [
      [1, 0xff8a34, 0.55, 1],
      [0.55, 0xfff3cc, 1, 0.74],
    ] as const) {
      spike(0, 0.95 * long * j(1) * by, 0.12 * w, color, alpha);
      spike(0.62 * j(2), 0.42 * j(3) * by, 0.07 * w, color, alpha);
      spike(-0.62 * j(4), 0.42 * j(5) * by, 0.07 * w, color, alpha);
      spike(1.35 * j(6), 0.24 * j(7) * by, 0.06 * w, color, alpha);
      spike(-1.35 * j(8), 0.24 * j(9) * by, 0.06 * w, color, alpha);
    }
  }
  /** Among whatever is standing about, and not over the top of it. */
  private strung({ points, color, width, bright }: Wire, m: number) {
    const line = points.map((p) => this.at(p));
    const along = (g: Phaser.GameObjects.Graphics, w: number, c: number, alpha: number) => {
      g.lineStyle(Math.max(1, w * m), c, alpha)
        .beginPath()
        .moveTo(line[0]!.x, line[0]!.y);
      for (const p of line.slice(1)) g.lineTo(p.x, p.y);
      g.strokePath();
    };
    along(this.over, width * 2.4, 0x05070a, 0.7);
    along(this.over, width, color, 1);
    if (bright) {
      along(this.bright, width * 3.4, color, 0.35);
      along(this.bright, width * 0.7, 0xffffff, 0.85);
    }
  }
  private burns(m: number) {
    for (const f of this.flames.values()) {
      const spots = f.from.map((from) => from());
      f.lit = {
        x: spots.reduce((n, p) => n + p.x, 0) / spots.length,
        y: spots.reduce((n, p) => n + p.y, 0) / spots.length,
        z: 0,
      };
      for (const [i, t] of f.tongues.entries()) {
        const p = this.at(spots[i]!);
        const tall = 1.4 * f.big * t.tall * m;
        t.image
          .setVisible(true)
          .setFrame(`${t.kind}/${Math.floor(t.at) % FIRE.frames}`)
          .setPosition(p.x, p.y)
          .setDisplaySize(tall * f.wide, tall)
          .setFlipX(t.flip)
          .setDepth(this.board.depthAt(spots[i]!));
      }
      const on = this.at(f.lit);
      // As far as what it lights is lit: a flare is for that and nothing else.
      const wide = f.flare ? 13 : 5.2;
      const flicker = this.calm() ? 0.9 : 0.82 + 0.18 * Math.sin(this.lived * 0.017 + f.lit.x * 5);
      f.glow
        .setPosition(on.x, on.y)
        .setDisplaySize(wide * f.big * m, wide * f.big * m * 0.577)
        .setDepth(this.board.depth.floor)
        .setAlpha((f.flare ? 0.75 : 0.42) * flicker);
    }
  }
  private fly(m: number) {
    for (const f of this.flying) {
      if (f.down && !f.image.getData("lay")) f.image.setData("lay", true);
      else if (f.down) continue;
      const at = this.at(f);
      const k = f.down ? 1 : Math.cos(f.flip);
      f.image
        .setPosition(at.x, at.y)
        .setScale(
          f.scale * (Math.abs(k) < 0.14 ? 0.14 * Math.sign(k || 1) : k),
          f.scale * (f.down ? 0.62 : 1),
        );
    }
    const { scene, depth } = this.board;
    while (this.clouds.length < this.puffs.length)
      this.clouds.push(scene.add.image(0, 0, CLOUDS, "smoke0").setDepth(depth.over));
    for (const [i, cloud] of this.clouds.entries()) {
      const p = this.puffs[i];
      cloud.setVisible(!!p && p.age >= 0);
      if (!p || p.age < 0) continue;
      const t = p.age / p.life,
        at = this.at(p);
      const r = (p.from + (p.to - p.from) * (1 - (1 - t) ** 2.4)) * m;
      cloud
        .setTexture(CLOUDS, p.frame)
        .setPosition(at.x, at.y)
        .setDisplaySize(r * 2.3, r * 2.3)
        .setAngle(p.turn)
        .setTint(between(p.colors, t))
        .setBlendMode(p.hot ? "ADD" : "NORMAL")
        // Sort the centre of a large plume against the scenery. A
        // figure between us and the fire stays silhouetted against it.
        .setDepth(
          p.inScene ? this.board.depthAt(this.map.unproject(at)) : depth.over + (p.hot ? 1 : 0),
        )
        .setAlpha(p.alpha * Math.min(1, t * 14 + 0.25) * (1 - t) ** (p.hot ? 0.8 : 1.15));
    }
  }
  private shine(m: number) {
    const { scene, depth } = this.board;
    // The same light and lifetime as the shot. Keep it below the plan and props.
    const { glints } = this.board;
    let lit = 0;
    while (this.lamps.length < this.glows.length)
      this.lamps.push(scene.add.image(0, 0, GLOW).setBlendMode("ADD"));
    for (const [i, lamp] of this.lamps.entries()) {
      const g = this.glows[i];
      lamp.setVisible(!!g);
      if (!g) continue;
      const at = this.at(g);
      const fade = (1 - g.age / g.life) ** 1.3;
      if (glints && g.floor && !this.calm() && !this.lean) {
        const shine =
          this.reflections[lit++] ??
          scene.add
            .image(0, 0, glints)
            .setDepth(depth.floor - 2.5)
            .setBlendMode("ADD");
        if (lit > this.reflections.length) this.reflections.push(shine);
        const width = Math.min(2.3, g.r * 0.6) * m;
        shine
          .setVisible(true)
          .setTint(g.color)
          .setPosition(at.x, at.y)
          .setDisplaySize(width, width * 1.8)
          .setAlpha(Math.min(1, g.alpha * fade * 2));
      }
      lamp
        .setPosition(at.x, at.y)
        .setDisplaySize(g.r * 2 * m, g.r * 2 * m * (g.floor ? 0.577 : 1))
        .setTint(g.color)
        .setAlpha(g.alpha * fade * (this.calm() ? 0.45 : 1))
        .setDepth(g.floor ? depth.floor : depth.over + 2);
    }
    for (let i = lit; i < this.reflections.length; i++) this.reflections[i]!.setVisible(false);
  }
}
/** Any flat turning, stretching and slanting, as a turn, a stretch and another turn: all that
 * a picture inside a container can be given. `x` and `y` are where its two edges go. */
function decompose(x: Point, y: Point) {
  const [e, f] = [(x.x + y.y) / 2, (x.x - y.y) / 2];
  const [g, h] = [(x.y + y.x) / 2, (x.y - y.x) / 2];
  const [q, r] = [Math.hypot(e, h), Math.hypot(f, g)];
  const [a1, a2] = [Math.atan2(g, f), Math.atan2(h, e)];
  return { after: (a2 + a1) / 2, before: (a2 - a1) / 2, x: q + r, y: q - r };
}
/** Somewhere along a row of colors. */
function between(colors: readonly number[], t: number): number {
  const at = Math.max(0, Math.min(0.9999, t)) * (colors.length - 1);
  const i = Math.floor(at),
    k = at - i;
  const [a, b] = [colors[i]!, colors[i + 1] ?? colors[i]!];
  return [16, 8, 0].reduce(
    (out, s) => out | (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s),
    0,
  );
}
export function unit(a: Point, b: Point): [number, number] {
  const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return [(b.x - a.x) / far, (b.y - a.y) / far];
}
