/** How far somebody can get. The same answer `reachableTiles` gives, worked out in numbers
 * rather than names: every plan on the board is made again whenever the pointer moves, and
 * each of them asks this three or four times. */
import {
  DIAGONAL_COST,
  gridExtent,
  ORTHOGONAL_COST,
  tileKey,
  type ReachField,
  type Tile,
} from "../grid";
import type { Ground } from "./ground";

type Floor = {
  cols: number;
  rows: number;
  shut: Uint8Array;
  /** The same, for something in the air. */
  over: Uint8Array;
  keys: string[];
};
const floors = new WeakMap<Ground, Floor>();
function floorOf(ground: Ground): Floor {
  const known = floors.get(ground);
  if (known) return known;
  const { cols, rows } = gridExtent(ground.arena);
  const keys = Array.from({ length: cols * rows }, (_, i) =>
    tileKey({ col: i % cols, row: Math.floor(i / cols) }),
  );
  const floor = {
    cols,
    rows,
    keys,
    shut: Uint8Array.from(keys, (k) => +ground.blocked.has(k)),
    over: Uint8Array.from(keys, (k) => +(ground.shields.get(k)?.level === "full")),
  };
  floors.set(ground, floor);
  return floor;
}

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
/** Every cost is a whole number of these. */
const UNIT = DIAGONAL_COST - ORTHOGONAL_COST;

export function reach(
  ground: Ground,
  from: Tile,
  allowance: number,
  others: readonly Tile[] = [],
  flying = false,
  /** Squares that cost so much more to go through. */
  slow?: { tiles: ReadonlySet<string>; cost: number },
): ReachField {
  const floor = floorOf(ground);
  const { cols, rows, keys } = floor;
  const shut = flying ? floor.over : floor.shut;
  const at = (t: Tile) => t.row * cols + t.col;
  const origin = at(from);
  const taken = new Set(others.map(at));
  taken.delete(origin);
  const open = (col: number, row: number) =>
    col >= 0 &&
    row >= 0 &&
    col < cols &&
    row < rows &&
    !shut[row * cols + col] &&
    !taken.has(row * cols + col);

  const cost = new Float64Array(cols * rows).fill(Infinity);
  const came = new Int32Array(cols * rows).fill(-1);
  const done = new Uint8Array(cols * rows);
  // One heap of squares for each cost there can be, emptied cheapest first.
  const most = Math.floor(allowance / UNIT + 1e-9);
  const waiting: number[][] = [[origin]];
  cost[origin] = 0;
  const field: ReachField = new Map();
  for (let spent = 0; spent < waiting.length; spent++)
    for (const here of waiting[spent] ?? []) {
      if (done[here]) continue;
      done[here] = 1;
      const [col, row] = [here % cols, Math.floor(here / cols)];
      field.set(keys[here]!, {
        tile: { col, row },
        cost: cost[here]!,
        from: came[here]! < 0 ? null : keys[came[here]!]!,
      });
      for (const [dc, dr] of STEPS) {
        const next = (row + dr) * cols + col + dc;
        if (!open(col + dc, row + dr) || done[next]) continue;
        const slant = dc !== 0 && dr !== 0;
        if (slant && !(open(col + dc, row) && open(col, row + dr))) continue;
        const far =
          cost[here]! +
          (slant ? DIAGONAL_COST : ORTHOGONAL_COST) +
          (slow?.tiles.has(keys[next]!) ? slow.cost : 0);
        const heap = Math.round(far / UNIT);
        if (heap > most || cost[next]! <= far) continue;
        cost[next] = far;
        came[next] = here;
        (waiting[heap] ??= []).push(next);
      }
    }
  return field;
}
