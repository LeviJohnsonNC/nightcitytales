import { expect, it } from "vitest";
import type { ConditionEdit } from "@/engine/conversation";
import { reviewPitch, type PitchReading } from "@/engine/pitchReview";
import { pitchInput, pitchRequest } from "@/features/gm/pitchIdea";

const add = (rule: ConditionEdit["rule"], quote: string): ConditionEdit => ({
  rule,
  operation: "add",
  quote,
});
const lift = (rule: ConditionEdit["rule"], quote: string): ConditionEdit => ({
  rule,
  operation: "lift",
  quote,
});
const pitch: PitchReading = {
  target: "seller",
  speaker: "player",
  purpose: "discount",
  approach: "flaws",
  conditions: [],
};
it("keeps an exact offer across changed pitches until released and never grants a price", () => {
  const first = reviewPitch("Scratches. Exactly 62 eb. No spending.", {
    ...pitch,
    conditions: [add("payment", "Exactly 62 eb"), add("noSpend", "No spending")],
  })!;
  const next = reviewPitch("I'll be a regular", { ...pitch, approach: "bulk" }, first.draft)!;
  expect(next.reason).toMatch(/specific price/);
  expect(next.draft.approach).toBe("bulk");
  const final = reviewPitch(
    "Drop that price",
    { ...pitch, approach: null, conditions: [lift("payment", "Drop that price")] },
    next.draft,
  )!;
  expect(final.reason).toBeNull();
  expect(final.draft.approach).toBe("bulk");
  expect(final.draft.conditions).toEqual([{ rule: "noSpend", quote: "No spending" }]);
  expect(first.draft.conditions).toHaveLength(2);
});
it("rejects a different speaker, a different seller, a purchase and made-up pitches", () => {
  for (const change of [{ speaker: "other" }, { target: "other" }, { purpose: "other" }] as const)
    expect(reviewPitch("Someone else", { ...pitch, ...change })?.reason).toBeTruthy();
  expect(reviewPitch("Free", { ...pitch, approach: "free" })).toBeUndefined();
  const data = { counter: "Ganymede", seller: "Mama", input: "I will return" };
  expect(() => pitchInput.parse({ ...data, ledger: [] })).toThrow();
  const req = pitchRequest(data);
  expect(req.prompt).not.toMatch(/warms|cools|discountPercent|attempts/);
  expect(() => req.schema.parse({ ...pitch, price: 0 })).toThrow();
});

