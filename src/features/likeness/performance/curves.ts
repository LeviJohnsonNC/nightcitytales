import {
  add,
  type Frame,
  along,
  cross,
  mul,
  rad,
  turned,
  type V,
} from "@/features/play/people/frames";

export const ease = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
export const hold = (time: number, start: number, end: number, edge: number) =>
  ease((time - start) / edge) * ease((end - time) / edge);

export type Curve = readonly (readonly number[])[];

// The baker bounds the error against each evaluated Blender frame. Clamp
// outside a take, interpolate between samples and never depend on a prior draw.
export function sample(track: Curve, at: number) {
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

export function vector(track: Curve, time: number): V {
  const a = sample(track, time);
  return [a[0]!, a[1]!, a[2]!];
}

// Undo the 0.39 radian bind twist of the actual metacarpals, leaving
// the positive face of each hand behind its knuckles.
export function palm(origin: V, axis: V, back: V, side: 1 | -1) {
  return turned(
    along(origin, axis, mul(cross(axis, back), side)),
    origin,
    0,
    0,
    (-side * 0.39) / rad,
  );
}

/** Tip of the bare index, in metres. Same three hinge centres, bind twist
 * and lateral spread as the hand mesh and models/digits vertex shader. */
export function indexTip(hand: Frame, open: number, side: 1 | -1 = 1) {
  const back = add(mul(hand.x, -side * Math.cos(0.39)), mul(hand.z, Math.sin(0.39)));
  const thumb = mul(cross(back, hand.y), side);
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
