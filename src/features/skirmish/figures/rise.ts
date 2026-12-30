/** From how somebody was lying to how they would be standing, one joint at a time: every part
 * turns about the one it hangs from, so that nothing comes away on the way up. */
import type { Bone, Bones } from "@/features/play/people/bones";
import { add, between, dot, mul, sub, type Frame, type V } from "@/features/play/people/frames";

/** What each hangs from, and how early in getting up it moves: legs under them first, then
 * the back, and the head last. */
const FROM: readonly (readonly [Bone, Bone | null, number])[] = [
  ["pelvis", null, 0.1],
  ["thighR", "pelvis", 0],
  ["shinR", "thighR", 0],
  ["footR", "shinR", 0.02],
  ["thighL", "pelvis", 0.12],
  ["shinL", "thighL", 0.12],
  ["footL", "shinL", 0.14],
  ["hemFR", "pelvis", 0.1],
  ["hemFL", "pelvis", 0.1],
  ["hemBL", "pelvis", 0.1],
  ["hemBR", "pelvis", 0.1],
  ["chest", "pelvis", 0.18],
  ["head", "chest", 0.34],
  ["armR", "chest", 0.2],
  ["foreR", "armR", 0.16],
  ["handR", "foreR", 0.16],
  ["armL", "chest", 0.08],
  ["foreL", "armL", 0.04],
  ["handL", "foreL", 0.04],
];
/** The last of them has this much of the time left to do it in. */
const SPREAD = 0.62;
const smooth = (t: number) => t * t * (3 - 2 * t);

const inside = (f: Frame, p: V): V => {
  const d = sub(p, f.o);
  return [dot(d, f.x), dot(d, f.y), dot(d, f.z)];
};
const out = (f: Frame, p: V): V =>
  add(add(f.o, mul(f.x, p[0])), add(mul(f.y, p[1]), mul(f.z, p[2])));

/** `t` of the way up, 0 to 1. */
export function risen(from: Bones, to: Bones, t: number): Bones {
  const bones = {} as Record<Bone, Frame>;
  for (const [bone, on, late] of FROM) {
    const k = smooth(Math.max(0, Math.min(1, (t - late) / SPREAD)));
    const [a, b] = [from[bone], to[bone]];
    const turned = between(a, b, k);
    let o: V;
    if (on) {
      const [p, q] = [inside(from[on], a.o), inside(to[on], b.o)];
      o = out(bones[on], add(p, mul(sub(q, p), k)));
    } else {
      // Along the floor first, and up when there is something under them.
      const up = smooth(Math.max(0, Math.min(1, (t - 0.12) / 0.8)));
      o = [
        a.o[0] + (b.o[0] - a.o[0]) * k,
        a.o[1] + (b.o[1] - a.o[1]) * k,
        a.o[2] + (b.o[2] - a.o[2]) * up,
      ];
    }
    bones[bone] = { o, ...turned };
  }
  // What they pick up on the way is in their hand however far up they are.
  const [hand, had, grip] = [bones.handR, to.handR, to.grip];
  const on = (v: V): V => sub(out(hand, inside(had, add(had.o, v))), hand.o);
  bones.grip = { o: out(hand, inside(had, grip.o)), x: on(grip.x), y: on(grip.y), z: on(grip.z) };
  return bones;
}
