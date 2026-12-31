import { along, cross, mul, rad, turned, type V } from "@/features/play/people/frames";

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
