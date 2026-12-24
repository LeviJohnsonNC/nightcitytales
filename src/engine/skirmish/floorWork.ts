import type { SceneEnvironment, SceneZone } from "../sceneEnvironment";
import type { DrawnMap, Thing } from "./floorPlan";

/** Somewhere to stand in each part of a room, as every saved room must say. */
export const floorWork = (
  { map }: DrawnMap,
  things: Readonly<Record<string, Thing>>,
  zones: readonly SceneZone[],
): NonNullable<SceneEnvironment["interior"]>["access"] =>
  zones
    .filter((z) => z.kind !== "doorway")
    .flatMap(({ id, rect: r }) => {
      const free = map
        .flatMap((line, row) =>
          [...line].map((mark, col) => ({ mark, x: col * 2 + 1, y: row * 2 + 1 })),
        )
        .find(
          ({ mark, x, y }) =>
            mark !== "#" &&
            !(mark in things) &&
            x > r.x &&
            x < r.x + r.width &&
            y > r.y &&
            y < r.y + r.height,
        )!;
      return [{ id: `${id}_floor`, zoneId: id, position: { x: free.x, y: free.y }, label: id }];
    });
