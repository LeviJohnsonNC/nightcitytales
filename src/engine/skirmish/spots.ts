/** Where somebody would rather be standing. */
import { pathTo, tileKey, type ReachField, type Tile } from "../grid";
import { riskAt, stops } from "./dangers";
import { groundOf, shieldFrom } from "./ground";
import { metresOf, shotOdds } from "./odds";
import type { Fighter, Odds, Plan, Skirmish } from "./types";
import { flies, kindOfFoe, rank, reachOf, walkTo } from "./who";

export const wantsOf = (who: Fighter) => kindOfFoe(who)?.wants ?? [2, 16];
/** Squares they could be on after one action. Somebody being shot at keeps still. */
export const spotsOf = (state: Skirmish, near: ReachField, who: Fighter) =>
  who.pinnedBy ? [near.get(tileKey(who.tile))!] : stops(state, who, near);

export type Shot = { target: Fighter; path: Tile[]; odds: Odds; score: number };
/** The best place within one action to shoot at one of these from. `hides` is how much more
 * than most they care about being behind something, and `open` what a clear shot is worth. */
export function bestShot(
  state: Skirmish,
  who: Fighter,
  against: readonly Fighter[],
  { hides = 1, open = 0 }: { hides?: number; open?: number } = {},
): Shot | null {
  const near = reachOf(state, who, 1);
  const wants = wantsOf(who);
  const ground = groundOf(state.arena, state.cover);
  let best: Shot | null = null;
  for (const target of against)
    for (const { tile, cost } of spotsOf(state, near, who)) {
      const odds = shotOdds(state, who, target, { from: tile });
      if (!odds) continue;
      const theirs = target.guns[0];
      const back = theirs ? shotOdds(state, target, who, { at: tile, gun: theirs }) : null;
      const metres = metresOf(tile, target.tile);
      const off = Math.max(0, wants[0]! - metres, metres - wants[1]!);
      const hidden = flies(who) ? "none" : shieldFrom(ground, tile, target.tile).level;
      const score =
        odds.tenths * 3 +
        (odds.shield === "none" ? open : 0) +
        (hidden === "full" ? 6 : hidden === "half" ? 5 : 0) * hides -
        (back?.tenths ?? 0) * 1.1 -
        off * 0.9 -
        cost * 0.35 -
        riskAt(state, tile) -
        rank(target) * 3;
      if (!best || score > best.score + 1e-9)
        best = { target, path: pathTo(near, tile) ?? [who.tile], odds, score };
    }
  return best;
}

/** As near as so many actions bring them, out of sight where that costs little. */
export function advance(
  state: Skirmish,
  who: Fighter,
  target: Fighter,
  kind: Plan["kind"],
  stop: number,
  actions = 2,
): Plan {
  const far = reachOf(state, who, actions);
  const left = walkTo(state, target.tile, flies(who));
  const ground = groundOf(state.arena, state.cover);
  let best = { tile: who.tile, score: Infinity };
  for (const { tile, cost } of stops(state, who, far)) {
    const togo = left.get(tileKey(tile))?.cost;
    if (togo === undefined) continue;
    const hidden = shieldFrom(ground, tile, target.tile).level;
    const score =
      Math.max(0, togo - stop / 2) * 2 +
      (hidden === "full" ? 0 : hidden === "half" ? 1 : 2.5) +
      cost * 0.1;
    if (score < best.score - 1e-9) best = { tile, score };
  }
  return {
    id: who.id,
    targetId: target.id,
    kind: kind === "close" && tileKey(best.tile) === tileKey(who.tile) ? "wait" : kind,
    path: pathTo(far, best.tile) ?? [who.tile],
    odds: null,
    damage: null,
  };
}
