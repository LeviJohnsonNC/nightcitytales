import type { Spot } from "@/engine/homeRoom";
import { mix, type V } from "@/features/play/people/frames";
import { hold } from "@/features/skirmish/figures/acting";
import type { Stand } from "@/features/skirmish/figures/pose";
import type { Part } from "./plan";

/** Both hands reach the same point in room metres, even at different
 * heights. Nobody offers a hand before the other person has arrived. */
export function greet(part: Part, size: number): Stand {
  const t = part.elapsed ?? 0;
  const hug = part.touch === "hug",
    bump = part.touch === "bump";
  const lift = hold(t, 0.04, hug ? 3.3 : 2.05, hug ? 0.6 : 0.4);
  const depth = (part.distance ?? 0.8) / size;
  const reach = depth / 2;
  const hand = (1.09 + 0.06 * Math.sin((t - 0.45) * 9)) / size;
  const right: V = hug
    ? [0.18, depth + 0.09, 1.38 / size]
    : bump
      ? [0, reach - 0.055, 1.29 / size]
      : [0, reach, hand];
  const left: V = [-0.205, depth + 0.08, (1.165 + Math.sin(8 * t) * 0.014) / size];
  return {
    lean: lift * (hug ? 6 : 3),
    yaw: lift * (hug ? -5 : -13),
    roll: lift * (hug ? 10 : 1),
    head: [lift * (hug ? 26 : 4), lift * (hug ? 8 : 14)],
    hip: [0, 0, 0.94],
    right: mix([0.27, 0.12, 0.94], right, lift),
    left: mix([-0.27, 0.12, 0.94], left, hug ? lift : 0),
    rightElbow: [1, -0.18, hug ? 0.14 : -0.9],
    leftElbow: [-1, -0.18, -0.52],
    aim: hug ? [-1, 0.12, -0.1] : [0, 1, 0],
    pocket: 0,
  };
}
export function help(p: Part, t: number): Stand {
  const wave = Math.sin(t * 5);
  if (p.role === "reach") {
    const lift = hold(t, 0, 1, 0.23);
    return {
      head: [3, -12],
      lean: lift * 8,
      right: mix([0.22, 0.08, 0.92], [0.14, 0.54, 1.45], lift),
      aim: [0, 1, 0.4],
    };
  }
  if (p.work === "play")
    return {
      hip: [0, -0.13, 0.59],
      lean: 28,
      head: [0, 30],
      right: [0.04 + wave * 0.22, 0.57, 0.39],
      left: [-0.17, 0.37, 0.51],
      rightKnee: [0.51, 1, 0],
      leftKnee: [-0.6, 1, 0],
    };
  const wiping = p.work === "wipe";
  const drying = p.work === "dry";
  if (p.work === "stir")
    return {
      lean: 8 + wave * 2,
      head: [3, 23],
      left: [-0.125, 0.34, 1.005],
      right: [0.043 + 0.044 * wave, 0.34 + 0.044 * Math.cos(5 * t), 1.18],
      rightElbow: [1, -0.4, -0.5],
      leftElbow: [-1, -0.5, -0.9],
      aim: [-0.12, 0.48, -1],
    };
  const height = drying ? 1.14 : wiping ? 0.89 : 1.02;
  return {
    lean: (wiping ? 22 : 11) + wave * 2,
    head: [wave * 7, 25],
    yaw: wave * (wiping ? 10 : 4),
    right: [
      (drying ? 0.035 : 0.084) + wave * (wiping ? 0.19 : 0.045),
      0.4 + Math.cos(t * 5) * (wiping ? 0.1 : 0.04),
      height + (drying ? wave * 0.012 : 0.016),
    ],
    left: wiping ? [-0.22, 0.19, 0.87] : [-0.13, 0.35, height - 0.045],
    rightElbow: [0.82, -0.46, -0.76],
    leftElbow: [-0.73, -0.47, -0.84],
    aim: [-0.65, 0.2, -0.5],
  };
}
export function sitClose(base: Stand, p: Part, side: number, size: number): Stand {
  // Leave the reserved seats and the paths to them alone. Shift the
  // weight along each cushion, bringing the knees and hands with it.
  const t = p.elapsed ?? 0;
  const gap = p.distance ?? 0.64;
  const slide = Math.max(0, gap - 0.55) / 2;
  const move = (side * slide * hold(t, 0, 100000, 0.68)) / size;
  const shift = ([x, y, z]: V, fraction = 1): V => [x + move * fraction, y, z];
  const lift = hold(t, 0.22, 100000, 0.65);
  const near: Stand = {
    ...base,
    hip: shift(base.hip!),
    rightFoot: shift(base.rightFoot!, 0.75),
    leftFoot: shift(base.leftFoot!, 0.75),
    left: shift(base.left!),
    right: shift(base.right!),
    yaw: -side * (p.guest ? 4 : 9),
    head: [-side * 13, 5],
    roll: side * lift * (p.guest ? 9 : 5),
  };
  if (p.guest || p.touch !== "comfort") return near;
  // Reach behind the shoulders once both people have moved in.
  const hand: V = [side * ((gap - slide) / size + 0.06), -0.065, base.hip![2] + 0.477];
  return side > 0
    ? { ...near, right: mix(near.right!, hand, lift), rightElbow: [0.41, -1, 0.6] }
    : { ...near, left: mix(near.left!, hand, lift), leftElbow: [-0.41, -1, 0.6] };
}

export type Reaction = "talk" | "listen" | "laugh" | "shrug" | "nod" | "smile" | "disagree";
export type Glance = { target: Spot; reaction: Reaction; t: number; length: number };
/** Add a response over the current pose without moving the feet or
 * pulling a busy hand off its prop. Turn eyes and shoulders first. */
export function respond(pose: Stand, g: Glance, here: Spot, heading: number, free: boolean): Stand {
  const { target, reaction, t, length } = g;
  const amount = hold(t, 0, length, 0.34);
  const a = heading - Math.atan2(target.y - here.y, target.x - here.x);
  const turn = Math.min(60, Math.max(-60, (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI));
  const nod = Math.sin(6 * t);
  const laugh = reaction === "laugh";
  const talking = reaction === "talk";
  const shrug = reaction === "shrug";
  const shake = reaction === "disagree" ? Math.sin(9 * t) * 14 : 0;
  const pitch = laugh
    ? -11 + 4 * Math.sin(13 * t)
    : reaction === "nod"
      ? 9 + nod * 9
      : shrug
        ? -5
        : 2 + nod * 2;
  const yaw = pose.yaw ?? 0,
    head = pose.head ?? [0, 0];
  const result: Stand = {
    ...pose,
    yaw: yaw + (0.34 * turn - yaw) * amount,
    head: [
      head[0] + (turn * 0.66 + shake - head[0]) * amount,
      head[1] + (pitch - head[1]) * amount,
    ],
    lean: (pose.lean ?? 0) + amount * (laugh ? -6 + 3 * Math.cos(13 * t) : talking ? 4 : 0),
    roll: (pose.roll ?? 0) + (shrug ? amount * 7 : 0),
  };
  if (free && (talking || shrug)) {
    const z = (pose.hip?.[2] ?? 0.94) + (shrug ? 0.34 : 0.22 + 0.08 * nod);
    result.right = mix(
      pose.right ?? [0.23, 0.16, 0.91],
      [shrug ? 0.45 : 0.16 + 0.1 * Math.cos(4 * t), 0.35, z],
      amount,
    );
    result.aim = [-0.44, 0.63, 0.42];
    if (shrug) result.left = mix(pose.left ?? [-0.25, 0.17, 0.92], [-0.44, 0.32, z - 0.04], amount);
  }
  return result;
}
