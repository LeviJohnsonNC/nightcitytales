import type { Salvage } from "../panelSalvage";
import type { CoverPiece } from "../battlefield";
import { coverDestroyed } from "../cover";
import { centreOf, gridExtent, tileKey, TILE_METRES, type Tile } from "../grid";
import { workAt } from "./goals";
import { groundOf, SIDES } from "./ground";
import type { Skirmish } from "./types";
import { youIn } from "./who";

const prefix = "last_stop_";
export const isPanel = (id: string) => id.startsWith(prefix);
export const panelsLeft = (s: Pick<Skirmish, "arena" | "cover" | "outcome">) =>
  s.outcome === "won"
    ? (s.arena.cover ?? [])
        .filter((p) => isPanel(p.id) && !coverDestroyed(p, s.cover))
        .map((p) => ({ id: p.id, damage: s.cover[p.id] ?? 0 }))
    : [];

export const takeHome = (
  state: Skirmish,
  encounterId: string,
  day: number,
  place: string,
): Salvage[] =>
  panelsLeft(state).map(({ id, damage }) => ({ encounterId, id, day, place, damage }));

export function panelAt(s: Skirmish, tile: Tile): CoverPiece {
  const { x, y } = centreOf(tile);
  const n = s.arena.cover?.filter((c) => isPanel(c.id)).length ?? 0;
  return {
    id: prefix + n,
    label: "Last Stop",
    material: "steel",
    thickness: "thin",
    rect: {
      x: x - TILE_METRES / 2,
      y: y - TILE_METRES / 2,
      width: TILE_METRES,
      height: TILE_METRES,
    },
  };
}

/** Placing a solid tile may destroy no existing route. Grid diagonals must
 * keep both corners open, so reconnecting its free cardinal neighbours is
 * enough to preserve every other reachable square, even across a chokepoint. */
export function panelRefusal(s: Skirmish, at?: Tile): string | null {
  const from = youIn(s).tile;
  if (!at || Math.abs(at.col - from.col) + Math.abs(at.row - from.row) !== 1)
    return "Pick an open square beside you.";
  const { cols, rows } = gridExtent(s.arena);
  const { blocked } = groundOf(s.arena, s.cover);
  const open = (t: Tile) =>
    t.col >= 0 && t.row >= 0 && t.col < cols && t.row < rows && !blocked.has(tileKey(t));
  const key = tileKey(at);
  if (
    !Number.isInteger(at.col) ||
    !Number.isInteger(at.row) ||
    !open(at) ||
    Object.values(s.fighters).some((f) => tileKey(f.tile) === key)
  )
    return "That square is occupied.";
  const work = workAt(s);
  if (
    [s.door, s.street, s.stash, work, ...(s.exit?.tiles ?? [])].some((t) => t && tileKey(t) === key)
  )
    return "Keep that square clear.";
  const neighbours = (p: Tile) =>
    SIDES.map((d) => ({ col: p.col + d.col, row: p.row + d.row })).filter(open);
  const remaining = new Set(neighbours(at).map(tileKey));
  const seen = new Set([key, tileKey(from)]);
  const todo = [from];
  let canWork = !work || s.goal?.now !== "on";
  for (let i = 0; i < todo.length; i++) {
    const t = todo[i]!;
    remaining.delete(tileKey(t));
    if (work && Math.max(Math.abs(work.col - t.col), Math.abs(work.row - t.row)) <= 1)
      canWork = true;
    if (!remaining.size && canWork) return null;
    for (const n of neighbours(t))
      if (!seen.has(tileKey(n))) {
        seen.add(tileKey(n));
        todo.push(n);
      }
  }
  return "That would cut off the way through.";
}
