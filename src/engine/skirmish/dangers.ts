/** What is standing about that somebody could use: what it does when it goes, who that would
 * catch, and what is burning already.
 *
 * What a thing does comes from what it is drawn as, so whatever looks like a car is one,
 * in a place with its own map as much as in one made up on the spot. */
import type { Arena, CoverPiece } from "../battlefield";
import { coverDestroyed } from "../cover";
import { centreOf, tileKey, tileOf, tilesFor, type ReachField, type Tile } from "../grid";
import { cloudsIn } from "./clouds";
import { groundOf, lobs, step } from "./ground";
import { metresOf, soak } from "./odds";
import { grenadeOf, SKIRMISH } from "./rules";
import type { Fighter, Fire, Fuse, Lob, Omen, Skirmish } from "./types";
import { flies } from "./who";

const D = SKIRMISH.dangers;
export type DangerKind = "blows" | "cooks" | "burns" | "sparks";
export type Danger = {
  /** The piece that was asked about. */
  id: string;
  /** What shooting it does, if it does anything. */
  kind: DangerKind | null;
  /** Whether it can be pushed over. */
  tips: boolean;
  /** Everything that goes with it: all of a car. */
  pieces: { id: string; tile: Tile }[];
};
const KINDS = ["blows", "cooks", "burns", "sparks"] as const;
const has = (list: readonly string[], art: string) => list.includes(art);

const known = new WeakMap<object, Map<string, Danger>>();
/** Everything there of the kind, by the cover it is. */
export function dangersOf(arena: Arena): Map<string, Danger> {
  const env = arena.environment;
  if (!env) return new Map();
  const last = known.get(env);
  if (last) return last;
  const pieces = new Map((arena.cover ?? []).map((c) => [c.id, c]));
  const all = env.props.flatMap((p) => {
    const piece = pieces.get(p.coverId);
    const kind = KINDS.find((k) => has(D[k].arts, p.art)) ?? null;
    const tips = has(D.tips.arts, p.art);
    return piece && (kind || tips)
      ? [{ id: piece.id, kind, tips, whose: p.clusterId, tile: tileOf(arena, middle(piece)) }]
      : [];
  });
  const found = new Map(
    all.map(({ id, kind, tips, whose, tile }) => [
      id,
      {
        id,
        kind,
        tips,
        pieces:
          kind === "cooks"
            ? all
                .filter((o) => o.whose === whose && o.kind === kind)
                .map(({ id, tile }) => ({ id, tile }))
            : [{ id, tile }],
      },
    ]),
  );
  known.set(env, found);
  return found;
}
const middle = ({ rect }: CoverPiece) => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});
const stands = (state: Pick<Skirmish, "arena" | "cover">, id: string) => {
  const piece = state.arena.cover?.find((c) => c.id === id);
  return !!piece && !coverDestroyed(piece, state.cover);
};
/** One of them, as long as there is still something there to happen. */
export function dangerAt(
  state: Pick<Skirmish, "arena" | "cover" | "fuses">,
  id: string | null | undefined,
): Danger | null {
  const danger = id ? dangersOf(state.arena).get(id) : undefined;
  if (!danger || !stands(state, danger.id)) return null;
  return state.fuses.some((f) => f.pieces.includes(danger.id)) ? null : danger;
}
/** What is standing on a square, or over it, that would do something. */
export const dangerOn = (state: Skirmish, tile: Tile): Danger | null =>
  dangerAt(state, groundOf(state.arena, state.cover).shields.get(tileKey(tile))?.coverId);

export const wetIn = (arena: Arena) => arena.environment?.outdoors?.weather === "wet";
/** How far off it is felt, in metres. */
export const reachesTo = (arena: Arena, kind: DangerKind) =>
  kind === "sparks" && wetIn(arena) ? D.sparks.wet : D[kind].radius;

const areas = new WeakMap<Danger["pieces"], { by: number; tiles: Map<string, Tile> }>();
/** Every square within so far of any part of it with no wall between them. */
export function areaOf(arena: Arena, pieces: Danger["pieces"], radius: number): Map<string, Tile> {
  const last = areas.get(pieces);
  if (last?.by === radius) return last.tiles;
  const tiles = new Map(
    tilesFor(arena)
      .filter((t) =>
        pieces.some((p) => metresOf(p.tile, t) <= radius && lobs({ arena }, p.tile, t)),
      )
      .map((t) => [tileKey(t), t]),
  );
  areas.set(pieces, { by: radius, tiles });
  return tiles;
}
/** How far somebody is from the nearest part of it. */
export const offFrom = (pieces: Danger["pieces"], tile: Tile) =>
  Math.min(...pieces.map((p) => metresOf(p.tile, tile)));

/** Everything still standing that something going up that wide would take with it. */
export function coverIn(state: Pick<Skirmish, "arena" | "cover">, from: Tile[], radius: number) {
  return (state.arena.cover ?? []).filter((piece) => {
    const { rect } = piece;
    const near = from.some((tile) => {
      const c = centreOf(tile);
      const dx = Math.max(rect.x - c.x, 0, c.x - rect.x - rect.width);
      const dy = Math.max(rect.y - c.y, 0, c.y - rect.y - rect.height);
      return Math.hypot(dx, dy) < radius - 0.6;
    });
    return near && !coverDestroyed(piece, state.cover);
  });
}
/** Where fire lies once something has gone up: under it, and against each side. */
export const splash = (pieces: Danger["pieces"]) => {
  const all = pieces.flatMap(({ tile }) => [
    tile,
    ...[
      { col: 1, row: 0 },
      { col: -1, row: 0 },
      { col: 0, row: 1 },
      { col: 0, row: -1 },
    ].map((s) => step(tile, s)),
  ]);
  return [...new Map(all.map((t) => [tileKey(t), t])).values()];
};
/** Whatever would go up if there were fire on these squares. */
export const lights = (state: Skirmish, tiles: Iterable<Tile>) => {
  const hot = new Set([...tiles].map(tileKey));
  return [...dangersOf(state.arena).values()].filter(
    (d) =>
      d.kind === "blows" &&
      dangerAt(state, d.id) &&
      splash(d.pieces).some((t) => hot.has(tileKey(t))),
  );
};

export type Fallout = {
  /** Everybody it would reach straight away. */
  people: string[];
  /** Every square it would reach. */
  tiles: Tile[];
  /** What else it would set off. */
  others: Danger[];
  /** What it would leave burning, to go up later. */
  later: Danger[];
};
/** What would come of setting one off, and of everything that would set off in turn. Works
 * the same way `room.ts` does it, so what is shown is what happens. */
export function falloutOf(state: Skirmish, first: Danger[]): Fallout {
  const { arena } = state;
  const people = new Set<string>();
  const tiles = new Map<string, Tile>();
  const seen = new Set(first.map((d) => d.id));
  const later: Danger[] = [];
  const queue = [...first];
  const after = (d: Danger) => {
    if (!later.some((o) => o.pieces.some((p) => p.id === d.id))) later.push(d);
  };
  for (let d = queue.shift(); d; d = queue.shift()) {
    if (!d.kind) continue;
    if (d.kind === "cooks") {
      after(d);
      continue;
    }
    const area = areaOf(arena, d.pieces, reachesTo(arena, d.kind));
    for (const [key, tile] of area) tiles.set(key, tile);
    for (const f of upIn(state, area)) if (d.kind !== "burns" || burnable(f)) people.add(f.id);
    if (d.kind === "blows") {
      const from = d.pieces.map((p) => p.tile);
      for (const { id } of coverIn(state, from, D.blows.radius)) {
        const next = dangerAt(state, id);
        if (next && !seen.has(id)) queue.push((seen.add(id), next));
      }
    }
    if (d.kind === "burns" || d.kind === "blows")
      for (const next of lights(state, d.kind === "burns" ? area.values() : splash(d.pieces)))
        if (!seen.has(next.id)) after(next);
  }
  return {
    people: [...people],
    tiles: [...tiles.values()],
    others: [...seen].slice(first.length).flatMap((id) => dangersOf(arena).get(id) ?? []),
    later: later.filter((d) => !seen.has(d.id) || d.kind === "cooks"),
  };
}
export const upIn = (state: Skirmish, area: ReadonlyMap<string, unknown>) =>
  state.order.map((id) => state.fighters[id]!).filter((f) => !f.down && area.has(tileKey(f.tile)));

/** What one of them does to somebody, before their armor: less at the edge of it, and more to
 * whatever is made of metal. */
export const feltBy = (kind: DangerKind, pieces: Danger["pieces"], f: Fighter) =>
  kind === "sparks"
    ? metal(f)
      ? D.sparks.metal
      : 1
    : offFrom(pieces, f.tile) > 3
      ? SKIRMISH.grenade.edge
      : 1;
/** What setting it off, or pushing it over, would take off them. Fire is not counted. */
export function harmOf(f: Fighter, danger: Danger, how: "wreck" | "topple" = "wreck") {
  const { kind, pieces } = danger;
  if (how === "wreck" && (!kind || kind === "burns")) return null;
  const spec = how === "topple" ? D.tips : D[kind as Exclude<DangerKind, "burns">];
  const times = how === "topple" ? 1 : feltBy(kind!, pieces, f);
  return spec.damage.map((n) => soak(Math.max(1, Math.round(n * times)), f.armor)) as [
    number,
    number,
  ];
}

/** Flesh, or something with clothes on it. */
export const burnable = (f: Fighter) => !flies(f) && f.role !== "turret";
/** Whoever current does more to: a machine, or somebody who is mostly chrome. */
export const metal = (f: Fighter) => flies(f) || f.role === "turret" || f.role === "chromer";

/** Where it would go if somebody standing there put their shoulder to it, and everything that
 * would go over with it. */
export function toppleFrom(
  state: Skirmish,
  from: Tile,
  id: string,
): { dir: Tile; pieces: { id: string; tile: Tile }[]; tiles: Tile[] } | null {
  const danger = dangerAt(state, id);
  if (!danger?.tips) return null;
  const { tile } = danger.pieces[0]!;
  const dir = { col: tile.col - from.col, row: tile.row - from.row };
  if (Math.abs(dir.col) + Math.abs(dir.row) !== 1) return null;
  const { blocked } = groundOf(state.arena, state.cover);
  const { width, height } = state.arena.extent;
  const free = (t: Tile) =>
    t.col >= 0 && t.row >= 0 && t.col < width / 2 && t.row < height / 2 && !blocked.has(tileKey(t));
  if (!free(step(tile, dir))) return null;
  const on = new Map(
    [...dangersOf(state.arena).values()]
      .filter((d) => d.tips && dangerAt(state, d.id))
      .map((d) => [tileKey(d.pieces[0]!.tile), d.pieces[0]!]),
  );
  // One of a row takes the rest of the row with it, as far as there is room for them.
  const along = { col: dir.row, row: dir.col };
  const pieces = [danger.pieces[0]!];
  for (const way of [1, -1])
    for (let i = 1; i <= 2; i++) {
      const at = step(tile, { col: along.col * way * i, row: along.row * way * i });
      const next = on.get(tileKey(at));
      if (!next || !free(step(at, dir))) break;
      pieces.push(next);
    }
  return { dir, pieces, tiles: pieces.map((p) => step(p.tile, dir)) };
}

const hot = new WeakMap<readonly Fire[], Set<string>>();
/** The squares that are burning. */
export function firesIn(state: Pick<Skirmish, "fires">): Set<string> {
  let tiles = hot.get(state.fires);
  if (!tiles) hot.set(state.fires, (tiles = new Set(state.fires.map((f) => tileKey(f.tile)))));
  return tiles;
}
const doomed = new WeakMap<
  readonly Fuse[],
  { lobs: readonly Lob[] | undefined; omens: readonly Omen[] | undefined; tiles: Set<string> }
>();
/** Every square something is about to go up on, one of theirs that was thrown included. */
export function aboutToGo(
  state: Pick<Skirmish, "arena" | "fuses" | "lobs" | "omens">,
): Set<string> {
  const { arena, fuses, lobs, omens } = state;
  const known = doomed.get(fuses);
  if (known && known.lobs === lobs && known.omens === omens) return known.tiles;
  const tiles = new Set([
    ...fuses.flatMap((f) => [...fuseArea(arena, f).keys()]),
    ...(lobs ?? []).flatMap((l) => [
      ...areaOf(arena, [{ id: "", tile: l.at }], grenadeOf(l.kind).radius).keys(),
    ]),
    ...(omens ?? []).flatMap((o) => o.tiles.map(tileKey)),
  ]);
  doomed.set(fuses, { lobs, omens, tiles });
  return tiles;
}
export const fuseArea = (arena: Arena, fuse: Fuse) =>
  areaOf(arena, dangersOf(arena).get(fuse.id)?.pieces ?? [], D[fuse.kind].radius);
/** Anywhere somebody would be a fool to stop. */
export const unsafeIn = (state: Skirmish, tile: Tile, who?: Fighter) =>
  aboutToGo(state).has(tileKey(tile)) ||
  (!(who && flies(who)) &&
    (firesIn(state).has(tileKey(tile)) || cloudsIn(state, "gas").has(tileKey(tile))));
/** The squares worth stopping on, or all of them when none is. */
export function stops(state: Skirmish, who: Fighter, field: ReachField) {
  const all = [...field.values()];
  if (
    !state.fires.length &&
    !state.fuses.length &&
    !state.clouds.length &&
    !state.lobs?.length &&
    !state.omens?.length
  )
    return all;
  const good = all.filter((r) => !unsafeIn(state, r.tile, who));
  return good.length ? good : all;
}
/** How much standing there is asking for it. */
export function riskAt(state: Skirmish, tile: Tile): number {
  const key = tileKey(tile);
  let n = 0;
  for (const d of dangersOf(state.arena).values()) {
    if (!d.kind || d.kind === "sparks" || d.pieces[0]!.id !== d.id) continue;
    if (areaOf(state.arena, d.pieces, D[d.kind].radius).has(key) && dangerAt(state, d.id)) n++;
  }
  return n;
}
