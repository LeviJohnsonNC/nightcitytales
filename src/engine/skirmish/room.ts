/** The room joining in: things shot, pushed over and set alight, and everything that comes of
 * it. `dangers.ts` says what would happen; this makes it happen. */
import { applyCoverDamage } from "../cover";
import { pathTo, tileKey, type Tile } from "../grid";
import {
  areaOf,
  burnable,
  coverIn,
  dangerAt,
  dangersOf,
  firesIn,
  lights,
  metal,
  feltBy,
  reachesTo,
  splash,
  stops,
  toppleFrom,
  unsafeIn,
  upIn,
  wetIn,
  type Danger,
} from "./dangers";
import { WRECKS } from "./foes";
import { metresOf, soak } from "./odds";
import { SKIRMISH } from "./rules";
import { gunIn, type Turn } from "./turn";
import type { Fighter, Fuse, Skirmish } from "./types";
import { flies, kindOfFoe, reachOf } from "./who";

const D = SKIRMISH.dangers;

/** Somebody puts a round into it. What that does is seen to by `fallout`. */
export function wreck(turn: Turn, who: Fighter, id: string) {
  const danger = dangerAt(turn.state, id)!;
  const at = danger.pieces.find((p) => p.id === id)!.tile;
  const cooks = danger.kind === "cooks";
  const broken = cooks ? null : turn.breakCover(id, WRECKS, who);
  turn.say({ type: "wreck", id: who.id, coverId: id, at, gun: gunIn(who)!, broken });
  if (cooks) light(turn, danger, who);
}
/** Over it goes, on whoever is on the other side. */
export function topple(turn: Turn, who: Fighter, id: string) {
  const { state } = turn;
  const over = toppleFrom(state, who.tile, id)!;
  const under = upIn(state, new Map(over.tiles.map((t) => [tileKey(t), t]))).filter(
    (f) => !flies(f),
  );
  // Nothing jumps out of it: it goes down whole.
  for (const p of over.pieces) wreckQuietly(turn, p.id);
  const hurt = under.map((f) => {
    const damage = soak(turn.between(D.tips.damage), f.armor);
    turn.hurt(f, damage, who);
    return { id: f.id, damage, hp: f.hp };
  });
  const { dir, tiles } = over;
  const pieces = over.pieces.map((p) => p.id);
  turn.say({ type: "topple", id: who.id, coverId: id, pieces, dir, tiles, hurt });
  for (const f of under) {
    turn.settleDown(f, who, { whole: true });
    if (f.id !== "you") turn.stagger(f, who.tile, false);
  }
}
/** Gone, without setting anything off. */
function wreckQuietly(turn: Turn, id: string) {
  const { state } = turn;
  const piece = state.arena.cover?.find((c) => c.id === id);
  if (!piece) return null;
  const hit = applyCoverDamage(piece, state.cover, WRECKS);
  if (!hit.applied) return null;
  state.cover = hit.damageMap;
  if (hit.destroyed) state.tally.broken++;
  return { id, destroyed: hit.destroyed };
}

/** Everything that has been broken since anybody last looked, in the order it went, and all
 * that comes of that. `late`: it is nobody's turn, so it earns nobody anything. */
export function fallout(turn: Turn, late = false) {
  for (let next = turn.due.shift(); next; next = turn.due.shift()) {
    const danger = dangersOf(turn.state.arena).get(next.id)!;
    if (danger.kind === "cooks") light(turn, danger, next.by);
    else if (danger.kind) goUp(turn, danger.kind, danger, next.by, late);
  }
  catchFire(turn);
}
/** It burns, and goes up as their next turn begins. */
function light(turn: Turn, { id, kind, pieces }: Danger, by: Fighter) {
  const { state } = turn;
  if (kind !== "cooks" && kind !== "blows") return;
  const all = pieces.map((p) => p.id);
  if (state.fuses.some((f) => f.pieces.some((p) => all.includes(p)))) return;
  const side = by.side === "them" ? "them" : "you";
  state.fuses = [...state.fuses, { id, pieces: all, kind, by: by.id, side }];
  const at = pieces.find((p) => p.id === id)!.tile;
  turn.say({ type: "fuse", coverId: id, pieces: all, at, by: by.id, side });
}
function goUp(
  turn: Turn,
  kind: "blows" | "cooks" | "burns" | "sparks",
  { id, pieces }: Danger,
  by: Fighter,
  late: boolean,
) {
  const { state } = turn;
  const { arena } = state;
  const at = pieces[0]!.tile;
  const radius = reachesTo(arena, kind);
  const area = areaOf(arena, pieces, radius);
  if (kind === "burns") return blaze(turn, [...area.values()], at, by);
  // Once it is over nobody else is hurt by it.
  const caught = state.outcome ? [] : upIn(state, area);
  const hurt = caught.map((f) => {
    const rolled = turn.between(D[kind].damage) * feltBy(kind, pieces, f);
    const damage = soak(Math.max(1, Math.round(rolled)), f.armor);
    turn.hurt(f, damage, by);
    return { id: f.id, damage, hp: f.hp };
  });
  if (kind === "sparks") {
    turn.say({ type: "spark", coverId: id, at, by: by.id, radius, hurt });
    for (const f of caught) {
      turn.settleDown(f, by, { reaction: late, whole: true });
      if (f.down) continue;
      if (f.id === "you") state.locked ||= state.fitted.length > 0;
      else if (metal(f)) turn.stagger(f, at, false);
      else turn.trouble(f, "blind");
    }
    return;
  }
  const from = pieces.map((p) => p.tile);
  const own = new Set(pieces.map((p) => p.id));
  const cover = [
    ...pieces.flatMap((p) => wreckQuietly(turn, p.id) ?? []),
    ...coverIn(state, from, radius)
      .filter((c) => !own.has(c.id))
      .flatMap((c) => turn.breakCover(c.id, SKIRMISH.grenade.cover, by) ?? []),
  ];
  turn.say({ type: "boom", coverId: id, from, kind, radius, by: by.id, hurt, cover });
  for (const [i, f] of caught.entries()) {
    turn.settleDown(f, by, { reaction: late });
    if (f.id === "you" || hurt[i]!.damage < f.hpMax * SKIRMISH.stagger.share) continue;
    const near = [...from].sort((a, b) => metresOf(a, f.tile) - metresOf(b, f.tile))[0]!;
    turn.stagger(f, near, tileKey(near) !== tileKey(f.tile));
  }
  blaze(turn, splash(pieces), at, by);
}
/** Fire on every one of these that is floor, and on anything that will go up for it. */
export function blaze(turn: Turn, tiles: Tile[], from: Tile, by: Fighter) {
  const { state } = turn;
  const rounds = wetIn(state.arena) ? D.fire.wet : D.fire.rounds;
  const floor = tiles.filter((t) => turn.floor(t));
  const burning = firesIn(state);
  const lit = floor.filter((t) => !burning.has(tileKey(t)));
  const on = new Set(floor.map(tileKey));
  state.fires = [
    ...state.fires.filter((f) => !on.has(tileKey(f.tile))),
    ...floor.map((tile) => ({ tile, left: rounds, by: by.id })),
  ];
  if (lit.length) turn.say({ type: "blaze", tiles: lit, from, by: by.id });
  for (const next of lights(state, tiles)) light(turn, next, by);
}
/** Whoever is standing in it. */
function catchFire(turn: Turn) {
  const { state } = turn;
  if (!state.fires.length || state.outcome) return;
  for (const id of state.order) singe(turn, state.fighters[id]!, [state.fighters[id]!.tile]);
}
/** Somebody goes over these squares, and any of them may be burning. */
export function singe(turn: Turn, who: Fighter, path: readonly Tile[]) {
  const { fires } = turn.state;
  if (!fires.length || who.down || who.burning || !burnable(who)) return;
  const fire = fires.find((f) => path.some((t) => tileKey(t) === tileKey(f.tile)));
  if (!fire || kindOfFoe(who)?.tank) return;
  who.burning = fire.by;
  turn.say({ type: "alight", id: who.id });
}

/** What being on fire does to somebody each turn. Armor is no help. */
export function burn(turn: Turn, who: Fighter) {
  const by = turn.state.fighters[who.burning!] ?? who;
  const damage = turn.between(D.fire.burn);
  turn.hurt(who, damage, by);
  turn.say({ type: "burn", id: who.id, by: by.id, damage, hp: who.hp });
  turn.settleDown(who, by, { reaction: true });
}
/** Somebody else's turn, spent on nothing but that. */
export function putOut(turn: Turn, who: Fighter) {
  burn(turn, who);
  if (who.down) return;
  if (!turn.walk(who, outOfIt(turn.state, who))) return;
  who.burning = null;
  who.staggered = false;
  turn.say({ type: "douse", id: who.id });
}
/** The nearest square that is not on fire, and the way there. */
export function outOfIt(state: Skirmish, who: Fighter): Tile[] {
  if (!unsafeIn(state, who.tile, who)) return [who.tile];
  const field = reachOf(state, who, 1);
  const to = stops(state, who, field).sort((a, b) => a.cost - b.cost)[0];
  return (to && pathTo(field, to.tile)) ?? [who.tile];
}

/** Everything one side set burning goes up, as their turn comes round again. */
export function goOff(turn: Turn, side: Fuse["side"]) {
  const { state } = turn;
  const now = state.fuses.filter((f) => f.side === side);
  if (!now.length) return;
  for (const fuse of now) {
    state.fuses = state.fuses.filter((f) => f !== fuse);
    const danger = dangersOf(state.arena).get(fuse.id);
    if (danger) goUp(turn, fuse.kind, danger, state.fighters[fuse.by]!, true);
    fallout(turn, true);
  }
}
/** Fires go down a round at a time, and the air clears. */
export function burnDown(turn: Turn) {
  const { state } = turn;
  for (const { kind, tiles, left } of state.clouds)
    if (left <= 1) turn.say({ type: "thins", kind, tiles });
  if (state.clouds.length)
    state.clouds = state.clouds.flatMap((c) => (c.left > 1 ? [{ ...c, left: c.left - 1 }] : []));
  if (!state.fires.length) return;
  const out = state.fires.filter((f) => f.left <= 1).map((f) => f.tile);
  state.fires = state.fires.flatMap((f) => (f.left > 1 ? [{ ...f, left: f.left - 1 }] : []));
  if (out.length) turn.say({ type: "embers", tiles: out });
}
