import type { CoverStatus, Point, EnvironmentArt } from "@/engine";

export type PropKind = EnvironmentArt;
export type PropCondition = "intact" | "damaged" | "wrecked";

export function propCondition(status: CoverStatus): PropCondition {
  return status.destroyed ? "wrecked" : status.hp < status.hpMax ? "damaged" : "intact";
}
export function propTexture(kind: PropKind, condition: PropCondition) {
  return `prop-${kind}-${condition}`;
}
/**
 * Where the movement overlay sits in the scene's painter's order.
 *
 * Above the baked ground (−1000) and its light pools (−900), below every prop
 * and every body — which sort by their own projected y, and by −500 when a
 * prop is walkable wreckage. A lit square must never draw over a crate or a
 * person, which is the whole reason it is painted here rather than in the SVG
 * layer sitting on top of the canvas.
 */
export const GRID_DEPTH = -800;

/** Register the sprite to the same front corner and width as the clickable footprint. */
export function propPlacement(status: CoverStatus, project: (p: Point) => Point) {
  const r = status.piece.rect;
  const left = project({ x: r.x, y: r.y });
  const right = project({ x: r.x + r.width, y: r.y + r.height });
  const front = project({ x: r.x + r.width, y: r.y });
  const back = project({ x: r.x, y: r.y + r.height });
  const center = project({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  return {
    x: center.x,
    y: front.y,
    width: right.x - left.x,
    groundDepth: front.y - back.y,
    // Walkable wreckage must stay underneath every unit, even one at its far edge.
    depth: status.destroyed ? -500 : center.y,
  };
}
