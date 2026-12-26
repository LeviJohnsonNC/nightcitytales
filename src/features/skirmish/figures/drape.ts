import type { V } from "../../play/people/frames";

/** Displacement in metres at the loose end of a lock or pendant. The
 * body advances this once per simulation step, never per draw/light. */
export type Drape = [side: number, back: number, rise: number, chain: number];
const bounded = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const still = (): Drape => [0, 0, 0, 0];
const limits = [0.046, 0.039, 0.019, 0.022] as const;
const stiffness = [124, 150, 198, 168] as const;
export class FollowThrough {
  readonly offset = still();
  private velocity = still();
  private previous: { heading: number; head: V; ahead: number; right: number } | null = null;

  step(dt: number, heading: number, head: V, ahead: number, right: number) {
    const last = this.previous;
    this.previous = { heading, head, ahead, right };
    if (!last) return;
    // The tip trails a turn and lifts on each footfall. Work in the
    // head's own frame. A mirror/camera rotation is never an impulse.
    const turn = Math.sin(heading - last.heading);
    const dx = head[0] - last.head[0],
      dz = head[2] - last.head[2];
    const side = bounded(right - last.right, 3);
    const change = bounded(ahead - last.ahead, 3);
    const v = this.velocity;
    v[0] -= turn * 0.59 + 4.05 * dx + 0.065 * side;
    v[1] += 0.062 * change - 2.8 * (head[1] - last.head[1]);
    v[2] -= 3.7 * dz;
    v[3] += turn * 0.13 - 2.8 * dx - 0.038 * side;
    const run = Math.min(6, Math.abs(ahead));
    const rest = [
      -bounded(right * 0.006, 0.018),
      0.0045 * run,
      0.0017 * run,
      -bounded(right * 0.002, 0.011),
    ];
    const n = Math.max(1, Math.ceil(dt * 120)),
      h = dt / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 4; i++) {
        v[i]! += ((rest[i]! - this.offset[i]!) * stiffness[i]! - v[i]! * (i === 3 ? 8 : 12)) * h;
        const next = this.offset[i]! + v[i]! * h;
        this.offset[i] = bounded(next, limits[i]!);
        if (this.offset[i] !== next) v[i] = 0;
      }
  }
}
