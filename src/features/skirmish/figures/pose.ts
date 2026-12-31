/** A pose as a row of numbers, so that it can be sprung, mixed and knocked about. */
import { add, dot, len, mul, sub, type Frame, type V } from "@/features/play/people/frames";
import { chestFrame, type Pose } from "@/features/play/people/skeleton";

/** What there is to move, how many numbers it is, and what it is when nobody says. */
const PARTS = [
  ["hip", [0, 0, 0.94]],
  ["hipYaw", [0]],
  ["hipRoll", [0]],
  ["lean", [0]],
  ["yaw", [0]],
  ["roll", [0]],
  ["head", [0, 0]],
  ["right", [0.26, 0.05, 0.86]],
  ["left", [-0.26, 0.05, 0.86]],
  ["rightElbow", [0.55, -0.55, -1]],
  ["leftElbow", [-0.55, -0.55, -1]],
  ["rightFoot", [0.12, -0.05, 0.08]],
  ["leftFoot", [-0.11, 0.06, 0.08]],
  ["rightToe", [0.2, 1, 0]],
  ["leftToe", [-0.2, 1, 0]],
  ["rightKnee", [0.14, 1, 0]],
  ["leftKnee", [-0.14, 1, 0]],
  ["aim", [0, 1, 0]],
  ["both", [0]],
  ["grab", [0.3]],
  ["pocket", [0]],
  ["sight", [0]],
  ["cuffs", [0, 0]],
  ["wrists", [0, 0, 0]],
] as const satisfies readonly (readonly [keyof Pose, readonly number[]])[];
export type Channel = (typeof PARTS)[number][0];
const WAYS = new Set<Channel>([
  "rightElbow",
  "leftElbow",
  "rightToe",
  "leftToe",
  "rightKnee",
  "leftKnee",
  "aim",
]);
/** Where each of them starts in the row. */
export const AT = Object.fromEntries(
  PARTS.map(([name], i) => [name, PARTS.slice(0, i).reduce((n, [, v]) => n + v.length, 0)]),
) as Record<Channel, number>;
export const CHANNELS = PARTS.reduce((n, [, v]) => n + v.length, 0);
export type Row = Float64Array;
export type Stand = Partial<Pick<Pose, Channel>>;

/** A pose as numbers, with everything it does not say as `over` has it. */
export function rowOf(pose: Stand, over?: Row): Row {
  const out = over ? over.slice() : new Float64Array(CHANNELS);
  for (const [name, plain] of PARTS) {
    const said = pose[name];
    if (said === undefined && over) continue;
    let list = said === undefined ? plain : typeof said === "object" ? said : [Number(said)];
    if (WAYS.has(name)) {
      const v = list as unknown as V;
      list = mul(v, 1 / (len(v) || 1));
    }
    out.set(list, AT[name]);
  }
  return out;
}
const v3 = (row: Row, at: number): V => [row[at]!, row[at + 1]!, row[at + 2]!];
export function poseOf(row: Row): Pose {
  return {
    hip: v3(row, AT.hip),
    hipYaw: row[AT.hipYaw]!,
    hipRoll: row[AT.hipRoll]!,
    lean: row[AT.lean]!,
    yaw: row[AT.yaw]!,
    roll: row[AT.roll]!,
    head: [row[AT.head]!, row[AT.head + 1]!],
    right: v3(row, AT.right),
    left: v3(row, AT.left),
    rightElbow: v3(row, AT.rightElbow),
    leftElbow: v3(row, AT.leftElbow),
    rightFoot: v3(row, AT.rightFoot),
    leftFoot: v3(row, AT.leftFoot),
    rightToe: v3(row, AT.rightToe),
    leftToe: v3(row, AT.leftToe),
    rightKnee: v3(row, AT.rightKnee),
    leftKnee: v3(row, AT.leftKnee),
    aim: v3(row, AT.aim),
    both: Math.max(0, Math.min(1, row[AT.both]!)),
    grab: row[AT.grab]!,
    pocket: row[AT.pocket]!,
    sight: row[AT.sight]!,
    cuffs: [row[AT.cuffs]!, row[AT.cuffs + 1]!],
    wrists: v3(row, AT.wrists),
  };
}
export function mixRows(a: Row, b: Row, t: number): Row {
  const out = new Float64Array(CHANNELS);
  for (let i = 0; i < CHANNELS; i++) out[i] = a[i]! + (b[i]! - a[i]!) * t;
  return out;
}

export const ribCage = (row: Row) =>
  chestFrame(v3(row, AT.hip), row[AT.yaw]!, row[AT.lean]!, row[AT.roll]!, row[AT.hipRoll]!);

/** Keep the grip in the same place relative to the jacket as the body
 * shifts. The wrist and elbow targets still follow on their own springs.
 * A shield, a shot, a loadout change or a recorded action has its own marks. */
export function carryGuard(row: Row, from: Frame) {
  const to = ribCage(row);
  const follow = (v: V) =>
    add(mul(to.x, dot(from.x, v)), add(mul(to.y, dot(from.y, v)), mul(to.z, dot(from.z, v))));
  for (const at of [AT.right, AT.left]) {
    row.set(add(to.o, follow(sub(v3(row, at), from.o))), at);
  }
  for (const at of [AT.aim, AT.rightElbow, AT.leftElbow]) row.set(follow(v3(row, at)), at);
}
