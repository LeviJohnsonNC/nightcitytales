/**
 * Where everybody is standing, in metres.
 *
 * This exists because of one line that used to be in the GM's system prompt:
 * "Always state a distance — the engine reads the printed Range DV table with
 * it." Range IS the DV. A model that wrote 8m made the shot DV 15; the same
 * shot at 30m is DV 30. Every die was honest, every table was the printed one,
 * and the difficulty of the fight was chosen by the narrator in the moment,
 * invisibly. This module takes that away: distance is MEASURED between two
 * positions the engine placed and the engine moves.
 *
 * Positions are metres, and RANGE is measured in continuous metres on purpose:
 * RED's bands are 6/12/25/50/100/200/400/800, and a tile size would quantise
 * them. MOVEMENT is the other half, and the book does grid it — a Move Action
 * covers MOVE squares of 2 m each (pg. 168) — so ./grid.ts lays that lattice
 * over these same metres. Bodies stand on square centres; the distance between
 * two of them is still measured, not counted.
 *
 * Pure: no React, no backend, no randomness that is not handed in.
 */
import type { SceneEnvironment } from "./sceneEnvironment";

export type Point = { x: number; y: number };

/** An axis-aligned box on the ground, in metres. */
export type Rect = { x: number; y: number; width: number; height: number };

/**
 * One thing worth standing behind.
 *
 * Authored per arena, exactly as the arena itself is: the id is stable and the
 * geometry lives here, so a fight in progress reads its cover out of this file
 * rather than out of a row somebody could have written a different shape into.
 * Only the DAMAGE a piece has taken is persisted — see engine/cover.ts.
 */
export type CoverPiece = {
  /** Stable within its arena; what persisted damage is keyed by. */
  id: string;
  label: string;
  /** A material key from data/rules/cover.json. */
  material: string;
  /** Which column of the printed HP table this reads (CP:R pg. 182). */
  thickness: "thick" | "thin";
  /**
   * Its footprint, in metres.
   *
   * pg. 182 makes a 2 m by 2 m section the unit that "can be attacked just
   * like you can", so every authored piece is one such section and a longer
   * object is authored as several adjacent ones. COVER_SECTION_METRES is the
   * cap, and a test holds every arena to it.
   */
  rect: Rect;
  /** Intact footprint blocks walking unless explicitly authored as passable. */
  blocksMovement?: boolean;
  /** Frozen HP for a validated encounter snapshot; authored arenas read the catalog. */
  maxHp?: number;
};

/**
 * The size of one attackable section of cover (CP:R pg. 182).
 *
 * Authoring pieces at this size is what makes "one piece is one section" true
 * by construction, so nothing downstream has to subdivide a wall to work out
 * which part of it somebody just shot.
 */
export const COVER_SECTION_METRES = 2;

/** Straight-line metres between two positions. */
export function metresBetween(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * The distance a Range DV is read at.
 *
 * Rounded to whole metres because the printed table is a step function on whole
 * metres: 6.0001m is band 1 and 6m is band 0, and nobody at a table has ever
 * measured a firefight to the centimetre.
 */
export function rangeMetres(a: Point, b: Point): number {
  return Math.round(metresBetween(a, b));
}

// ---------------------------------------------------------------------------
// Arenas — the closed list of places a fight happens.
// ---------------------------------------------------------------------------

/**
 * A place, with somewhere for the character to start and slots for whoever is
 * shooting at them.
 *
 * Hand-authored rather than generated, and deliberately varied in scale: a
 * shotgun in a club and a rifle on a rooftop should be different problems, and
 * they only are if the opening distances differ by more than flavour text.
 * #09 generates these from the mission seed; the shape does not change.
 */
export type Arena = {
  key: string;
  label: string;
  /** The ground, in metres. Positions are clamped to it. */
  extent: { width: number; height: number };
  /** Where the character comes in. */
  playerStart: Point;
  /** Where hostiles stand, in order. Cycled when there are more of them. */
  hostileSlots: Point[];
  /**
   * What is standing on the ground. Absent means open sightlines everywhere.
   *
   * Hostile slots are placed to USE this: an arena with cover puts its
   * attackers near it, so enemies benefit from cover without anybody writing
   * cover-seeking AI. Choosing WHERE to go is a later feature.
   */
  cover?: CoverPiece[];
  /** Frozen composition; static structures are independent of destructible cover. */
  environment?: SceneEnvironment;
};

/** The arena used when nothing named one. Neutral ground at ordinary ranges. */
export const DEFAULT_ARENA_KEY = "open_ground";

// ---------------------------------------------------------------------------
// Line of sight.
// ---------------------------------------------------------------------------

/** Whether a point is inside (or on the edge of) a box. */
export function rectContains(rect: Rect, p: Point): boolean {
  return (
    p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height
  );
}

/**
 * Whether the straight line between two points crosses a box.
 *
 * The slab test: clip the segment against each pair of parallel edges and see
 * whether any of it survives. Continuous, like everything else here — a shot
 * grazing the corner of a crate is decided by the geometry rather than by which
 * grid square somebody rounded to.
 */
export function segmentIntersectsRect(a: Point, b: Point, rect: Rect): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return false;

  // Liang-Barsky: clip the parameter range [0, 1] against each of the four
  // edges. Anything left over is the part of the segment inside the box.
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-9) return q >= 0; // parallel to this edge
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };

  return (
    clip(-dx, a.x - rect.x) &&
    clip(dx, rect.x + rect.width - a.x) &&
    clip(-dy, a.y - rect.y) &&
    clip(dy, rect.y + rect.height - a.y) &&
    t0 <= t1
  );
}

/**
 * The cover standing between two people.
 *
 * A piece that either of them is standing at does NOT block: you do not lose
 * the shot because of the crate you are crouched behind. `isGone` lets the
 * caller drop pieces that have been shot to bits — the engine keeps the
 * geometry, the encounter keeps the damage.
 */
export function coverBetween(
  arena: Arena,
  a: Point,
  b: Point,
  isGone: (piece: CoverPiece) => boolean = () => false,
): CoverPiece[] {
  const pieces = arena.cover ?? [];
  return pieces.filter((piece) => {
    if (isGone(piece)) return false;
    if (rectContains(piece.rect, a) || rectContains(piece.rect, b)) return false;
    return segmentIntersectsRect(a, b, piece.rect);
  });
}

/** The point on a box nearest to somewhere — where a shot at it lands. */
export function nearestPointOn(rect: Rect, from: Point): Point {
  return {
    x: Math.min(Math.max(from.x, rect.x), rect.x + rect.width),
    y: Math.min(Math.max(from.y, rect.y), rect.y + rect.height),
  };
}

/** Whether one combatant can see — and therefore shoot — another. */
export function hasLineOfSight(
  arena: Arena,
  a: Point,
  b: Point,
  isGone: (piece: CoverPiece) => boolean = () => false,
): boolean {
  return (
    structuresBetween(arena, a, b).length === 0 && coverBetween(arena, a, b, isGone).length === 0
  );
}

/** Permanent geometry is never removed by a cover damage entry. */
export function structuresBetween(arena: Arena, from: Point, to: Point) {
  return (arena.environment?.structures ?? []).filter(
    (s) => s.blocksShots && segmentIntersectsRect(from, to, s.rect),
  );
}
