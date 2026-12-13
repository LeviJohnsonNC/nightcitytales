/** Shared, pure decisions for the board, intent parser and committed actions. */
import { type Arena, type Point, metresBetween, structuresBetween } from "./battlefield";
import type { CoverDamage } from "./cover";
import {
  TILE_METRES,
  blockedTiles,
  centreOf,
  pathTo,
  reachableTiles,
  tileKey,
  tileOf,
  type ReachField,
  type Tile,
} from "./grid";
import { findTargetCapability, findWeapon, type CapabilitySnapshot } from "./capability";
import { judgeAction, movementBudget, type ActionCost, type LegalityVerdict } from "./legality";
import { withinMeleeReach } from "./melee";
import { shotObstacles } from "./cover";
import { weaponAttackDv, weaponAttackGap, weaponProfile } from "./weaponProfile";

type Refusal = Extract<LegalityVerdict, { ok: false }>;
export type MovementPreview =
  | {
      ok: true;
      position: Point;
      path: Point[];
      moved: number;
      left: number;
      canReturn: boolean;
      cost: ActionCost;
    }
  | Refusal;

/**
 * Everywhere a Move Action can put this character, walked over the 2m lattice.
 *
 * One traversal answers both questions the board asks — which squares to light
 * up, and the route into any one of them — so the highlight and the path can
 * never disagree.
 */
export function movementField(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  capability: CapabilitySnapshot;
  /** Where everybody else is standing. */
  occupied?: Point[];
}): ReachField {
  return reachableTiles({
    arena: input.arena,
    cover: input.cover,
    from: tileOf(input.arena, input.from),
    allowance: movementBudget(input.capability).movementSquares,
    ...(input.occupied ? { occupied: input.occupied } : {}),
  });
}

const onGround = (arena: Arena, p: Point) =>
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  p.x >= 0 &&
  p.y >= 0 &&
  p.x <= arena.extent.width &&
  p.y <= arena.extent.height;

/** Metres walked along a route of tile centres. For the distance readout only. */
export function routeMetres(path: Point[]): number {
  return path.slice(1).reduce((sum, p, i) => sum + metresBetween(path[i]!, p), 0);
}

/**
 * The square nearest a destination that this Move can actually reach.
 *
 * Hostiles want to close to their weapon's band; they get the same lattice, the
 * same diagonal price and the same corner rule the player does, so nobody ends
 * a turn standing between squares or inside a crate.
 */
export function walkTowardTile(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  toward: Point;
  /** Squares, not metres. */
  squares: number;
  occupied?: Point[];
}): { position: Point; path: Point[]; metres: number } {
  const origin = tileOf(input.arena, input.from);
  const field = reachableTiles({
    arena: input.arena,
    cover: input.cover,
    from: origin,
    allowance: input.squares,
    ...(input.occupied ? { occupied: input.occupied } : {}),
  });
  let best = field.get(tileKey(origin))!;
  let bestGap = metresBetween(centreOf(origin), input.toward);
  for (const reached of field.values()) {
    const gap = metresBetween(centreOf(reached.tile), input.toward);
    if (gap < bestGap - 1e-9 || (gap < bestGap + 1e-9 && reached.cost < best.cost)) {
      best = reached;
      bestGap = gap;
    }
  }
  const path = (pathTo(field, best.tile) ?? [origin]).map(centreOf);
  return { position: path[path.length - 1]!, path, metres: Math.round(routeMetres(path)) };
}

export function previewMovement(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  to: Point;
  capability: CapabilitySnapshot;
  occupied?: Point[];
  /** Reuse a field already computed for the same origin, rather than re-walking it. */
  field?: ReachField;
}): MovementPreview {
  // tileOf clamps, which is what an intent wants and not what a board click
  // wants: a destination off the ground is a refusal, not the nearest corner.
  if (!onGround(input.arena, input.to))
    return { ok: false, code: "move_exceeded", reason: "That is not on this ground." };
  const destination: Tile = tileOf(input.arena, input.to);
  const origin = tileOf(input.arena, input.from);
  if (tileKey(destination) === tileKey(origin))
    return { ok: false, code: "move_exceeded", reason: "That would leave you where you are." };
  const step = judgeAction(input.capability, { kind: "move", metres: TILE_METRES });
  if (!step.ok) return step;
  const field = input.field ?? movementField(input);
  const tiles = pathTo(field, destination);
  if (!tiles) {
    const key = tileKey(destination);
    if (input.occupied?.some((at) => tileKey(tileOf(input.arena, at)) === key))
      return { ok: false, code: "move_exceeded", reason: "Someone is standing on that square." };
    if (blockedTiles(input.arena, input.cover).has(key))
      return {
        ok: false,
        code: "move_exceeded",
        reason: "That square is blocked by terrain or cover.",
      };
    const full = reachableTiles({ ...input, from: origin, allowance: Infinity });
    const later = full.get(key);
    return {
      ok: false,
      code: "move_exceeded",
      reason: later
        ? `That route needs ${later.cost} squares. Pick a closer destination this Move.`
        : "No open route leads to that square.",
    };
  }
  // The route is metres between square centres; the Move is priced in squares,
  // which the reach field has already bounded. Rounding is for the readout.
  const path = tiles.map(centreOf);
  const position = path[path.length - 1]!;
  const moved = Math.max(1, Math.round(routeMetres(path)));
  // Splitting a diagonal route cannot create extra distance by rounding.
  const squares = field.get(tileKey(destination))!.cost;
  const verdict = judgeAction(input.capability, { kind: "move", metres: squares * TILE_METRES });
  if (!verdict.ok) return verdict;
  const left = movementBudget(input.capability, verdict.cost.metres).movementSquares;
  return { ok: true, position, path, moved, left, canReturn: left >= squares, cost: verdict.cost };
}

/** The very same ranged-shot support and DV used by the attack card. */
export function previewAttack(capability: CapabilitySnapshot, targetKey: string, weaponId: string) {
  const target = findTargetCapability(capability, targetKey);
  const weapon = findWeapon(capability, weaponId);
  const distance = (weapon?.melee ? target?.reachDistance : undefined) ?? target?.distance ?? 0;
  const verdict = judgeAction(capability, {
    kind: "attack",
    targetKey,
    weapon: weaponId,
    distance,
  });
  if (!verdict.ok) return { distance, dv: null, gap: verdict.reason, verdict };
  const profile = weaponProfile(weapon!.itemId);
  return {
    distance,
    dv: weaponAttackDv(profile, distance),
    gap: weaponAttackGap(profile, distance),
    verdict,
  };
}

/**
 * "Get closer" / "back off": walk as far toward a spot as the Move allows.
 *
 * previewMovement refuses a square it cannot reach, which is right for a board
 * click and wrong for an intent — a player who says "close on him" means as
 * close as they can get, not nothing at all.
 */
export function previewMovementToward(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  toward: Point;
  capability: CapabilitySnapshot;
  occupied?: Point[];
}): MovementPreview {
  const step = judgeAction(input.capability, { kind: "move", metres: TILE_METRES });
  if (!step.ok) return step;
  const walked = walkTowardTile({
    arena: input.arena,
    cover: input.cover,
    from: input.from,
    toward: input.toward,
    squares: movementBudget(input.capability).movementSquares,
    ...(input.occupied ? { occupied: input.occupied } : {}),
  });
  return previewMovement({ ...input, to: walked.position });
}

/** Walk around permanent geometry toward the nearest firing lane, following the
 * actual route even when its first step leads away from the target. Destructible
 * cover stays a valid shooting destination; this never gives structures HP. */
type ApproachInput = {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  target: Point;
  squares: number;
  occupied?: Point[];
};

export function walkToStructuralSight(input: ApproachInput) {
  return walkToAttackPosition(
    input,
    (at) => structuresBetween(input.arena, at, input.target).length === 0,
  );
}

export function walkIntoMelee(input: ApproachInput) {
  return walkToAttackPosition(
    input,
    (at) =>
      withinMeleeReach(metresBetween(at, input.target)) &&
      shotObstacles(input.arena, at, input.target, input.cover).length === 0,
  );
}

function walkToAttackPosition(input: ApproachInput, canAttackFrom: (at: Point) => boolean) {
  const origin = tileOf(input.arena, input.from);
  const field = reachableTiles({
    arena: input.arena,
    cover: input.cover,
    from: origin,
    allowance: Infinity,
    ...(input.occupied ? { occupied: input.occupied } : {}),
  });
  let goal: { tile: Tile; cost: number } | null = null;
  for (const reached of field.values()) {
    if (goal && reached.cost >= goal.cost) continue;
    if (!canAttackFrom(centreOf(reached.tile))) continue;
    goal = reached;
  }
  const route = goal ? (pathTo(field, goal.tile) ?? [origin]) : [origin];
  const path = route
    .filter((tile) => field.get(tileKey(tile))!.cost <= input.squares)
    .map(centreOf);
  return { position: path.at(-1) ?? input.from, path, metres: Math.round(routeMetres(path)) };
}
