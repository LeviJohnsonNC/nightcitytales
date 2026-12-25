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
  /** The ones of those that are things standing about, and which. */
  tall: { id: string; rect: Rect }[];
  /** What each shut square is worth to somebody standing beside it. */
  shields: Map<string, Shield>;
  /** What has been asked of it already. */
  seen: Map<number, boolean>;
  hidden: Map<number, { level: ShieldLevel; coverId: string | null }>;
};
/** One number for a square and another it is asked about. */
const pair = (a: Tile, b: Tile) => ((a.row * 64 + a.col) << 12) + b.row * 64 + b.col;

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
  const high = standing.filter((p) => tall(p.id)).map(({ id, rect }) => ({ id, rect }));
  const ground: Ground = {
    arena,
    blocked,
    tall: high,
    walls: [...high.map((p) => p.rect), ...solid.map((s) => s.rect)],
    shields,
    seen: new Map(),
    hidden: new Map(),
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
  const key = Math.min(pair(a, b), pair(b, a));
  const known = ground.seen.get(key);
  if (known !== undefined) return known;
  const [from, to] = [centreOf(a), centreOf(b)];
  const answer =
    eyesAt(ground, a).some((eye) => clear(ground, eye, to)) ||
    eyesAt(ground, b).some((eye) => clear(ground, from, eye));
  ground.seen.set(key, answer);
  return answer;
}
/** Whether there is nothing between them at all, with nobody leaning out of anything. */
export const straight = (ground: Ground, a: Tile, b: Tile) =>
  clear(ground, centreOf(a), centreOf(b));
/** The line a shot really takes: leaning out if that is what it needs. */
export function sightLine(ground: Ground, a: Tile, b: Tile): { from: Point; to: Point } {
  const [from, to] = [centreOf(a), centreOf(b)];
  const out = eyesAt(ground, a).find((eye) => clear(ground, eye, to));
  if (out) return { from: out, to };
  const peek = eyesAt(ground, b).find((eye) => clear(ground, from, eye));
  return { from, to: peek ?? to };
}
/** Whether there is a clear shot at the middle of something standing about. */
export function seesThing(ground: Ground, from: Tile, tile: Tile): boolean {
  const key = -1 - pair(from, tile);
  const known = ground.seen.get(key);
  if (known !== undefined) return known;
  const to = centreOf(tile);
  const others = ground.walls.filter((r) => !inside(to, r));
  const answer = eyesAt(ground, from).some((eye) => others.every((r) => misses(eye, to, r)));
  ground.seen.set(key, answer);
  return answer;
}
/** What is in the way of seeing them, when they cannot be seen: the thing standing nearest,
 * or nothing by name when it is a wall. */
export function inTheWay(ground: Ground, a: Tile, b: Tile): string | null {
  const [from, to] = [centreOf(a), centreOf(b)];
  const far = (r: Rect) => Math.hypot(r.x + r.width / 2 - from.x, r.y + r.height / 2 - from.y);
  return (
    ground.tall
      .filter(({ rect }) => !misses(from, to, rect))
      .sort((p, q) => far(p.rect) - far(q.rect))[0]?.id ?? null
  );
}
/** Whether something can be thrown there: over anything but a wall. */
export function lobs(ground: Pick<Ground, "arena">, a: Tile, b: Tile): boolean {
  const [from, to] = [centreOf(a), centreOf(b)];
  return (ground.arena.environment?.structures ?? [])
    .filter((s) => s.blocksShots)
    .every((s) => misses(from, to, s.rect));
}

const SQUARE = centreOf({ col: 1, row: 0 }).x - centreOf({ col: 0, row: 0 }).x;
const CORNERS = SIDES.slice(0, 2).flatMap((a) =>
  SIDES.slice(2).map((b) => ({ col: a.col, row: b.row })),
);
const PROTECTS = Math.cos((SKIRMISH.protects.degrees * Math.PI) / 180);
/** What somebody on `tile` has between them and `from`. */
export function shieldFrom(ground: Ground, tile: Tile, from: Tile) {
  const key = pair(tile, from);
  const known = ground.hidden.get(key);
  if (known) return known;
  const made = between(ground, tile, from);
  ground.hidden.set(key, made);
  return made;
}
function between(ground: Ground, tile: Tile, from: Tile) {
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
  if (best.level !== "none") return best;
  // Something off the corner counts too, when the shot really has to come over it.
  const [here, there] = [centreOf(tile), centreOf(from)];
  for (const corner of CORNERS) {
    const beside = step(tile, corner);
    const shield = ground.shields.get(tileKey(beside));
    const box = { x: beside.col * SQUARE, y: beside.row * SQUARE, width: SQUARE, height: SQUARE };
    if (shield && !misses(there, here, box)) return { ...shield, level: "half" as const };
  }
  return best;
}
/** The sides of a square there is something to hide behind on. */
export const shieldsAt = (ground: Ground, tile: Tile) =>
  SIDES.flatMap((side) => {
    const shield = ground.shields.get(tileKey(step(tile, side)));
    return shield ? [{ side, ...shield }] : [];
  });
