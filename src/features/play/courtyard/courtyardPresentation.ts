import { battlefieldProjection } from "../battlefieldProjection";
import type { Point, Arena } from "@/engine";
import { PERSON_CELL } from "../people/peopleSheet";
import { SCENE_PERSON_HEIGHT } from "./sceneArtMetrics";

/** Shared scenic framing: focus on playable space, with an explicit overview. */
export function battlefieldCameraPreset(arena: Arena, view: "play" | "overview" = "play") {
  if (view === "overview" && arena.environment) {
    const { project, pixelsPerMetre } = battlefieldProjection(
      arena.extent.width,
      arena.extent.height,
    );
    const bounds = [
      { rect: { x: 0, y: 0, ...arena.extent }, height: 0 },
      ...arena.environment.structures,
    ];
    const points = bounds.flatMap(({ rect: r, height }) =>
      [r.x, r.x + r.width].flatMap((x) =>
        [r.y, r.y + r.height].flatMap((y) => {
          const p = project({ x, y });
          return [p, { x: p.x, y: p.y - height * pixelsPerMetre }];
        }),
      ),
    );
    const left = Math.min(...points.map((p) => p.x)),
      right = Math.max(...points.map((p) => p.x));
    const top = Math.min(...points.map((p) => p.y)),
      bottom = Math.max(...points.map((p) => p.y));
    return {
      x: (left + right) / 2 - 550,
      y: (top + bottom) / 2 - 340,
      zoom: Math.min(1100 / (right - left + 100), 680 / (bottom - top + 100)),
    };
  }
  return {
    x: 0,
    y: 0,
    zoom: arena.environment
      ? arena.environment.interior
        ? 1.15
        : 1.35
      : view === "overview"
        ? 0.8
        : 1,
  };
}

/** Retain the authored height up close. At a distance give the figure a
 * little more screen space, capped so it stays inside its own square.
 * The sprite, occlusion, hit area and head marker share this adjustment. */
export function composedUnitMetrics(arena: Arena, screenScale = Infinity) {
  const ppm = battlefieldProjection(arena.extent.width, arena.extent.height).pixelsPerMetre;
  const natural = SCENE_PERSON_HEIGHT * ppm;
  const top = Math.min(natural * 1.65, Math.max(natural, 43 / screenScale));
  return { scale: top / PERSON_CELL.tall, top };
}

/** Match SVG's xMidYMid meet exactly, including letterboxing and camera offsets. */
export function courtyardCamera(
  width: number,
  height: number,
  camera: { x: number; y: number; zoom: number },
) {
  return {
    zoom: Math.min(width / 1100, height / 680) * camera.zoom,
    x: 550 + camera.x,
    y: 340 + camera.y,
  };
}

/** Constant speed along the saved route; interpolation never supplies a command position. */
export function routePosition(path: Point[], progress: number): Point | null {
  if (!path.length) return null;
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y));
  let remaining = lengths.reduce((sum, n) => sum + n, 0) * Math.min(1, Math.max(0, progress));
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (length > 0 && remaining <= length) {
      const a = path[i]!,
        b = path[i + 1]!;
      return {
        x: a.x + ((b.x - a.x) * remaining) / length,
        y: a.y + ((b.y - a.y) * remaining) / length,
      };
    }
    remaining -= length;
  }
  return path[path.length - 1]!;
}

/** A composition fitted to a snapshot of the participants, not a tracking camera. */
export function battlefieldActionCamera(
  arena: Arena,
  positions: readonly Point[],
  viewport: { width: number; height: number },
) {
  const fallback = battlefieldCameraPreset(arena);
  if (!arena.environment || !positions.length) return fallback;
  // The dedicated street, retrieval and holdout compositions keep their
  // established margin. Other rooms used to show virtually the same view
  // for both Play and Overview, regardless of how close the actors were.
  const outdoors = !!arena.environment.outdoors;
  const wideMargin =
    !outdoors &&
    (arena.environment.recipe === "intersection" ||
      !!arena.environment.manifest ||
      !!arena.environment.garageHoldout);
  if (!wideMargin && positions.length === 1) return fallback;
  const { width, height } = viewport;
  if (width <= 48 || height <= 0) return fallback;
  const { project, pixelsPerMetre: ppm } = battlefieldProjection(
    arena.extent.width,
    arena.extent.height,
  );
  const projected = positions
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    .map(project);
  if (!projected.length) return fallback;
  // Include nearby pavement as well as the complete standing figures. The upper
  // reserve keeps heads below the camera toolbar; the lower reserve clears hints.
  const apron = (wideMargin ? 2.5 : 1.6) * ppm;
  const left = Math.min(...projected.map((p) => p.x)) - apron;
  const right = Math.max(...projected.map((p) => p.x)) + apron;
  const top = Math.min(...projected.map((p) => p.y)) - SCENE_PERSON_HEIGHT * ppm - apron;
  const bottom = Math.max(...projected.map((p) => p.y)) + apron;
  const baseScale = Math.min(width / 1100, height / 680);
  const topInset = Math.min(!wideMargin && width > 600 ? 54 : 88, height * 0.22),
    bottomInset = Math.min(wideMargin ? 48 : 32, height * 0.13);
  const fit = Math.min(
    (width - 48) / (right - left),
    (height - topInset - bottomInset) / (bottom - top),
  );
  const limit = wideMargin
    ? arena.environment.manifest && width < 600
      ? 2.7
      : 2.15
    : outdoors
      ? // On a phone the picture is as wide as the fight, not as wide as the block.
        width < 600
        ? 3.2
        : 2.2
      : 1.96;
  const zoom = Math.min(limit, fit / baseScale);
  if (!wideMargin) {
    // If the group is in one corner, spend spare space on the rest of the
    // building. Keep the centre as close as possible to the map's centre
    // within the range that still fits every foot, head and objective.
    const scale = baseScale * zoom;
    const nearestZero = (lo: number, hi: number) => Math.max(lo, Math.min(hi, 0));
    if (outdoors) {
      // Outside, what is worth looking at stands behind the fight and what is in front of
      // it is the building cut down to see past: people go low in the picture.
      const middle = (left + right) / 2 - 550,
        give = (width * 0.1) / scale;
      const highest = bottom - (height / 2 - bottomInset) / scale - 340,
        centred = (top + bottom) / 2 - 340 - (topInset - bottomInset) / (2 * scale);
      return {
        x: nearestZero(middle - give, middle + give),
        y: centred + (Math.min(centred, highest) - centred) * 0.7,
        zoom,
      };
    }
    return {
      x: nearestZero(right - (width / 2 - 24) / scale - 550, left + (width / 2 - 24) / scale - 550),
      y: nearestZero(
        bottom - (height / 2 - bottomInset) / scale - 340,
        top + (height / 2 - topInset) / scale - 340,
      ),
      zoom,
    };
  }
  return {
    x: (left + right) / 2 - 550,
    y: (top + bottom) / 2 - 340 - (topInset - bottomInset) / (2 * baseScale * zoom),
    zoom,
  };
}

/** Frame the player's part of the floor once. Near a corner, keep more of
 * the playable side of the room on screen. Panning afterwards is manual. */
export function playerCamera(
  arena: Arena,
  position: Point,
  viewport: { width: number; height: number },
) {
  const p = battlefieldProjection(arena.extent.width, arena.extent.height).project(position);
  const zoom = 2.5;
  const scale = Math.min(viewport.width / 1100, viewport.height / 680) * zoom;
  const offset = (v: number, size: number) =>
    Math.sign(v) * Math.max(0, Math.abs(v) - (size * 0.21) / scale);
  return { x: offset(p.x - 550, viewport.width), y: offset(p.y - 340 - 14, viewport.height), zoom };
}

/** The HTML controls and SVG stay in CSS pixels. Only the scenery gets a
 * denser backing store. Never allocate an unbounded phone/retina surface. */
export function scenicPixelRatio(width: number, height: number, dpr: number) {
  const limit = Math.sqrt(2_100_000 / (width * height));
  return Math.max(1, Math.min(2, Math.max(1, dpr), limit));
}
