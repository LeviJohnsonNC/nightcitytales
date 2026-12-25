/** What each of the harder ones means to do. Every one of these can be seen coming, and
 * every one of them has something that beats it. */
import { pathTo, type Tile } from "../grid";
import { stops } from "./dangers";
import { groundOf, sees, shieldFrom } from "./ground";
import { beside, damageRange, metresOf, shotOdds, strikeOdds } from "./odds";
import { bladeOf, gunOf, SKIRMISH, type Breach } from "./rules";
import { advance, bestShot, spotsOf, wantsOf } from "./spots";
import { sprayOf } from "./streams";
import type { Fighter, Plan, Skirmish } from "./types";
import { prey, rank, reachOf, youIn } from "./who";

const T = SKIRMISH.tricks;
type Tactic = (
  state: Skirmish,
  who: Fighter,
  against: readonly Fighter[],
  closest: Fighter,
) => Plan | null;
const does = (
  who: Fighter,
  target: Fighter,
  kind: Plan["kind"],
  path: Tile[],
  more: Partial<Plan> = {},
): Plan => ({ id: who.id, targetId: target.id, kind, path, odds: null, damage: null, ...more });
const fires = (who: Fighter, target: Fighter) =>
  damageRange(gunOf(who.guns[who.gun]!).damage, target.armor);

/** Lines somebody up from as far off as there is, and fires at them the turn after if
 * nothing has come between the two of them since. */
const sniper: Tactic = (state, who, against, closest) => {
  const marked = against.find((f) => f.id === who.marks);
  const odds = marked && shotOdds(state, who, marked);
  if (marked && odds)
    return does(who, marked, "snipe", [who.tile], { odds, damage: fires(who, marked) });
  // Somebody else's hands on the gun are in more of a hurry.
  if (who.turned) return null;
  const best = bestShot(state, who, against, { hides: 1.4 });
  if (best) return does(who, best.target, "mark", best.path);
  return advance(state, who, prey(state, who, closest), "close", wantsOf(who)[0]!);
};

/** Walks straight at whoever it is with the shield up, and puts it into them. */
const shield: Tactic = (state, who, against, closest) => {
  const near = reachOf(state, who, 1);
  for (const target of [...against].sort((a, b) => rank(a) - rank(b))) {
    const at = stops(state, who, near)
      .filter((r) => beside(r.tile, target.tile))
      .sort((a, b) => a.cost - b.cost)[0];
    if (at)
      return does(who, target, "bash", pathTo(near, at.tile) ?? [who.tile], {
        odds: strikeOdds(who, target),
        damage: damageRange(bladeOf(who.blade!).damage, target.armor),
      });
  }
  const target = prey(state, who, closest);
  const on = advance(state, who, target, "shoot", 0, 1);
  const odds = shotOdds(state, who, target, { from: on.path.at(-1)! });
  return odds
    ? { ...on, odds, damage: fires(who, target) }
    : advance(state, who, target, "close", 0);
};

/** Cuts whoever is near enough to reach, and shoots at them on the way when nobody is. */
const chromer: Tactic = (state, who, against) => {
  const near = reachOf(state, who, 1);
  for (const target of [...against].sort((a, b) => rank(a) - rank(b))) {
    const at = stops(state, who, near)
      .filter((r) => beside(r.tile, target.tile))
      .sort((a, b) => a.cost - b.cost)[0];
    if (at && !who.pinnedBy)
      return does(who, target, "strike", pathTo(near, at.tile) ?? [who.tile], {
        odds: strikeOdds(who, target),
        damage: damageRange(bladeOf(who.blade!).damage, target.armor),
      });
  }
  const best = bestShot(state, who, against, { hides: 0.6, open: 4 });
  return best
    ? does(who, best.target, "shoot", best.path, {
        odds: best.odds,
        damage: fires(who, best.target),
      })
    : null;
};

/** Takes whatever is in the way to pieces along with whoever is behind it, and then has to
 * let the gun cool. */
const heavy: Tactic = (state, who, against, closest) => {
  if (who.spent) return advance(state, who, prey(state, who, closest), "cool", 8, 1);
  const best = bestShot(state, who, against, { hides: 0 });
  if (!best) return advance(state, who, prey(state, who, closest), "close", 4);
  const { coverId } = best.odds;
  return does(who, best.target, "chew", best.path, {
    odds: best.odds,
    damage: fires(who, best.target),
    ...(coverId && { breaks: coverId }),
  });
};

/** What burning somebody's chrome does to them. */
export const burnOf = (state: Skirmish, target: Fighter): [number, number] => {
  const [least, most] = T.breach.burn as [number, number];
  const less = target.id === "you" && state.traits?.includes("shielded") ? SKIRMISH.traits.burn : 1;
  return [Math.round(least * less), Math.round(most * less)];
};
/** What a netrunner does next. Nothing that would come to nothing. */
export function nextBreach(state: Skirmish, who: Fighter, target: Fighter): Breach {
  if (target.id !== "you") return "burn";
  const you = youIn(state);
  const { order } = T.breach;
  for (let i = 0; i < order.length; i++) {
    const how = order[(who.breaches + i) % order.length] as Breach;
    if (how === "eject" && !you.loaded[you.gun]) continue;
    if (how === "lock" && state.traits?.includes("shielded")) continue;
    if (how === "lock" && state.special < 1 && !Object.values(state.chrome).some(Boolean)) continue;
    return how;
  }
  return "burn";
}
/** Keeps out of sight, near enough to reach somebody's chrome through whatever is between
 * them. */
const netrunner: Tactic = (state, who, against, closest) => {
  const target = prey(state, who, closest);
  const near = reachOf(state, who, 1);
  const ground = groundOf(state.arena, state.cover);
  const wants = wantsOf(who);
  let best: { tile: Tile; score: number } | null = null;
  for (const { tile, cost } of spotsOf(state, near, who)) {
    const metres = metresOf(tile, target.tile);
    if (metres > T.breach.metres) continue;
    const hidden = shieldFrom(ground, tile, target.tile).level;
    const score =
      (sees(ground, tile, target.tile) ? 0 : 9) +
      (hidden === "full" ? 4 : hidden === "half" ? 2.5 : 0) -
      Math.max(0, wants[0]! - metres) * 1.2 -
      cost * 0.3;
    if (!best || score > best.score + 1e-9) best = { tile, score };
  }
  if (!best) return advance(state, who, target, "close", T.breach.metres - 4);
  const how = nextBreach(state, who, target);
  return does(who, target, "breach", pathTo(near, best.tile) ?? [who.tile], {
    how,
    ...(how === "burn" && { damage: burnOf(state, target) }),
  });
};

/** Gets somebody back up, or sews somebody together, before thinking of shooting. */
const medic: Tactic = (state, who, against) => {
  if (who.turned) return null;
  const near = reachOf(state, who, 1);
  const friends = state.order
    .map((id) => state.fighters[id]!)
    .filter((f) => f.side === who.side && f.id !== who.id && !f.gone && !f.gaveUp);
  const to = (f: Fighter) =>
    stops(state, who, near)
      .filter((r) => beside(r.tile, f.tile))
      .sort((a, b) => a.cost - b.cost)[0];
  const fallen = friends
    .filter((f) => f.down && !f.beyond)
    .sort((a, b) => metresOf(who.tile, a.tile) - metresOf(who.tile, b.tile));
  for (const f of fallen) {
    const at = to(f);
    if (at) return does(who, f, "raise", pathTo(near, at.tile) ?? [who.tile]);
  }
  if (fallen.length && !who.pinnedBy)
    return { ...advance(state, who, fallen[0]!, "raise", 2), targetId: fallen[0]!.id };
  const hurt = friends
    .filter((f) => !f.down && !flying(f) && f.hp <= f.hpMax * T.medic.under)
    .sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax);
  for (const f of hurt) {
    const at = to(f);
    if (at) return does(who, f, "mend", pathTo(near, at.tile) ?? [who.tile]);
  }
  const best = bestShot(state, who, against, { hides: 1.8 });
  return best
    ? does(who, best.target, "shoot", best.path, {
        odds: best.odds,
        damage: fires(who, best.target),
      })
    : null;
};
/** Gets near enough and lets go. Nothing the player is behind makes any difference to it. */
const burner: Tactic = (state, who, against, closest) => {
  const gun = who.guns[who.gun]!;
  const { stream } = gunOf(gun);
  const near = reachOf(state, who, 1);
  const ground = groundOf(state.arena, state.cover);
  let best: { target: Fighter; tile: Tile; area: Tile[]; score: number } | null = null;
  for (const target of against)
    for (const { tile, cost } of spotsOf(state, near, who)) {
      if (metresOf(tile, target.tile) > stream! || !sees(ground, tile, target.tile)) continue;
      const { tiles, people } = sprayOf(state, tile, target.tile, gun);
      if (
        !who.turned &&
        people.some((id) => id !== who.id && state.fighters[id]!.side === who.side)
      )
        continue;
      const score = -rank(target) * 3 - cost * 0.35 - metresOf(tile, target.tile) * 0.1;
      if (!best || score > best.score + 1e-9) best = { target, tile, area: tiles, score };
    }
  if (!best) return advance(state, who, prey(state, who, closest), "close", wantsOf(who)[0]!);
  return does(who, best.target, "torch", pathTo(near, best.tile) ?? [who.tile], {
    odds: shotOdds(state, who, best.target, { from: best.tile }),
    damage: fires(who, best.target),
    area: best.area,
  });
};
const flying = (f: Fighter) => f.role === "drone";

export const TACTICS: Partial<Record<Fighter["role"], Tactic>> = {
  sniper,
  shield,
  chromer,
  heavy,
  netrunner,
  medic,
  burner,
};
