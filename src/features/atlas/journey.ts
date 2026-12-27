import { getDistrict, resolvePosition } from "@/engine/geography";
import type { RoutePlan } from "@/engine/mapTravel";
import { traceRoute } from "./itinerary";
import { atAddress, cameraView, clamp, fly, GROUND, type Frame, type Point } from "./scene/camera";
import { frameTarget } from "./scene/framing";

export type Leg = RoutePlan["legs"][number];
export type Journey = NonNullable<ReturnType<typeof confirmedJourney>>;
export type Shot = ReturnType<typeof journeyShot>;
export const REVEAL_MS = 1450;

const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

/** The caller has already saved exactly this leg. The camera has no authority
 * over ETA, the remaining stops or the player's position. No invented roads. */
export function confirmedJourney(leg: Leg, started: number) {
  const { request } = leg;
  const district = getDistrict(resolvePosition(request.to)?.districtKey ?? "");
  if (!district || !request.minutes || !atAddress(request.from)) return null;
  const { points, spans } = traceRoute({ legs: [leg] });
  if (points.length < 2) return null;
  let total = 0;
  const path = points.map((point, i) => {
    if (i) total += length(points[i - 1]!, point);
    return { ...point, at: total, crossing: spans.find((span) => span.point === point)?.name };
  });
  const duration = Math.round(3600 + Math.min(2250, 285 * total));
  return { started, duration, leg, district, path, total };
}

export function along({ path, total }: Journey, fraction: number) {
  const d = clamp(fraction, 0, 1) * total;
  let i = 1;
  while (i + 1 < path.length && path[i]!.at < d) i++;
  const a = path[i - 1]!,
    b = path[i]!;
  const t = (d - a.at) / (b.at - a.at);
  return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), i };
}

/** Sample in model space by distance. Smooth the *camera* through turns
 * without letting the moving cursor cut corners at named crossings. */
export function journeyShot(journey: Journey, frame: Frame, now: number, hasArt = true) {
  const {
    started,
    duration,
    total,
    path,
    leg: { request },
  } = journey;
  const time = clamp(now - started, 0, duration);
  const arrival = duration - REVEAL_MS;
  const t = clamp((time - 280) / (arrival - 280), 0, 1);
  const progress = t * t * (3 - 2 * t);
  const point = along(journey, progress);
  const previous = along(journey, progress - 0.072),
    next = along(journey, progress + 0.072);
  const speed = Math.sin(Math.PI * t);
  const wide = Math.max(1, Math.min(1.85, (frame.height * 0.84) / frame.width));
  const near = frame.flat ? 4.8 : 2.65;
  const lift = Math.min(12, total * 0.92);
  const chase = {
    x: mix(point.x, (previous.x + next.x) / 2, speed * 0.72),
    z: mix(point.z, (previous.z + next.z) / 2, speed * 0.72),
    y: GROUND + 0.065,
    el: 35 + 24 * speed,
    az: -31 + 28 * progress,
    dist: (near + speed * lift + 1.9 * (1 - clamp(time / 840, 0, 1)) ** 2) * wide,
  };
  const target = frameTarget({ kind: "place", key: request.to }, frame, request.from);
  const reveal = clamp((time - arrival + 460) / 1400, 0, 1);
  const camera = fly(chase, { ...target, az: target.az + 7 * (reveal - 1) }, reveal);
  if (hasArt && frame.width >= frame.height * 1.25 && time > arrival) {
    // Slide the destination into the left pane of the arrival shot.
    const { right, f, aspect } = cameraView(camera, frame);
    const enter = clamp((time - arrival) / 620, 0, 1);
    const slide = (enter * enter * (3 - 2 * enter) * 0.47 * camera.dist * aspect) / f;
    camera.x += right[0] * slide;
    camera.z += right[2] * slide;
  }
  const crossing = path.find(
    (p) => p.crossing && Math.abs(p.at / total - progress) < 0.14,
  )?.crossing;
  return { time, point, camera, progress, crossing, arrived: time >= arrival };
}
