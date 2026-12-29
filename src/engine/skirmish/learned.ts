/** What somebody showed the player how to do, once a fight, for as long as they live
 * (`skirmish.json`'s `learned`). It is the friend's half of what the two of them did together
 * (`pairs.ts`), in the player's own hands, so it is there with nobody beside them.
 *
 * Like that it is made of what anybody can do, with the chance it always has. */
import { burnable } from "./dangers";
import { goFor, refusal } from "./fight";
import { groundOf, sees } from "./ground";
import { metresOf, shotOdds } from "./odds";
import { SKIRMISH, type FriendRole } from "./rules";
import type { Turn } from "./turn";
import type { Fighter, Skirmish } from "./types";
import { standing, youIn } from "./who";

const L = SKIRMISH.learned;

export const learnedCost = (as: FriendRole) =>
  (L.cost as Partial<Record<FriendRole, number>>)[as] ?? 1;
export const learnedNeeds = (as: FriendRole) => as !== "sawbones";

const armed = (f: Fighter) => burnable(f) && f.guns.length > 0;

/** Why they cannot, or null when they can. */
export function learnedRefusal(state: Skirmish, targetId?: string): string | null {
  const { learned } = state;
  if (!learned || state.lent) return "Nobody ever showed you how.";
  if (learned.used) return "You've done that already.";
  if (state.actions < learnedCost(learned.as)) return "No actions left.";
  const you = youIn(state);
  if (learned.as === "sawbones")
    return you.hp < you.hpMax ? null : "There's nothing wrong with you.";
  const target = targetId ? state.fighters[targetId] : undefined;
  if (!target || target.down || target.side !== "them") return "Pick somebody.";
  if (learned.as === "trigger") return refusal(state, { kind: "shoot", targetId: target.id });
  if (learned.as === "bruiser") return refusal(state, { kind: "strike", targetId: target.id });
  if (!armed(target)) return "They have no gun to stop.";
  if (metresOf(you.tile, target.tile) > L.far) return "Too far off.";
  return sees(groundOf(state.arena, state.cover), you.tile, target.tile)
    ? null
    : "You have to see them.";
}
/** The chance of it, for the one that is a shot. A blow has the chance a blow has. */
export const learnedOdds = (state: Skirmish, targetId: string) =>
  shotOdds(state, { ...youIn(state), marks: targetId }, state.fighters[targetId]!);

export function doLearned(turn: Turn, targetId?: string) {
  const { state, you } = turn;
  const { as, from } = state.learned!;
  // Somebody on their back is there to be finished, so that is the end of the turn.
  turn.spend(as === "bruiser" ? state.actions : learnedCost(as));
  state.learned = { as, from, used: true };
  const target = targetId ? state.fighters[targetId]! : null;
  turn.say({ type: "learned", id: you.id, as, from, ...(target && { targetId: target.id }) });
  if (as === "sawbones") {
    const healed = Math.min(L.heals, you.hpMax - you.hp);
    you.hp += healed;
    turn.say({ type: "mend", id: you.id, targetId: you.id, healed, hp: you.hp });
    return;
  }
  if (as === "trigger") {
    you.marks = target!.id;
    turn.fire(you, target!);
    you.marks = null;
    state.shots++;
  } else if (as === "bruiser") {
    goFor(turn, target!);
    if (!target!.down && !you.down) turn.stagger(target!, you.tile, true);
  } else {
    turn.trouble(target!, "jammed");
    // One of them gives the next one the idea.
    const next = standing(state, "them")
      .filter((f) => f.id !== target!.id && armed(f) && !f.trouble)
      .map((f) => ({ f, far: metresOf(f.tile, target!.tile) }))
      .filter(({ far }) => far <= L.arc)
      .sort((a, b) => a.far - b.far)[0];
    if (next) turn.trouble(next.f, "jammed");
  }
}
