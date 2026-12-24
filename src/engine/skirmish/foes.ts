/** What everybody but the player means to do.
 *
 * Nothing here rolls a die: the same ground and the same people always give the same
 * plans. So the plans the player is shown, and the ones they would face from a square they
 * have not walked to yet, are the ones that will be carried out. */
import { reachableTiles, centreOf, pathTo, tileKey, type ReachField, type Tile } from "../grid";
import { groundOf, shieldFrom } from "./ground";
import { beside, damageRange, metresOf, shotOdds, strikeOdds } from "./odds";
import { bladeOf, gunOf, SKIRMISH, specOf } from "./rules";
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
export function walkTo(state: Skirmish, tile: Tile): ReachField {
  return reachableTiles({ arena: state.arena, cover: state.cover, from: tile, allowance: 99 });
}
/** Whoever somebody would shoot at, the player first. Not their own side, unless somebody
 * else has their hands. */
const rivals = (state: Skirmish, who: Fighter) =>
  who.turned
    ? standing(state, who.side).filter((f) => f.id !== who.id)
    : standing(state, who.side === "you" ? "them" : "you");

export function planFor(state: Skirmish, who: Fighter): Plan {
  const against = rivals(state, who);
  const near = reachOf(state, who, 1);
  // Whoever is nearest on foot is who they go for when there is nobody to shoot.
  const closest = [...against].sort(
    (a, b) => metresOf(who.tile, a.tile) - metresOf(who.tile, b.tile),
  )[0];
  const stay = (kind: Plan["kind"]): Plan => ({
    id: who.id,
    targetId: (closest ?? who).id,
    kind,
    path: [who.tile],
    odds: null,
    damage: null,
  });
  if (who.staggered) return stay("reel");
  if (who.trouble) return stay("fetch");
  if (!closest) return stay("wait");
  const way = (field: ReachField, tile: Tile) => pathTo(field, tile) ?? [who.tile];

  if (who.blade) {
    for (const target of [...against].sort((a, b) => rank(a) - rank(b))) {
      const at = beside(who.tile, target.tile)
        ? { tile: who.tile, cost: 0 }
        : [...near.values()]
            .filter((r) => beside(r.tile, target.tile))
            .sort((a, b) => a.cost - b.cost)[0];
      if (at)
        return {
          id: who.id,
          targetId: target.id,
          kind: "strike",
          path: way(near, at.tile),
          odds: strikeOdds(who, target),
          damage: damageRange(bladeOf(who.blade).damage, target.armor),
        };
    }
    return advance(state, who, prey(state, who, closest), "close", 0);
  }

  const gun = who.guns[who.gun]!;
  const wants = specOf(who.role as never).wants ?? [2, 16];
  const ground = groundOf(state.arena, state.cover);
  // Somebody being shot at keeps still if they can.
  const spots = who.pinnedBy ? [near.get(tileKey(who.tile))!] : [...near.values()];
  let best: { target: Fighter; path: Tile[]; odds: Odds; score: number } | null = null;
  for (const target of against)
    for (const { tile, cost } of spots) {
      const odds = shotOdds(state, who, target, { from: tile });
      if (!odds) continue;
      const theirs = target.guns[0];
      const back = theirs ? shotOdds(state, target, who, { at: tile, gun: theirs }) : null;
      const metres = metresOf(tile, target.tile);
      const off = Math.max(0, wants[0] - metres, metres - wants[1]);
      const hidden = shieldFrom(ground, tile, target.tile).level;
      const score =
        odds.tenths * 3 +
        (who.role === "flanker" && odds.shield === "none" ? 9 : 0) +
        (hidden === "full" ? 6 : hidden === "half" ? 5 : 0) * (who.role === "gunner" ? 1.6 : 1) -
        (back?.tenths ?? 0) * 1.1 -
        off * 0.9 -
        cost * 0.35 -
        rank(target) * 3;
      if (!best || score > best.score + 1e-9)
        best = { target, path: way(near, tile), odds, score };
    }
  const after = best?.target ?? prey(state, who, closest);
  // A poor shot now is worth less than a clear one next turn.
  if (who.role === "flanker" && !who.pinnedBy && (!best || best.odds.tenths <= 3)) {
    const round = roundTheSide(state, who, after);
    if (round) return round;
  }
  if (!best)
    return advance(state, who, after, who.role === "flanker" ? "circle" : "close", wants[0]);
  const pins = who.role === "gunner" && best.odds.shield !== "none" && !who.turned;
  const flanks = who.role === "flanker" && best.odds.shield === "none" && best.path.length > 1;
  return {
    id: who.id,
    targetId: best.target.id,
    kind: pins ? "pin" : flanks ? "flank" : "shoot",
    path: best.path,
    odds: best.odds,
    damage: damageRange(gunOf(gun).damage, best.target.armor),
  };
}
/** They came for the player. Anybody else is in the way. */
const rank = (f: Fighter) => (f.role === "you" ? 0 : f.role === "turret" ? 2 : 1);
const prey = (state: Skirmish, who: Fighter, closest: Fighter) =>
  who.side === "them" && !who.turned ? youIn(state) : closest;

/** Two squares' worth of running to somewhere with nothing between them and whoever it is. */
function roundTheSide(state: Skirmish, who: Fighter, target: Fighter): Plan | null {
  const far = reachOf(state, who, 2);
  const open = [...far.values()]
    .filter(({ tile }) => {
      const metres = metresOf(tile, target.tile);
      return metres > 3 && shotOdds(state, who, target, { from: tile })?.shield === "none";
    })
    .sort((a, b) => a.cost - b.cost)[0];
  if (!open) return null;
  return {
    id: who.id,
    targetId: target.id,
    kind: "circle",
    path: pathTo(far, open.tile) ?? [who.tile],
    odds: null,
    damage: null,
  };
}

/** As near as two actions bring them, out of sight where that costs little. */
function advance(
  state: Skirmish,
  who: Fighter,
  target: Fighter,
  kind: Plan["kind"],
  stop: number,
): Plan {
  const far = reachOf(state, who, 2);
  const left = walkTo(state, target.tile);
  const ground = groundOf(state.arena, state.cover);
  let best = { tile: who.tile, score: Infinity };
  for (const { tile, cost } of far.values()) {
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
    kind: tileKey(best.tile) === tileKey(who.tile) ? "wait" : kind,
    path: pathTo(far, best.tile) ?? [who.tile],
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
  foe.side === "them" &&
  beside(youIn(state).tile, foe.tile) &&
  (foe.staggered ||
    foe.trouble === "dropped" ||
    foe.hp <= foe.hpMax * SKIRMISH.takedown.share);
