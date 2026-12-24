/** A gun on legs, told what to do the way anybody else in a fight is. Most of what a person
 * can be asked it cannot do, and it does not mind. */
import type { Point } from "@/engine";
import { Body, wrap } from "./body";
import { STILL, turretBones } from "./thing";

export class Standing extends Body {
  override readonly rest = STILL.turret;
  private turned = 0;
  private readonly kicks: [number, number] = [0, 0];
  private next: 0 | 1 = 0;
  private shake = 0;
  /** How much of it is out of its box. */
  up = 0;

  constructor(at: Point, heading: number) {
    super(at, heading, { woman: false, build: 1 }, "heavy", null);
    this.bones = turretBones(0, [0, 0], 0);
  }
  override play() {}
  override kick() {}
  override settle() {
    this.up = 1;
    this.turned = wrap(this.face - this.heading);
    this.bones = turretBones(-this.turned, this.kicks);
  }
  override jolt(_way: Point, hard: number) {
    this.shake = Math.min(1, this.shake + hard * 0.5);
  }
  override recoil() {
    this.kicks[this.next] = 0.09;
    this.next = this.next ? 0 : 1;
  }
  override drop() {}
  /** The end of whichever barrel goes next. */
  mouth(): Point & { z: number } {
    return this.spot(this.next ? "armL" : "armR", [this.next ? -0.075 : 0.075, 0.6, 0.75]);
  }
  override update(ms: number) {
    const dt = ms / 1000;
    const want = wrap(this.face - this.heading);
    const by = wrap(want - this.turned);
    // At its own speed, however much of a hurry anybody is in.
    this.turned += Math.max(-3.4 * dt, Math.min(3.4 * dt, by));
    for (const i of [0, 1] as const) this.kicks[i] *= Math.exp(-dt * 16);
    this.shake *= Math.exp(-dt * 7);
    const rattle = Math.sin(performance.now() / 17) * this.shake * 0.12;
    this.bones = turretBones(-this.turned + rattle, this.kicks, this.up);
  }
}
