import { DISTRICTS } from "@/engine/geography";
import { atAddress, cameraView, fitPoints, type Frame } from "./camera";

const sites = DISTRICTS.flatMap((d) => [d, ...d.locations]).map((place) => atAddress(place.key)!);

/** Keep a constant camera radius as the city turns. For an address at
 * distance r, its horizontal displacement and depth trace a circle.
 * The worst-case weighted sum over all bearings is r * hypot(weights).
 * Vertically, tilt and depth both peak on the near side. */
export function projectionPose(frame: Frame) {
  const el = frame.flat ? 90 : frame.width > frame.height * 1.25 ? 34 : 43;
  const base = fitPoints(sites, frame, { x: 0, y: 0, z: 0, el, az: 0, dist: 1 });
  const { f, aspect, back, up } = cameraView(base, frame);
  const across = f / (aspect * 0.78);
  const vertical = f / 0.78;
  let dist = 0;
  for (const p of sites) {
    const x = p.x - base.x,
      z = p.z - base.z;
    const radius = Math.hypot(x, z);
    dist = Math.max(
      dist,
      ...(frame.flat
        ? [Math.abs(x) * across, Math.abs(z) * vertical]
        : [radius * Math.hypot(back[2], across), radius * (back[2] + Math.abs(up[2]) * vertical)]),
    );
  }
  return { ...base, dist };
}
export function projectionOrbit(frame: Frame) {
  const pose = projectionPose(frame);
  return (az: number) => cameraView({ ...pose, az }, frame);
}
