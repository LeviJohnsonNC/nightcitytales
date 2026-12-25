/** The ways out of wherever a fight is: through a street door, off the edge of the street, or
 * wherever open ground carries on. */
import type { Arena } from "../battlefield";
import { leavesBy } from "../bystanders";
import { blockedTiles, centreOf, tileKey, tilesFor, type Tile } from "../grid";
import { openWaysOut } from "../waysOut";

export function exitsOf(arena: Arena): { label: string; tiles: Tile[] } {
  const isOut = leavesBy(arena);
  const shut = blockedTiles(arena, {});
  const inside = !!arena.environment?.interior;
  return {
    label: inside ? "The door" : (openWaysOut(arena)?.label ?? "The way out"),
    tiles: tilesFor(arena).filter((t) => !shut.has(tileKey(t)) && isOut(centreOf(t))),
  };
}
