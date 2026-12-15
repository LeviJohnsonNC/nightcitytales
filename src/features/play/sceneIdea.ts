import type { DispatchIdea } from "./dispatchIdea";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import { SKILLS } from "@/engine/rulesData";
import {
  sceneContextForReview,
  groundedReading,
  reviewScenePlan,
  sceneAim,
  type ScenePlan,
} from "@/engine/scenePlan";
import { sceneIdeaFn } from "@/features/gm/protectionIdea.server";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { protectionRoster } from "./protectionIdea";

// Existing scene orders, Move, attacks, inventory and named Skill Checks
// keep their usual paths. Once a proposal enters review there is no automatic
// fallback to submitting it as a turn, even when the provider is offline.
export function fieldQuestion(input: string) {
  if (input.length > MAX_DISPATCH_TEXT || !input.trim()) return false;
  if (sceneAim(input)) return true;
  const order = input
    .trim()
    .toLowerCase()
    .replace(/^i(?:['’]ll| will| want to)?\s+/, "");
  if (/^(?:use|try|attempt)\s/.test(order)) {
    // "I use [a prop] to …" describes a method. Don't discard the idea
    // on the strength of the first verb or a reference to backup.
    const method = order.replace(/^(?:use|try|attempt)\s+(?:(?:a|an|my)\s+)?/, "");
    if (SKILLS.some(({ name }) => (method + " ").startsWith(name.toLowerCase() + " ")))
      return false;
    return !order.startsWith("use ") || /\b(to|for|so|as|while|until)\b/.test(method);
  }
  if (
    /^(?:skill check|roll (?:a |my )?\w+ check|backup|crew radio|eat|drink|equip|take|secure|leave|move|advance|go|run|dash|walk|step|end|charge|draw|attack|aim|shoot|fire|punch|hit|reload|hold|signal|send|broadcast|call for backup|grab|restrain|shove|pull|help|open|close|escape|extract)\b/.test(
      order,
    )
  )
    return false;
  // Free review is the default. No list of permitted verbs for a proposal.
  return true;
}

export async function readOpenIdea(
  live: LiveEncounter,
  input: string,
  prior?: ScenePlan,
): Promise<DispatchIdea> {
  const roster = protectionRoster(live);
  const cast = {
    people: roster.people.map((p) => p.name),
    opponents: roster.opponents.map((c) => c.name),
  };
  const local = reviewScenePlan(input, cast, undefined, prior);
  if (local) return { field: local };
  const empty = { aim: "unknown", actor: "unknown", scope: "unknown", purpose: input } as const;
  const unknown =
    reviewScenePlan(input, cast, { ...empty, method: null, limit: null, approach: null }) ?? empty;
  if (/^(no|stop|cancel|forget it|never ?mind)[.!]?$/i.test(input.trim()))
    return { field: { ...unknown, blocked: "Set aside. Nothing spent." } };
  const previous = prior && sceneContextForReview(prior);
  try {
    const hint = await sceneIdeaFn({
      data: {
        input,
        ...cast,
        ...(previous && { previous }),
      },
    });
    if ("failure" in hint) return { field: unknown, via: "fallback", fallbackReason: hint.failure };
    if (groundedReading(input, hint)) {
      const field = reviewScenePlan(input, cast, hint, prior);
      if (field && field.aim !== "unknown") return { field, via: "model" };
      if (field) return { field, via: "fallback", fallbackReason: "unmatched" };
    }
  } catch {
    return { field: unknown, via: "fallback", fallbackReason: "unavailable" };
  }
  return { field: unknown, via: "fallback", fallbackReason: "rejected" };
}
