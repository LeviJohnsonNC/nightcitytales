import { mapPointOf, type MapPoint } from "@/engine/geography";
import { MAP_PICTURE, placeOnMap } from "../mapWarp";

// The model was baked in units of 50 pixels of the warped neon print.
// All movement, path finding and saved positions stay in atlas space.
const PRINT_PIXELS_PER_UNIT = 50;
export const MAP_WIDTH = MAP_PICTURE.width / PRINT_PIXELS_PER_UNIT;
export const MAP_HEIGHT = MAP_PICTURE.height / PRINT_PIXELS_PER_UNIT;
export const GROUND = 0.26;
export type Point = { x: number; z: number };
export type Vec3 = [number, number, number];
export type Frame = { width: number; height: number; flat: boolean };
export type Camera = Point & { y: number; az: number; el: number; dist: number };
export type ScreenPoint = { x: number; y: number; depth: number };

export function modelPoint(point: MapPoint): Point {
  const { left, top } = placeOnMap(point.x, point.y);
  return { x: (left / 100 - 0.5) * MAP_WIDTH, z: (top / 100 - 0.5) * MAP_HEIGHT };
}

export function atAddress(key: string): Point | undefined {
  const point = mapPointOf(key);
  return point && modelPoint(point);
}

const RAD = Math.PI / 180;
const FOCAL = 1 / Math.tan(16 * RAD);
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Limit automatic shots to 3.25 CSS pixels per print pixel so neighboring
 * blocks stay legible. Manual zoom keeps its usual range. */
export function shotDistance(frame: Frame, distance: number) {
  if (!frame.flat) return distance;
  return Math.max(distance, (frame.height * 0.5 * FOCAL) / (PRINT_PIXELS_PER_UNIT * 3.25));
}

export function constrain(cam: Camera): Camera {
  return {
    ...cam,
    x: clamp(cam.x, -MAP_WIDTH / 2, MAP_WIDTH / 2),
    z: clamp(cam.z, -MAP_HEIGHT / 2, MAP_HEIGHT / 2),
    dist: clamp(cam.dist, 0.68, 160),
    el: clamp(cam.el, 18, 88),
    az: ((cam.az % 360) + 360) % 360,
  };
}

/** The exact same basis feeds the GPU, the projected HTML buttons and ray/ground picking.
 * Flat mode is a north-up orthographic view with identical coordinates and zoom. */
export function cameraView(cam: Camera, { width, height, flat }: Frame, shift = 0) {
  const principalX = width * (0.5 + shift);
  const { x, y, z, dist } = cam;
  const az = flat ? 0 : cam.az * RAD,
    el = flat ? Math.PI / 2 : cam.el * RAD;
  const ca = Math.cos(az),
    sa = Math.sin(az),
    ce = Math.cos(el),
    se = Math.sin(el);
  const right: Vec3 = [ca, 0, -sa],
    up: Vec3 = [-se * sa, ce, -se * ca],
    back: Vec3 = [ce * sa, se, ce * ca];
  const center: Vec3 = [x, y, z];
  const focal = height * 0.5 * FOCAL;
  function project(p: Point, h = GROUND): ScreenPoint {
    const a = p.x - x,
      b = flat ? 0 : h - y,
      c = p.z - z;
    const depth = flat ? dist : dist - (a * back[0] + b * back[1] + c * back[2]);
    const scale = focal / Math.max(0.01, depth);
    return {
      x: principalX + (a * ca - c * sa) * scale,
      y: height * 0.5 - (a * up[0] + b * up[1] + c * up[2]) * scale,
      depth,
    };
  }
  function ground(px: number, py: number): Point {
    const u = (px - principalX) / focal,
      v = (height * 0.5 - py) / focal;
    const d = flat ? dist : (dist * se + y - GROUND) / Math.max(0.05, se - v * ce);
    const along = (dist - d) * ce - v * d * se;
    return { x: x + along * sa + u * d * ca, z: z + along * ca - u * d * sa };
  }
  return {
    right,
    up,
    back,
    center,
    dist,
    shift,
    aspect: width / height,
    f: FOCAL,
    project,
    ground,
  };
}
export type View = ReturnType<typeof cameraView>;

/** Keep a finger or the mouse over the same address while dragging, pinching or orbiting. */
export function anchor(cam: Camera, frame: Frame, point: Point, px: number, py: number): Camera {
  const next = cameraView(cam, frame).ground(px, py);
  return constrain({ ...cam, x: cam.x + point.x - next.x, z: cam.z + point.z - next.z });
}

export function fitPoints(points: readonly Point[], frame: Frame, cam: Camera, min = 2.4): Camera {
  if (!points.length) return cam;
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
  const x = middle(points.map((p) => p.x)),
    z = middle(points.map((p) => p.z));
  const result = { ...cam, x, z, y: GROUND };
  const { right, up, back, f, aspect } = cameraView(result, frame);
  // Solve the projection for distance instead of guessing zoom by district size.
  let dist = min;
  for (const p of points) {
    const dot = (v: Vec3) => (p.x - x) * v[0] + (p.z - z) * v[2];
    const offset = frame.flat ? 0 : dot(back);
    const inset = frame.width < 520 ? 0.56 : 0.7;
    dist = Math.max(
      dist,
      offset + (Math.abs(dot(right)) * f) / (aspect * inset),
      offset + (Math.abs(dot(up)) * f) / (frame.height < 380 ? 0.5 : 0.66),
    );
  }
  return constrain({ ...result, dist });
}

/** Interpolate with a small lift for long flights and the shortest orbit around north. */
export function fly(from: Camera, to: Camera, fraction: number): Camera {
  const t = clamp(fraction, 0, 1);
  if (t === 1) return to;
  const f = t * t * (3 - 2 * t);
  const angle = ((((to.az - from.az) % 360) + 540) % 360) - 180;
  const blend = (a: number, b: number) => a + (b - a) * f;
  return {
    x: blend(from.x, to.x),
    y: blend(from.y, to.y),
    z: blend(from.z, to.z),
    az: from.az + angle * f,
    el: blend(from.el, to.el),
    dist:
      blend(from.dist, to.dist) +
      Math.sin(f * Math.PI) * Math.min(6, 0.64 * Math.hypot(to.x - from.x, to.z - from.z)),
  };
}
