/** What everybody but the player means to do.
 *
 * Nothing here rolls a die: the same ground and the same people always give the same
 * plans. So the plans the player is shown, and the ones they would face from a square they
 * have not walked to yet, are the ones that will be carried out. */
import { applyCoverDamage } from "../cover";
import { pathTo, type Tile } from "../grid";
import { beside, damageRange, metresOf, shotOdds, strikeOdds } from "./odds";
import { bladeOf, gunOf, SKIRMISH } from "./rules";
import { advance, bestShot, wantsOf } from "./spots";
import { TACTICS } from "./tactics";
import type { Fighter, Plan, Skirmish } from "./types";
import { mannerIn, prey, rank, reachOf, rivals, standing, youIn } from "./who";
import { flight } from "./nerve";

export function planFor(state: Skirmish, who: Fighter): Plan {
  const against = rivals(state, who);
  // Whoever is nearest is who they go for when there is nobody to shoot.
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
  const runs = flight(state, who);
  if (runs) return runs;
  const manner = mannerIn(who);
  const own = manner && TACTICS[manner]?.(state, who, against, closest);
  if (own) return own;

  if (who.blade) {
    const hit = strikeFrom(state, who, against);
    if (hit) return hit;
    return advance(state, who, prey(state, who, closest), "close", 0);
  }
  const best = bestShot(state, who, against, {
    hides: manner === "gunner" ? 1.6 : 1,
    open: manner === "flanker" ? 9 : 0,
  });
  const after = best?.target ?? prey(state, who, closest);
  // A poor shot now is worth less than a clear one next turn.
  if (manner === "flanker" && !who.pinnedBy && (!best || best.odds.tenths <= 3)) {
    const round = roundTheSide(state, who, after);
    if (round) return round;
  }
  if (!best)
    return advance(state, who, after, manner === "flanker" ? "circle" : "close", wantsOf(who)[0]!);
  const pins = manner === "gunner" && best.odds.shield !== "none" && !who.turned;
  const flanks = manner === "flanker" && best.odds.shield === "none" && best.path.length > 1;
  return {
    id: who.id,
    targetId: best.target.id,
    kind: pins ? "pin" : flanks ? "flank" : "shoot",
    path: best.path,
    odds: best.odds,
    damage: damageRange(gunOf(who.guns[who.gun]!).damage, best.target.armor),
  };
}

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
/** Whoever they can get beside and swing at, the player before anybody. */
function strikeFrom(state: Skirmish, who: Fighter, against: readonly Fighter[]): Plan | null {
  const near = reachOf(state, who, 1);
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
        path: pathTo(near, at.tile) ?? [who.tile],
        odds: strikeOdds(who, target),
        damage: damageRange(bladeOf(who.blade!).damage, target.armor),
      };
  }
  return null;
}

/** Everybody's plans, each made knowing where whoever goes before them will be, and what
 * will be left to hide behind. */
export function plans(state: Skirmish): Plan[] {
  const ahead: Skirmish = { ...state, fighters: { ...state.fighters } };
  return standing(state, "them").map((foe) => {
    const plan = planFor(ahead, ahead.fighters[foe.id]!);
    ahead.fighters[foe.id] = { ...ahead.fighters[foe.id]!, tile: plan.path.at(-1)! };
    const gone = plan.breaks && state.arena.cover?.find((c) => c.id === plan.breaks);
    if (gone) ahead.cover = applyCoverDamage(gone, ahead.cover, WRECKS).damageMap;
    return plan;
  });
}
/** Enough to take anything on the floor apart. */
export const WRECKS = SKIRMISH.grenade.cover;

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
  (foe.staggered || foe.trouble === "dropped" || foe.hp <= foe.hpMax * SKIRMISH.takedown.share);
