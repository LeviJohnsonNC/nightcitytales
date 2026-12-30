/** What a story's own fight is about, when it is about more than who is left standing: what has
 * to be done and by when, who else is on the way, and what anybody in it fights as when that is
 * not what their gun says. Looked up as it starts, on the story as it stands then, so what the
 * player got done beforehand is in it. Pure. */
import type { FoeRole, FriendRole } from "../skirmish/rules";
import type { Asked } from "../skirmish/fight";
import type { Wave } from "../skirmish/types";
import { allOf, firstOf, type StoryNow } from "./storyNow";
import type { Case, Story } from "./storyTypes";

/** `says` is what the player is told they are doing. The rest is what they, and the Game
 * Master, are told of how it came out. People go by their ids in the story. */
export type PlannedGoal = Asked & {
  says: string;
  met: string;
  missed?: string;
  /** Broken, where breaking it was as good as doing it. */
  broke?: string;
  /** Whoever was being looked after went down. */
  hurt?: string;
};
export type FightPlan = {
  goal?: Case<PlannedGoal>[];
  as?: Record<string, FoeRole | FriendRole>;
  waves?: Case<Wave>[];
  /** Whoever of them no money moves. */
  loyal?: string[];
};
/** The same, once it is known which of it holds. */
export type PlanNow = {
  goal?: PlannedGoal;
  as?: Record<string, FoeRole | FriendRole>;
  waves?: Wave[];
  loyal?: string[];
  /** Whoever of the player's own side they are really here for. */
  after?: string;
};

export function planOf(story: Story, fightId: string | undefined, now: StoryNow): PlanNow | null {
  const plan = story.fights.find((f) => f.id === fightId)?.plan;
  if (!plan) return null;
  const goal = firstOf(plan.goal ?? [], now);
  const waves = allOf(plan.waves ?? [], now).map(({ when: _, ...wave }) => wave);
  const about = goal && (({ when: _, ...rest }): PlannedGoal => rest)(goal);
  return {
    ...(about && { goal: about }),
    ...(plan.as && { as: plan.as }),
    ...(waves.length && { waves }),
    ...(plan.loyal && { loyal: plan.loyal }),
  };
}

/** How it came out, off the fight's own row. */
export type GoalEnd = { now: "met" | "missed"; broke?: true; hurt?: true };
/** The same in the story's own words. */
export function goalInWords(goal: PlannedGoal | undefined, end: GoalEnd | undefined): string[] {
  if (!goal || !end) return [];
  const said = end.now === "missed" ? goal.missed : (end.broke && goal.broke) || goal.met;
  return [said, end.hurt && goal.hurt].filter((s): s is string => !!s);
}
