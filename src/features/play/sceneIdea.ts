import { reviewRelay } from "@/engine/evacuationIntent";
import { interpretTerms, requiresAbsence, privateChannel } from "@/engine/proposal";
import { participantReply, reviewControl } from "@/engine/creativePlan";
import type { DispatchIdea } from "./dispatchIdea";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import { SKILLS } from "@/engine/rulesData";
import {
  sceneContextForReview,
  groundedReading,
  reviewScenePlan,
  sceneAim,
  type ScenePlan,
  type SceneCast,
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
  const words = input.trim().split(/\s+/).length;
  if (prior && words <= 7 && !/[?]/.test(input)) return false;
  const intent = sceneAim(input);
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
function reviseSelection(input: string, prior: ScenePlan, cast: SceneCast) {
  const terms = prior.terms;
  if (!terms) return;
  const value = input
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/ instead$/i, "")
    .toLowerCase();
  const place = cast.destinations?.find((d) => d.toLowerCase() === value);
  if (place && prior.aim === "redirect")
    return { ...prior, destination: place, terms: { ...terms, place } };
  const change = participantReply(
    input.replace(/ alone[.!]?$/i, ""),
    [
      ...cast.people.map((name) => ({
        name,
        id: name,
        role: "beneficiary" as const,
        aliases: [name.split(" ")[0]!],
      })),
      ...cast.opponents.map((name) => ({
        name,
        id: name,
        role: "listener" as const,
        aliases: [name.split(" ").at(-1)!, name.replace(/^Ganger /, "Guard ")],
      })),
    ],
    { beneficiary: prior.participant?.name, listener: prior.listener },
  );
  if (!change) return;
  if (change.role === "listener") {
    if (terms.recipient && terms.recipient !== prior.listener) return;
    return {
      ...prior,
      listener: change.name,
      scope: "individual" as const,
      terms: { ...terms, recipient: change.name },
    };
  }
  if (!prior.participant) return;
  const key =
    prior.participant.role === "audience"
      ? "recipient"
      : prior.participant.role === "performer"
        ? "performer"
        : "beneficiary";
  return {
    ...prior,
    participant: { ...prior.participant, name: change.name },
    terms: { ...terms, [key]: change.name },
  };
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
  if (
    local &&
    (!creative || (prior && local.blocked && /\b(?:instead of|rather than)\b/i.test(input)))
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
        ...(previous && { previous }),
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
        !relay.clarification &&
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
      if (!field) return fallback("rejected");
      if (field.aim === "redirect" && local?.actor === "other") {
        field.actor = "other";
      }
      if (field.aim === "redirect" && relay && room.relayTarget) {
        field.destination = room.relayTarget;
        if (relay.skillId) field.relayMethod = relay.skillId;
      }
      return { field, via: "model" };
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
