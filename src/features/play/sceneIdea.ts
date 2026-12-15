import { reviewRelay } from "@/engine/evacuationIntent";
import { reviewControl } from "@/engine/creativePlan";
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
import { sceneRoster } from "./sceneKnowledge";

// A new information request or relay proposal takes precedence over
// changing a participant in the previous protection preview.
export function hasSceneReview(input: string, live?: LiveEncounter) {
  const layout = live?.sceneContext?.evacuation;
  return !!(sceneAim(input) || (layout && reviewRelay(layout, input)));
}

// Existing scene orders, Move, attacks, inventory and named Skill Checks
// keep their usual paths. Once a proposal enters review there is no automatic
// fallback to submitting it as a turn, even when the provider is offline.
export function fieldQuestion(input: string, live?: LiveEncounter) {
  if (input.length > MAX_DISPATCH_TEXT || !input.trim()) return false;
  if (hasSceneReview(input, live)) return true;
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
  if (reviewControl(input)) prior = undefined;
  const roster = sceneRoster(live);
  const cast = {
    people: roster.people.map((p) => p.name),
    opponents: roster.opponents.map((c) => c.name),
  };
  const layout = live.sceneContext?.evacuation;
  const relay = layout && reviewRelay(layout, input);
  const room = {
    ...cast,
    relayTarget: relay && layout?.exits[relay.target === "primary" ? 0 : 1]?.label,
    destinations: (
      live.sceneContext?.evacuation?.exits ??
      live.sceneContext?.facts.entrances ??
      []
    ).map((e) => e.label),
  };
  const local = reviewScenePlan(input, room, undefined, prior);
  if (local) return { field: local };
  const empty = { aim: "unknown", actor: "unknown", scope: "unknown", purpose: input } as const;
  const unknown =
    reviewScenePlan(input, cast, { ...empty, method: null, limit: null, approach: null }) ?? empty;
  const previous = prior && sceneContextForReview(prior);
  // A failed correction keeps the last draft visible but can't arm its
  // roll. Restoring it or reviewing a new edit is a separate choice.
  const fallback = (fallbackReason: NonNullable<DispatchIdea["fallbackReason"]>): DispatchIdea => ({
    field: prior
      ? {
          ...prior,
          blocked:
            "I couldn’t verify that change. Restore the previous review or try another wording. Nothing spent.",
        }
      : unknown,
    via: "fallback",
    fallbackReason,
  });
  try {
    const hint = await sceneIdeaFn({
      data: {
        input,
        ...cast,
        ...(previous && { previous }),
      },
    });
    if ("failure" in hint) return fallback(hint.failure);
    if (groundedReading(input, hint)) {
      const field = reviewScenePlan(input, room, hint, prior);
      if (field && field.aim !== "unknown") return { field, via: "model" };
      if (field) return fallback("unmatched");
    }
  } catch {
    return fallback("unavailable");
  }
  return fallback("rejected");
}
