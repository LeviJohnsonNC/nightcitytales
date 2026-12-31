/** Three opt-in takes. All transforms are for presentation. They neither move
 * the actor on the board nor feed a cosmetic muzzle position back to a shot. */
import { bonesOf, elbowFrames } from "@/features/play/people/bones";
import {
  add,
  along,
  at,
  cross,
  dot,
  len,
  mul,
  rad,
  sub,
  turned,
  unit,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import {
  bend,
  FORE,
  skeleton,
  standingHeight,
  UPPER,
  type Pose,
} from "@/features/play/people/skeleton";
import { turnBy, type Body } from "@/features/skirmish/figures/body";
import type { Sitter } from "@/features/skirmish/figures/studio";
import { ease, type Moment } from "@/features/skirmish/totentanz/score";
import { optics } from "./eyes";
import clips from "./takes.json";

type Curve = readonly (readonly number[])[];
type Face = [number, number, number, number, number, number, number, number];

// The baker bounds the error against each evaluated Blender frame. Clamp
// outside a take, interpolate between samples and never depend on a prior draw.
function sample(track: Curve, at: number) {
  let lo = 0,
    hi = track.length - 1;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (track[mid]![0]! <= at) lo = mid;
    else hi = mid;
  }
  const a = track[lo]!,
    b = track[hi]!;
  const t = lo === hi ? 0 : Math.min(1, Math.max(0, (at - a[0]!) / (b[0]! - a[0]!)));
  return a.slice(1).map((x, i) => x + (b[i + 1]! - x) * t);
}

function face(track: Curve, time: number): Face {
  const a = sample(track, time);
  return [a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!, a[7]!];
}
function vector(track: Curve, time: number): V {
  const a = sample(track, time);
  return [a[0]!, a[1]!, a[2]!];
}
const direction = (frame: Frame, v: V) => sub(at(frame, v), frame.o);

function sizedHead(frame: Frame, size: number) {
  const { o, x, y, z } = frame;
  return { o, x: mul(x, size), y: mul(y, size), z: mul(z, size) };
}

function posture(
  body: Body,
  take: typeof clips.koa | typeof clips.echo,
  time: number,
  breath: number,
  kick = 0,
) {
  const hip = vector(take.hip, time);
  const [yaw, lean, roll] = vector(take.chest, time);
  const [turn, nod, tilt] = vector(take.head, time);
  const belt = sample(take.belt, time);
  const { footR, footL } = body.bones;
  const pose: Pose = {
    hip: add(hip, [0, -kick * 0.021, breath * 0.0014]),
    hipYaw: belt[0]!,
    hipRoll: belt[1]!,
    yaw: yaw - 1.9 * kick,
    lean: lean + breath * 0.5 - 3.4 * kick,
    roll,
    rightFoot: footR.o,
    leftFoot: footL.o,
    rightToe: footR.y,
    leftToe: footL.y,
    rightKnee: footR.y,
    leftKnee: footL.y,
    right: body.bones.handR.o,
    left: body.bones.handL.o,
  };
  const height = standingHeight(pose, body.spec, 0.005);
  if (pose.hip[2] > height) pose.hip = [hip[0], pose.hip[1], height];
  const k = skeleton(pose, body.spec);
  const skull = turned(
    k.chest,
    at(k.chest, vector(take.neck, time)),
    turn,
    nod - 0.36 * breath - 1.27 * kick,
    tilt,
  );
  k.head = sizedHead(skull, len(k.head.x));
  const bones = bonesOf(k);
  const right = at(k.chest, vector(take.right, time));
  const left = at(k.chest, vector(take.left, time));
  return { bones, right, left };
}

// Forearms fold around a common hinge. The contact hand can rotate
// independently of the elbow. All lengths are in model space.
function reach(shoulder: V, target: V, pole: V) {
  const { joint, end, side } = bend(shoulder, target, UPPER, FORE, pole);
  const [arm, fore] = elbowFrames(shoulder, joint, end, side);
  return [arm, fore, { ...fore, o: end }] as const;
}

// Undo the 0.39 radian bind twist of the actual metacarpals, leaving
// the positive face of each hand behind its knuckles.
function palm(origin: V, axis: V, back: V, side: 1 | -1) {
  return turned(
    along(origin, axis, mul(cross(axis, back), side)),
    origin,
    0,
    0,
    (-side * 0.39) / rad,
  );
}

// Project the target onto the two painted sockets. These dimensions match
// globeColor in models/eyes. Keep the animator's near-focus and small darts.
function focus(head: Frame, ray: V, expression: Face, lock: number) {
  const direction = unit(ray);
  const offset = (axis: V) => -(12 / 0.321) * dot(direction, unit(axis));
  const across = offset(head.x) / 13.82;
  const down = (offset(head.z) - 0.83 - 1.2 * Math.min(0, expression[2])) / 8.9;
  expression[1] += lock * (Math.max(-0.87, Math.min(0.87, across)) - 0.73 * expression[1]);
  expression[4] += lock * (Math.max(-0.83, Math.min(0.99, down)) - expression[4]);
}

export function koa(body: Body) {
  if (
    !body.strolls ||
    body.idleAt === null ||
    body.kind ||
    body.pace ||
    body.playing ||
    body.rag ||
    body.bearing?.injury
  )
    return;
  const time = body.quiet ? 0 : (body.idleAt % 8) * 30;
  const take = clips.koa;
  const { bones, right, left } = posture(body, take, time, Math.sin((time * Math.PI) / 60));
  // Free arm in FK. Use evaluated directions rather than interpolating
  // wrist positions across the chest, which can invert the elbow.
  const upper = unit(vector(take.top, time)),
    lower = unit(vector(take.fore, time));
  const elbow = add(right, mul(upper, UPPER)),
    wrist = add(elbow, mul(lower, FORE));
  [bones.armR, bones.foreR] = elbowFrames(right, elbow, wrist, upper);
  const hand = vector(take.hand, time),
    back = vector(take.back, time);
  bones.handR = palm(wrist, hand, back, 1);
  // The hooked thumb follows the belt through the weight transfer.
  const pocket = at(bones.pelvis, vector(take.pocket, time));
  [bones.armL, bones.foreL, bones.handL] = reach(
    left,
    pocket,
    direction(bones.chest, vector(take.pole, time)),
  );
  bones.handL = palm(
    pocket,
    direction(bones.pelvis, vector(take.hooked, time)),
    direction(bones.pelvis, vector(take.knuckles, time)),
    -1,
  );
  const fingers = new Float32Array([...sample(take.curl, time), 0.92, 0.89, 0.85, 0.84]);
  const expression = face(take.face, time);
  const cuff = add(at(bones.foreR, [0, 0.233, 0]), [0, 0, 0.025]);
  focus(
    bones.head,
    sub(cuff, at(bones.head, [0, 0.08, 0.004])),
    expression,
    ease(64, 72, time) * (1 - ease(110, 116, time)),
  );
  return {
    bones,
    expression,
    fingers,
    pocket: -1,
    projection: undefined,
    placed: { primary: 0, support: 0, thumbTravel: 0 },
  };
}

export function echo(body: Body, raise = body.sight, seconds = 0) {
  if (
    body.kind !== "rifle" ||
    (body.mode !== "ready" && body.mode !== "aim") ||
    body.pace ||
    body.behind ||
    body.playing ||
    body.release ||
    body.stow ||
    body.rag ||
    body.bearing?.injury
  )
    return;
  const sight = Math.min(1, Math.max(0, raise));
  const time = sight * 30;
  const take = clips.echo;
  // The game already integrates the recoil impulse, independently of
  // render rate. Follow it with the chest and cheek on the same frame.
  const kick = Math.min(1, Math.max(-0.08, body.bones.grip.y[2] / 0.145)) * sight;
  const breath = body.quiet ? 0 : Math.sin(seconds * 2.6) * (1 - 0.79 * sight);
  const { bones, right, left } = posture(body, take, time, breath, kick);
  const aim = unit(add(vector(take.aim, time), [0, 0, kick * 0.089]));
  const grip = along(
    add(bones.chest.o, add(vector(take.grip, time), [0, -0.023 * kick, 0.011 * kick])),
    aim,
    vector(take.up, time),
  );
  bones.grip = grip;
  // Solve against the handle and fore-end in rifle space. Roll the
  // support palm up around the near edge as the muzzle rises.
  [bones.armR, bones.foreR, bones.handR] = reach(
    right,
    at(grip, vector(take.handle, time)),
    direction(bones.chest, vector(take.rear, time)),
  );
  [bones.armL, bones.foreL, bones.handL] = reach(
    left,
    at(grip, vector(take.cradle, time)),
    direction(bones.chest, vector(take.front, time)),
  );
  bones.handR = palm(
    bones.handR.o,
    direction(grip, vector(take.hand, time)),
    direction(grip, vector(take.back, time)),
    1,
  );
  bones.handL = palm(
    bones.handL.o,
    direction(grip, vector(take.support, time)),
    direction(grip, vector(take.under, time)),
    -1,
  );
  const fingers = new Float32Array([
    0.955 - 0.369 * ease(0.7, 1, sight) - 0.086 * kick,
    0.061,
    0.029,
    0.016,
    0.054,
    0.02,
    0.009,
    0.018,
  ]);
  const expression = face(take.face, time);
  // Stay on the distant mark even as the prop recoils.
  focus(bones.head, [0, 1, 0], expression, ease(0.42, 0.95, sight));
  expression[0] = Math.max(0.31 * kick, (body.expression?.[0] ?? 0) * (1 - 0.92 * sight));
  return { bones, expression, fingers, placed: { primary: 1, support: 1, thumbTravel: 38 } };
}

function blend(from: readonly number[], to: Face, t: number) {
  for (let i = 0; i < to.length; i++) {
    const a = from[i] ?? 0;
    to[i] = a + t * (to[i]! - a);
  }
}

function performance(sitter: Sitter, m: Moment, toPartner: V) {
  const { clip, t, clock, talk } = m;
  const { challenge, read, warn, release, easy } = clips.ember;
  let expression: Face;
  if (clip === "enter") {
    if (t < 8.1) return;
    expression = face(challenge, t * 30 - 250);
    if (t < 8.43) blend(sitter.expression ?? [], expression, ease(8.1, 8.43, t));
    if (t > 11.34) {
      expression[0] = sitter.expression?.[0] ?? 0;
      expression[1] += 0.037 * Math.sin(clock * 3);
    }
  } else if (clip === "win" && t >= 109 / 30) {
    expression = face(release, t * 30 - 109);
  } else if (clip === "win" || clip === "warn" || clip === "split") {
    expression = face(clip === "warn" ? warn : read, t * 30);
    const follow = ease(1, 1.3, t) * (clip === "win" ? 1 - ease(3.25, 109 / 30, t) : 1);
    expression[0] += ((sitter.expression?.[0] ?? 0) - expression[0]) * follow;
    expression[1] += (sitter.expression?.[1] ?? 0) * follow;
    if (talk && t < 1.17) blend(face(easy, t * 30), expression, ease(0.9, 1.17, t));
  } else return;
  expression[0] += (1 - expression[0]) * (0.041 + 0.048 * Math.abs(expression[5]));
  const [blink, gaze, brow] = expression;
  const { bones } = sitter;
  const head = bones.head;
  // Turn after the eyes have committed. The camera still uses the
  // director's original eye mark. Never orbit a camera with a blink.
  const set = clip === "enter" ? ease(8.98, 9.56, t) : 1;
  const chin = (clip === "win" ? 1 - ease(3.65, 5.48, t) : 1) * set;
  const roll = (clip === "enter" ? -3.25 * set : -2.3) + 2.8 * expression[5];
  const move = turned(
    { o: head.o, x: unit(head.x), y: unit(head.y), z: unit(head.z) },
    head.o,
    -2.45 * gaze,
    2.06 * chin - 1.77 * brow + 0.45 * blink,
    roll,
  );
  // Aim in head-local space. The painted socket spans .321 mm per
  // texel, the globe radius is about 12 mm. Keep small authored eye
  // darts. Release the constraint when she turns to Pin or looks away.
  const meet =
    clip === "enter"
      ? ease(8.88, 9.52, t)
      : clip === "win"
        ? 1 - ease(3.21, 4.03, t)
        : clip === "split"
          ? 1 - ease(1.02, 1.29, t) + ease(3.75, 4.11, t)
          : 1;
  const world = turnBy(sitter.heading);
  const ray = unit(toPartner);
  const project = (axis: V) => -(12 / 0.321) * dot(ray, world(axis));
  const clamp = (value: number) => Math.min(0.8, Math.max(-0.8, value));
  expression[1] += meet * (clamp(project(move.x) / 14.7) - 0.55 * expression[1]);
  expression[4] += meet * (clamp(project(move.z) / 9.6) - 0.68 * expression[4]);
  expression[7] += meet * (Math.min(0.85, 0.36 / Math.max(0.2, len(toPartner))) - expression[7]);
  sitter.bones = { ...bones, head: sizedHead(move, len(head.x)) };
  sitter.expression = expression;
}

export const ember = { model: "performance/ember", finish: optics, perform: performance };
