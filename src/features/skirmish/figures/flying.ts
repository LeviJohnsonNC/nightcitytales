/** A gun that flies. It leans the way it is going, never quite holds still, and there is only
 * one way for it to stop. */
import { BONES } from "@/features/play/people/bones";
import type { Point } from "@/engine";
import { Body, turnBy, wrap } from "./body";
import { droneBones, FANS, STILL } from "./thing";

/** How far off the floor it keeps. */
export const HOVER = 1.62;
const LEANS = 0.42;
const held = (n: number) => Math.max(-LEANS, Math.min(LEANS, n));

// Two separate sets of emitters on the hunter mesh. Keep the gun and all four fans.
const VISOR = {
  red: BONES.filter((b) => b !== "foreL"),
  dark: BONES.filter((b) => b !== "foreL" && b !== "foreR"),
  cyan: BONES.filter((b) => b !== "foreR"),
};
const RESTART = 460;

export class Flying extends Body {
  override readonly rest = STILL.hunter;
  private swivel = 0;
  private spin = Math.random() * 6;
  private tip: [number, number] = [0, 0];
  private back = 0;
  private restart = 0;

  /** Lose lift and catch it again, without moving off the square. */
  takeOver() {
    this.restart = RESTART;
  }
  visor(turned: boolean) {
    return !turned ? VISOR.red : this.restart > RESTART - 90 ? VISOR.dark : VISOR.cyan;
  }
  private shake = 0;
  private was: Point;
  private time = Math.random() * 4000;
  /** How much of the way down it is, once it has been shot out of the air. */
  private falling = 0;
  high = HOVER;

  constructor(at: Point, heading: number) {
    super(at, heading, { woman: false, build: 1 }, "heavy", null);
    this.was = { ...at };
    this.brisk = 7;
    this.bones = droneBones(0, this.high, [0, 0], FANS);
  }
  override play() {}
  override kick() {}
  override drop() {}
  override put(at: Point, heading = this.heading) {
    this.at = { ...at };
    this.was = { ...at };
    this.heading = this.face = heading;
    this.settle();
  }
  override settle() {
    this.heading = this.face;
    this.swivel = 0;
    this.bones = droneBones(this.spin, this.high, [0, 0], FANS);
  }
  override jolt(_way: Point, hard: number) {
    this.shake = Math.min(1.4, this.shake + hard * 0.9);
  }
  override recoil() {
    this.back = 0.07;
  }
  /** Out of the air, from `from` 0 to 1: over on its side, and round and round. */
  crash(t: number) {
    this.falling = t;
  }
  /** The end of its gun. */
  mouth(): Point & { z: number } {
    return this.spot("grip", [0, 0.64, -0.155]);
  }
  override update(ms: number, trail = true) {
    if (ms <= 0) return;
    const dt = ms / 1000;
    this.time += ms;
    const f = this.falling;
    const wasHeading = this.heading;
    if (!f)
      this.heading = wrap(
        this.heading + wrap(this.face - this.heading) * (1 - Math.exp(-dt * this.brisk)),
      );
    else if (f < 1) this.heading = wrap(this.heading + dt * (5 + 11 * f));
    // Hold the old bearing for a fraction of a turn, then catch the
    // chassis. No new target, no extra time in the firing sequence.
    const delta = wrap(this.heading - wasHeading);
    this.swivel = f || !trail ? 0 : held((this.swivel - delta) * Math.exp(-dt * 10));
    const speed = { x: (this.at.x - this.was.x) / dt, y: (this.at.y - this.was.y) / dt };
    this.was = { ...this.at };
    const [ax, ay] = turnBy(this.heading)([0, 1, 0]);
    const [rx, ry] = turnBy(this.heading)([1, 0, 0]);
    const by = 1 - Math.exp(-dt * 6.5);
    const want = [
      held((speed.x * ax + speed.y * ay) * 0.075),
      held((speed.x * rx + speed.y * ry) * 0.085),
    ];
    this.shake *= Math.exp(-dt * 4.2);
    this.back *= Math.exp(-dt * 17);
    for (const i of [0, 1] as const) this.tip[i] += (want[i]! - this.tip[i]) * by;
    const t = this.time / 1000;
    this.restart = f ? 0 : Math.max(0, this.restart - ms);
    const bank = Math.sin((Math.PI * this.restart) / RESTART);
    const loose = this.shake * (1 - f);
    const tip: [number, number] = [
      this.tip[0] * (1 - f) +
        0.34 * f +
        bank * 0.18 +
        Math.sin(t * 1.7) * 0.022 +
        Math.sin(t * 31) * loose * 0.24,
      this.tip[1] * (1 - f) +
        0.52 * f -
        bank * 0.5 +
        Math.sin(t * 1.3 + 1) * 0.026 +
        Math.cos(t * 27) * loose * 0.3,
    ];
    this.high =
      (HOVER - bank * 0.34 + Math.sin(t * 2.1) * 0.035 - loose * 0.2) * (1 - f * f) + 0.27 * f * f;
    if (f < 1) this.spin += dt * 46 * (1 - f * 0.6) * (this.restart > RESTART - 155 ? 0.08 : 1);
    this.bones = droneBones(this.spin, this.high, tip, FANS, this.back, this.swivel);
  }
}
