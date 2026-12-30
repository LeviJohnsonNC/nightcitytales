import { REST, bonesOf, elbowFrames, type Bones } from "@/features/play/people/bones";
import { bend, skeleton } from "@/features/play/people/skeleton";
import {
  add,
  along,
  between,
  cross,
  rad,
  turned,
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

/** A free palm can roll past the line of the forearm. Measure in the
 * actor's own frame so turning the camera cannot move a resting hand.
 * Fade the correction away before a gesture or a raised guard. */
export function restingWrists(bones: Bones, pocket = 0): Bones {
  const relax = (wrist: Frame, side: 1 | -1) => {
    const { o, y } = wrist;
    const atHip = sub(o, bones.pelvis.o);
    const down = smooth(-0.47, -0.88, y[2]) * smooth(0.21, 0.062, atHip[2]);
    // A passing hand occupies the same space. Only roll the palm flat
    // along the trousers when the pose spring signals pocket contact.
    const belt = smooth(0.16, 0.96, pocket * side);
    const swing = down * smooth(0.17, 0.24, side * atHip[0]);
    if (swing + belt === 0) return wrist;
    const free = turned(wrist, o, -side * 1.8 * swing, 0, -side * 31.5 * swing);
    if (!belt) return free;
    const pelvis = bones.pelvis;
    const fingers = unit(
      add(mul(pelvis.z, -1), add(mul(pelvis.x, -0.253 * side), mul(pelvis.y, 0.046))),
    );
    const outward = add(mul(pelvis.x, 0.594 * side), mul(pelvis.y, 0.804));
    const palm = along(o, fingers, mul(cross(fingers, outward), side));
    // Match the palm twist baked into the hand mesh.
    const flat = turned(palm, o, 0, 0, (-side * 0.39) / rad);
    // Share the turn with the forearm. The hand should not fold up
    // against the cuff as a gesture starts.
    const fore = side === 1 ? bones.foreR : bones.foreL;
    const follow = belt * smooth(0.125, 0.625, dot(flat.y, fore.y));
    return along(o, mix(free.y, flat.y, follow), mix(free.z, flat.z, follow));
  };
  return { ...bones, handR: relax(bones.handR, 1), handL: relax(bones.handL, -1) };
}

/** Lay the palm along the plane of a strap. Follow the bent elbow
 * across the chest, easing out as the cuff leaves the jacket. */
export function onJacket(bones: Bones, fingers: Float32Array, right: number, left: number) {
  if (Math.max(left, right) <= 0.001) return;
  const chest = bones.chest;
  function rest(hand: Frame, fore: Frame, side: 1 | -1, weight: number) {
    const t = smooth(0.1, 0.97, weight);
    if (!t) return hand;
    const across = dot(sub(hand.o, chest.o), chest.x);
    const outward = unit(add(chest.y, mul(chest.x, across * 2.1)));
    const slide = dot(fore.y, outward);
    const alongCloth = sub(fore.y, mul(outward, slide));
    const curl = smooth(0.23, 0.61, len(alongCloth));
    if (!curl) return hand;
    const aim = unit(add(alongCloth, mul(outward, 0.035)));
    const palm = along(hand.o, aim, mul(cross(aim, outward), side));
    const flat = turned(palm, hand.o, 0, 0, (-side * 0.39) / rad);
    for (let i = 0; i < 4; i++) {
      const digit = (side === 1 ? 0 : 4) + i;
      fingers[digit]! += (0.245 - 0.056 * i - fingers[digit]!) * t;
    }
    return { o: hand.o, ...between(hand, flat, curl * t) };
  }
  bones.handL = rest(bones.handL, bones.foreL, -1, left);
  bones.handR = rest(bones.handR, bones.foreR, 1, right);
}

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
  thumbTravel?: number;
  reach?: number;
  handle?: readonly [number, number];
};

// Contact along the grip frame, underside and half-width in mm, taken
// at the fore-end from rifle.ts and props.ts. A full palm fits under
// the ribbed pump. The shorter receiver leaves the magazine clear.
const cradle: Record<string, readonly [number, number, number]> = {
  "held-rifle": [282, 14, 24],
  "held-sniper": [304, 12, 26],
  "held-shotgun": [279, -21, 37],
  "held-rail": [281, -16, 39],
  "held-launcher": [298, -11, 59],
  "held-smg": [174, -3, 30],
};

const grasp = [0.096, 0.041, 0.024, 0.055];
const release = [0.648, 0.526, 0.451, 0.389];
const braceGrip = [0.275, 0.227, 0.191, 0.14];
const primaryGrip = [0.505, 0.053, 0.016, 0.008];
const bowString = [0.23, 0.074, 0.134, 0.32];

/** Relax as the wrist leaves the prop. Keep the index independent
 * of the three fingers that take the weight. No change to the action
 * pose or the weapon's contact frame. */
export function gripFingers(part: string, fit: Fitting, out: Float32Array, fingers?: Float32Array) {
  const right = fit.handle?.[0] ?? fit.primary;
  const left = fit.handle?.[1] ?? fit.brace + fit.support;
  const front = part === "held-bow" ? bowString : fit.handle ? grasp : primaryGrip;
  const back = fit.handle ? grasp : braceGrip;
  for (let i = 0; i < 4; i++) {
    const rear = fingers?.[i] ?? release[i]!,
      free = fingers?.[i + 4] ?? release[i]!;
    out[i] = rear + (front[i]! - rear) * right;
    const support = fit.reach ?? back[i]!;
    out[i + 4] = free + (support - free) * left;
  }
  return out;
}

/** Match both palms to their own contact in the prop's frame. Leave the
 * combat pose, grip frame and trajectory intact. A reaching hand blends
 * out of the support, so a shield, reload or free arm can move away. */
export function supporting(
  bones: Bones,
  part: string,
  shielded = false,
  sight = 0,
  release = 0,
  stow = false,
): Fitting {
  const grip = bones.grip;
  const { x, y, z } = grip;
  const lifted = shielded ? 0 : Math.max(0, Math.min(1, sight));
  const shouldered = cradle[part] ? lifted : 0;
  const sidearm = part === "held-heavyPistol" || part === "held-pistol" || part === "held-zap";
  const wrap = (right: boolean, target: V, dir: V, out: V, ahead: V) => {
    const [arm, fore, hand] = right
      ? [bones.armR, bones.foreR, bones.handR]
      : [bones.armL, bones.foreL, bones.handL];
    const point = seat(arm, fore, hand, at(grip, target), right || sidearm ? undefined : y);
    const gap = len(sub(point, hand.o));
    // The support hand travels further during a lift. Begin its turn
    // sooner to avoid catching the prop in the final two frames.
    const hold = right
      ? Math.min(stow ? 1 - release : 1, smooth(0.211, 0.115, gap))
      : shielded
        ? 0
        : Math.min(smooth(0.337, 0.117, gap), 1 - release);
    // As they reach out, limit how much a distant grip can
    // pull the hand. Keep a full turn of the palm just before contact.
    const pull = right ? 1 : 1 - smooth(0.15, 0.228, gap) * (1 - 0.15 / Math.max(0.15, gap));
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
    // Once the stock is in the shoulder, bring the shooting elbow
    // down under the sleeve. Keep the trigger hand and barrel fixed.
    const elbow =
      right && shouldered ? mix(pole, unit(sub(mul(x, 0.56), z)), shouldered * hold * 0.76) : pole;
    const { joint, end, side } = bend(arm.o, o, first, last, elbow);
    const up = add(mul(out, Math.sin(0.39)), mul(ahead, -Math.cos(0.39)));
    const palm =
      (!right || stow) && release > 0 && hold < 1
        ? { ...between(hand, along(end, dir, up), hold), o: end }
        : along(end, mix(hand.y, dir, hold), mix(hand.z, up, hold));
    return [...elbowFrames(arm.o, joint, end, side), palm, hold] as const;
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
    const [armL, foreL, handL, l] = wrap(false, [-0.031, 0.226, 0.065], y, mul(x, -1), z);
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
  // Roll the wrist down and in around the index knuckle as the gun
  // rises. The trigger stays put even on the short pump stock.
  const tilt = part === "held-smg" ? 0.469 : part === "held-shotgun" ? 0.417 : 0.344;
  const pivot = sidearm ? 0.32 * lifted : shouldered * tilt;
  const inward = (sidearm ? 0.149 : 0.127) * lifted;
  const rake = -0.243 + pivot;
  const drop = part === "held-rail" ? 0.022 : part === "held-launcher" ? 0.014 : 0;
  const [armR, foreR, handR, r] = wrap(
    true,
    [0.029 + 0.075 * inward, -0.091 + 0.033 * inward, -0.016 - drop - 0.075 * pivot],
    add(sub(y, mul(x, inward)), mul(z, rake)),
    x,
    add(z, mul(y, -rake)),
  );
  const [distance, bottom, halfWidth] = cradle[part] ?? cradle["held-rifle"]!;
  // A low muzzle can bring the far edge outside the arm's reach.
  // Move the heel of the palm to the near edge and uncurl underneath
  // instead of letting the wrist solver stop inside the receiver.
  const { armL: shoulder, foreL: elbow, handL: wrist } = bones;
  const span = len(sub(elbow.o, shoulder.o)) + len(sub(wrist.o, elbow.o));
  const under: V = [(halfWidth - 100) * 0.001, (distance - 12) * 0.001, (bottom - 35) * 0.001];
  const over = len(sub(at(grip, under), shoulder.o)) - span;
  const close = smooth(0.012, 0.071, over) * smooth(32, 41, halfWidth);
  // Angle up from the wrist to the pads. As reach runs out, slide
  // back and a little up to meet the near edge of the housing.
  const slope = 0.282 + 0.27 * close;
  const target = mix(under, [-0.111, 0.201, Math.min(-0.033, under[2] + 0.016)], close);
  const [armL, foreL, handL, l] = sidearm
    ? wrap(
        false,
        [-0.053, -0.073, -0.042],
        add(y, add(mul(x, 0.351), mul(z, -0.209))),
        mul(x, -1),
        z,
      )
    : wrap(
        false,
        target,
        add(add(x, mul(y, slope)), mul(z, 0.19)),
        mul(z, -1),
        sub(y, mul(x, slope)),
      );
  return {
    bones: { ...bones, armR, foreR, handR, armL, foreL, handL },
    primary: r,
    brace: sidearm ? l : 0,
    support: sidearm ? 0 : l,
    ...(!sidearm && {
      reach: close,
      thumbTravel: 89 + halfWidth + target[0] * 1000 - 37 * close,
    }),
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
