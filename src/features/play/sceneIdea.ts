import { MAX_DISPATCH_TEXT, type DispatchIdea } from "@/engine/dispatchIntent";
import { groundedReading, reviewScenePlan, sceneAim, type ScenePlan } from "@/engine/scenePlan";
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
  return /\b(?:so (?:that |the )?|in order to |buy .{1,30} time|convince|mislead|lure|persuade|persuading|bargain|pretend|bluff|mimic|impersonate|perform|negotiate|propose|plead|beguile|trick|deceive|distract|divert|bargain|bribe|offer|can i|could i|what if|is there)\b/i.test(
    input,
  );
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
  const unknown = { aim: "unknown", actor: "unknown", scope: "unknown", purpose: input } as const;
  if (/^(no|stop|cancel|forget it|never ?mind)[.!]?$/i.test(input.trim()))
    return { field: { ...unknown, blocked: "Set aside. Nothing spent." } };
  try {
    const hint = await sceneIdeaFn({
      data: {
        input,
        ...cast,
        ...(prior && { previous: { aim: prior.aim, purpose: prior.purpose, scope: prior.scope } }),
      },
    });
    if (groundedReading(input, hint)) {
      const field = reviewScenePlan(input, cast, hint, prior);
      if (field) return { field, via: "model" };
    }
  } catch {
    return { field: unknown, via: "fallback" };
  }
  return { field: unknown, via: "fallback" };
}
