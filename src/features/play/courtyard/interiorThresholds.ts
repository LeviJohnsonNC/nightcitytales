import type { Arena, Rect } from "@/engine";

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
    return { id: door.id, role, posts, mat, horizontal };
  });
}

/** Light the exterior landing from the centre of the saved header. Two
 * rectangular clips (landing and room) keep spill off its solid jambs. */
export function thresholdLights(arena: Arena) {
  const env = arena.environment;
  return (env?.interior?.connections ?? []).flatMap((connection) => {
    if (!env || connection.to !== "outside") return [];
    const zone = env.zones.find((z) => z.id === connection.zoneId)!;
    const room = env.zones.find((z) => z.id === connection.from)!;
    const r = zone.rect;
    const color =
      room.kind === "reception"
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
      intensity: 0.51,
      color,
      radius: 3.8,
    }));
  });
}
