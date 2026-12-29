/** What the player and somebody who would bleed for them do together, once a fight.
 * `skirmish.json`'s `pairs` has the numbers.
 *
 * It is made of what anybody can do: a run, a blow, a shot, each with the chance it always has.
 * All it buys is both of them doing theirs at once: it is the friend's turn as well, or an action
 * of theirs when the player tells them what to do. */
import { pathTo, type Tile } from "../grid";
import { burnable, metal } from "./dangers";
import { goFor, refusal } from "./fight";
import { groundOf, shieldFrom } from "./ground";
import { beside, metresOf, shotOdds, strikeOdds } from "./odds";
import { SKIRMISH, type FriendRole } from "./rules";
import type { Turn } from "./turn";
import type { Fighter, Skirmish } from "./types";
import { flies, isMate, reachOf, standing, youIn } from "./who";

const P = SKIRMISH.pairs;

/** Whoever that is, and what they are good at, while they are still up. */
export function pairWith(state: Skirmish): (Fighter & { role: FriendRole }) | null {
  const one = state.pair && !state.lent ? state.fighters[state.pair.id] : undefined;
  return one && isMate(one) ? (one as Fighter & { role: FriendRole }) : null;
}
/** Whether it wants somebody pointing out. */
export const pairNeeds = (as: FriendRole) => as !== "sawbones";

export const pairCost = (as: FriendRole): number => P.cost[as as keyof typeof P.cost] ?? 1;

/** The player's half of it: a shot, or a blow where they have nothing to shoot with. */
const yours = (state: Skirmish, targetId: string) =>
  !refusal(state, { kind: "shoot", targetId })
    ? "shoot"
    : !refusal(state, { kind: "strike", targetId })
      ? "strike"
      : null;
/** The nearest square to somebody that a friend could run to, and the way there. */
function runTo(state: Skirmish, friend: Fighter, to: Tile): Tile[] | null {
  if (beside(friend.tile, to)) return [friend.tile];
  const field = reachOf(state, friend, P.reach);
  const at = [...field.values()]
    .filter((r) => beside(r.tile, to))
    .sort((a, b) => a.cost - b.cost)[0];
  return at ? pathTo(field, at.tile) : null;
}
/** Where a friend would fire from: where they are, or the best place a few steps off. */
function stand(state: Skirmish, friend: Fighter, target: Fighter): Tile[] | null {
  if (shotOdds(state, friend, target)) return [friend.tile];
  const field = reachOf(state, friend, 1);
  const ground = groundOf(state.arena, state.cover);
  const best = [...field.values()]
    .flatMap((r) => {
      const odds = shotOdds(state, { ...friend, tile: r.tile }, target);
      const safe = shieldFrom(ground, r.tile, target.tile).level === "none" ? 0 : 1;
      return odds ? [{ tile: r.tile, score: odds.tenths + safe - r.cost / 20 }] : [];
    })
    .sort((a, b) => b.score - a.score)[0];
  return best ? pathTo(field, best.tile) : null;
}

/** Why the two of them cannot, or null when they can. */
export function pairRefusal(state: Skirmish, targetId?: string): string | null {
  const friend = pairWith(state);
  if (!friend) return "There is nobody here to do that with.";
  if (state.pair!.used) return "You two have done that already.";
  if (friend.down) return "They are down.";
  if (friend.staggered || friend.trouble || friend.turned || friend.pinnedBy)
    return "They are in no state to, just now.";
  if (state.actions < pairCost(friend.role)) return "That takes your whole turn.";
  if (state.mate?.id === friend.id && !state.mate.actions)
    return "They have nothing left this turn.";
  if (friend.role === "sawbones")
    return runTo(state, friend, youIn(state).tile) ? null : "They can't get to you from there.";
  const target = targetId ? state.fighters[targetId] : undefined;
  if (!target || target.down || target.side !== "them") return "Pick somebody.";
  if (!yours(state, target.id)) return "You can't get at them from here.";
  switch (friend.role) {
    case "trigger":
      return stand(state, friend, target) ? null : "They have no line to them.";
    case "bruiser":
      if (flies(target)) return "It is over their head.";
      return runTo(state, friend, target.tile) ? null : "They can't get to them from there.";
    default:
      return metresOf(friend.tile, target.tile) <= P.far ? null : "Too far off for them.";
  }
}
/** Whose guns stop, with somebody in the middle of it. */
export const jammedBy = (state: Skirmish, target: Fighter): Fighter[] =>
  standing(state, "them")
    .filter((f) => metresOf(f.tile, target.tile) <= P.metres)
    .sort((a, b) => metresOf(a.tile, target.tile) - metresOf(b.tile, target.tile))
    .slice(0, P.most);

/** The chance each of them would have, or null for whoever is not rolling for anything. */
export function pairOdds(state: Skirmish, targetId: string) {
  const [friend, target] = [pairWith(state)!, state.fighters[targetId]!];
  const lined = friend.role === "trigger";
  const you = { ...youIn(state), ...(lined && { marks: target.id }) };
  const from = lined ? stand(state, friend, target)?.at(-1) : null;
  const near = friend.role === "bruiser" ? runTo(state, friend, target.tile)?.at(-1) : null;
  return {
    yours: (yours(state, target.id) === "shoot"
      ? shotOdds(state, you, target)
      : strikeOdds({ ...you, tile: beside(you.tile, target.tile) ? you.tile : target.tile }, target)
    )?.tenths,
    theirs: (from
      ? shotOdds(state, { ...friend, tile: from }, target)
      : near
        ? strikeOdds({ ...friend, tile: near }, target)
        : null
    )?.tenths,
  };
}

export function doPair(turn: Turn, targetId?: string) {
  const { state, you } = turn;
  const friend = pairWith(state)!;
  turn.spend(pairCost(friend.role));
  const target = targetId ? state.fighters[targetId]! : null;
  state.pair = { ...state.pair!, used: true, busy: true };
  if (state.mate?.id === friend.id) state.mate = { ...state.mate, actions: state.mate.actions - 1 };
  friend.hunkered = false;
  turn.say({
    type: "pair",
    id: you.id,
    withId: friend.id,
    as: friend.role,
    ...(target && { targetId: target.id }),
  });
  if (friend.role === "sawbones") {
    if (!turn.walk(friend, runTo(state, friend, you.tile)!)) return;
    for (const f of [you, friend]) {
      const healed = Math.min(P.heals, f.hpMax - f.hp);
      f.hp += healed;
      f.dodging = true;
      if (healed) turn.say({ type: "mend", id: friend.id, targetId: f.id, healed, hp: f.hp });
    }
    return turn.say({ type: "dodge", id: you.id });
  }
  if (friend.role === "trigger") {
    if (turn.walk(friend, stand(state, friend, target!)!)) turn.fire(friend, target!);
    // Busy with one of them, and in the sights of the other.
    you.marks = target!.id;
  } else if (friend.role === "bruiser") {
    if (turn.walk(friend, runTo(state, friend, target!.tile)!)) {
      turn.strike(friend, target!);
      turn.stagger(target!, friend.tile, true);
    }
  } else
    for (const f of jammedBy(state, target!))
      if (metal(f)) turn.stagger(f, friend.tile, false);
      else if (burnable(f) && f.guns.length) turn.trouble(f, "jammed");
  // Whatever became of the first half, and wherever that has left whoever it was done to.
  if (state.outcome || you.down || target!.down) {
    you.marks = null;
    return;
  }
  const how = yours({ ...state, actions: 1 }, target!.id);
  if (how === "shoot") {
    turn.fire(you, target!);
    you.marks = null;
    state.shots++;
  } else if (how === "strike") goFor(turn, target!);
}
