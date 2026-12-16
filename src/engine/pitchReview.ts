import {
  amendConditions,
  conversationBlock,
  type Condition,
  type ConditionEdit,
} from "./conversation";
import { HAGGLE_APPROACHES } from "./vendors";

// A pending attempt lives only in the current seller dialog. Its output
// can select an existing approach. It cannot roll, buy or change a price.
export type PitchDraft = {
  approach: string | null;
  conditions: Condition[];
};
export type PitchReading = {
  approach: string | null;
  target: "seller" | "other" | "unclear";
  speaker: "player" | "other" | "unclear";
  purpose: "discount" | "other" | "unclear";
  conditions: ConditionEdit[];
};
export type PitchReview = {
  draft: PitchDraft & Pick<PitchReading, "target" | "speaker" | "purpose">;
  reason: string | null;
};

export function reviewPitch(
  input: string,
  reading: PitchReading,
  prior?: PitchDraft,
): PitchReview | undefined {
  const conditions = amendConditions(input, prior?.conditions ?? [], reading.conditions);
  if (!conditions) return;
  const { speaker, target, purpose } = reading;
  const approach = reading.approach ?? prior?.approach ?? null;
  const draft = { speaker, target, purpose, approach, conditions: conditions.active };
  if (approach && !HAGGLE_APPROACHES.some((a) => a.id === approach)) return;
  const reason =
    target !== "seller"
      ? "This pitch would go to the seller at this counter. Is that who you mean?"
      : speaker !== "player"
        ? "Only you can make this pitch. Would you like to speak for yourself?"
        : purpose !== "discount"
          ? "This is a chance to bargain for a discount. Is that what you want?"
          : (conversationBlock(draft.conditions, "haggle") ??
            (approach
              ? null
              : "Would you point out flaws, promise repeat business or start to walk away?"));
  return { draft, reason };
}
