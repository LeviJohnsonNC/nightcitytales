/** What the other side means to do.
 *
 * Nothing here rolls a die: the same ground and the same people always give the same
 * plans. So the plans the player is shown, and the ones they would face from a square they
 * have not walked to yet, are the ones that will be carried out. */
import { reachableTiles, centreOf, pathTo, tileKey, type ReachField, type Tile } from "../grid";
import { groundOf, shieldFrom } from "./ground";
import { beside, damageRange, metresOf, shotOdds, strikeOdds } from "./odds";
import { bladeOf, foeSpec, gunOf, SKIRMISH } from "./rules";
import type { Fighter, Odds, Plan, Skirmish } from "./types";

export const youIn = (state: Pick<Skirmish, "fighters">): Fighter => state.fighters["you"]!;
export const standing = (state: Skirmish, side: Fighter["side"]) =>
  state.order.map((id) => state.fighters[id]!).filter((f) => f.side === side && !f.down);

/** Every square somebody can get to for so many actions, and the way there. */
export function reachOf(state: Skirmish, who: Fighter, actions: number): ReachField {
  return reachableTiles({
    arena: state.arena,
    cover: state.cover,
    from: who.tile,
    allowance: who.move * actions,
    occupied: state.order
      .map((id) => state.fighters[id]!)
      .filter((f) => f.id !== who.id && !f.down)
      .map((f) => centreOf(f.tile)),
  });
}
/** How far everywhere is from somebody on foot, people aside. */
function walkTo(state: Skirmish, tile: Tile): ReachField {
  return reachableTiles({ arena: state.arena, cover: state.cover, from: tile, allowance: 99 });
}

export function planFor(state: Skirmish, foe: Fighter): Plan {
  const you = youIn(state);
  const stay = (kind: Plan["kind"]): Plan => ({
    id: foe.id,
    kind,
    path: [foe.tile],
    odds: null,
    damage: null,
  });
  if (foe.staggered) return stay("reel");
  const near = reachOf(state, foe, 1);
  const way = (field: ReachField, tile: Tile) => pathTo(field, tile) ?? [foe.tile];

  if (foe.blade) {
    const strike = (path: Tile[]): Plan => ({
      id: foe.id,
      kind: "strike",
      path,
      odds: strikeOdds(foe),
      damage: damageRange(bladeOf(foe.blade!).damage, you.armor),
    });
    if (beside(foe.tile, you.tile)) return strike([foe.tile]);
    const reach = [...near.values()]
      .filter((r) => beside(r.tile, you.tile))
      .sort((a, b) => a.cost - b.cost)[0];
    return reach ? strike(way(near, reach.tile)) : advance(state, foe, "close", 0);
  }

  const gun = foe.guns[foe.gun]!;
  const wants = foeSpec(foe.role as never).wants ?? [4, 16];
  let best: { path: Tile[]; odds: Odds; score: number } | null = null;
  for (const { tile, cost } of near.values()) {
    const odds = shotOdds(state, foe, you, { from: tile });
    if (!odds) continue;
    const back = shotOdds(state, you, foe, { at: tile, gun: you.guns[0]! });
    const metres = metresOf(tile, you.tile);
    const off = Math.max(0, wants[0] - metres, metres - wants[1]);
    const hidden = shieldFrom(groundOf(state.arena, state.cover), tile, you.tile).level;
    const score =
      odds.tenths * 3 +
      (foe.role === "flanker" && odds.shield === "none" ? 9 : 0) +
      (hidden === "full" ? 6 : hidden === "half" ? 5 : 0) * (foe.role === "gunner" ? 1.6 : 1) -
      (back?.tenths ?? 0) * 1.1 -
      off * 0.9 -
      cost * 0.35;
    if (!best || score > best.score + 1e-9) best = { path: way(near, tile), odds, score };
  }
  // A poor shot now is worth less than a clear one next turn.
  if (foe.role === "flanker" && (!best || best.odds.tenths <= 3)) {
    const round = roundTheSide(state, foe);
    if (round) return round;
  }
  if (!best) return advance(state, foe, foe.role === "flanker" ? "circle" : "close", wants[0]);
  const pins = foe.role === "gunner" && best.odds.shield !== "none";
  const flanks = foe.role === "flanker" && best.odds.shield === "none" && best.path.length > 1;
  return {
    id: foe.id,
    kind: pins ? "pin" : flanks ? "flank" : "shoot",
    path: best.path,
    odds: best.odds,
    damage: damageRange(gunOf(gun).damage, you.armor),
  };
}

/** Two squares' worth of running to somewhere with nothing between them and the player. */
function roundTheSide(state: Skirmish, foe: Fighter): Plan | null {
  const you = youIn(state);
  const far = reachOf(state, foe, 2);
  const open = [...far.values()]
    .filter(({ tile }) => {
      const metres = metresOf(tile, you.tile);
      return metres > 3 && shotOdds(state, foe, you, { from: tile })?.shield === "none";
    })
    .sort((a, b) => a.cost - b.cost)[0];
  if (!open) return null;
  return {
    id: foe.id,
    kind: "circle",
    path: pathTo(far, open.tile) ?? [foe.tile],
    odds: null,
    damage: null,
  };
}

/** As near as two actions bring them, out of sight of the player where that costs little. */
function advance(state: Skirmish, foe: Fighter, kind: Plan["kind"], stop: number): Plan {
  const you = youIn(state);
  const far = reachOf(state, foe, 2);
  const left = walkTo(state, you.tile);
  const ground = groundOf(state.arena, state.cover);
  let best = { tile: foe.tile, score: Infinity };
  for (const { tile, cost } of far.values()) {
    const togo = left.get(tileKey(tile))?.cost;
    if (togo === undefined) continue;
    const hidden = shieldFrom(ground, tile, you.tile).level;
    const score =
      Math.max(0, togo - stop / 2) * 2 +
      (hidden === "full" ? 0 : hidden === "half" ? 1 : 2.5) +
      cost * 0.1;
    if (score < best.score - 1e-9) best = { tile, score };
  }
  return {
    id: foe.id,
    kind: tileKey(best.tile) === tileKey(foe.tile) ? "wait" : kind,
    path: pathTo(far, best.tile) ?? [foe.tile],
    odds: null,
    damage: null,
  };
}

/** Everybody's plans, each made knowing where whoever goes before them will be. */
export function plans(state: Skirmish): Plan[] {
  const ahead: Skirmish = { ...state, fighters: { ...state.fighters } };
  return standing(state, "them").map((foe) => {
    const plan = planFor(ahead, ahead.fighters[foe.id]!);
    ahead.fighters[foe.id] = { ...ahead.fighters[foe.id]!, tile: plan.path.at(-1)! };
    return plan;
  });
}

/** What the player would be facing from another square. */
export function plansFrom(state: Skirmish, tile: Tile): Plan[] {
  const you = youIn(state);
  return plans({
    ...state,
    fighters: { ...state.fighters, you: { ...you, tile, hunkered: false, pinnedBy: null } },
  });
}

/** Whether somebody could be finished by hand from where the player stands. */
export const finishable = (state: Skirmish, foe: Fighter) =>
  !foe.down &&
  beside(youIn(state).tile, foe.tile) &&
  (foe.staggered || foe.hp <= foe.hpMax * SKIRMISH.takedown.share);
