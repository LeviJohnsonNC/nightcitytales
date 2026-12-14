import { askAboutGoal } from "@/engine/officeIdeas";
import {
  unclearDispatch,
  unsupportedDispatch,
  dispatchIntent,
  recoverDispatch,
  type DispatchIdea,
} from "@/engine/dispatchIntent";
import { dispatchIdeaFn } from "@/features/gm/dispatchIdea.server";

export type { DispatchIdea };

/** Returning null is reserved for a known ordinary command. A failed lookup
 * must never resubmit an unusual plan to the mutating Job turn. */
export async function interpretDispatch(
  input: string,
  witness: string,
  kit: readonly string[] = [],
): Promise<DispatchIdea | null> {
  const local = dispatchIntent(input, witness, kit);
  function help(idea: DispatchIdea | null) {
    return idea &&
      !idea.move &&
      !idea.goal &&
      (idea.clarification === unclearDispatch || idea.clarification === unsupportedDispatch)
      ? askAboutGoal(input)
      : idea;
  }
  if (local !== "interpret") return help(local);
  try {
    const idea = await dispatchIdeaFn({ data: { input, witness } });
    return idea.move ? idea : (recoverDispatch(input, witness) ?? help(idea));
  } catch {
    const recovered = recoverDispatch(input, witness);
    if (recovered) return recovered;
    const fallback = askAboutGoal(input);
    return {
      ...fallback,
      clarification:
        "I couldn’t check the wording. Nothing has been spent. " + fallback.clarification,
    };
  }
}
