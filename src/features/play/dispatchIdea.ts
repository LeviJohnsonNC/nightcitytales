import { separateRestriction } from "@/engine/sceneInquiry";
import type { Alternative } from "@/engine/dispatchAlternatives";
import { trickNames } from "./combatBoard/dispatchCopy";
import type { ReviewIssue } from "@/features/gm/reviewIssue";
import { sceneContextForReview, reviewScenePlan } from "@/engine/scenePlan";
import { answerOfficeQuestion, askAboutGoal, askDistraction } from "@/engine/officeIdeas";
import {
  focusOf,
  officeListener,
  reviseOffice,
  type OfficeFocus,
  type Pitch,
} from "@/engine/officeRevision";
import { officePurpose } from "@/engine/officePurpose";
import { addressesGuard, needsDispatchExit, type DispatchPlan } from "@/engine/dispatch";
import { readCreativePlan, reviewControl } from "@/engine/creativePlan";
import { officeReading, offerForMeaning, type OfficeContext } from "@/engine/officeMeaning";
import {
  unclearDispatch,
  tooManySteps,
  unsupportedDispatch,
  dispatchIntent,
  recoverDispatch,
  MAX_DISPATCH_TEXT,
  type DispatchIdea as EngineIdea,
} from "@/engine/dispatchIntent";
import { groundRuling, rulingFor } from "@/engine/officeRuling";
import { dispatchIdeaFn } from "@/features/gm/dispatchIdea.server";

// Display context for a continued pitch. Only the current plan chooses
// an actual listener or destination.
export type DispatchIdea = EngineIdea & {
  pitch?: Pitch;
  limit?: string;
  fallbackReason?: ReviewIssue;
};
export type OfficeDraft = {
  idea: string;
  history?: string[];
  intent: DispatchIdea;
  selected?: DispatchPlan;
  followUp?: DispatchPlan[];
  offers?: Alternative[];
  otherOptions?: boolean;
};

// Assent can reveal one preview only. It cannot approve a roll.
export function acceptsPreview(input: string) {
  const words = readCreativePlan(input).text.replace(/[.!]+$/, "");
  return /^(?:yes|ok(?:ay)?|sure|fine|do that|that one|let's do that|go with that|show me|that works)(?:,? (?:please|do that|that one|let's do that))?$/.test(
    words,
  );
}

// Resolve assent against what the player actually saw, including any
// destination and deferred steps. Never guess a choice by its rank.
function acceptedOffer(draft: OfficeDraft, input: string): DispatchIdea | undefined {
  const { offers, selected } = draft;
  if (selected || !offers?.length) return;
  const p = readCreativePlan(input);
  if (p.denial || p.condition || p.multiple || p.delegated || input.includes("?")) return;
  const words = p.text.replace(/[.!]+$/, "");
  const assent = acceptsPreview(words);
  const label = words
    .replace(/^(?:ok(?:ay)?|yes|sure|fine)[, ]+/, "")
    .replace(/^(?:let's )?(?:try|use|do|show me|go with|preview|choose|take) (?:the |that )?/, "")
    .replace(/^the /, "");
  // A field review can also have a delay, protection or appeal control.
  // A bare "yes" must not silently prefer an office tactic over those.
  if (assent && draft.otherOptions)
    return {
      ...draft.intent,
      clarification: "Which preview would you like? Choose one below or name it.",
    };
  const matches = assent
    ? offers
    : offers.filter(({ first }) => {
        const name = trickNames[first.move].toLowerCase();
        if (name === label) return true;
        // A reference to that same destination doesn't supply a new exit.
        if (!first.exit || !label.startsWith(name + " ")) return false;
        const tail = label.slice(name.length + 1);
        return (
          /^(?:to (?:get|send|draw|lure) (?:both of them|them|both guards|everyone) (?:looking )?)?(?:at|to|towards?|through) (?:that (?:entrance|door|exit)|there)$/.test(
            tail,
          ) && !first.guard
        );
      });
  if (!matches.length) return;
  if (matches.length !== 1)
    return {
      ...draft.intent,
      clarification: "Which of these previews do you mean? Nothing spent.",
    };
  const { first, later } = matches[0]!;
  const { pitch, evidence, via } = draft.intent;
  return {
    ...first,
    ...(later?.length && { later }),
    ...(pitch && { pitch }),
    ...(evidence && { evidence }),
    ...(via && { via }),
  };
}

// Keep the first proposal visible locally. The model only sees bounded
// context for a reply. An explicit rewrite starts a fresh interpretation.
function priorWording(draft: OfficeDraft) {
  const first = draft.history?.[0];
  if (!first) return draft.idea.slice(0, MAX_DISPATCH_TEXT);
  const latest = draft.idea.slice(-MAX_DISPATCH_TEXT / 2);
  return first.slice(0, MAX_DISPATCH_TEXT - latest.length - 3) + "\n↳ " + latest;
}

// Use the player's current selection, even if it differs from our original
// guess. A question with multiple answers has no implicit first choice.
function priorPlan(draft: OfficeDraft) {
  if (draft.selected) return draft.selected;
  const { move, guard, exit, advice } = draft.intent;
  if (move) return { move, ...(guard && { guard }), ...(exit && { exit }) };
  return advice?.choices.length === 1 ? advice.choices[0] : undefined;
}

export function draftFocus(draft: OfficeDraft, witness: string): OfficeFocus | undefined {
  const plan = priorPlan(draft);
  if (!plan) return;
  const sameMethod =
    plan.move === draft.intent.move ||
    draft.intent.advice?.choices.some((p) => p.move === plan.move);
  const pitch = sameMethod
    ? (draft.intent.pitch ?? officeReading(draft.idea, witness).reading)
    : { speaker: "player" as const };
  return focusOf(
    plan,
    !draft.selected && !draft.intent.move,
    pitch,
    sameMethod ? draft.intent.evidence : undefined,
  );
}

/** Keep explicit limits across a change of wording. Never carry a rejected
 * listener through "someone else", or preserve a later command. */
function keepLimits(idea: DispatchIdea, draft: OfficeDraft, text: string): DispatchIdea {
  const previous = priorPlan(draft);
  const choices = draft.intent.advice?.choices;
  const sharedGuard = choices?.[0]?.guard;
  const guard =
    previous?.guard ??
    (sharedGuard && choices?.every((c) => c.guard === sharedGuard) ? sharedGuard : undefined);
  const { audience, group } = readCreativePlan(text);
  const keepGuard =
    guard &&
    !audience.length &&
    !group &&
    !/\b(another|other|someone else|anyone else|different|neither|nobody)\b/i.test(
      text.replace(/each other/gi, ""),
    );
  const exit = previous?.exit;
  const keepExit =
    exit && !/\b(reception|lobby|front|staff|service|back|other|different|either)\b/i.test(text);
  if (
    keepGuard &&
    (idea.move === "intercom" ||
      idea.move === "noise" ||
      idea.move === "bluff" ||
      idea.goal === "divert" ||
      idea.goal === "decoy")
  ) {
    const target = idea.exit ?? idea.destination ?? (keepExit ? exit : undefined);
    const personal: DispatchPlan = { move: "lead", guard, ...(target && { exit: target }) };
    const proposed: DispatchPlan[] = idea.move
      ? [{ move: idea.move, ...(target && needsDispatchExit(idea.move) && { exit: target }) }]
      : [];
    return {
      clarification:
        "That could reach the whole room. Keep the tip between you and " +
        guard +
        " or let everyone notice?",
      advice: { subject: "purpose", choices: [personal, ...proposed] },
    };
  }
  function merge<T extends DispatchIdea>(choice: T) {
    if (!choice.move) return choice;
    return {
      ...choice,
      ...(keepGuard && !choice.guard && addressesGuard(choice.move) && { guard }),
      ...(keepExit &&
        !choice.exit &&
        choice.move === previous?.move &&
        needsDispatchExit(choice.move) && { exit }),
    };
  }
  if (idea.advice)
    return { ...idea, advice: { ...idea.advice, choices: idea.advice.choices.map(merge) } };
  return merge(idea);
}

/** Returning null is reserved for a known ordinary command. A failed lookup
 * must never resubmit an unusual plan to the mutating Job turn. */
export async function interpretDispatch(
  input: string,
  witness: string,
  kit: readonly string[] = [],
  draft?: OfficeDraft,
  scene?: OfficeContext,
): Promise<DispatchIdea | null> {
  const control = reviewControl(input);
  if (control === "cancel")
    return { clarification: "Set aside. What would you like to try instead?" };
  if (control === "replace") draft = undefined;
  const result = await readProposal(input, witness, kit, draft, scene);
  if (!result || !scene) return result;
  const previous = draft?.intent;
  const limit =
    separateRestriction(input).restriction ??
    (previous?.field?.limit && separateRestriction(previous.field.limit).restriction) ??
    previous?.limit;
  if (result.field) {
    return limit && !result.field.limit && !result.field.blocked
      ? { ...result, field: { ...result.field, limit } }
      : result;
  }
  const context = officeReading(input, witness);
  const grounded: DispatchIdea = {
    ...groundRuling(result, context, scene),
    ...(result.fallbackReason && { fallbackReason: result.fallbackReason }),
  };
  if (limit) {
    const steps = [grounded, ...(grounded.later ?? []), ...(grounded.advice?.choices ?? [])];
    const changesCustody =
      steps.some((step) => step.move && ["handoff", "pocket", "sign"].includes(step.move)) ||
      grounded.goal === "smuggle" ||
      grounded.goal === "deliver" ||
      grounded.chooseHandoffExit;
    if (
      changesCustody &&
      /\b(?:original|papers?|paperwork|file|order|document|(?:nobody|no one) (?:takes?|taking))\b/i.test(
        limit,
      )
    )
      return {
        limit,
        clarification:
          "That could change who holds the original. Keep it in place or refine the plan to change custody?",
      };
    grounded.limit = limit;
  }
  if (!grounded.pitch && context.reading.escape && (grounded.move || grounded.advice)) {
    const { speaker, escape, beneficiary } = context.reading;
    return { ...grounded, pitch: { speaker, escape, ...(beneficiary && { beneficiary }) } };
  }
  return grounded;
}

async function readProposal(
  input: string,
  witness: string,
  kit: readonly string[],
  draft?: OfficeDraft,
  scene?: OfficeContext,
): Promise<DispatchIdea | null> {
  const raw = input.trim();
  const text = draft ? raw.replace(/^(?:no|actually|nope|i mean)[, —:]+/i, "").trim() : raw;
  // A new listener changes both unselected previews. It cannot choose
  // the staged report, even though that method normally accepts a name.
  if (
    draft?.intent.advice?.subject === "distraction" &&
    !draft.selected &&
    !draft.intent.move &&
    scene?.dispatcherPresent &&
    text.length <= MAX_DISPATCH_TEXT
  ) {
    const current = draft.intent.advice.choices[0]?.guard;
    const listener = officeListener(text, scene.listeners, current);
    if (listener)
      return {
        ...askDistraction(listener.name, witness),
        pitch: { speaker: "player", beneficiary: "dispatcher" },
      };
    if (/\b(?:instead of|rather than) (?:the )?(?:ganger|guard) ?\d+[.! ]*$/i.test(text))
      return {
        ...draft.intent,
        clarification: "Check the current listener. Who should you distract for " + witness + "?",
      };
  }
  const accepted = draft && acceptedOffer(draft, raw);
  if (accepted) return accepted;
  if (scene && text.length <= MAX_DISPATCH_TEXT) {
    const field = reviewScenePlan(
      text,
      { people: scene.dispatcherPresent ? [witness] : [], opponents: scene.listeners },
      undefined,
      draft?.intent.field,
    );
    if (field) return { field };
  }
  const focus = draft && draftFocus(draft, witness);
  if (draft) {
    if (!text || /^(?:no|stop|cancel|forget it|never ?mind)[.!]?$/i.test(text))
      return { clarification: "Set aside. What would you like to try instead?" };
    const previous = focus?.plan;
    // A correction can be a different goal entirely. Resolve that before
    // looking for a slot in the old question ("eyes" isn't consent to a call).
    const correction = officeReading(text, witness);
    if (correction.effect) {
      const revised = rulingFor(correction, correction.effect);
      return keepLimits(revised, draft, text);
    }
    // A short acceptance or a listener edit doesn't restate the reason
    // for the plan. Carry that context only along explicit continuations.
    const { speaker, escape, beneficiary } =
      focus?.pitch ?? officeReading(draft.idea, witness).reading;
    const priorIntent = draft.intent;
    function continued(result: DispatchIdea): DispatchIdea {
      const evidence = priorIntent.evidence;
      const nextMove =
        result.move ??
        (result.advice?.choices.length === 1 ? result.advice.choices[0]?.move : undefined);
      const same =
        nextMove &&
        (previous?.move === nextMove ||
          priorIntent.advice?.choices.some((c) => c.move === nextMove));
      const accepted =
        same && evidence
          ? { ...result, evidence, ...(priorIntent.via && { via: priorIntent.via }) }
          : result;
      return speaker === "dispatcher" || escape || beneficiary
        ? {
            ...accepted,
            pitch: { speaker, ...(escape && { escape }), ...(beneficiary && { beneficiary }) },
          }
        : accepted;
    }
    const edit = focus && reviseOffice(focus, text, witness, { listeners: scene?.listeners });
    if (edit) {
      // A listener/exit edit leaves explicitly retained steps in view.
      // Never restore a step the player has removed from the draft.
      if (edit.advice) return continued(edit);
      if (edit.move !== previous?.move) return edit;
      return continued(draft.followUp?.length ? { ...edit, later: draft.followUp } : edit);
    }
    const question = draft.intent.advice;
    const continuation = readCreativePlan(text);
    if (
      question &&
      !continuation.denial &&
      !continuation.condition &&
      !continuation.multiple &&
      !text.includes("?")
    ) {
      const byMe =
        /^(?:i(?:'ll| will| can)? (?:do it|make (?:the |that )?(?:page|announcement)|say it)(?: myself)?|me|myself)[.!]?$/i.test(
          continuation.text,
        );
      if (byMe && previous && officeReading(draft.idea, witness).request) {
        if (previous.guard && /\b(page|announcement)\b/.test(continuation.text))
          return {
            clarification:
              "A page goes to the whole office. Keep this between you and " + previous.guard + "?",
            advice: { subject: "purpose", choices: [previous] },
          };
        return continued(previous);
      }
    }
    if (
      question?.subject === "purpose" &&
      previous &&
      /^(yes|exactly|that one|show me)[.!]?$/i.test(text)
    )
      return continued(previous);
    if (
      question &&
      text.split(/\s+/).length <= 8 &&
      !officePurpose(text, witness) &&
      !officeReading(text, witness).clears &&
      !/\b(?:instead|sign|leave it)\b/i.test(text)
    ) {
      const answer = answerOfficeQuestion(question, text);
      if (
        answer.move ||
        (question.subject === "warning" &&
          /^(?:use )?(?:the )?(?:reception|front|lobby)(?: door)?(?: chime)?[.!]?$/i.test(text)) ||
        !answer.advice
      )
        return answer.move ? continued(answer) : answer;
    }
  } else if (/^(?:no|nope)(?:$|[, —:!])/i.test(text)) {
    return { clarification: "Nothing spent. What would you like to do instead?" };
  }
  const local = dispatchIntent(text, witness, kit);
  // A request to preview a single supported action can be phrased as
  // a question. Never strip conditions, alternatives or a negative.
  if (
    scene &&
    /^(?:could|can|may) i /i.test(text) &&
    !/\b(if|unless|or|then|without|not|don't)\b/i.test(text)
  ) {
    const request = dispatchIntent(
      text.replace(/^(?:could|can|may) i /i, "").replace(/\?$/, ""),
      witness,
      kit,
    );
    if (request && request !== "interpret" && request.move && !request.later) return request;
  }
  const { reading, plan: p } = officeReading(text, witness);
  function fallbackAdvice() {
    if (
      !p.denial &&
      !p.multiple &&
      !p.condition &&
      !p.delegated &&
      p.audience.length <= 1 &&
      !p.group &&
      (reading.aim === "misdirect" || (reading.aim === "occupy" && reading.beneficiary))
    ) {
      const offer = offerForMeaning(reading, witness);
      if (offer) return offer;
    }
    if (
      reading.listener &&
      reading.diversion &&
      !p.multiple &&
      !p.condition &&
      !p.denial &&
      !p.group &&
      !p.delegated &&
      !p.reverse
    ) {
      const guard = reading.listener;
      return {
        clarification:
          "Keep this between you and " +
          guard +
          ". Should they stay occupied here, or investigate somewhere else?",
        advice: {
          subject: "purpose" as const,
          choices: [
            { move: "talk" as const, guard },
            { move: "lead" as const, guard, ...(reading.diversion && { exit: reading.diversion }) },
          ],
        },
      };
    }
    return askAboutGoal(text);
  }
  function help(idea: DispatchIdea | null) {
    if (!idea)
      return draft
        ? { clarification: "Use that order on the board. Nothing has been spent." }
        : null;
    const result =
      !idea.move &&
      !idea.goal &&
      (idea.clarification === unclearDispatch || idea.clarification === unsupportedDispatch)
        ? fallbackAdvice()
        : idea;
    return draft ? keepLimits(result, draft, text) : result;
  }
  // A split into too many clauses is sometimes just backstory or a motive.
  // Never send a veto, conditional, explicit queue or ordinary order through
  // this second look. Keep the original refusal if the provider can't help.
  const reconsider =
    local &&
    local !== "interpret" &&
    !local.move &&
    !local.advice &&
    !local.goal &&
    (local.clarification === unclearDispatch || local.clarification === tooManySteps) &&
    text.length <= MAX_DISPATCH_TEXT &&
    !p.denial &&
    !p.condition &&
    !p.multiple &&
    !p.delegated &&
    !/\b(?:then|attack|shoot|grab|move|run|reload|end turn|roll|take|secure)\b/i.test(text) &&
    (!text.includes("?") || (!!scene && /\b(?:could|can|might|would|what if)\b/i.test(text)));
  if (local !== "interpret" && !reconsider) return help(local);
  function reviewed(
    idea: DispatchIdea,
    via: "model" | "fallback",
    fallbackReason: NonNullable<DispatchIdea["fallbackReason"]> = "unmatched",
  ): DispatchIdea | null {
    if (idea.clarification === unclearDispatch || idea.clarification === unsupportedDispatch)
      via = "fallback";
    if (via === "fallback" && focus && reading.aim === "unknown") {
      const hint =
        reading.diversion &&
        /\b(?:curiosity|attention|focus|eyes|look|follow|looking|chase|diversion)\b/.test(
          p.positive,
        )
          ? "changeDestination"
          : reading.listener &&
              /\b(?:listening|audience|listener|ear|hear|hearing)\b/.test(p.positive)
            ? "changeListener"
            : undefined;
      const edit =
        hint &&
        reviseOffice(focus, text, witness, { suggested: hint, listeners: scene?.listeners });
      if (edit)
        return {
          ...edit,
          via,
          fallbackReason,
          pitch: focus.pitch,
          ...(draft?.intent.evidence && { evidence: draft.intent.evidence }),
        };
    }
    // An unsuccessful lookup cannot change the method. Keep the draft
    // available, but require a deliberate selection before another roll.
    if (
      via === "fallback" &&
      focus &&
      draft &&
      !p.denial &&
      !p.multiple &&
      !p.condition &&
      !p.mentioned.length &&
      !p.group &&
      !p.delegated &&
      !reading.diversion &&
      !p.reverse &&
      !p.warning &&
      !p.staged &&
      reading.aim === "unknown" &&
      !/\b(?:then|stop|forget|discard|drop|reject|different|other|instead|attack|move|run|roll|grab|take)\b/.test(
        p.text,
      )
    )
      return {
        via,
        fallbackReason,
        pitch: focus.pitch,
        ...(draft.intent.evidence && { evidence: draft.intent.evidence }),
        clarification:
          "I couldn’t apply that change. Keep this earlier idea or tell me what to change? Nothing spent.",
        advice: { subject: "purpose", choices: [focus.plan] },
      };
    const result = help(idea);
    if (!result || !scene) return result;
    const same =
      focus &&
      (result.move === focus.plan.move ||
        result.advice?.choices.some((c) => c.move === focus.plan.move));
    return {
      ...result,
      via,
      ...(via === "fallback" && { fallbackReason }),
      ...(same && {
        pitch: focus.pitch,
        ...(draft?.intent.evidence && !result.evidence && { evidence: draft.intent.evidence }),
      }),
    };
  }
  function failed(reason: ReviewIssue) {
    const recovered = recoverDispatch(text, witness);
    if (recovered) return reviewed(recovered, "fallback", reason);
    const fallback = fallbackAdvice();
    return reviewed(
      {
        ...fallback,
        clarification:
          "I couldn’t check the wording. Nothing has been spent. " + fallback.clarification,
      },
      "fallback",
      reason,
    );
  }
  try {
    const idea = await dispatchIdeaFn({
      data: {
        input: text,
        witness,
        ...(draft ? { previous: priorWording(draft) } : {}),
        ...(scene && { scene }),
        ...(scene &&
          draft?.intent.field && { priorReview: sceneContextForReview(draft.intent.field) }),
        ...(scene && focus && { draft: focus }),
      },
    });
    if ("failure" in idea) return failed(idea.failure);
    if (idea.field) return { field: idea.field, via: "model" };
    if (!idea.move && !idea.advice && !idea.goal) {
      const recovered = recoverDispatch(text, witness);
      if (recovered) return reviewed(recovered, "fallback");
    }
    return reviewed(
      idea,
      "model",
      idea.clarification === unclearDispatch ? "rejected" : "unmatched",
    );
  } catch {
    return failed("unavailable");
  }
}
