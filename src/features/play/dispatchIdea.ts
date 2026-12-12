import { dispatchIntent, recoverDispatch, type DispatchIdea } from "@/engine/dispatchIntent";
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
  if (local !== "interpret") return local;
  try {
    const idea = await dispatchIdeaFn({ data: { input, witness } });
    return idea.move ? idea : (recoverDispatch(input, witness) ?? idea);
  } catch {
    return (
      recoverDispatch(input, witness) ?? {
        clarification:
          "Couldn’t check that idea. Try rephrasing it or choose a tactic. Nothing has been spent.",
      }
    );
  }
}
