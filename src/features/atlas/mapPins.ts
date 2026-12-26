import { LANDMARKS } from "@/engine/geography";
import { type Entry } from "./directory";
import { atAddress, modelPoint, type Point, type View, type Frame } from "./scene/camera";
import { showpiece } from "./scene/landmarks";
import type { RouteTrace } from "./itinerary";

export type Pin = {
  key: string;
  label: string;
  point: Point;
  kind:
    "you" | "stop" | "venue" | "district" | "signal" | "clinic" | "landmark" | "crossing" | "club";
  number?: number;
  known?: boolean;
  hint?: string | undefined;
};
export type Plotted = Pin & { x: number; y: number; text: boolean; dx: number; dy: number };

/** Order is priority. Leave canonical anchors in place and move a colliding
 * label, or omit it if the same address is available in the directory. */
export function plot(pins: Pin[], view: View, frame: Frame, labels: boolean) {
  const { width, height } = frame;
  const small = width < 640 || height < 420;
  const result: Plotted[] = [];
  const cells: { left: number; top: number; right: number; bottom: number }[] = [];
  const minY = small ? 48 : 59,
    maxY = height - (small ? 54 : 65);
  for (const pin of pins) {
    const { x, y, depth } = view.project(pin.point);
    if (depth <= 0 || x < 4 || x > width - 4 || y < 5 || y > height - 4) continue;
    const essential = pin.kind === "you" || pin.kind === "stop";
    if (!essential && (y < minY || y > maxY || x > width - (small ? 46 : 65))) continue;
    if (!labels && !essential && pin.kind !== "crossing" && pin.kind !== "signal") continue;
    const textWidth = Math.min(156, 16 + pin.label.length * 6.8);
    const size = essential ? 19 : pin.kind === "venue" ? 10 : 15;
    const choices = essential ? [0, 34, -34, 68, -68, 102, -102] : [0];
    for (const dy of choices) {
      const dx = essential ? Math.min(width - 23, Math.max(23, x)) - x : 0;
      const xx = x + dx,
        yy = y + dy;
      const text =
        labels && xx > textWidth * 0.5 && xx < width - textWidth * 0.5 - 25 && yy - 34 > minY;
      const half = text ? Math.max(size, textWidth * 0.5) : size;
      const box = {
        left: xx - half - 3,
        top: yy - (text ? 39 : size),
        right: xx + half + 3,
        bottom: yy + size,
      };
      if ((yy < 10 || yy > height - 12) && dy) continue;
      if (
        cells.some(
          (c) =>
            box.left < c.right && box.right > c.left && box.top < c.bottom && box.bottom > c.top,
        )
      ) {
        if (!essential || dy !== choices.at(-1)) continue;
      }
      cells.push(box);
      result.push({ ...pin, x: xx, y: yy, dx, dy, text });
      break;
    }
  }
  return result;
}

const scenery: Pin[] = LANDMARKS.map((l) => ({
  key: l.key,
  label: l.name,
  kind: "landmark",
  point: modelPoint(l.map),
}));

export function isCloseup(selected: Entry | undefined, view: View, frame: Frame) {
  if (frame.flat || !selected || selected.isDistrict) return false;
  const model = showpiece(selected.key) ?? selected.point;
  return view.dist < 3.24 && Math.hypot(model.x - view.center[0], model.z - view.center[2]) < 0.26;
}

export function mapPins(
  entries: Map<string, Entry>,
  from: string,
  stops: string[],
  trace: RouteTrace,
  selected: Entry | undefined,
  visible: Set<string> | null,
  view: View,
  frame: Frame,
) {
  const pins: Pin[] = [];
  const nearby = view.dist < (frame.flat ? 10.2 : 7.9);
  const closeup = isCloseup(selected, view, frame);
  const origin = atAddress(from);
  if (origin) pins.push({ key: from, label: "You", kind: "you", point: origin });
  stops.forEach((key, i) => {
    const stop = entries.get(key);
    if (stop) pins.push({ key, label: stop.name, point: stop.point, kind: "stop", number: i + 1 });
  });
  if (closeup) {
    // The canonical point is on the ground and can project across a facade.
    // Keep the building itself free of floating text in the close view.
    const target = view.project(selected!.point);
    return pins.filter((p) => {
      if (p.key === selected?.key) return false;
      const position = view.project(p.point);
      return (
        Math.abs(position.x - target.x) > 165 ||
        position.y < target.y - 168 ||
        position.y > target.y + 98
      );
    });
  }
  trace.spans.forEach(({ name, point }, i) =>
    pins.push({ key: "crossing-" + i, label: name, point, kind: "crossing" }),
  );
  const districts: Pin[] = [],
    venues: Pin[] = [],
    specials: Pin[] = [];
  for (const entry of entries.values()) {
    const { key, name, point, isDistrict, known, signal, clinic } = entry;
    if (visible && !visible.has(key) && selected?.key !== key) continue;
    if (key === from || stops.includes(key)) continue;
    const base = { key, label: name, point, known };
    if (clinic) {
      pins.push({ ...base, kind: "clinic", label: "Stackside Clinic", hint: name });
    } else if (signal && !isDistrict) {
      pins.push({ ...base, kind: "signal", label: signal.label, hint: name });
    } else if (selected?.key === key) {
      pins.push({ ...base, kind: isDistrict ? "district" : "venue" });
    } else if (isDistrict) {
      districts.push({ ...base, kind: "district" });
    } else if (showpiece(key)) {
      specials.push({ ...base, kind: "club" });
    } else if (nearby || visible) {
      venues.push({ ...base, kind: "venue" });
    }
  }
  // Names in the centre of the view win ties as the player pans.
  const weight = (p: Pin) => Math.hypot(p.point.x - view.center[0], p.point.z - view.center[2]);
  const near = (a: Pin, b: Pin) => weight(a) - weight(b);
  const main = nearby || visible ? [...venues.sort(near), ...districts] : districts.sort(near);
  return [...pins, ...specials, ...main, ...(visible ? [] : scenery)];
}

/** Clip in map space before dividing by depth. Connecting a point behind the
 * camera directly to the next would draw a phantom leg across the harbour. */
export function routePath(points: Point[], view: View) {
  const path = points.map((p) => view.project(p));
  const near = 0.05;
  function end(i: number, j: number) {
    let p = path[i]!;
    if (p.depth < near) {
      const a = points[i]!,
        b = points[j]!,
        u = (near - p.depth) / (path[j]!.depth - p.depth);
      p = view.project({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
    }
    return Math.round(p.x) + "," + Math.round(p.y);
  }
  let line = "";
  for (let i = 1; i < path.length; i++) {
    if (path[i - 1]!.depth < near && path[i]!.depth < near) continue;
    line += "M" + end(i - 1, i) + " L" + end(i, i - 1);
  }
  return line;
}
