import { TILE_METRES, tileKey, type Point, type Tile } from "@/engine";

/**
 * The outline of a set of squares, in metres: every side of a square whose
 * neighbour across it is not in the set.
 */
export function squaresOutline(tiles: readonly Tile[]): [Point, Point][] {
  const inside = new Set(tiles.map(tileKey));
  const T = TILE_METRES;
  const edges: [Point, Point][] = [];
  for (const t of tiles) {
    const x = t.col * T;
    const y = t.row * T;
    const has = (col: number, row: number) => inside.has(tileKey({ col, row }));
    if (!has(t.col, t.row - 1))
      edges.push([
        { x, y },
        { x: x + T, y },
      ]);
    if (!has(t.col + 1, t.row))
      edges.push([
        { x: x + T, y },
        { x: x + T, y: y + T },
      ]);
    if (!has(t.col, t.row + 1))
      edges.push([
        { x: x + T, y: y + T },
        { x, y: y + T },
      ]);
    if (!has(t.col - 1, t.row))
      edges.push([
        { x, y: y + T },
        { x, y },
      ]);
  }
  return edges;
}
