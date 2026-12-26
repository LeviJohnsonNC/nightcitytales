/** What moves in a fight and is not a person: a gun on legs, a camera that flies, a car.
 *
 * They are drawn by the same hand as everybody else, off files of the same kind, so each of
 * the parts that moves by itself has been given the name of a bone. */
import { BONES, type Bone, type Bones } from "@/features/play/people/bones";
import { WORLD, type Frame, type V } from "@/features/play/people/frames";

/** Where a turret turns. */
export const TURRET_NECK: V = [0, 0, 0.62];
/** Each of a drone's fans. */
export const ROTORS: readonly { bone: Bone; at: readonly [number, number] }[] = [
  { bone: "armR", at: [0.27, 0.22] },
  { bone: "armL", at: [-0.27, 0.22] },
  { bone: "thighR", at: [0.27, -0.22] },
  { bone: "thighL", at: [-0.27, -0.22] },
];
/** The same, on the kind with a gun under it. */
export const FANS: typeof ROTORS = [
  { bone: "armR", at: [0.42, 0.33] },
  { bone: "armL", at: [-0.42, 0.33] },
  { bone: "thighR", at: [0.42, -0.35] },
  { bone: "thighL", at: [-0.42, -0.35] },
];
/** How big a wheel is, and where each of them is: the front ones first. */
export const CAR_WHEEL = 0.4;
export const AXLES: readonly { bone: Bone; at: readonly [number, number] }[] = [
  { bone: "handR", at: [0.84, 1.32] },
  { bone: "handL", at: [-0.84, 1.32] },
  { bone: "footR", at: [0.84, -1.3] },
  { bone: "footL", at: [-0.84, -1.3] },
];
export type Thing = "turret" | "drone" | "hunter" | "car";
/** How big each of them is in its file, where 1 is as big as it is. */
export const MADE_AT: Record<Thing, number> = {
  turret: 1,
  drone: 1,
  hunter: 1,
  car: 0.5,
};
const still = (k: number): Bones => {
  const f: Frame = { o: [0, 0, 0], x: [k, 0, 0], y: [0, k, 0], z: [0, 0, k] };
  return Object.fromEntries(BONES.map((b) => [b, f])) as Bones;
};
/** How each of them lay when it was cut. */
export const STILL: Record<Thing, Bones> = {
  turret: still(MADE_AT.turret),
  drone: still(MADE_AT.drone),
  hunter: still(MADE_AT.hunter),
  car: still(MADE_AT.car),
};

/** Turned about an upright line through a spot. */
const about = ([x, y]: readonly [number, number, ...number[]], turn: number): Frame => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return {
    o: [x - x * c + y * s, y - x * s - y * c, 0],
    x: [c, s, 0],
    y: [-s, c, 0],
    z: [0, 0, 1],
  };
};
/** Rolled about a level line across it. */
const rolled = (y: number, z: number, turn: number, steer = 0, x = 0): Frame => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  // The wheel round its own middle, then the middle round where it is held.
  const [k, h] = [Math.cos(steer), Math.sin(steer)];
  const to = (v: V): V => [v[0] * k - v[1] * h, v[0] * h + v[1] * k, v[2]];
  const axes = { x: to([1, 0, 0]), y: to([0, c, s]), z: to([0, -s, c]) };
  const mid: V = [x, y, z];
  const o = [0, 1, 2].map(
    (i) => mid[i]! - (axes.x[i]! * mid[0] + axes.y[i]! * mid[1] + axes.z[i]! * mid[2]),
  ) as unknown as V;
  return { o, ...axes };
};
const shifted = (f: Frame, by: V): Frame => ({
  ...f,
  o: [f.o[0] + by[0], f.o[1] + by[1], f.o[2] + by[2]],
});

/** `turn` is how far round from straight ahead it looks, `kick` how far back each barrel is,
 * `up` how much of it is out of its box, 0 to 1. */
export function turretBones(turn: number, kick: readonly [number, number], up = 1): Bones {
  const head = about(TURRET_NECK, turn);
  const sunk: V = [0, 0, (up - 1) * 0.5];
  const back = (by: number): Frame =>
    shifted(head, [head.y[0] * -by, head.y[1] * -by, head.y[2] * -by + sunk[2]]);
  const base = shifted(WORLD, sunk);
  return {
    ...(Object.fromEntries(BONES.map((b) => [b, base])) as Bones),
    chest: shifted(head, sunk),
    armR: back(kick[0]),
    armL: back(kick[1]),
  };
}
/** Tipped forward and to its right by so many radians, `high` off the floor. */
export function droneBones(
  spin: number,
  high: number,
  tip: readonly [number, number],
  fans = ROTORS,
  /** How far back its gun is. */
  kick = 0,
  /** The hunter's gun and optical turret trail the chassis together. */
  swivel = 0,
): Bones {
  const [f, r] = tip;
  const body: Frame = {
    o: [0, 0, high],
    x: [Math.cos(r), 0, -Math.sin(r)],
    y: [0, Math.cos(f), -Math.sin(f)],
    z: [Math.sin(r), Math.sin(f), Math.cos(f) * Math.cos(r)],
  };
  const on = (p: Frame): Frame => {
    const to = (v: V): V =>
      [0, 1, 2].map(
        (i) => body.x[i]! * v[0] + body.y[i]! * v[1] + body.z[i]! * v[2],
      ) as unknown as V;
    const o = to(p.o);
    return { o: [o[0], o[1], o[2] + high], x: to(p.x), y: to(p.y), z: to(p.z) };
  };
  const eye = swivel ? on(about([0, 0.398], swivel)) : body;
  const mount = swivel ? about([0, -0.02], swivel) : WORLD;
  return {
    ...(Object.fromEntries(BONES.map((b) => [b, body])) as Bones),
    ...Object.fromEntries(
      fans.map(({ bone, at }, i) => [bone, on(about(at, i % 2 ? spin : -spin))]),
    ),
    head: eye,
    foreR: eye,
    foreL: eye,
    grip: on(shifted(mount, [-kick * mount.y[0], -kick * mount.y[1], 0])),
  };
}
/** `roll` is how far round its wheels have gone, `steer` which way the front ones point, and
 * `dip` how far its nose is down and it leans. */
export function carBones(roll: number, steer: number, dip: readonly [number, number]): Bones {
  const [f, r] = dip;
  const body: Frame = {
    o: [0, 0, 0],
    x: [Math.cos(r), 0, -Math.sin(r)],
    y: [0, Math.cos(f), -Math.sin(f)],
    z: [Math.sin(r), Math.sin(f), 1],
  };
  return {
    ...(Object.fromEntries(BONES.map((b) => [b, body])) as Bones),
    ...Object.fromEntries(
      AXLES.map(({ bone, at: [x, y] }) => [
        bone,
        rolled(y, CAR_WHEEL, -roll, y > 0 ? steer : 0, x),
      ]),
    ),
  };
}
/** How much room each of them needs to be drawn in, in metres. */
export const ROOM = {
  turret: [
    [0.4, 0.4, 0],
    [-0.4, 0.4, 0],
    [0.4, -0.4, 0],
    [-0.4, -0.4, 0],
    [0.45, 0.45, 0.95],
    [-0.45, 0.45, 0.95],
    [0.45, -0.45, 0.95],
    [-0.45, -0.45, 0.95],
  ],
  drone: [
    [0.5, 0.45, -0.25],
    [-0.5, 0.45, -0.25],
    [0.5, -0.45, -0.25],
    [-0.5, -0.45, -0.25],
    [0.5, 0.45, 0.25],
    [-0.5, 0.45, 0.25],
    [0.5, -0.45, 0.25],
    [-0.5, -0.45, 0.25],
  ],
  hunter: [
    [0.72, 0.75, -0.32],
    [-0.72, 0.75, -0.32],
    [0.72, -0.65, -0.32],
    [-0.72, -0.65, -0.32],
    [0.72, 0.75, 0.3],
    [-0.72, 0.75, 0.3],
    [0.72, -0.65, 0.3],
    [-0.72, -0.65, 0.3],
  ],
  car: [
    [1.05, 2.35, 0],
    [-1.05, 2.35, 0],
    [1.05, -2.3, 0],
    [-1.05, -2.3, 0],
    [0.95, 2.35, 1.1],
    [-0.95, 2.35, 1.1],
    [0.8, -2.1, 2.2],
    [-0.8, -2.1, 2.2],
    [0.7, 0.4, 1.65],
    [-0.7, 0.4, 1.65],
  ],
} as const satisfies Record<Thing, readonly V[]>;
