import { add, dot, mul, sub, type V } from "../../play/people/frames";
import { bonesOf, type Hems } from "../../play/people/bones";
import type { Skeleton } from "../../play/people/skeleton";

/** Displacement in metres at the loose end of a lock or pendant. The
 * body advances this once per simulation step, never per draw/light. */
export type Drape = [side: number, back: number, rise: number, chain: number];
export type HairTips = [side: number, back: number, rise: number, turn: number];
const bounded = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const still = (): Drape => [0, 0, 0, 0];
const limits = [0.046, 0.039, 0.019, 0.022] as const;
const stiffness = [124, 150, 198, 168] as const;
export class FollowThrough {
  readonly offset = still();
  // A lighter section follows each guide. The last component isolates
  // the turning impulse so a forelock can swing opposite a ponytail.
  readonly tips: HairTips = [0, 0, 0, 0];
  private readonly tipVelocity: HairTips = [0, 0, 0, 0];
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
    this.tipVelocity[3] -= turn * 0.59;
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

        const target = i === 3 ? 0 : this.offset[i]!;
        const limit = limits[i === 3 ? 0 : i]!;
        const speed =
          this.tipVelocity[i]! +
          ((target - this.tips[i]!) * (i === 3 ? stiffness[0] : 210) -
            this.tipVelocity[i]! * (i === 3 ? 12 : 16)) *
            h;
        const tip = this.tips[i]! + speed * h;
        this.tips[i] = bounded(tip, limit);
        this.tipVelocity[i] = this.tips[i] === tip ? speed : 0;
      }
  }
}

function smooth(from: number, to: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Limit the swing of the four long-coat panels against the actual legs.
 * The springs stay free: passing the correction back into them would kick
 * the coat into the air when standing up. All distances are in metres. */
export function coatBones(k: Skeleton, spring: Hems, wrist: number) {
  const hips = k.pelvis;
  function panels(side: 1 | -1, front: Hems["FR"], back: Hems["BR"]) {
    const { from, knee, ankle } = side === 1 ? k.legs.r : k.legs.l;
    const thigh = sub(knee, from);
    const drop = -dot(thigh, hips.z);
    const forward = dot(thigh, hips.y);
    // Follow a wide stance on both sides of the leg, leaving room for
    // the trouser pocket. Bound the slope at a near-horizontal thigh.
    const spread = (side * dot(thigh, hips.x) + 0.017) / Math.max(0.19, drop);
    const flare = (slope: number) => side * Math.max(side * slope, Math.min(0.73, spread), 0.03);
    // Kneeling puts one shin almost flat against the ground. Fold the
    // rear panel back, and lift the other panel with the raised knee.
    const folded = smooth(0.26, 0.4, drop) * smooth(0.24, 0.37, dot(sub(knee, ankle), hips.y));
    return {
      front: [Math.max(front[0], forward / Math.max(0.065, drop) + 0.08), flare(front[1])] as const,
      back: [Math.min(back[0], 1 - 1.9 * folded), flare(back[1])] as const,
      lift: Math.min(0.144, Math.max(0, 0.16 - drop) * 0.665) * smooth(0.29, 0.38, forward),
    };
  }
  const r = panels(1, spring.FR, spring.BR);
  const l = panels(-1, spring.FL, spring.BL);
  const bones = bonesOf(k, { FR: r.front, BR: r.back, FL: l.front, BL: l.back }, wrist);
  if (l.lift) bones.hemFL.o = add(bones.hemFL.o, mul(hips.z, l.lift));
  if (r.lift) bones.hemFR.o = add(bones.hemFR.o, mul(hips.z, r.lift));
  return bones;
}
