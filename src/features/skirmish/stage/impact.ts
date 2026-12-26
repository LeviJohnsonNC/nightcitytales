import type { Arena, CoverPiece, Point } from "@/engine";
import { CASTER_HEIGHT } from "@/features/play/courtyard/lampShadow";
import type { Spot } from "./effects";

/** What comes off the face. A sofa can have a wooden frame under its vinyl. */
export function surfaceOf(piece: CoverPiece, art?: string) {
  if (art && ["seat", "seat-reverse", "waiting-seat", "waiting-seat-reverse"].includes(art))
    return "vinyl";
  if (art === "tv" || piece.material === "bulletproof_glass") return "glass";
  if (piece.material === "steel" || piece.material === "wood") return piece.material;
  return "masonry";
}
export type Surface = ReturnType<typeof surfaceOf>;
export const contactSound = {
  steel: "hit_metal",
  wood: "hit_wood",
  vinyl: "cloth",
  masonry: "hit_stone",
  glass: "crack",
} as const;

export function artOf(arena: Arena, piece: CoverPiece) {
  return arena.environment?.props.find((p) => p.coverId === piece.id)?.art;
}

/** The engine already chose this piece. Approach its near face from the barrel.
 * Centre the spray below its top, including on a low table or a pallet. */
export function strikePoint(
  piece: CoverPiece,
  art: string | undefined,
  from: Point,
  to: Point,
): Spot {
  const { x, y, width, height } = piece.rect;
  const high = art ? (CASTER_HEIGHT[art]?.height ?? 1.2) : 1.2;
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const enter = (origin: number, delta: number, low: number, size: number) =>
    delta === 0 ? 0 : ((delta > 0 ? low : low + size) - origin) / delta;
  const t = Math.max(
    0,
    Math.min(1, Math.max(enter(from.x, dx, x, width), enter(from.y, dy, y, height))),
  );
  return {
    x: Math.min(x + width, Math.max(x, from.x + t * dx)),
    y: Math.min(y + height, Math.max(y, from.y + t * dy)),
    z: Math.min(1.12, high * 0.77),
  };
}
