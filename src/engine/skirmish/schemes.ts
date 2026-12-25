/** What somebody would do with the room: put a round into whatever the player is beside, or
 * put a shoulder to it, and get clear of anything about to go up. */
import { pathTo, tileKey, type Tile } from "../grid";
import {
  areaOf,
  dangerAt,
  dangersOf,
  falloutOf,
  reachesTo,
  stops,
  toppleFrom,
  unsafeIn,
  type Danger,
} from "./dangers";
import { groundOf, seesThing, shieldFrom, SIDES, step } from "./ground";
import { hitsAt } from "./odds";
import { SKIRMISH } from "./rules";
import type { Shot } from "./spots";
import type { Fighter, Plan, Skirmish } from "./types";
import { reachOf } from "./who";

const plan = (
  who: Fighter,
  target: Fighter,
  kind: Plan["kind"],
  path: Tile[],
  more: Partial<Plan> = {},
): Plan => ({ id: who.id, targetId: target.id, kind, path, odds: null, damage: null, ...more });

/** Whether everybody it would reach is somebody they would be glad to see it reach. The ones
 * after the player do not care who else is standing there. */
const spares = (state: Skirmish, who: Fighter, people: readonly string[]) =>
  people.every((id) => {
    const { side } = state.fighters[id]!;
    return side !== who.side && (who.side === "them" || side === "them");
  });

/** They are standing where something is about to go up: out of it, if they can get out. */
export function getClear(state: Skirmish, who: Fighter, target: Fighter): Plan | null {
  if (who.pinnedBy || !unsafeIn(state, who.tile, who)) return null;
  const safe = (actions: number) => {
    const field = reachOf(state, who, actions);
    const to = stops(state, who, field)
      .filter((r) => !unsafeIn(state, r.tile, who))
      .sort((a, b) => a.cost - b.cost)[0];
    return to ? pathTo(field, to.tile) : null;
  };
  // Anybody who can do it in one still has time for something else.
  if (safe(1)) return null;
  const path = safe(2);
  return path && plan(who, target, "clear", path);
}

/** Somebody with nothing much of a shot looks at what the player is hiding beside instead. */
export function withTheRoom(
  state: Skirmish,
  who: Fighter,
  target: Fighter,
  best: Shot | null,
): Plan | null {
  const tenths = best?.odds.tenths ?? 0;
  const { schemes } = SKIRMISH.dangers;
  const gun = who.guns[who.gun];
  if (!gun || who.turned || who.spent) return null;
  const { arena } = state;
  const key = tileKey(target.tile);
  const ground = groundOf(arena, state.cover);
  let near: { tile: Tile; cost: number }[] | null = null;
  let found: { thing: Danger; path: Tile[]; score: number; area: Tile[] } | null = null;
  for (const [id, { kind, pieces }] of dangersOf(arena)) {
    if (!kind || !areaOf(arena, pieces, reachesTo(arena, kind)).has(key)) continue;
    if (tenths > schemes[kind]) continue;
    const thing = dangerAt(state, id);
    if (!thing) continue;
    const { people, tiles } = falloutOf(state, [thing]);
    if (!spares(state, who, people)) continue;
    const field = reachOf(state, who, 1);
    near ??= who.pinnedBy ? [{ tile: who.tile, cost: 0 }] : stops(state, who, field);
    const at = pieces.find((p) => p.id === id)!.tile;
    const hot = new Set(tiles.map(tileKey));
    if (kind === "cooks")
      for (const k of areaOf(arena, pieces, reachesTo(arena, kind)).keys()) hot.add(k);
    for (const { tile, cost } of near) {
      if (hot.has(tileKey(tile)) || !hitsAt(gun, tile, at) || !seesThing(ground, tile, at))
        continue;
      const hidden = shieldFrom(ground, tile, target.tile).level;
      const score =
        (kind === "blows" ? 6 : kind === "burns" ? 4 : kind === "sparks" ? 3 : 0) +
        (hidden === "none" ? 0 : 2.5) -
        cost * 0.35;
      if (!found || score > found.score + 1e-9)
        found = {
          thing,
          score,
          path: pathTo(field, tile) ?? [who.tile],
          area:
            kind === "cooks" ? [...areaOf(arena, pieces, reachesTo(arena, kind)).values()] : tiles,
        };
    }
  }
  if (!found) return null;
  const { thing, path, area } = found;
  const { kind, id } = thing;
  return plan(who, target, "wreck", path, {
    thing: id,
    area,
    damage: kind === "blows" || kind === "sparks" ? harm(kind) : null,
    ...(kind !== "cooks" && { breaks: id }),
  });
}
const harm = (kind: "blows" | "sparks") => SKIRMISH.dangers[kind].damage as [number, number];

/** Somebody with nothing to shoot, on the far side of whatever the player is hiding behind. */
export function pushItOver(state: Skirmish, who: Fighter, target: Fighter): Plan | null {
  if (who.turned || who.pinnedBy) return null;
  const { shields } = groundOf(state.arena, state.cover);
  const field = reachOf(state, who, 1);
  let best: { thing: string; tile: Tile; cost: number; tiles: Tile[] } | null = null;
  for (const side of SIDES) {
    const id = shields.get(tileKey(step(target.tile, side)))?.coverId;
    if (!id || !dangerAt(state, id)?.tips) continue;
    const from = step(step(target.tile, side), side);
    const there = field.get(tileKey(from));
    if (!there || unsafeIn(state, from, who)) continue;
    const over = toppleFrom(state, from, id);
    if (!over || (best && best.cost <= there.cost)) continue;
    const under = new Set(over.tiles.map(tileKey));
    const people = state.order.filter((o) => {
      const f = state.fighters[o]!;
      return !f.down && under.has(tileKey(f.tile));
    });
    if (spares(state, who, people))
      best = { thing: id, tile: from, cost: there.cost, tiles: over.tiles };
  }
  return (
    best &&
    plan(who, target, "topple", pathTo(field, best.tile) ?? [who.tile], {
      thing: best.thing,
      area: best.tiles,
      damage: SKIRMISH.dangers.tips.damage as [number, number],
      breaks: best.thing,
    })
  );
}
