import type { Bones } from "@/features/play/people/bones";
import { headFrame } from "@/features/play/people/skeleton";
import {
  at,
  between,
  dot,
  mix,
  mul,
  sub,
  WORLD,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import { AT, ribCage, type Row } from "@/features/skirmish/figures/pose";
import { ease, hold, indexTip, palm, sample, vector, type Curve } from "./curves";
import takes from "./roles.json";
import type { Bearing } from "@/features/skirmish/figures/bearing";

/** A guest can borrow a manner without borrowing its performance.
 * The creator and all three wardrobe layers provide a measured front
 * even with no inventory. The stock models use their own fittings. */
export function roleAtRest(p: Bearing) {
  if (
    p.role !== "netrunner" &&
    p.injury !== "arm" &&
    p.offset === undefined &&
    ((p.presence === "personal" && p.front !== undefined) || p.presence === p.role)
  )
    return p.role;
  return undefined;
}

type Role = keyof typeof takes;
type Reach = { path: Curve; axis: number[]; back: number[]; pole: number[] };
type Take = { R?: Reach; L?: Reach; body: Curve; accent: Curve };
const triple = (a: number[]): V => [a[0]!, a[1]!, a[2]!];
const blend = (a: number, b: number, t: number) => (t === 1 ? b : a + (b - a) * t);

/** The eyes lead the head, which leads the load transfer. Bring the
 * support hand up first and wait for the working hand to clear it on
 * the way out. All tracks share the wearer's clock. */
export function gestureAt(role: Role, cycle: number) {
  const look = hold(cycle, 1.39, 4.93, 0.62);
  const lift = hold(cycle, 1.51, 5.01, 0.86);
  if (!look && !lift) return;
  const frame = 30 * (cycle - 2);
  const take: Take = takes[role];
  const follow = hold(cycle, 1.79, 4.79, 0.73);
  const r = take.R ? (role === "medtech" || role === "exec" ? follow : lift) : 0;
  const l = take.L ? (role === "tech" ? follow : lift) : 0;
  return { role, frame, look, lift, r, l, take };
}
export type Gesture = NonNullable<ReturnType<typeof gestureAt>>;

/** Set the torso before fitting any contact that stays on the jacket. */
export function leadGesture(row: Row, p: Bearing, g: Gesture) {
  const [yaw, lean, roll, turn, nod] = sample(g.take.body, g.frame);
  row[AT.yaw] = blend(row[AT.yaw]!, yaw!, g.lift);
  row[AT.lean] = blend(row[AT.lean]!, lean! + 1.45 * p.load + 6 * p.hurt, g.lift);
  row[AT.roll] = blend(row[AT.roll]!, roll!, g.lift);
  row[AT.head] = blend(row[AT.head]!, turn!, g.look);
  row[AT.head + 1] = blend(row[AT.head + 1]!, nod!, g.look);
}

const orientation = (arm: Reach, side: 1 | -1) =>
  palm(WORLD.o, triple(arm.axis), triple(arm.back), side);

/** Listen and think. Keep the fingertip on the ear or jaw through
 * the nod, across different stances and shoulder heights. */
function faceContact(row: Row, g: Gesture, target: V) {
  const ear = g.role === "lawman";
  const contact = hold(g.frame, 4, 69, 14);
  if (!contact) return target;
  const { head } = headFrame(ribCage(row), row[AT.lean]!, row[AT.hipRoll]!, [
    row[AT.head]!,
    row[AT.head + 1]!,
  ]);
  const point = at(head, ear ? [-0.096, -0.008, -0.02] : [0.032, 0.082, -0.086]);
  const finger = ear
    ? mul(indexTip(orientation(takes.lawman.L, -1), 0.78, -1), 0.934)
    : indexTip(orientation(takes.fixer.R, 1), 0.56);
  return mix(target, sub(point, finger), contact);
}

/** Lift each active hand off its own fitting. The arc moves forwards
 * before crossing the chest. The elbow stays on the outside. */
export function reachForGesture(row: Row, p: Bearing, g: Gesture) {
  const { r, l, role, frame, take } = g;
  if (row[AT.pocket]) row[AT.pocket]! *= 1 - ease(2 * (row[AT.pocket]! > 0 ? r : l));
  row[AT.cuffs]! *= 1 - ease(1.48 * r);
  row[AT.cuffs + 1]! *= 1 - ease(1.48 * l);
  row.set([r, l, sample(take.accent, frame)[0]!], AT.wrists);
  function reach(track: Reach, side: 1 | -1, t: number) {
    const wrist = side > 0 ? AT.right : AT.left;
    const elbow = side > 0 ? AT.rightElbow : AT.leftElbow;
    const path = vector(track.path, frame);
    const target = role === "lawman" || role === "fixer" ? faceContact(row, g, path) : path;
    const bend = 4 * t * (1 - t);
    const lifted = role === "nomad" || role === "lawman";
    const pad =
      role === "lawman" || role === "fixer"
        ? 0
        : role === "nomad"
          ? 0.009 + 0.021 * p.load
          : p.load * 0.039;
    for (let i = 0; i < 3; i++) {
      row[wrist + i] = blend(row[wrist + i]!, target[i]!, t);
      row[elbow + i] = blend(row[elbow + i]!, track.pole[i]!, t);
    }
    row[wrist]! += side * bend * ((lifted ? 0.071 : 0.023) + 0.03 * p.load);
    row[wrist + 1]! += pad * t + (0.098 + 0.034 * p.load) * bend;
    row[elbow]! += side * 0.11 * p.load * t;
  }
  if (take.R && r) reach(take.R, 1, r);
  if (take.L && l) reach(take.L, -1, l);
}

// The finger action is sprung with the wrist. Only the index closes
// on the shutter. Two fingers read a pulse or steady an earpiece.
function digits(role: Role, side: 1 | -1, a: number) {
  switch (role) {
    case "rockerboy":
      return [0.62 + 0.37 * a, 0.09, 0.06, 0.52 + 0.47 * a];
    case "solo":
      return [0.77 - 0.23 * a, 0.82 - 0.27 * a, 0.73 - 0.26 * a, 0.61 - 0.27 * a];
    case "tech":
      return side > 0 ? [0.41, 0.26, 0.16, 0.1] : [a, 0.22, 0.1, 0.09];
    case "medtech":
      return side > 0 ? [a, a - 0.035, 0.17, 0.11] : [0.75, 0.68, 0.57, 0.5];
    case "media":
      return [0.98 - (side > 0 ? 0.47 * a : 0), 0.24, 0.11, 0.09];
    case "exec":
      return side > 0
        ? [0.78 - 0.25 * a, 0.72 - 0.26 * a, 0.64 - 0.25 * a, 0.51 - 0.23 * a]
        : [0.46, 0.32, 0.24, 0.17];
    case "lawman":
      return [a + 0.08, a + 0.05, 0.21, 0.13];
    case "fixer":
      return [0.37 + 0.23 * a, 0.22, 0.13, 0.1];
    case "nomad":
      return [0.83 - 0.17 * a, 0.89 - 0.21 * a, 0.8 - 0.19 * a, 0.67 - 0.17 * a];
  }
}

export function gestureHands(bones: Bones, fingers: Float32Array, role: Role, [r, l, accent]: V) {
  const take: Take = takes[role];
  function turn(hand: Frame, track: Reach, side: 1 | -1, t: number) {
    const end = orientation(track, side);
    const open = digits(role, side, Math.max(0, Math.min(1, accent)));
    for (let i = 0; i < 4; i++) {
      const digit = (side > 0 ? 0 : 4) + i;
      fingers[digit] = blend(fingers[digit]!, open[i]!, t);
    }
    // During the lift the forearm can still point down. Wait for
    // the elbow to turn before rolling the fingers back toward the face.
    const fore = side === 1 ? bones.foreR : bones.foreL;
    const follow = t * ease((dot(fore.y, end.y) + 0.55) / 1.1);
    return { ...(follow === 1 ? end : between(hand, end, follow)), o: hand.o };
  }
  if (take.R && r > 0) bones.handR = turn(bones.handR, take.R, 1, Math.min(1, r));
  if (take.L && l > 0) bones.handL = turn(bones.handL, take.L, -1, Math.min(1, l));
}

/** A walk can start with a hand at the ear. Bias the first arm
 * swing forward while the existing wrist springs release. This keeps
 * the elbow clear of the shoulder without delaying a footstep. */
export function lowerHands(now: Row, want: Row, rate: number) {
  const weight = Math.max(now[AT.wrists]!, now[AT.wrists + 1]!);
  if (weight <= 0.005) return rate;
  for (const wrist of [AT.right, AT.left]) {
    const side = wrist === AT.right ? 1 : -1;
    const reach = Math.max(0, now[AT.wrists + Number(side < 0)]!);
    const elbow = side > 0 ? AT.rightElbow : AT.leftElbow;
    want[wrist]! += side * 0.113 * reach;
    want[wrist + 1]! += 0.4 * reach;
    want[elbow + 1]! += 0.63 * reach;
    want[elbow]! += side * 0.28 * reach;
  }
  return Math.min(rate, 7.4 + ease(1 - weight / 0.23) * (rate - 7.4));
}
