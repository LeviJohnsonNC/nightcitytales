import { answerOfficeQuestion, askAboutGoal } from "@/engine/officeIdeas";
import { amendPreview, officePurpose } from "@/engine/officePurpose";
import { addressesGuard, needsDispatchExit, type DispatchPlan } from "@/engine/dispatch";
import { readCreativePlan } from "@/engine/creativePlan";
import {
  unclearDispatch,
  unsupportedDispatch,
  dispatchIntent,
  recoverDispatch,
  MAX_DISPATCH_TEXT,
  type DispatchIdea,
} from "@/engine/dispatchIntent";
import { dispatchIdeaFn } from "@/features/gm/dispatchIdea.server";

export type { DispatchIdea };
export type OfficeDraft = {
  idea: string;
  intent: DispatchIdea;
  selected?: DispatchPlan;
  followUp?: DispatchPlan[];
};

// Use the player's current selection, even if it differs from our original
// guess. A question with multiple answers has no implicit first choice.
function priorPlan(draft: OfficeDraft) {
  if (draft.selected) return draft.selected;
  const { move, guard, exit, advice } = draft.intent;
  if (move) return { move, ...(guard && { guard }), ...(exit && { exit }) };
  return advice?.choices.length === 1 ? advice.choices[0] : undefined;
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
    !/\b(another|other|someone else|anyone else|different|neither|nobody)\b/i.test(text);
  const exit = previous?.exit;
  const keepExit =
    exit && !/\b(reception|lobby|front|staff|service|back|other|different|either)\b/i.test(text);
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
): Promise<DispatchIdea | null> {
  const raw = input.trim();
  const text = draft ? raw.replace(/^(?:no|actually|nope|i mean)[, —:]+/i, "").trim() : raw;
  if (draft) {
    if (!text || /^(?:no|stop|cancel|forget it|never ?mind)[.!]?$/i.test(text))
      return { clarification: "Set aside. What would you like to try instead?" };
    const previous = priorPlan(draft);
    const edit = previous && amendPreview(previous, text);
    if (edit) {
      // A listener/exit edit leaves explicitly retained steps in view.
      // Never restore a step the player has removed from the draft.
      if (edit.move === previous?.move && draft.followUp?.length)
        return { ...edit, later: draft.followUp };
      return edit;
    }
    const question = draft.intent.advice;
    if (
      question?.subject === "purpose" &&
      previous &&
      /^(yes|exactly|that one|show me)[.!]?$/i.test(text)
    )
      return previous;
    if (
      question &&
      text.split(/\s+/).length <= 8 &&
      !officePurpose(text, witness) &&
      !/\b(?:instead|sign|leave it)\b/i.test(text)
    ) {
      const answer = answerOfficeQuestion(question, text);
      if (
        answer.move ||
        (question.subject === "warning" &&
          /^(?:use )?(?:the )?(?:reception|front|lobby)(?: door)?(?: chime)?[.!]?$/i.test(text)) ||
        !answer.advice
      )
        return answer;
    }
  } else if (/^(?:no|nope)(?:$|[, —:!])/i.test(text)) {
    return { clarification: "Nothing spent. What would you like to do instead?" };
  }
  const local = dispatchIntent(text, witness, kit);
  function help(idea: DispatchIdea | null) {
    if (!idea)
      return draft
        ? { clarification: "Use that order on the board. Nothing has been spent." }
        : null;
    const result =
      !idea.move &&
      !idea.goal &&
      (idea.clarification === unclearDispatch || idea.clarification === unsupportedDispatch)
        ? askAboutGoal(text)
        : idea;
    return draft ? keepLimits(result, draft, text) : result;
  }
  if (local !== "interpret") return help(local);
  try {
    const idea = await dispatchIdeaFn({
      data: {
        input: text,
        witness,
        ...(draft ? { previous: draft.idea.slice(-MAX_DISPATCH_TEXT) } : {}),
      },
    });
    return help(
      idea.move || idea.advice || idea.goal ? idea : (recoverDispatch(text, witness) ?? idea),
    );
  } catch {
    const recovered = recoverDispatch(text, witness);
    if (recovered) return help(recovered);
    const fallback = askAboutGoal(text);
    return help({
      ...fallback,
      clarification:
        "I couldn’t check the wording. Nothing has been spent. " + fallback.clarification,
    });
  }
}
