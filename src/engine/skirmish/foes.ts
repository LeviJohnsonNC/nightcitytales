/** What everybody but the player means to do.
 *
 * Nothing here rolls a die: the same ground and the same people always give the same
 * plans. So the plans the player is shown, and the ones they would face from a square they
 * have not walked to yet, are the ones that will be carried out. */
import { applyCoverDamage } from "../cover";
import { pathTo, type Tile } from "../grid";
import { dangersOf, stops } from "./dangers";
import { bossOf, boxed, finishes, landing, wakeable } from "./bosses";
import { dash, keepClose } from "./goals";
import { giveBack, swapIds } from "./mate";
import { CARDS } from "./cards";
import { groundOf, sees } from "./ground";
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

/** The turret somebody turns on in the turn it goes up, for a Tech who has made it that loud:
 * the nearest few who can see it, and nobody with a mind of their own to lose, or in charge. */
export function lured(state: Skirmish, who: Fighter): Fighter | null {
  if (state.loud !== state.round || state.lent) return null;
  const ground = groundOf(state.arena, state.cover);
  const turret = standing(state, "you").find((f) => f.role === "turret");
  if (!turret) return null;
  const off = (f: Fighter) => metresOf(f.tile, turret.tile);
  const falls = standing(state, "them")
    .filter((f) => !f.turned && !f.boss && sees(ground, f.tile, turret.tile))
    .sort((a, b) => off(a) - off(b))
    .slice(0, CARDS.ugly_thing.falls);
  return falls.includes(who) ? turret : null;
}
export function planFor(state: Skirmish, who: Fighter): Plan {
  const plan = whatNow(state, who);
  if (!who.boss || who.staggered) return plan;
  const { wakes = [], every } = bossOf(who.role)!;
  const { bar, spent = every[bar]! - 1 } = who.boss;
  const up = boxed(who)
    ? state.order.filter((id) => wakeable(state.fighters[id]!)).slice(0, wakes[bar] ?? 0)
    : [];
  return {
    ...plan,
    ...(spent + 1 >= every[bar]! && { marks: true as const }),
    ...(up.length && { wakes: up }),
  };
}
function whatNow(state: Skirmish, who: Fighter): Plan {
  const noisy = lured(state, who);
  const against = noisy ? [noisy] : rivals(state, who);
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
  const makes = dash(state, who);
  if (makes) return makes;
  if (who.role === "minded") return keepClose(state, who);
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

/** Where whoever is being looked after will go. */
export const follows = (state: Skirmish): Plan[] =>
  standing(state, "you")
    .filter((f) => f.role === "minded")
    .map((f) => planFor(state, f));
/** Everybody's plans, each made knowing where whoever goes before them will be, and what
 * will be left to hide behind. */
export function plans(state: Skirmish): Plan[] {
  // They are after everybody the way they really are, whoever is being told what to do.
  if (state.lent) return swapIds(plans(giveBack(state)), state.lent.id);
  const ahead: Skirmish = { ...state, fighters: { ...state.fighters } };
  // Whoever is being looked after has moved up before any of them has.
  for (const plan of follows(state))
    ahead.fighters[plan.id] = {
      ...ahead.fighters[plan.id]!,
      tile: plan.path.at(-1)!,
      hunkered: true,
    };
  // And whoever is about to come down somewhere else has come down there.
  for (const omen of state.omens ?? []) {
    const by = ahead.fighters[omen.by]!;
    ahead.fighters[omen.by] = { ...by, tile: landing(ahead, omen, by) };
  }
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
    (!foe.boss || finishes(foe)) &&
    foe.side === "them" &&
    beside(youIn(state).tile, foe.tile) &&
    (!!foe.boss ||
      foe.staggered ||
      foe.trouble === "dropped" ||
      foe.hp <= foe.hpMax * SKIRMISH.takedown.share));
