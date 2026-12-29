import {
  add,
  at,
  len,
  mix,
  mul,
  rad,
  sub,
  turned,
  unit,
  WORLD,
  type V,
} from "@/features/play/people/frames";
import type { Bones } from "@/features/play/people/bones";
import type { Pose } from "@/features/play/people/skeleton";
import { turnBy } from "../figures/body";
import { ease, type Moment } from "./score";

export type Role = "you" | "krail" | "pin";
export const facing = { you: 0, krail: 180, pin: 148 };
export const stance = {
  rightFoot: [0.169, -0.14, 0.08],
  leftFoot: [-0.173, 0.123, 0.08],
  rightToe: [0.38, 1, 0],
  leftToe: [-0.19, 1, 0],
} satisfies Pick<Pose, "leftFoot" | "rightFoot" | "leftToe" | "rightToe">;

// One beat between heel strikes. Pin is already slipping away as the
// veteran finishes giving the order. Ember breaks the other way.
const paths = {
  pin: { seconds: 0.445, reach: 0.613, half: 0.087, exit: 341, open: 264, start: 2.11 },
  krail: { seconds: 0.552, reach: 0.573, half: 0.109, exit: 353, open: 287, start: 2.48 },
  you: { seconds: 0.409, reach: 0.644, half: 0.078, exit: 332, open: 278, start: 0.28 },
};
const weight = 1.24;
export function departure(id: Role, m: Moment) {
  if (id === "you") return m.clip === "flee" || m.door ? paths.you.start : Infinity;
  if (id === "pin" && !m.alone && m.clip === "split") return 1.57;
  if (m.clip === "win" && !(id === "pin" && m.alone)) return paths[id].start;
  return Infinity;
}
export function contact(id: Role, m: Moment, step: number) {
  return departure(id, m) + (step + weight) * paths[id].seconds;
}

const up: V = [0, 0, 1];
const forward = (angle: number): V => [Math.cos(angle * rad), Math.sin(angle * rad), 0];
const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
const heel = -0.071,
  toe = 0.181;
export const sole = [
  [0, heel, -0.08],
  [0, toe, -0.08],
] as const;

// Author on the floor in 1.8 m actor units. X leads down the rail, Y is
// away from the audience. Reflect the marks for Ember, scale once at the
// end. This lets a skipped, paused or replayed shot land on the same foot.
function marks(id: Role) {
  const path = paths[id],
    sign = id === "you" ? -1 : 1;
  const start = sign < 0 ? 180 : facing[id],
    run = forward(path.exit);
  const side = forward(path.exit + 90);
  const shift = (v: V): V => [v[0] * sign, v[1], v[2]];
  const first: V = id === "pin" ? [0.162, -0.248, 0] : [0.206, -0.195, 0];
  const second: V = id === "pin" ? [0.27, -0.549, 0] : [0.25, -0.506, 0];
  const point = (k: number) => {
    if (k < 0) {
      const right = sign > 0 ? k === -1 : k === -2;
      const f = right ? stance.rightFoot : stance.leftFoot;
      const t = right ? stance.rightToe : stance.leftToe;
      const v = shift(turnBy(facing[id] * rad)(f));
      return { p: [v[0], v[1], 0] as V, yaw: start - (sign * Math.atan2(t[0], t[1])) / rad };
    }
    if (k === 0) return { p: first, yaw: path.open };
    if (k === 1) return { p: second, yaw: path.exit - 23 };
    return {
      p: add(
        second,
        add(mul(run, 0.41 + (k - 2) * path.reach), mul(side, k % 2 === 0 ? 2 * path.half : 0)),
      ),
      yaw: path.exit + (k % 2 === 0 ? 6 : -7),
    };
  };
  return { ...path, start, sign, shift, run, side, point };
}
// Take limb lengths and the joint offsets from this actor's actual bind pose.
export function measure(rest: Bones) {
  const distance = (a: keyof Bones, b: keyof Bones) => len(sub(rest[a].o, rest[b].o));
  return {
    leg: (distance("thighR", "shinR") + distance("shinR", "footR")) * 0.99,
    hip: sub(rest.thighR.o, rest.pelvis.o),
    shoulder: sub(rest.armR.o, rest.pelvis.o),
    upper: distance("armR", "foreR"),
    fore: distance("foreR", "handR"),
  };
}
type Build = ReturnType<typeof measure>;
const tracks = { krail: marks("krail"), pin: marks("pin"), you: marks("you") };
type Track = ReturnType<typeof marks>;

// Roll about the contact patch, never about the ankle. During the turn
// a heel can swivel in place while the other boot steps clear of it.
const liftAt = (k: number) => (k === -2 ? 1.07 : k < 1 ? 1.17 : 1.104);
function plant(path: Track, k: number, age: number) {
  const { p, yaw } = path.point(k);
  const turn = k === -1 ? 48 : k === 0 ? 46 : k === 1 ? 13 : 0;
  const swivel = turn * ease(0.29, 0.743, age);
  const f = forward(yaw + swivel);
  const ankle = add(p, mul(sub(forward(yaw), f), heel));
  // A little toe clearance when a loaded heel turns.
  const raise = turn === 0 ? 0 : 3.2 * ease(0.21, 0.36, age) * (1 - ease(0.65, 0.774, age));
  const roll = raise + (k < 0 ? 0 : 9 * (1 - ease(0, 0.196, age)));
  const push = (k === -2 ? 7 : k === -1 ? 12 : k === 0 ? 11 : 21) * ease(0.794, liftAt(k), age);
  const pitch = (roll - push) * rad;
  const pivot = pitch >= 0 ? heel : toe;
  const a = add(ankle, mul(f, pivot * (1 - Math.cos(pitch)) - 0.08 * Math.sin(pitch)));
  return { a, yaw: yaw + swivel, pitch };
}

function shoe(path: Track, t: number, left: boolean) {
  const k = left ? Math.floor(t / 2) * 2 : Math.max(-1, Math.floor((t - 1) / 2) * 2 + 1);
  const age = t - k,
    lift = liftAt(k);
  const u = Math.max(0, (age - lift) / (2 - lift));
  const from = plant(path, k, Math.min(age, lift));
  let { a, yaw, pitch } = from;
  let rise = 0;
  if (u > 0) {
    const to = plant(path, k + 2, 0);
    const reach = ease(0, 1, u);
    const arc = Math.sin(Math.PI * u) ** 2;
    const outward = k === -1 ? -0.159 : k === -2 ? 0.041 : 0;
    a = add(mix(from.a, to.a, reach), [outward * arc, (left ? 1 : -1) * arc * 0.023, 0]);
    yaw = lerp(yaw, to.yaw, ease(0.01, 0.97, u));
    pitch = lerp(pitch, to.pitch, ease(0.19, 0.79, u)) - (k === -2 ? 7 : 10) * rad * arc;
    rise = (k < 0 ? 0.032 : 0.036) * arc;
  }
  // Round the arc over the neutral point so the knee never kicks
  // when the lowest end of the sole changes from toe to heel.
  const sole = rise > 0.009 ? lerp(toe, heel, ease(-0.056, 0.056, pitch)) : pitch < 0 ? toe : heel;
  const z = 0.08 * Math.cos(pitch) - sole * Math.sin(pitch) + rise;
  const facing = forward(yaw);
  return {
    point: path.shift(add(a, mul(up, z))),
    toe: path.shift(add(mul(facing, Math.cos(pitch)), mul(up, Math.sin(pitch)))),
  };
}

// Cubic travel through the weight shift, the two turning steps and the
// first short stride. The tangent at the last mark is the walking speed.
function travel(path: Track, t: number): V {
  const steady = (q: number) =>
    add(
      path.point(1).p,
      add(mul(path.side, path.half), mul(path.run, 0.41 + (q - 2.5) * path.reach)),
    );
  const points: [number, V][] = [
    [-weight, [0, 0, 0]],
    [-0.77, [0.038, 0.034, 0]],
    [0, [0.103, -0.043, 0]],
    [0.53, [0.147, -0.176, 0]],
    [1, mix(path.point(0).p, path.point(1).p, 0.5)],
    [1.54, add(steady(2), mul(path.run, -0.109))],
    [2.5, steady(2.5)],
  ];
  const velocity = (i: number): V => {
    if (!i) return [0, 0, 0];
    if (i === points.length - 1) return mul(path.run, path.reach);
    const [a, p] = points[i - 1]!,
      [b, q] = points[i + 1]!;
    return mul(sub(q, p), 1 / (b - a));
  };
  if (t >= 2.5) return steady(t);
  const i = points.findIndex(([time]) => time > t);
  const [a, p] = points[i - 1]!,
    [b, q] = points[i]!,
    u = (t - a) / (b - a);
  const slope = sub(mul(velocity(i - 1), 1 - u), mul(velocity(i), u));
  return add(mix(p, q, ease(0, 1, u)), mul(slope, (b - a) * u * (1 - u)));
}

// Preserve reach when the legs straddle two marks. The common two-bone
// solver otherwise pulls the supporting boot off its mark at full extension.
function settle(pose: Pose, build: Build) {
  const hip = turned(WORLD, pose.hip, pose.hipYaw ?? 0, (pose.lean ?? 0) * 0.45);
  let z = pose.hip[2];
  for (const side of [-1, 1]) {
    const leg = at(hip, [side * build.hip[0], build.hip[1], build.hip[2]]);
    const foot = side === 1 ? pose.rightFoot : pose.leftFoot;
    const [x, y] = sub(leg, foot);
    const top =
      foot[2] + pose.hip[2] - leg[2] + Math.sqrt(Math.max(0, build.leg ** 2 - x * x - y * y));
    const margin = Math.max(0, 0.012 - Math.abs(top - z));
    z = Math.min(z, top) - (margin * margin) / 0.048;
  }
  pose.hip = [pose.hip[0], pose.hip[1], z];
}

// Two small diagonal steps into Ember's space. Subtract the travelling
// pelvis in both axes before the shared leg solver sees its targets.
export const approach = [0.923, 1.519] as const;
export function stepIn(pose: Pose, t: number, size: number, progress: number, build: Build): V {
  const place = (right: boolean): V => {
    const u = ease(right ? 1.025 : 0.339, approach[right ? 1 : 0], t);
    const f = right ? stance.rightFoot : stance.leftFoot;
    const remaining = (1 - u - progress) / size;
    return add(f, [-0.12 * remaining, -0.307 * remaining, 0.061 * Math.sin(Math.PI * u)]);
  };
  pose.leftFoot = place(false);
  pose.rightFoot = place(true);
  const load = Math.sin(Math.PI * ease(0.255, 1.54, t));
  pose.hip = add(pose.hip, [
    0.047 * Math.sin(2 * Math.PI * ease(0.177, 1.69, t)),
    -0.01 * load,
    -0.019 * load,
  ]);
  settle(pose, build);
  return [0.307 * progress, -0.12 * progress, 0];
}

export function leave(pose: Pose, id: Role, elapsed: number, size: number, build: Build) {
  const path = tracks[id],
    { sign, seconds } = path;
  const t = elapsed / seconds - weight;
  const step = Math.sin(Math.PI * t),
    swing = Math.cos(Math.PI * t);
  const go = ease(-0.21, 1.94, t),
    load = ease(-weight, -0.26, t);
  const turn = ease(-0.98, 1.71, t);
  const yaw = lerp(path.start, path.exit, turn);
  const heading = (sign > 0 ? yaw : 180 - yaw) * rad;
  const local = turnBy(Math.PI - heading);
  const stride = travel(path, t);
  const offset = mul(path.shift(stride), size);
  const foot = (opening: boolean) => {
    const boot = shoe(path, t, opening);
    return { at: local(sub(boot.point, mul(offset, 1 / size))), toe: local(boot.toe) };
  };
  const right = foot(sign < 0),
    left = foot(sign > 0);
  pose.rightFoot = right.at;
  pose.rightToe = right.toe;
  pose.leftFoot = left.at;
  pose.leftToe = left.toe;
  pose.rightKnee = unit(mix([0.14, 1, 0], [right.toe[0], right.toe[1], 0], 0.5 * load));
  pose.leftKnee = unit(mix([-0.14, 1, 0], [left.toe[0], left.toe[1], 0], 0.5 * load));
  const weightShift = -sign * step * (0.055 - 0.016 * go);
  pose.hip = mix(
    pose.hip,
    [
      weightShift,
      0.013,
      0.884 + (id === "you" ? 0.008 : 0.015) * go + (0.019 + 0.014 * go) * step * step,
    ],
    load,
  );
  pose.hipYaw = lerp(pose.hipYaw ?? 0, -sign * swing * 6.7 * go, load);
  const lead = (1 - turn) * sign;
  const ready = ease(-weight, 0.16, t);
  const arms = sign * go * Math.cos(Math.PI * (t - 0.081));
  pose.yaw = lerp(pose.yaw ?? 0, lead * 28 + arms * 8.3, ready);
  pose.head = [
    lerp(
      pose.head?.[0] ?? 0,
      lead * 39 - sign * 3 * go - 0.67 * arms * 8.3,
      ease(-weight, -0.18, t),
    ),
    lerp(pose.head?.[1] ?? 0, 4.1 + 0.9 * step * step - 1.6 * go, load),
  ];
  pose.roll = lerp(pose.roll ?? 0, step * 2.8 * sign + 3.2 * lead, load);
  pose.lean = lerp(
    pose.lean ?? 0,
    7 - 0.8 * step * step + (id === "you" ? 6 : id === "pin" ? 2 : -2) * go,
    ready,
  );
  const before = pose.hip;
  settle(pose, build);
  pose.hip = mix(before, pose.hip, load);

  // Swing from the shoulders with the forearms following. Lower the hands
  // on the pass. Holding them at a fixed height makes both elbows flare
  // every time the pelvis dips.
  const chest = turned(WORLD, pose.hip, pose.yaw, pose.lean, pose.roll);
  const arm = (side: number): V => {
    const lag = (id === "krail" ? 0.114 : 0.085) + side * 0.027;
    const phase = side * go * sign;
    const amplitude = id === "you" ? 15 : id === "pin" ? 17 : 13;
    const hurry = id === "you" ? 14 * go : 0;
    const carry = id === "krail" && side > 0 ? 3 : 0;
    const a = rad * (pose.lean! - 7 - hurry + phase * amplitude * Math.cos(Math.PI * (t - lag)));
    const b =
      rad *
      (pose.lean! +
        12 +
        hurry +
        carry +
        phase * (amplitude + 4) * Math.cos(Math.PI * (t - lag - 0.06)));
    const {
      upper,
      fore,
      shoulder: [width, y, z],
    } = build;
    return at(chest, [
      side * (width + 0.053 + 0.011 * step * step),
      y + upper * Math.sin(a) + fore * Math.sin(b),
      z - upper * Math.cos(a) - fore * Math.cos(b) + 0.006,
    ]);
  };
  pose.give = lerp(pose.give ?? 0, 0, ready);
  pose.right = mix(pose.right, arm(1), ready);
  pose.left = mix(pose.left, arm(-1), ready);
  pose.rightElbow = mix(pose.rightElbow ?? [0.55, -0.55, -1], [0.189, -1, -0.14], ready);
  pose.leftElbow = mix(pose.leftElbow ?? [-0.55, -0.55, -1], [-0.189, -1, -0.14], ready);
  return { offset, heading };
}
