import { rectsOverlap, type Arena, type Rect } from "@/engine";
import type { PoolLight } from "./nightLighting";
import { lampStrength, lightOf, mix, type PlaceLook } from "./placeLook";

/** Presentation derives from saved connections; no new doors or movement rules. */
export function interiorThresholds(arena: Arena) {
  const env = arena.environment;
  return (env?.interior?.connections ?? []).map((connection) => {
    const door = env!.zones.find((z) => z.id === connection.zoneId)!;
    const room = env!.zones.find((z) => z.id === connection.from)!;
    const horizontal =
      room.rect.x + room.rect.width === door.rect.x ||
      door.rect.x + door.rect.width === room.rect.x;
    const other = env!.zones.find((z) => z.id === connection.to);
    const role =
      (room.kind === "corridor" && other?.kind === "corridor") ||
      (connection.to !== "outside" && Math.max(door.rect.width, door.rect.height) >= 6)
        ? "passage"
        : connection.to !== "outside"
          ? "room"
          : room.kind === "reception"
            ? "primary"
            : "service";
    const r = door.rect;
    // Wall solids stop 0.75m outside the opening tile. Seat trim against
    // those cut ends rather than leaving isolated poles inside the gap.
    const posts = horizontal
      ? [
          { x: r.x + r.width / 2, y: r.y - 0.75 },
          { x: r.x + r.width / 2, y: r.y + r.height + 0.75 },
        ]
      : [
          { x: r.x - 0.75, y: r.y + r.height / 2 },
          { x: r.x + r.width + 0.75, y: r.y + r.height / 2 },
        ];
    const mat: Rect = {
      x: r.x + 0.15,
      y: r.y + 0.15,
      width: r.width - 0.3,
      height: r.height - 0.3,
    };
    return {
      id: door.id,
      role,
      posts,
      mat,
      horizontal,
      opening: r,
      rooms: [room.rect, other?.rect],
    };
  });
}

/** Keep one source, including for shadow repaints. A wide opening may
 * receive either adjoining room's light up to the far edge of its sill.
 * Skip the entire sill if a saved partition or shutter occupies any of it. */
export function lightPassages<T extends PoolLight>(arena: Arena, fixtures: T[]): T[] {
  const gaps = interiorThresholds(arena).filter(
    (t) =>
      t.role === "passage" &&
      !arena.environment!.structures.some((s) => s.blocksShots && rectsOverlap(s.rect, t.opening)),
  );
  if (!gaps.length) return fixtures;
  return fixtures.map((light) => {
    // Both lists use the saved zone rectangles, by reference.
    const passages = gaps
      .filter((t) => light.bounds && t.rooms.includes(light.bounds))
      .map((t) => t.opening);
    return passages.length ? { ...light, passages } : light;
  });
}

/** Light the exterior landing from the centre of the saved header. Two
 * rectangular clips (landing and room) keep spill off its solid jambs. */
export function thresholdLights(arena: Arena, look?: PlaceLook) {
  const env = arena.environment;
  return (env?.interior?.connections ?? []).flatMap((connection) => {
    if (!env || connection.to !== "outside") return [];
    const zone = env.zones.find((z) => z.id === connection.zoneId)!;
    const room = env.zones.find((z) => z.id === connection.from)!;
    const r = zone.rect;
    const color = look
      ? lightOf(room.kind === "reception" ? look.door : mix(look.door, look.light, 0.5))
      : room.kind === "reception"
        ? ([0.14, 0.76, 1] as const)
        : env.recipe === "nightclub"
          ? ([1, 0.12, 0.56] as const)
          : ([1, 0.24, 0.09] as const);
    const sourceZ = room.kind === "reception" ? 2.6 : 2.2;
    return [r, room.rect].map((bounds) => ({
      id: zone.id,
      kind: "pool" as const,
      bounds,
      sourceZ,
      centre: { x: r.x + r.width / 2, y: r.y + r.height / 2 },
      intensity: look ? 0.51 * lampStrength(look) : 0.51,
      color,
      radius: 3.8,
    }));
  });
}
