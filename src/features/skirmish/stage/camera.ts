/** Where the picture is looking. It leans toward whatever matters, never jumps there, and
 * lets go the moment the player takes hold of it. */
import type { Point } from "@/engine";
import type { battlefieldProjection } from "@/features/play/battlefieldProjection";
import type { Flight } from "./flight";
import { ease } from "./script";

export type Size = { width: number; height: number };
type Projection = ReturnType<typeof battlefieldProjection>;
type Look = { x: number; y: number; scale: number };
const HEAD = 1.9;
// Spend the first part of a long shot on the muzzle. The flash must
// still be in view on a 60 ms frame. Arrive with the round, without
// adding a pause to playback.
const withRound = (t: number) => ease.both(Math.max(0, (t - 0.3) / 0.7));

export class Camera {
  x: number;
  y: number;
  /** Pixels of the screen to a metre. */
  scale = 50;
  /** How far the picture is tipped over, in radians. */
  roll = 0;
  /** The room the controls take up, in pixels of the screen. */
  margin = { top: 64, bottom: 148, side: 40 };
  /** Nothing of the screen's own is showing, so the whole of the glass is for looking at. */
  wide = false;
  /** Align the health bars and the camera with the same visible area.
   * The action card folds away during a cinematic shot. */
  get clear() {
    return this.wide ? { top: 84, bottom: 84, side: 40 } : this.margin;
  }
  /** Who asked for the picture last. Whatever the player asked for stays until the next beat. */
  held = false;
  private goal: Look;
  private glide: {
    from: Look;
    born: number;
    ms: number;
    way: (t: number) => number;
    flight?: Flight;
  } | null = null;
  /** Creeping in while nothing happens: so much closer every second. */
  private creep = 0;
  private lean = 0;
  private shaking = 0;
  private punch = 0;
  private kick = { x: 0, y: 0, age: 1 };
  size: Size = { width: 1100, height: 680 };

  constructor(
    private readonly map: Projection,
    start: Point,
    private readonly calm: () => boolean,
  ) {
    const at = map.project(start);
    this.x = at.x;
    this.y = at.y;
    this.goal = { x: at.x, y: at.y, scale: this.scale };
  }
  /** How close the board sits while somebody is thinking. */
  get resting() {
    const { width, height } = this.size;
    return Math.max(31, Math.min(66, Math.min(width / 21, height / 12)));
  }
  /** What is really on the screen, thumped by whatever has just gone off. */
  get seen() {
    return this.scale * (1 + this.punch);
  }
  /** Small figures keep a minimum height. Their bars and damage text
   * need the extra clearance even on a very wide shot. */
  get plateLift() {
    return Math.max(0, 50 - 2.08 * this.seen);
  }
  private get perMetre() {
    return this.map.pixelsPerMetre;
  }
  /** The box around these people on the board, heads included, and the closest it can be seen
   * from with all of it in the picture. */
  private around(points: Point[], tight = false) {
    const spots = points.flatMap((p) => {
      const at = this.map.project(p);
      return [at, { x: at.x, y: at.y - HEAD * this.perMetre }];
    });
    const [xs, ys] = [spots.map((p) => p.x), spots.map((p) => p.y)];
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
    const wide = this.size.width - this.clear.side * 2;
    const high = this.size.height - this.clear.top - this.clear.bottom;
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      spanX: right - left,
      spanY: bottom - top,
      scale: Math.min(
        wide / ((right - left) / this.perMetre + (tight ? 1.6 : 3)),
        high / ((bottom - top) / this.perMetre + (tight ? 0.7 : 1.6)),
      ),
    };
  }
  /** How close all of them can be seen from, as a share of the resting distance. */
  fit(points: Point[]): number {
    return this.around(points).scale / this.resting;
  }
  private get minimumScale() {
    return Math.min(27, this.resting * 0.5);
  }
  /** A short screen can still fit both figures if we give back the
   * padding around them. Use only the space between the corner controls
   * and above the actual card. Keep distant shots on their target. */
  shareAim(a: Point, b: Point) {
    const box = this.around([a, b]);
    if (box.scale > 0.55 * this.resting) return true;
    if (this.size.height > 680) return false;
    const unit = this.minimumScale / this.perMetre;
    const { top, bottom, side } = this.clear;
    return (
      box.spanX * unit <= this.size.width - side * 2 &&
      box.spanY * unit <= this.size.height - bottom - top + 32
    );
  }
  /** Bring all of these into the picture, no closer than `close` times the resting size.
   * `snap` gets most of the way there at once and settles; `roll` tips it, in degrees;
   * `tight` leaves no room round them. */
  frame(
    points: Point[],
    close: number,
    ms: number,
    {
      snap = false,
      roll = 0,
      creep = 0,
      tight = false,
      fitAll = false,
      toward,
      round = false,
    }: {
      fitAll?: boolean;
      snap?: boolean;
      roll?: number;
      creep?: number;
      tight?: boolean;
      toward?: Point;
      round?: boolean | Flight;
    } = {},
  ) {
    const box = this.around(points, tight);
    const scale = Math.max(
      fitAll ? 1 : this.minimumScale,
      Math.min(this.resting * close, box.scale),
    );
    const to = { x: box.x, y: box.y, scale };
    if (toward && !this.calm()) this.lead(to, toward, box.spanX, box.spanY);
    this.go(to, ms, round ? withRound : snap ? ease.snap : ease.both);
    if (this.glide && typeof round === "object") this.glide.flight = round;
    this.lean = this.calm() ? 0 : (roll * Math.PI) / 180;
    this.creep = this.calm() ? 0 : creep;
  }
  /** Leave space for an incoming round or a bend in the path. Spend
   * only the spare space around the mandatory points after allowing
   * for the HUD, full silhouettes and a little shake. */
  private lead(to: Look, toward: Point, spanX: number, spanY: number, run = false) {
    const p = this.map.project(toward);
    const unit = this.perMetre;
    const { top, bottom, side } = this.clear;
    const shift = (delta: number, pixels: number, span: number, share: number, pad: number) => {
      const open = (pixels * unit) / to.scale;
      const limit = Math.max(0, Math.min(open * share, (open - span) / 2 - pad * unit));
      return Math.max(-limit, Math.min(limit, delta * (run ? 1 : 0.42)));
    };
    to.x += shift(p.x - to.x, this.size.width - 2 * side, spanX, 0.15, 0.99);
    to.y += shift(
      p.y - (HEAD / 2) * unit - to.y,
      this.size.height - top - bottom,
      spanY,
      0.084,
      0.72,
    );
  }
  private go(to: Look, ms: number, way: (t: number) => number) {
    this.goal = {
      ...to,
      y: to.y + ((this.clear.bottom - this.clear.top) / 2 / to.scale) * this.perMetre,
    };
    this.held = false;
    this.glide =
      ms > 0 && !this.calm()
        ? { from: { x: this.x, y: this.y, scale: this.scale }, born: this.clock, ms, way }
        : null;
    if (!this.glide) Object.assign(this, this.goal);
  }
  /** A hit can start the next move in the very same frame. Land this one
   * first, unless the player has already taken over. */
  arrive(flight: Flight) {
    if (this.glide?.flight !== flight) return;
    this.glide = null;
    Object.assign(this, this.goal);
  }
  /** Keep up with somebody who is moving. */
  follow(point: Point, close: number, dt: number, stiff = 190, toward?: Point, up = 0.9, bank = 0) {
    if (this.held) return;
    this.lean = this.calm() ? 0 : (bank * Math.PI) / 180;
    const at = this.map.project(point);
    const scale = this.resting * close;
    this.glide = null;
    this.creep = 0;
    const to = {
      x: at.x,
      y: at.y - up * this.perMetre,
      scale,
    };
    if (toward && !this.calm()) this.lead(to, toward, 0, HEAD * this.perMetre, true);
    to.y += ((this.clear.bottom - this.clear.top) / 2 / scale) * this.perMetre;
    const by = this.calm() ? 1 : 1 - Math.exp(-dt / stiff);
    this.x += (to.x - this.x) * by;
    this.y += (to.y - this.y) * by;
    this.scale += (to.scale - this.scale) * by;
    this.goal = { x: this.x, y: this.y, scale: this.scale };
  }
  /** Follow a throw on the same clock as the projectile. Lead it by
   * a few frames, then unwind the bank as it reaches the far end. */
  track(end: Point, duration: number, bank: number) {
    let last = 0;
    return (t: number, at: Point, up: number, close: number) => {
      const dt = (t - last) * duration;
      last = t;
      if (this.held || this.calm()) return;
      const angle = bank * (1 - 1.32 * ease.both(t));
      const scale = Math.min(this.resting * close, this.size.width / 4.4, this.size.height / 4.2);
      this.follow(at, scale / this.resting, dt, 55, end, up, angle);
    };
  }
  /** Pan with the body as it spins. Level the horizon and make room
   * either side for the landing. */
  descend(at: Point, up: number, close: number, roll: number, t: number, dt: number) {
    if (this.held || this.calm()) return;
    const settle = ease.both(Math.min(1, t));
    const scale = Math.min(close * this.resting, this.size.width / 3, this.size.height / 3.8);
    this.follow(
      at,
      (scale * (1 - 0.16 * settle)) / this.resting,
      dt,
      86,
      undefined,
      Math.max(0.26, up),
      roll * (1 - settle),
    );
  }
  /** The player moves it by hand. */
  pan(dx: number, dy: number) {
    const by = this.perMetre / this.scale;
    this.hold({ x: this.x - dx * by, y: this.y - dy * by, scale: this.scale });
  }
  zoom(by: number, at?: Point) {
    const scale = Math.max(this.resting * 0.45, Math.min(this.resting * 2.4, this.scale * by));
    const under = at && this.toBoard(at);
    const grow = this.perMetre / scale;
    this.hold(
      under
        ? {
            x: under.x - (at.x - this.size.width / 2) * grow,
            y: under.y - (at.y - this.size.height / 2) * grow,
            scale,
          }
        : { x: this.x, y: this.y, scale },
    );
  }
  private hold(to: Look) {
    this.held = true;
    this.glide = null;
    this.creep = this.lean = 0;
    this.goal = {
      scale: to.scale,
      x: Math.max(60, Math.min(1040, to.x)),
      y: Math.max(60, Math.min(640, to.y)),
    };
    Object.assign(this, this.goal);
  }
  shake(by: number) {
    if (!this.calm()) this.shaking = Math.max(this.shaking, by);
  }
  /** A shove along the incoming blow with a single damped return. */
  shove(way: Point, pixels: number) {
    if (this.calm() || this.held) return;
    this.kick = { x: way.x * pixels, y: way.y * pixels, age: 0 };
  }
  /** Knocked closer for an instant, or further away. */
  thump(by: number) {
    if (!this.calm()) this.punch += by;
  }
  private clock = 0;
  /** The last fraction of a degree eases asymptotically. Only allow reuse
   * once the remaining roll is below a pixel at the edge of a phone. */
  get settled() {
    return (
      !this.held &&
      !this.glide &&
      !this.creep &&
      !this.punch &&
      !this.shaking &&
      this.kick.age === 1 &&
      Math.abs(this.lean - this.roll) < 0.0005
    );
  }
  step(dt: number, hurried = false) {
    this.clock += dt;
    // Speeding through a move should not multiply the camera kick
    // or carry a bank from the previous shot into the next one.
    if (hurried || this.calm()) {
      this.lean = this.roll = this.creep = 0;
      this.shaking = this.punch = 0;
      this.kick.age = 1;
    }
    this.kick.age = this.held ? 1 : Math.min(1, this.kick.age + dt / 240);
    if (this.glide) {
      const { from, born, ms, way, flight } = this.glide;
      const t = flight?.t ?? Math.min(1, (this.clock - born) / ms);
      const e = flight?.pan ?? way(t);
      this.x = from.x + (this.goal.x - from.x) * e;
      this.y = from.y + (this.goal.y - from.y) * e;
      this.scale = from.scale + (this.goal.scale - from.scale) * e;
      if (t >= 1) this.glide = null;
    }
    if (this.creep) {
      const by = 1 + (this.creep * dt) / 1000;
      this.goal.scale *= by;
      if (!this.glide) this.scale *= by;
    }
    this.roll += (this.lean - this.roll) * (1 - Math.exp(-dt / 130));
    this.shaking = this.shaking < 0.2 ? 0 : this.shaking * Math.exp(-dt / 95);
    this.punch = Math.abs(this.punch) < 0.002 ? 0 : this.punch * Math.exp(-dt / 110);
  }
  /** What the board wants to be told, in its own units. */
  view() {
    const jolt = this.shaking * (this.perMetre / this.seen);
    const { x, y, age } = this.kick;
    const kick = Math.sin(age * 8.6) * (1 - age) ** 3 * (this.perMetre / this.seen);
    const base = Math.min(this.size.width / 1100, this.size.height / 680);
    return {
      x: this.x - 550 - x * kick + Math.sin(this.clock * 0.071) * jolt,
      y: this.y - 340 - y * kick + Math.cos(this.clock * 0.093) * jolt,
      zoom: this.seen / (this.perMetre * base),
      roll: this.roll + Math.sin(this.clock * 0.061) * this.shaking * 0.0006,
    };
  }
  /** A place in the room, so high off the floor, in pixels of the screen. */
  toScreen(point: Point, up = 0): Point {
    const at = this.map.project(point);
    const by = this.seen / this.perMetre;
    const [dx, dy] = [(at.x - this.x) * by, (at.y - up * this.perMetre - this.y) * by];
    const [c, s] = [Math.cos(this.roll), Math.sin(this.roll)];
    return { x: dx * c - dy * s + this.size.width / 2, y: dx * s + dy * c + this.size.height / 2 };
  }
  private toBoard(p: Point): Point {
    const by = this.perMetre / this.seen;
    const [dx, dy] = [p.x - this.size.width / 2, p.y - this.size.height / 2];
    const [c, s] = [Math.cos(-this.roll), Math.sin(-this.roll)];
    return { x: this.x + (dx * c - dy * s) * by, y: this.y + (dx * s + dy * c) * by };
  }
  /** Kept inside the picture, for whatever has to be seen to be pressed. */
  inside(p: Point, by: number): Point {
    const { top, bottom } = this.clear;
    return {
      x: Math.max(by, Math.min(this.size.width - by, p.x)),
      y: Math.max(top + 26, Math.min(this.size.height - bottom, p.y)),
    };
  }
  /** The spot on the floor under a pixel of the screen. */
  toFloor(p: Point): Point {
    return this.map.unproject(this.toBoard(p));
  }
}
