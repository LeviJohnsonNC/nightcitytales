import { REST, bonesOf, type Bones } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import {
  add,
  along,
  at,
  len,
  mix,
  mul,
  sub,
  type V,
  type Frame,
} from "@/features/play/people/frames";

export const bind = bonesOf(skeleton(REST, { woman: false, build: 1 }));
export function smooth(a: number, b: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
// In the bind pose, curl toward the inside of each hand.
export const gripArc = new Float32Array(
  ([1, -1] as const).flatMap((side) => {
    const f = bind[side > 0 ? "handR" : "handL"];
    const outward = add(mul(f.x, -Math.cos(0.39) * side), mul(f.z, Math.sin(0.39)));
    return [...add(mul(outward, -16), mul(f.y, 13))];
  }),
);

/** Orient the sculpted palms around their two contact points. Blend
 * away when the support hand is reaching elsewhere. Never edit the rig. */
export function supporting(bones: Bones, part: string): Bones {
  const grip = bones.grip;
  const wrap = (fore: Frame, hand: Frame, target: V, dir: V, out: V, ahead: V) => {
    const point = at(grip, target);
    const hold = smooth(0.21, 0.114, len(sub(point, hand.o)));
    const o = mix(hand.o, point, hold);
    const up = add(mul(out, Math.sin(0.39)), mul(ahead, -Math.cos(0.39)));
    const fitted = along(o, mix(hand.y, dir, hold), mix(hand.z, up, hold));
    const reach = sub(o, fore.o);
    const lower = along(fore.o, reach, fore.z);
    lower.y = mul(lower.y, len(reach) / len(sub(hand.o, fore.o)));
    return [lower, fitted] as const;
  };
  const { x, y, z } = grip;
  const [foreR, handR] = wrap(bones.foreR, bones.handR, [0.025, -0.054, -0.019], y, x, z);
  const high = part === "held-launcher" ? -0.044 : part === "held-shotgun" ? -0.035 : -0.012;
  const [foreL, handL] = wrap(
    bones.foreL,
    bones.handL,
    [-0.062, 0.283, high],
    add(add(mul(x, 0.9), mul(y, 0.42)), mul(z, 0.123)),
    mul(z, -1),
    add(mul(y, 0.9), mul(x, -0.42)),
  );
  return { ...bones, foreR, foreL, handR, handL };
}
