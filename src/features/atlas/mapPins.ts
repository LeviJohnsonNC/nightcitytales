import { LANDMARKS } from "@/engine/geography";
import { type Entry } from "./directory";
import type { ActiveLayers, LayerNote, Layer } from "./mapLayers";
import { atAddress, modelPoint, type Point, type View, type Frame } from "./scene/camera";
import { showpiece } from "./scene/landmarks";
import type { RouteTrace } from "./itinerary";

export type Pin = {
  key: string;
  label: string;
  point: Point;
  kind:
    | "you"
    | "stop"
    | "venue"
    | "district"
    | "signal"
    | "clinic"
    | "landmark"
    | "crossing"
    | "club"
    | "layer";
  note?: LayerNote;
  also?: Layer;
  number?: number;
  known?: boolean;
  minutes?: number | undefined;
  hint?: string | undefined;
};
export type Plotted = Pin & { x: number; y: number; text: boolean; dx: number; dy: number };

/** Order is priority. Leave canonical anchors in place and move a colliding
 * label, or omit it if the same address is available in the directory. */
export function plot(pins: Pin[], view: View, frame: Frame, labels: boolean) {
  const { width, height } = frame;
  const small = width < 640 || height < 420;
  // Match the right-hand docks in mapScene.css. The camera buttons
  // share a single horizontal strip on very short screens.
  const narrow = width < 540 || height < 460;
  const toolsLeft = width - (height < 205 ? 129 : narrow ? 47 : 60);
  const toolsHeight = height < 205 ? 19 : narrow ? 58 : 67;
  // On a phone, keep distinct, tappable glyphs where six wide time labels
  // would obscure most of the city. The directory retains every title.
  const compact = small && pins.filter((p) => p.note).length > 4;
  const result: Plotted[] = [];
  const cells: { left: number; top: number; right: number; bottom: number }[] = [];
  const minY = small ? 48 : 59,
    maxY = height - (small ? 54 : 65);
  for (const pin of pins) {
    const { x, y, depth } = view.project(pin.point);
    if (depth <= 0 || x < 4 || x > width - 4 || y < 5 || y > height - 4) continue;
    const essential = pin.kind === "you" || pin.kind === "stop";
    if (!essential && (y < minY || y > maxY || x > width - (small ? 46 : 65))) continue;
    if (!labels && !essential && !pin.note && pin.kind !== "crossing" && pin.kind !== "signal")
      continue;
    const icon = compact && !!pin.note && pin.note.layer !== "jobs";
    const timed = pin.minutes !== undefined;
    const textWidth = Math.min(156, 16 + pin.label.length * 6.8 + (timed ? 33 : 0));
    const size = essential ? 19 : pin.kind === "venue" ? 10 : 15;
    const choices = essential
      ? [0, 40, -40, 80, -80, 120, -120]
      : icon
        ? [0, 40, -40]
        : timed
          ? [0, 62, -62]
          : [0];
    // A nearby marker can take the label's entire width. Before dropping
    // a lead, try a small icon to either side with a leader to the address.
    const shifts =
      pin.note && pin.note.layer !== "business" && pin.note.layer !== "security"
        ? [-44, 44, -88, 88]
        : [];
    for (let attempt = 0; attempt < choices.length + shifts.length; attempt++) {
      const dy = choices[attempt] ?? 0;
      const shift = shifts[attempt - choices.length] ?? 0;
      const symbol = icon || shift !== 0;
      const inset = timed && labels && !symbol ? Math.min(width / 2 - 18, 3 + textWidth / 2) : 23;
      const proposed =
        shift ||
        (essential || timed
          ? Math.min(width - inset - (timed ? 28 : 0), Math.max(inset, x)) - x
          : 0);
      if (shift && (x + shift < 18 || x + shift > width - 66)) continue;
      const yy = y + dy;
      const nearTools = Math.abs(yy - height / 2) < toolsHeight + Math.max(16, size);
      const xx = nearTools
        ? Math.min(x + proposed, toolsLeft - Math.max(16, size) - 3)
        : x + proposed;
      const dx = xx - x;
      const text =
        labels &&
        !symbol &&
        xx > textWidth * 0.5 &&
        xx < width - textWidth * 0.5 - 25 &&
        (Math.abs(yy - height / 2) > toolsHeight + 40 || xx + textWidth * 0.5 < toolsLeft) &&
        yy - 34 > minY;
      const half = text ? Math.max(size, textWidth * 0.5) : size;
      const box = {
        left: xx - half - 3,
        top: yy - (text ? 39 : size),
        right: xx + half + 3,
        bottom: yy + size,
      };
      if ((yy < 10 || yy > height - 12) && dy) continue;
      if (dy && timed && (yy < minY || yy > maxY)) continue;
      if (symbol && (yy < minY + 12 || yy > maxY - 10)) continue;
      if (
        small &&
        height >= 205 &&
        dy !== choices.at(-1) &&
        essential &&
        (yy < minY + 16 || yy > maxY - 14)
      )
        continue;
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
  visible: Map<string, number | null> | null,
  view: View,
  frame: Frame,
  overlay: ActiveLayers | null = null,
) {
  const pins: Pin[] = [];
  const nearby = view.dist < (frame.flat ? 10.2 : 7.9);
  const closeup = isCloseup(selected, view, frame);
  const origin = atAddress(from);
  if (origin) pins.push({ key: from, label: "You", kind: "you", point: origin });
  stops.forEach((key, i) => {
    // Keep the candidate's timed search pin. Later stops still carry
    // the numbers they would have if the player accepted this route.
    if (key === trace.suggestion) return;
    const stop = entries.get(key);
    if (stop) pins.push({ key, label: stop.name, point: stop.point, kind: "stop", number: i + 1 });
  });
  // Annotate a stop already on the route instead of placing a second pin.
  if (overlay && !selected) {
    for (const pin of pins) {
      const note = visible?.has(pin.key) && overlay.notes.get(pin.key)?.[0];
      if (note) {
        pin.also = note.layer;
        pin.hint = note.title;
      }
    }
  }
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
  // Filtered pins follow the directory. Faster trips get first choice of
  // label space. Never displace the player, the route or earned signals.
  const results: Pin[] = [];
  const reports: Pin[] = [];
  const districts: Pin[] = [],
    venues: Pin[] = [],
    specials: Pin[] = [];
  const candidates =
    visible && !selected
      ? Array.from(visible.keys(), (key) => entries.get(key)!)
      : entries.values();
  for (const entry of candidates) {
    const { key, name, point, isDistrict, known, signal, clinic } = entry;
    if (visible && !visible.has(key) && selected?.key !== key) continue;
    if (key === from || (key !== trace.suggestion && stops.includes(key))) continue;
    const minutes = selected ? undefined : (visible?.get(key) ?? undefined);
    const base = { key, label: name, point, known, minutes };
    const notes = overlay?.notes.get(key);
    // A citywide business search should never bury the one objective or a
    // report in a crowd of shop icons. The list itself stays in time order.
    const note =
      notes?.find((n) => n.layer === "jobs") ??
      notes?.find(
        (n) => n.layer === "street" || n.layer === "contacts" || n.layer === "personal",
      ) ??
      notes?.[0];
    if (note) {
      const titled = note.layer === "contacts" || note.layer === "street";
      const hint = [
        titled ? name : note.title,
        note.detail,
        ...(notes?.filter((n) => n !== note).map((n) => n.title) ?? []),
      ]
        .filter(Boolean)
        .join(" · ");
      const pin: Pin = { ...base, kind: "layer", note, label: titled ? note.title : name, hint };
      const extra = notes?.find((n) => n.layer !== note.layer);
      if (extra) pin.also = extra.layer;
      if (note.layer === "jobs") pins.push(pin);
      else if (signal && !isDistrict && notes?.some((n) => n.title === signal.label))
        reports.push(pin);
      else if (note.layer === "contacts" || note.layer === "personal") specials.push(pin);
      else results.push(pin);
    } else if (overlay && !selected) {
      continue;
    } else if (clinic) {
      pins.push({ ...base, kind: "clinic", label: "Stackside Clinic", hint: name });
    } else if (signal && !isDistrict) {
      pins.push({ ...base, kind: "signal", label: signal.label, hint: name });
    } else if (selected?.key === key) {
      pins.push({ ...base, kind: isDistrict ? "district" : "venue" });
    } else if (visible && !selected) {
      results.push({ ...base, kind: isDistrict ? "district" : showpiece(key) ? "club" : "venue" });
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
  const ordered = overlay ? [...specials, ...results] : [...results, ...specials];
  return [...pins, ...reports, ...ordered, ...main, ...(visible ? [] : scenery)];
}

/** Clip in map space before dividing by depth. Connecting a point behind the
 * camera directly to the next would draw a phantom leg across the harbour. */
export function routePath(points: Point[], view: View, elevation?: number) {
  const path = points.map((p) => view.project(p, elevation));
  const near = 0.05;
  function end(i: number, j: number) {
    let p = path[i]!;
    if (p.depth < near) {
      const a = points[i]!,
        b = points[j]!,
        u = (near - p.depth) / (path[j]!.depth - p.depth);
      p = view.project({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }, elevation);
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
