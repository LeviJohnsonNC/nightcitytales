import { REST, bonesOf, type Bones } from "@/features/play/people/bones";
import { bend, skeleton } from "@/features/play/people/skeleton";
import {
  add,
  along,
  at,
  dot,
  unit,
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
export const handPlanes = new Float32Array(
  ([1, -1] as const).flatMap((side) => {
    const f = bind[side > 0 ? "handR" : "handL"];
    const outward = add(mul(f.x, -Math.cos(0.39) * side), mul(f.z, Math.sin(0.39)));
    return [...outward, ...f.y];
  }),
);

/** Reuse the elbow's original bend and both arm lengths. Translate
 * along a long receiver at full extension rather than stretch the sleeve. */
function seat(upper: Frame, fore: Frame, hand: Frame, point: V, slide: V | undefined) {
  const first = len(sub(fore.o, upper.o)),
    last = len(sub(hand.o, fore.o));
  const reach = (first + last) * 0.996;
  const delta = sub(point, upper.o);
  const excess = dot(delta, delta) - reach * reach;
  if (excess <= 0 || !slide) return point;
  const forward = dot(delta, slide);
  const room = Math.sqrt(Math.max(0, forward * forward - excess));
  return sub(point, mul(slide, Math.min(0.089, Math.max(0, forward - room))));
}

type Fitting = {
  bones: Bones;
  primary: number;
  brace: number;
  support: number;
  handle?: readonly [number, number];
};

/** Match both palms to their own contact in the prop's frame. Leave the
 * combat pose, grip frame and trajectory intact. A reaching hand blends
 * out of the support, so a shield, reload or free arm can move away. */
export function supporting(bones: Bones, part: string, shielded = false): Fitting {
  const grip = bones.grip;
  const { x, y, z } = grip;
  const sidearm = part === "held-heavyPistol" || part === "held-pistol" || part === "held-zap";
  const wrap = (right: boolean, target: V, dir: V, out: V, ahead: V) => {
    const [arm, fore, hand] = right
      ? [bones.armR, bones.foreR, bones.handR]
      : [bones.armL, bones.foreL, bones.handL];
    const point = seat(arm, fore, hand, at(grip, target), right || sidearm ? undefined : y);
    const gap = len(sub(point, hand.o));
    // The support hand travels further during a lift. Begin its turn
    // sooner to avoid catching the prop in the final two frames.
    const hold = right ? smooth(0.211, 0.115, gap) : shielded ? 0 : smooth(0.337, 0.117, gap);
    // As they reach out, limit how much a distant grip can
    // pull the hand. Keep a full turn of the palm just before contact.
    const pull = right ? 1 : 1 - smooth(0.117, 0.189, gap) * (1 - 0.117 / Math.max(0.117, gap));
    const o = mix(hand.o, point, hold * pull);
    const span = unit(sub(hand.o, arm.o));
    const hinge = sub(fore.o, arm.o);
    const pole = unit(sub(hinge, mul(span, dot(hinge, span))));
    const first = len(hinge),
      last = len(sub(hand.o, fore.o));
    if (
      !hold ||
      len(sub(o, arm.o)) < Math.max(0.08, Math.abs(first - last) + 0.001) ||
      first < 0.01 ||
      last < 0.01 ||
      len(pole) < 0.9
    )
      return [arm, fore, hand, 0] as const;
    const { joint, end, side } = bend(arm.o, o, first, last, pole);
    const up = add(mul(out, Math.sin(0.39)), mul(ahead, -Math.cos(0.39)));
    const palm = along(end, mix(hand.y, dir, hold), mix(hand.z, up, hold));
    return [
      along(arm.o, sub(joint, arm.o), side),
      along(joint, sub(end, joint), side),
      palm,
      hold,
    ] as const;
  };
  const bar = part === "held-flame" || part === "held-gatling";
  const blade = part === "held-club" || part === "held-knife" || part === "held-sword";
  if (bar || blade) {
    // A blade and the two carrying handles run along the weapon axis.
    // Aim the knuckles around that axis and give the thumb the end
    // nearest the guard. The rear hand lets go during a one-handed cut.
    const clasp = (s: 1 | -1) => {
      if (bar)
        return wrap(
          s > 0,
          [s * 0.055, s > 0 ? 0.011 : 0.205, 0.091],
          add(mul(x, -s * 0.85), mul(z, -0.529)),
          add(mul(x, -s * 0.529), mul(z, 0.85)),
          mul(y, -1),
        );
      const fore = s > 0 ? bones.foreR : bones.foreL;
      const elbow = sub(fore.o, grip.o);
      const radial = unit([dot(x, elbow) + 0.041 * s, 0, dot(z, elbow) - 0.058]);
      const a = -0.951 * radial[0] + s * 0.309 * radial[2],
        c = -0.951 * radial[2] - s * 0.309 * radial[0];
      const across = add(mul(x, a), mul(z, c));
      const center = part === "held-club" ? 0.038 : part === "held-sword" ? 0.008 : -0.011;
      return wrap(
        s > 0,
        [radial[0] * 0.079, center - (s > 0 ? 0.029 : 0.12), radial[2] * 0.079],
        add(across, mul(y, 0.373)),
        add(mul(x, -s * c), mul(z, s * a)),
        add(y, mul(across, -0.373)),
      );
    };
    const [armR, foreR, handR, r] = clasp(1);
    const [armL, foreL, handL, l] =
      part === "held-knife" ? ([bones.armL, bones.foreL, bones.handL, 0] as const) : clasp(-1);
    return {
      bones: { ...bones, armR, foreR, handR, armL, foreL, handL },
      primary: 0,
      brace: 0,
      support: 0,
      handle: [r, l],
    };
  }
  if (part === "held-bow") {
    const [armR, foreR, handR, r] = wrap(true, [0.025, -0.093, -0.021], y, x, z);
    const [armL, foreL, handL, l] = wrap(false, [-0.032, 0.226, -0.055], y, mul(x, -1), z);
    return {
      bones: { ...bones, armR, foreR, handR, armL, foreL, handL },
      primary: 0,
      brace: 0,
      support: 0,
      handle: [r, l],
    };
  }
  // Index at the trigger guard. The other fingers descend along the rake
  // of the handle. Coordinates are local to the original grip, in metres.
  const rake = -0.282;
  const [armR, foreR, handR, r] = wrap(
    true,
    [0.03, -0.094, -0.015],
    add(y, mul(z, rake)),
    x,
    add(z, mul(y, -rake)),
  );
  const height =
    part === "held-launcher"
      ? -0.03
      : part === "held-shotgun"
        ? -0.041
        : part === "held-rail"
          ? -0.031
          : part === "held-smg"
            ? -0.024
            : -0.007;
  const distance = part === "held-smg" ? 0.156 : part === "held-shotgun" ? 0.31 : 0.283;
  const [armL, foreL, handL, l] = sidearm
    ? wrap(
        false,
        [-0.052, -0.055, -0.057],
        add(y, add(mul(x, 0.336), mul(z, -0.132))),
        mul(x, -1),
        z,
      )
    : wrap(
        false,
        [-0.05, distance, height],
        add(add(mul(x, 0.879), mul(y, 0.471)), mul(z, 0.085)),
        mul(z, -1),
        add(mul(y, 0.879), mul(x, -0.471)),
      );
  return {
    bones: { ...bones, armR, foreR, handR, armL, foreL, handL },
    primary: r,
    brace: sidearm ? l : 0,
    support: sidearm ? 0 : l,
  };
}
export const heldFits = new Set([
  "held-pistol",
  "held-heavyPistol",
  "held-zap",
  "held-smg",
  "held-rifle",
  "held-shotgun",
  "held-sniper",
  "held-rail",
  "held-launcher",
  "held-gatling",
  "held-flame",
  "held-knife",
  "held-club",
  "held-sword",
  "held-bow",
]);
