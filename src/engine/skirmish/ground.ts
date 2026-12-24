/** What stands between two people: which squares are shut, what each side of a square is
 * worth hiding behind, and who can see whom.
 *
 * Low things never stop a shot: they make it harder. Tall things and walls stop it, and
 * somebody beside one can lean past its edge, which is why being able to see somebody
 * always means they can see you. */
import type { Arena, Point, Rect } from "../battlefield";
import { coverDestroyed, isCover, type CoverDamage } from "../cover";
import { blockedTiles, centreOf, tileKey, type Tile } from "../grid";
import { SKIRMISH } from "./rules";
import type { ShieldLevel } from "./types";

export const SIDES = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 },
] as const;
export type Side = (typeof SIDES)[number];
type Shield = { level: Exclude<ShieldLevel, "none">; coverId: string | null };

export type Ground = {
  arena: Arena;
  blocked: Set<string>;
  /** What stops a shot. */
  walls: Rect[];
  /** What each shut square is worth to somebody standing beside it. */
  shields: Map<string, Shield>;
  seen: Map<string, boolean>;
};

const made = new WeakMap<Arena, { cover: CoverDamage; ground: Ground }>();
const inside = (p: Point, r: Rect) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

export function groundOf(arena: Arena, cover: CoverDamage): Ground {
  const last = made.get(arena);
  if (last?.cover === cover) return last.ground;
  const blocked = blockedTiles(arena, cover);
  const env = arena.environment;
  const art = new Map(env?.props.map((p) => [p.coverId, p.art]) ?? []);
  const tall = (id: string) => (SKIRMISH.tall as readonly string[]).includes(art.get(id) ?? "");
  const standing = (arena.cover ?? []).filter((p) => isCover(p) && !coverDestroyed(p, cover));
  const solid = (env?.structures ?? []).filter((s) => s.blocksShots);
  const shields = new Map<string, Shield>();
  for (const key of blocked) {
    const [col, row] = key.split(",").map(Number) as [number, number];
    const at = centreOf({ col, row });
    const piece = standing.find((p) => inside(at, p.rect));
    shields.set(
      key,
      piece
        ? { level: tall(piece.id) ? "full" : "half", coverId: piece.id }
        : { level: "full", coverId: null },
    );
  }
  const ground: Ground = {
    arena,
    blocked,
    walls: [...standing.filter((p) => tall(p.id)).map((p) => p.rect), ...solid.map((s) => s.rect)],
    shields,
    seen: new Map(),
  };
  made.set(arena, { cover, ground });
  return ground;
}

/** Whether a line runs clear of a box, which is drawn in a little so that a corner is kind. */
function misses(a: Point, b: Point, r: Rect): boolean {
  const trim = 0.08;
  let [near, far] = [0, 1];
  for (const [from, by, lo, hi] of [
    [a.x, b.x - a.x, r.x + trim, r.x + r.width - trim],
    [a.y, b.y - a.y, r.y + trim, r.y + r.height - trim],
  ] as const) {
    if (Math.abs(by) < 1e-9) {
      if (from <= lo || from >= hi) return true;
      continue;
    }
    const [t1, t2] = [(lo - from) / by, (hi - from) / by];
    near = Math.max(near, Math.min(t1, t2));
    far = Math.min(far, Math.max(t1, t2));
    if (near >= far) return true;
  }
  return false;
}
const clear = (ground: Ground, a: Point, b: Point) => ground.walls.every((r) => misses(a, b, r));
export const step = (t: Tile, s: { col: number; row: number }): Tile => ({
  col: t.col + s.col,
  row: t.row + s.row,
});

/** Where somebody's eyes can be: where they stand, and past either edge of a tall thing. */
export function eyesAt(ground: Ground, tile: Tile): Point[] {
  const at = centreOf(tile);
  const eyes = [at];
  for (const side of SIDES) {
    if (ground.shields.get(tileKey(step(tile, side)))?.level !== "full") continue;
    for (const way of [1, -1]) {
      const lean = { col: side.row * way, row: side.col * way };
      if (ground.blocked.has(tileKey(step(tile, lean)))) continue;
      const by = SKIRMISH.sight.lean;
      eyes.push({ x: at.x + lean.col * by, y: at.y + lean.row * by });
    }
  }
  return eyes;
}

/** Whether two people can see each other. Always the same both ways. */
export function sees(ground: Ground, a: Tile, b: Tile): boolean {
  const key = [tileKey(a), tileKey(b)].sort().join("/");
  const known = ground.seen.get(key);
  if (known !== undefined) return known;
  const [from, to] = [centreOf(a), centreOf(b)];
  const answer =
    eyesAt(ground, a).some((eye) => clear(ground, eye, to)) ||
    eyesAt(ground, b).some((eye) => clear(ground, from, eye));
  ground.seen.set(key, answer);
  return answer;
}
/** The line a shot really takes: leaning out if that is what it needs. */
export function sightLine(ground: Ground, a: Tile, b: Tile): { from: Point; to: Point } {
  const [from, to] = [centreOf(a), centreOf(b)];
  const out = eyesAt(ground, a).find((eye) => clear(ground, eye, to));
  if (out) return { from: out, to };
  const peek = eyesAt(ground, b).find((eye) => clear(ground, from, eye));
  return { from, to: peek ?? to };
}
/** Whether something can be thrown there: over anything but a wall. */
export function lobs(ground: Ground, a: Tile, b: Tile): boolean {
  const [from, to] = [centreOf(a), centreOf(b)];
  return (ground.arena.environment?.structures ?? [])
    .filter((s) => s.blocksShots)
    .every((s) => misses(from, to, s.rect));
}

const PROTECTS = Math.cos((SKIRMISH.protects.degrees * Math.PI) / 180);
/** What somebody on `tile` has between them and `from`. */
export function shieldFrom(ground: Ground, tile: Tile, from: Tile) {
  const [dx, dy] = [from.col - tile.col, from.row - tile.row];
  const far = Math.hypot(dx, dy);
  let best: { level: ShieldLevel; coverId: string | null } = { level: "none", coverId: null };
  if (!far) return best;
  for (const side of SIDES) {
    if ((dx * side.col + dy * side.row) / far < PROTECTS) continue;
    const shield = ground.shields.get(tileKey(step(tile, side)));
    if (!shield) continue;
    if (shield.level === "full" || best.level === "none") best = shield;
  }
  return best;
}
/** The sides of a square there is something to hide behind on. */
export const shieldsAt = (ground: Ground, tile: Tile) =>
  SIDES.flatMap((side) => {
    const shield = ground.shields.get(tileKey(step(tile, side)));
    return shield ? [{ side, ...shield }] : [];
  });
