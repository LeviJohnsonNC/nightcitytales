/** Where somebody can walk away from open ground: wherever it carries on past the edge of the
 * map, or down the stairs off a roof. The harbor and the drop are edges too, and neither is a
 * way out. Null for everywhere that is not open ground. */
import type { Arena, Point } from "./battlefield";
import { rectInside, type SceneEnvironment } from "./sceneEnvironment";

export function openWaysOut(arena: Arena): { label: string; at: (p: Point) => boolean } | null {
  const env = arena.environment;
  const ground = env?.outdoors?.ground;
  if (!env || !ground || ground === "alley" || ground === "street") return null;
  const { width, height } = arena.extent;
  const stairs = ground === "rooftop" ? env.entrances?.[0] : undefined;
  if (stairs) {
    const { x, y } = stairs.position;
    return {
      label: stairs.label,
      at: (p) => Math.abs(p.x - x) <= 1 && Math.abs(p.y - y) <= 1,
    };
  }
  return {
    label: "Nearest way out",
    at: ({ x, y }) =>
      (x <= 1 && carriesOn(env, { x: -1, y })) ||
      (y <= 1 && carriesOn(env, { x, y: -1 })) ||
      (x >= width - 1 && carriesOn(env, { x: width + 1, y })) ||
      (y >= height - 1 && carriesOn(env, { x, y: height + 1 })),
  };
}

const carriesOn = ({ zones, structures }: SceneEnvironment, { x, y }: Point) => {
  const spot = { x, y, width: 0, height: 0 };
  return (
    zones.some((z) => rectInside(spot, z.rect)) &&
    !structures.some((s) => s.blocksMovement && rectInside(spot, s.rect))
  );
};
