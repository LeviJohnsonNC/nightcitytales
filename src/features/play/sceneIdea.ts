import type { DispatchIdea } from "./dispatchIdea";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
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
  if (
    /^(?:i(?:'ll| will| want to)? )?(?:use|try|attempt|eat|drink|equip|take|secure|leave|move|advance|go|run|dash|walk|step|end|charge|draw|attack|aim|shoot|fire|punch|hit|reload|hold|signal|send|broadcast|call for backup|grab|restrain|shove|pull|help|open|close|escape|extract)\b/i.test(
      input.trim(),
    ) ||
    /\b(skill check|roll|backup|crew radio)\b/i.test(input)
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
