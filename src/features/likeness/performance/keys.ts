import type { Bones } from "@/features/play/people/bones";
import {
  add,
  between,
  cross,
  dot,
  mul,
  sub,
  unit,
  WORLD,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import type { Bearing } from "@/features/skirmish/figures/bearing";
import { palm, sample, vector } from "./curves";
import take from "./keys.json";

const triple = (a: number[]): V => [a[0]!, a[1]!, a[2]!];
const leftPalm = palm(WORLD.o, triple(take.left.axis), triple(take.left.back), -1);
const rightPalm = palm(WORLD.o, triple(take.right.axis), triple(take.right.back), 1);
export const tapDirection = rightPalm.y;
const offset = triple(take.offset);
const across = triple(take.across);
const up = triple(take.up);
const normal = unit(cross(across, up));

/** Only the player's Netrunner and the cast Netrunner. Visitors can
 * borrow a Role's manner without carrying that Role's hardware. */
export const phantomKeys = (p: Bearing) =>
  p.role === "netrunner" &&
  (p.presence === "personal" || p.presence === "netrunner") &&
  p.injury !== "arm" &&
  p.offset === undefined;

/** The action is in metres in the player's local frame. Leave a little
 * extra room in front of a plate without moving the two hands apart. */
export function keyTargets(cycle: number, load: number) {
  const frame = 30 * (cycle - 2);
  const extra: V = [0, 0.037 * load, 0.01 * load];
  const [x, y, z, index] = sample(take.touch, frame);
  return {
    left: add(vector(take.support, frame), extra),
    right: add([x!, y!, z!], extra),
    index: index!,
  };
}

const clamp = (a: number) => Math.max(0, Math.min(1, a));
const cradle = [0.86, 0.839, 0.77, 0.68];
const curl = [0, 0.22, 0.19, 0.16];

/** Turn the wrists after elbow IK. Both turns travel on the same springs
 * as the reaches, so a step can interrupt a tap without flipping a palm. */
export function keyHands(bones: Bones, fingers: Float32Array, [r, l, extension]: V) {
  const right = clamp(r);
  const left = clamp(l);
  const index = clamp(extension);
  function turn(hand: Frame, end: Frame, t: number) {
    if (!t) return hand;
    return { ...(t === 1 ? end : between(hand, end, t)), o: hand.o };
  }
  bones.handL = turn(bones.handL, leftPalm, left);
  bones.handR = turn(bones.handR, rightPalm, right);
  for (let i = 0; i < 4; i++) {
    const target = i === 0 ? index : curl[i]! + (index - 0.75) * (0.24 / i);
    fingers[i]! += (target - fingers[i]!) * right;
    fingers[i + 4]! += (cradle[i]! - fingers[i + 4]!) * left;
  }
}

export const keyCentre = (support: Frame) => add(support.o, offset);

/** Tip of the bare index, in metres. Same three hinge centres, bind twist
 * and lateral spread as the hand mesh and models/digits vertex shader. */
export function keyTip(hand: Frame, open: number) {
  const back = add(mul(hand.x, -Math.cos(0.39)), mul(hand.z, Math.sin(0.39)));
  const thumb = cross(back, hand.y);
  const a = 0.56 - 0.594 * open,
    b = 1.94 - 1.854 * open,
    c = 3.13 - 2.948 * open;
  const long = 0.08085 + 0.102 * (0.369 * Math.cos(a) + 0.235 * Math.cos(b) + 0.221 * Math.cos(c));
  const high = 0.00163 - 0.102 * (0.369 * Math.sin(a) + 0.235 * Math.sin(b) + 0.221 * Math.sin(c));
  return add(
    add(hand.o, mul(hand.y, long)),
    add(mul(back, high), mul(thumb, 0.03013 + 0.005 * open)),
  );
}

/** The support hand carries the plane. Measure the press against the
 * solved fingertip, even if a busy frame delayed the wrist springs. */
export function keyPanel(bones: Bones, index: number) {
  const centre = keyCentre(bones.handL);
  const tap = sub(keyTip(bones.handR, index), centre);
  const cursor = [dot(tap, across) / dot(across, across), dot(tap, up) / dot(up, up)] as const;
  const gap = Math.abs(dot(tap, normal));
  const t = clamp((gap - 0.009) / 0.016);
  const contact = 1 - 0.94 * t * t * (3 - 2 * t);
  return { centre, across, up, cursor, contact };
}
