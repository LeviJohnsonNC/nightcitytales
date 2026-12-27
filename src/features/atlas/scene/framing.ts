import { DISTRICTS } from "@/engine/geography";
import {
  atAddress,
  fitPoints,
  GROUND,
  shotDistance,
  type Point,
  type Frame,
  type Camera,
} from "./camera";
import { showpiece } from "./landmarks";

export type Focus =
  | { kind: "skyline" | "city" | "here" }
  | { kind: "place"; key: string }
  | { kind: "route" | "matches"; points: Point[] }
  | { kind: "district"; key: string };

const core = { x: 0.24, z: -2.34 };
export const SKYLINE = { ...core, y: GROUND, el: 32, az: -20, dist: 9.55 };

function neighbourhood(points: Point[], frame: Frame) {
  return fitPoints(points, frame, { ...SKYLINE, az: -11, el: 53 }, 3.3);
}

export function frameTarget(focus: Focus, frame: Frame, from: string): Camera {
  const camera = compose(focus, frame, from);
  return frame.flat ? { ...camera, dist: shotDistance(frame, camera.dist) } : camera;
}

function compose(focus: Focus, frame: Frame, from: string): Camera {
  const here = atAddress(from) ?? core;
  switch (focus.kind) {
    case "skyline": {
      // Open over the skyline, keeping the current pin in shot even when
      // the campaign is out by the military base or south in Pacifica.
      const pan = { x: core.x + (here.x - core.x) * 0.4, z: core.z + (here.z - core.z) * 0.47 };
      const other = { x: 2 * pan.x - here.x, z: 2 * pan.z - here.z };
      return fitPoints([here, other], frame, SKYLINE, frame.flat ? 19 : SKYLINE.dist);
    }
    case "city":
      return fitPoints(
        DISTRICTS.flatMap((d) => [d, ...d.locations]).map((p) => atAddress(p.key)!),
        frame,
        { ...SKYLINE, az: 0, el: 56 },
      );
    case "matches":
      return fitPoints(focus.points, frame, { ...SKYLINE, az: 0, el: 58 }, 4.6);
    case "route":
      return fitPoints(focus.points, frame, { ...SKYLINE, az: -12, el: 51 }, 3.45);
    case "here":
      return { ...SKYLINE, ...here, el: 54, dist: 4.8 };
    case "district": {
      const district = DISTRICTS.find((d) => d.key === focus.key);
      return district
        ? neighbourhood(
            [district, ...district.locations].map((p) => atAddress(p.key)!),
            frame,
          )
        : SKYLINE;
    }
    case "place": {
      const model = showpiece(focus.key);
      if (model && !frame.flat) {
        const { x, z, center: y, az, el, dist } = model;
        return { x, z, y, az, el, dist: dist * Math.max(1, (0.77 * frame.height) / frame.width) };
      }
      const point = atAddress(focus.key) ?? here;
      return { ...SKYLINE, ...point, y: 0.39, az: 21, el: 39, dist: frame.flat ? 4.1 : 2.23 };
    }
  }
}
