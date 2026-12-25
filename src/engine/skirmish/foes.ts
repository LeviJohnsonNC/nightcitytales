/** What everybody but the player means to do.
 *
 * Nothing here rolls a die: the same ground and the same people always give the same
 * plans. So the plans the player is shown, and the ones they would face from a square they
 * have not walked to yet, are the ones that will be carried out. */
import { applyCoverDamage } from "../cover";
import { pathTo, type Tile } from "../grid";
import { dangersOf, stops } from "./dangers";
import { outOfIt } from "./room";
import { lobAt } from "./lobs";
import { getClear, pushItOver, withTheRoom } from "./schemes";
import { beside, damageRange, metresOf, shotOdds, strikeOdds } from "./odds";
import { bladeOf, gunOf, SKIRMISH } from "./rules";
import { advance, bestShot, wantsOf } from "./spots";
import { TACTICS } from "./tactics";
import type { Fighter, Plan, Skirmish } from "./types";
import { mannerIn, prey, rank, reachOf, rivals, standing, youIn } from "./who";
import { flight } from "./nerve";
import { movedTo, notices, quietly, searchFor } from "./stealth";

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
  if (who.burning) return { ...stay("douse"), path: outOfIt(state, who) };
  if (who.staggered) return stay("reel");
  if (who.trouble) return stay("fetch");
  if (!closest) {
    if (who.side !== "them" || who.turned || !state.hidden) return stay("wait");
    return (
      flight(state, who) ??
      getClear(state, who, who) ??
      // Seeing to their own does not wait for anybody to be found.
      (mannerIn(who) === "medic" ? TACTICS.medic!(state, who, [], who) : null) ??
      searchFor(state, who)
    );
  }
  const runs = flight(state, who);
  if (runs) return runs;
  const out = getClear(state, who, closest);
  if (out) return out;
  const manner = mannerIn(who);
  const own = manner && TACTICS[manner]?.(state, who, against, closest);
  if (own) return own;

  if (who.blade) {
    const hit = strikeFrom(state, who, against);
    if (hit) return hit;
    const target = prey(state, who, closest);
    const over = pushItOver(state, who, target);
    if (over) return over;
    return advance(state, who, target, "close", 0);
  }
  const best = bestShot(state, who, against, {
    hides: manner === "gunner" ? 1.6 : 1,
    open: manner === "flanker" ? 9 : 0,
  });
  const after = best?.target ?? prey(state, who, closest);
  const lob = lobAt(state, who, after, best);
  if (lob) return lob;
  const scheme = withTheRoom(state, who, after, best);
  if (scheme) return scheme;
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
  const open = stops(state, who, far)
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
    const at = stops(state, who, near)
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
    // Whoever finds the player tells everybody after them.
    if (ahead.hidden && plan.path.some((tile) => notices(ahead, { ...foe, tile })))
      ahead.hidden = null;
    ahead.fighters[foe.id] = { ...ahead.fighters[foe.id]!, tile: plan.path.at(-1)! };
    if (plan.lob) ahead.lobs = [...(ahead.lobs ?? []), { id: foe.id, by: foe.id, ...plan.lob }];
    const gone = plan.breaks && state.arena.cover?.find((c) => c.id === plan.breaks);
    if (gone) ahead.cover = applyCoverDamage(gone, ahead.cover, WRECKS).damageMap;
    // Nobody after them bothers with something that is already on its way up.
    else if (plan.thing) {
      const { id, pieces } = dangersOf(state.arena).get(plan.thing)!;
      const fuse = {
        id,
        pieces: pieces.map((p) => p.id),
        kind: "cooks",
        by: foe.id,
        side: "them",
      } as const;
      ahead.fuses = [...ahead.fuses, fuse];
    }
    return plan;
  });
}
/** Enough to take anything on the floor apart. */
export const WRECKS = SKIRMISH.grenade.cover;

/** What the player would be facing from another square. */
export const plansFrom = (state: Skirmish, tile: Tile): Plan[] => plans(movedTo(state, tile));

/** Whether somebody could be finished by hand from where the player stands. */
export const finishable = (state: Skirmish, foe: Fighter) =>
  quietly(state, foe) ||
  (!foe.down &&
    foe.side === "them" &&
    beside(youIn(state).tile, foe.tile) &&
    (foe.staggered || foe.trouble === "dropped" || foe.hp <= foe.hpMax * SKIRMISH.takedown.share));
