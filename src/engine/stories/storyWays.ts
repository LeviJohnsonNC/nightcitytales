/** One different, possible approach after a miss. A way changes how a
 * character can tackle a particular problem. It cannot open a closed room,
 * skip a condition, lower the author's DV or grant the next step for free. */
import { readyForCheck, type Ready } from "../homeRoom/ready";
import { stepsHere, type StoryNow, type Standing } from "./storyNow";
import type { StoryMove } from "./storyMoves";
import type { Story, StoryStep } from "./storyTypes";

export type Means = {
  role?: string;
  carried: readonly string[];
  installed: readonly string[];
  wirehead?: string;
  ready?: Ready | null;
};

export const METHODS = ["press", "research", "picks", "tool", "partner", "distance"] as const;
export type Method = (typeof METHODS)[number];
type Action = { via: Method; reason: string; words: string; skill: string };
export type Approach = Action & { risk: string };

/** A method changes the action. It may still use the same Skill.
 * The player's live gear, present company and unused preparation decide
 * which ones they can take. */
function option(via: Method, m: Means): Action | undefined {
  switch (via) {
    case "press":
      if (m.role === "media")
        return {
          via,
          reason: "You’re a Media. You can protect a source.",
          words: "I leave a private tip line with the students. I’ll keep names out of print.",
          skill: "conversation",
        };
      break;
    case "research":
      if (readyForCheck(m.ready, "library_search"))
        return {
          via,
          reason: `${m.ready!.label}. You still have your research.`,
          words: "I check my notes against the campus archives for a connection.",
          skill: "library_search",
        };
      break;
    case "picks": {
      const tool = m.carried.includes("lock_picking_set") ? "Lock Picking Set" : null;
      if (tool)
        return {
          via,
          reason: `${tool} ready. You can work by touch.`,
          words: `I use my ${tool} to feel for the pins in the lock.`,
          skill: "pick_lock",
        };
      break;
    }
    case "tool":
      if (m.installed.includes("tool_hand"))
        return {
          via,
          reason: "The drill in your Tool Hand can get through the rivets.",
          words: "I drill through the rivets with my Tool Hand.",
          skill: "basic_tech",
        };
      break;
    case "partner":
      if (m.wirehead)
        return {
          via,
          reason: `${m.wirehead} knows locks and is here to help.`,
          words: `I ask ${m.wirehead} to hold the latch while I take the hinges off.`,
          skill: "basic_tech",
        };
      break;
    case "distance": {
      const lens = m.installed.includes("teleoptics")
        ? "TeleOptics"
        : m.carried.includes("binoculars")
          ? "binoculars"
          : null;
      if (lens)
        return {
          via,
          reason: `You can watch from farther away with your ${lens}.`,
          words: `I cross the street and use my ${lens} to watch the doors from cover.`,
          skill: "perception",
        };
      break;
    }
  }
  return undefined;
}

/** On the first try these stay private. Log a tool or a contact already used
 * so that repeating the very same action cannot bring the step back. */
export function usingMethod(input: string, options: readonly Approach[]) {
  const words = input.trim().toLowerCase();
  if (
    !words ||
    /\b(?:without|never|won't|don't|do not|can't|what if|maybe|instead of|or)\b|[?]/.test(words)
  )
    return;
  return options.find((a) => {
    if (a.words.toLowerCase() === words) return true;
    switch (a.via) {
      case "press":
        return /\b(?:off the record|tip line|protect (?:a|my|the) source|keep .{1,20}out of print|anonymous tip)\b/.test(
          words,
        );
      case "research":
        return /\b(?:archiv\w*|my (?:notes|research)|cross[- ]reference)\b/.test(words);
      case "picks":
        return /\b(?:pick (?:the |this |that |its )?lock|lock ?picks?|picking set|feel .{0,14}pins)\b/.test(
          words,
        );
      case "tool":
        return /\b(?:drill|tool hand|rivets)\b/.test(words);
      case "partner":
        return /\b(?:hinges|hold the latch|my partner|wirehead)\b/.test(words);
      case "distance":
        return /\b(?:binoculars|teleoptics|long lens|zoom|magnification)\b/.test(words);
    }
  });
}

export function availableMethods(step: StoryStep, m: Means): Approach[] {
  return (step.another ?? []).flatMap(({ via, risk }) => {
    const act = option(via, m);
    return act ? [{ ...act, risk }] : [];
  });
}

export const missedWith = (step: StoryStep, via: string | undefined) =>
  step.another?.find((a) => a.via === via) ?? step.miss;

/** Look behind just today's lockout. Every other condition, physical
 * location, interruption, opponent and previous success still applies. */
export function secondTries(
  story: Story,
  moves: readonly StoryMove[],
  now: StoryNow,
  at: Standing,
  means: Means,
) {
  if (!now.shut.size || now.over) return [];
  const today = (moves[0]?.day ?? 0) + now.day;
  return stepsHere(story, { ...now, shut: new Set() }, at).flatMap((step) => {
    if (
      !step.another ||
      !now.shut.has(step.id) ||
      step.final ||
      step.ends ||
      !step.roll ||
      !("dv" in step.roll)
    )
      return [];
    const tried = moves.filter((m) => m.day === today && m.missed?.includes(step.id));
    if (tried.length !== 1) return [];
    const methods = availableMethods(step, means).filter((a) => a.via !== tried[0]?.via);
    return methods.length ? [{ step, methods }] : [];
  });
}
