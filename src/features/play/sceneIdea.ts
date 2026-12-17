import { reviewRelay } from "@/engine/evacuationIntent";
import { interpretTerms, requiresAbsence, privateChannel } from "@/engine/proposal";
import { alignSelection, reviseSelection, socialRetarget } from "@/engine/proposalEdit";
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

// A complete protection order can normally bypass interpretation. A direction
// of travel or a restriction needs the same review in every room, including
// when the short order parser already found both people and a skill.
export function requestsListenerEffect(input: string) {
  return (
    /\b(?:ganger|guard|opponent|lookout|enforcer|enemy|listener)s?\b/i.test(input) &&
    /\b(?:budge|closer|nearer|toward[s]? me|rooted|planted|in place|stay put|remain|motionless|stationary|hold (?:his|her|their|your) ground|(?:my|this) (?:spot|square)|approach|conversation|debate|argument|dispute|monopoli[sz]e)\b/i.test(
      input,
    )
  );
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
    /\b(?:so (?:that )?|in order to |as a |to (?:keep|give|hide|make|help|protect|find|learn|see|block) )/i.test(
      input,
    )
  )
    return true;
  if (
    /^(?:skill check|roll (?:a |my )?\w+ check|backup|crew radio|eat|drink|equip|take|secure|leave|move|advance|go|run|dash|walk|step|end|charge|draw|attack|aim|shoot|fire|punch|hit|reload|hold|signal|send|broadcast|call for backup|grab|restrain|shove|pull|help|open|close|escape|extract)\b/.test(
      order,
    )
  )
    return false;
  // Free review is the default. No list of permitted verbs for a proposal.
  return true;
}

// The composer resolves complete orders elsewhere. Keep clear selections and
// terse field checks local. An open proposal with a means, condition or
// desired consequence needs a reading even if one noun matched locally.
export function needsInterpretation(input: string, live: LiveEncounter, prior?: ScenePlan) {
  if (reviewControl(input) === "cancel" || input.length > MAX_DISPATCH_TEXT || !input.trim())
    return false;
  if (prior?.terms && !reviewControl(input)) return true;
  if (!fieldQuestion(input, live)) return false;
  if (requestsListenerEffect(input)) return true;
  // Brief questions about the board still need a topic. Keep direct
  // evidence commands and crew orders on their existing paths.
  if (
    /[?]|\b(?:is|are|can|which|where|would|what)\b/i.test(input) &&
    ((live.sceneContext?.evidence &&
      /\b(?:paper|paperwork|digital|display|legible|readable|sheet|hard copy)\b/i.test(input)) ||
      (live.sceneContext?.evacuation &&
        /\b(?:first stops?|first move|exposed|exposure)\b/i.test(input)))
  )
    return true;
  if (
    /\b(?:study|watch|observe|scrutinize|read)\b.*\b(?:in charge|leader|calling the shots|influence|orders|reaction|demeanou?r|composure)\b/i.test(
      input,
    )
  )
    return true;
  if (
    /\b(?:tie .{1,40} up|keep .{1,40} (?:busy|talking)|drag out|occupy .{1,40} for)\b/i.test(input)
  )
    return true;
  if (
    /\b(?:resolve|nerve|lure|closer|nearer|motionless|stationary|stand still|freeze|where .{1,15} stands?)\b/i.test(
      input,
    )
  )
    return true;
  if (
    /\b(?:wait|stand|move|stay|hold|freeze|remain|approach|challenge|persuade)\b/i.test(input) &&
    /\b(?:ganger|guard|opponent|lookout|enforcer)\b/i.test(input)
  )
    return true;
  const words = input.trim().split(/\s+/).length;
  if (prior && words <= 7 && !/[?]/.test(input)) return false;
  const intent = sceneAim(input);
  if (
    /\b(?:composure|demeanou?r|reaction|flinch|a tell|nerv(?:es|ous)|rattled|stress|panic|read their mood|silently|(?:offer|trade|exchange|promise)\b.*\b(?:distance|space|step|stay back))\b/i.test(
      input,
    )
  )
    return true;
  // Preserve specialized Office effects (chime, wait, custody, tips)
  // when there is no competing question or condition to interpret.
  if (
    !prior &&
    live.sceneContext?.evidence &&
    !intent &&
    !/[?]|\b(?:whose|whether|if|without|offer|vouch|why|until|instead|who|which|learn|find out|what)\b/i.test(
      input,
    )
  )
    return false;
  if (
    !prior &&
    (intent === "witnesses" || intent === "leadership") &&
    !/\b(?:pretend|offer|if|without|instead|then|while)\b/i.test(input)
  )
    return false;
  if (
    intent === "withdraw" &&
    !/\b(?:if|until|unless|while|before|after|without|so|for|by|or|instead)\b/i.test(input)
  )
    return false;
  return (
    words >= 9 ||
    /\b(?:without|privately|whose|why|whether|instead of|until|unless|provided|if|so that|who|vouch|offer)\b/i.test(
      input,
    )
  );
}
export async function readOpenIdea(
  live: LiveEncounter,
  input: string,
  prior?: ScenePlan,
  context?: { setting: "office" | "scene"; previousWords?: string },
): Promise<DispatchIdea> {
  if (reviewControl(input)) {
    prior = undefined;
    if (context) context = { setting: context.setting };
  }
  const roster = sceneRoster(live);
  const cast = {
    people: roster.people.map((p) => p.name),
    opponents: roster.opponents.map((c) => c.name),
  };
  const layout = live.sceneContext?.evacuation;
  const relay = layout && reviewRelay(layout, input);
  const room = {
    ...cast,
    relayTarget: relay?.target && layout?.exits[relay.target === "primary" ? 0 : 1]?.label,
    destinations: (
      live.sceneContext?.evacuation?.exits ??
      live.sceneContext?.facts.entrances ??
      []
    ).map((e) => e.label),
  };
  const edit = prior && reviseSelection(input, prior, room);
  if (edit) return { field: edit };
  const local = reviewScenePlan(input, room, undefined, prior);
  const creative = context && needsInterpretation(input, live, prior);
  const retarget = prior && socialRetarget(input, prior, room);
  if (
    local &&
    (!creative ||
      (prior && local.blocked && !retarget && /\b(?:instead of|rather than)\b/i.test(input)))
  )
    return { field: local };
  const empty = { aim: "unknown", actor: "unknown", scope: "unknown", purpose: input } as const;
  const previous = prior && sceneContextForReview(prior);
  // A rejected reading cannot grant permission by falling through to a
  // different local action. Service failures can still use an independently
  // valid local review. Never roll a stale draft on a failed correction.
  function offline(rejected: boolean): ScenePlan {
    if (!rejected && local && !prior?.terms && !local.blocked && !requiresAbsence(input))
      return local;
    if (prior)
      return {
        ...prior,
        ...(prior.terms &&
          privateChannel(input) && { terms: { ...prior.terms, channel: "private" as const } }),
        blocked:
          "I couldn’t verify that change. Restore the previous review or try another wording. Nothing spent.",
      };
    if (requiresAbsence(input))
      return {
        ...empty,
        blocked: "I can’t verify a way to make them leave. A pause would keep them here.",
      };
    if (!rejected && local?.blocked) return local;
    if (rejected && (creative || local))
      return {
        ...empty,
        blocked:
          "I couldn’t verify that reading against your words. Please clarify the goal or who is involved.",
      };
    const unknown = reviewScenePlan(input, cast, {
      ...empty,
      method: null,
      limit: null,
      approach: null,
    });
    return unknown?.aim === "unknown" ? unknown : empty;
  }
  const fallback = (fallbackReason: NonNullable<DispatchIdea["fallbackReason"]>): DispatchIdea => ({
    field: offline(fallbackReason === "rejected"),
    via: "fallback",
    fallbackReason,
  });
  try {
    const hint = await sceneIdeaFn({
      data: {
        input,
        ...cast,
        ...(creative && {
          context: {
            ...context,
            destinations: room.destinations.slice(0, 12),
            ...(layout && { station: layout.station }),
          },
        }),
        ...(previous && {
          previous: {
            ...previous,
            ...(prior?.listenerMotion && { listenerMotion: prior.listenerMotion }),
          },
        }),
      },
    });
    if ("failure" in hint) return fallback(hint.failure);
    if ("terms" in hint) {
      // A fully specified station request still names a pickup when the
      // requested speaker or channel makes the broadcast impossible.
      // Keep that conflict visible instead of asking for the goal again.
      // Never turn an uncertain reading into a runnable broadcast.
      const conflict =
        hint.actor === "other" ||
        hint.terms.performer ||
        hint.terms.channel === "private" ||
        privateChannel(input);
      const target = room.relayTarget;
      const addressOnly =
        target &&
        hint.terms.result === "delay" &&
        hint.purpose.toLowerCase().includes(target.toLowerCase()) &&
        !sceneAim(input);
      const clarified =
        conflict &&
        relay?.skillId &&
        target &&
        local?.aim === "redirect" &&
        !local.blocked &&
        (hint.terms.result === "unclear" || addressOnly);
      const field = interpretTerms(
        input,
        room,
        clarified
          ? {
              ...hint,
              aim: "redirect",
              terms: { ...hint.terms, result: "destination" },
            }
          : hint,
        prior,
      );
      if (!field || (retarget && field.terms?.recipient !== retarget)) return fallback("rejected");
      if (field.aim === "redirect" && local?.actor === "other") {
        field.actor = "other";
      }
      // A verified recording or voice can survive a question about its goal.
      // No relay can be offered until the player clarifies the destination.
      if (
        field.terms?.result === "unclear" &&
        field.blocked &&
        relay &&
        !conflict &&
        local?.aim === "redirect" &&
        !local.blocked
      ) {
        field.relayMethod = relay.skillId;
      }
      if (field.aim === "redirect" && relay && room.relayTarget) {
        field.destination = room.relayTarget;
        if (relay.skillId) field.relayMethod = relay.skillId;
      }
      return {
        field: prior && hint.change !== "replace" ? alignSelection(prior, field, room) : field,
        via: "model",
      };
    }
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
