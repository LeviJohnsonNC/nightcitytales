/** Where the picture is looking. It leans toward whatever matters, never jumps there, and
 * lets go the moment the player takes hold of it. */
import type { Point } from "@/engine";
import type { battlefieldProjection } from "@/features/play/battlefieldProjection";
import { ease } from "./script";

export type Size = { width: number; height: number };
type Projection = ReturnType<typeof battlefieldProjection>;
const HEAD = 1.9;

export class Camera {
  x: number;
  y: number;
  /** Pixels of the screen to a metre. */
  scale = 50;
  /** The room the controls take up, in pixels of the screen. */
  margin = { top: 64, bottom: 148, side: 40 };
  /** Who asked for the picture last. Whatever the player asked for stays until the next beat. */
  held = false;
  private goal: { x: number; y: number; scale: number };
  private glide: {
    from: { x: number; y: number; scale: number };
    born: number;
    ms: number;
  } | null = null;
  private shaking = 0;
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
  private get perMetre() {
    return this.map.pixelsPerMetre;
  }
  /** The box around these people on the board, heads included, and the closest it can be seen
   * from with all of it in the picture. */
  private around(points: Point[]) {
    const spots = points.flatMap((p) => {
      const at = this.map.project(p);
      return [at, { x: at.x, y: at.y - HEAD * this.perMetre }];
    });
    const [xs, ys] = [spots.map((p) => p.x), spots.map((p) => p.y)];
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
    const wide = this.size.width - this.margin.side * 2;
    const high = this.size.height - this.margin.top - this.margin.bottom;
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      scale: Math.min(
        wide / ((right - left) / this.perMetre + 3),
        high / ((bottom - top) / this.perMetre + 1.6),
      ),
    };
  }
  /** How close all of them can be seen from, as a share of the resting distance. */
  fit(points: Point[]): number {
    return this.around(points).scale / this.resting;
  }
  /** Bring all of these into the picture, no closer than `close` times the resting size. */
  frame(points: Point[], close: number, ms: number) {
    const { x, y, scale } = this.around(points);
    this.go(
      { x, y, scale: Math.max(this.resting * 0.5, Math.min(this.resting * close, scale)) },
      ms,
    );
  }
  private go(to: { x: number; y: number; scale: number }, ms: number) {
    this.goal = {
      ...to,
      y: to.y + ((this.margin.bottom - this.margin.top) / 2 / to.scale) * this.perMetre,
    };
    this.held = false;
    this.glide =
      ms > 0 && !this.calm()
        ? { from: { x: this.x, y: this.y, scale: this.scale }, born: this.clock, ms }
        : null;
    if (!this.glide) Object.assign(this, this.goal);
  }
  /** Keep up with somebody who is moving. */
  follow(point: Point, close: number, dt: number) {
    const at = this.map.project(point);
    const scale = this.resting * close;
    this.glide = null;
    const to = {
      x: at.x,
      y:
        at.y -
        0.9 * this.perMetre +
        ((this.margin.bottom - this.margin.top) / 2 / scale) * this.perMetre,
      scale,
    };
    const by = this.calm() ? 1 : 1 - Math.exp(-dt / 190);
    this.x += (to.x - this.x) * by;
    this.y += (to.y - this.y) * by;
    this.scale += (to.scale - this.scale) * by;
    this.goal = { x: this.x, y: this.y, scale: this.scale };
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
  private hold(to: { x: number; y: number; scale: number }) {
    this.held = true;
    this.glide = null;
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
  private clock = 0;
  step(dt: number) {
    this.clock += dt;
    if (this.glide) {
      const { from, born, ms } = this.glide;
      const t = Math.min(1, (this.clock - born) / ms);
      const e = ease.both(t);
      this.x = from.x + (this.goal.x - from.x) * e;
      this.y = from.y + (this.goal.y - from.y) * e;
      this.scale = from.scale + (this.goal.scale - from.scale) * e;
      if (t >= 1) this.glide = null;
    }
    this.shaking = this.shaking < 0.2 ? 0 : this.shaking * Math.exp(-dt / 95);
  }
  /** What the board wants to be told, in its own units. */
  view() {
    const jolt = this.shaking * (this.perMetre / this.scale);
    const base = Math.min(this.size.width / 1100, this.size.height / 680);
    return {
      x: this.x - 550 + Math.sin(this.clock * 0.071) * jolt,
      y: this.y - 340 + Math.cos(this.clock * 0.093) * jolt,
      zoom: this.scale / (this.perMetre * base),
    };
  }
  /** A place in the room, so high off the floor, in pixels of the screen. */
  toScreen(point: Point, up = 0): Point {
    const at = this.map.project(point);
    const by = this.scale / this.perMetre;
    return {
      x: (at.x - this.x) * by + this.size.width / 2,
      y: (at.y - up * this.perMetre - this.y) * by + this.size.height / 2,
    };
  }
  private toBoard(p: Point): Point {
    const by = this.perMetre / this.scale;
    return {
      x: this.x + (p.x - this.size.width / 2) * by,
      y: this.y + (p.y - this.size.height / 2) * by,
    };
  }
  /** Kept inside the picture, for whatever has to be seen to be pressed. */
  inside(p: Point, by: number): Point {
    const { top, bottom } = this.margin;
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
