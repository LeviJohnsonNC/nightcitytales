import { expect, it } from "vitest";
import { pitchOptions, reviewPitch, type PitchReading } from "@/engine/pitchReview";

const pitch: PitchReading = {
  target: "seller",
  speaker: "player",
  purpose: "discount",
  approach: "own",
  conditions: [],
};
const amount = "61 eb";
const firm = reviewPitch("No more than 61 eb.", {
  ...pitch,
  conditions: [{ rule: "payment", operation: "add", quote: amount }],
})!.draft;

// A stock reading that missed a qualifier must not authorize the next pitch.
it.each([
  ["Drop the price limit? No. Is ammo in stock?", "ammo"],
  ["Drop the price limit, but only if you have ammo in stock.", "ammo"],
  ["Drop the price limit. Only if you have ammo in stock.", "ammo"],
  ["Leave that aside. Is ammo in stock under 72eb?", "ammo"],
  ["Leave that aside. Is ammo under €72 available?", "ammo under €72"],
  ["Leave that aside. Is ammo under seventy eddies in stock?", "ammo under seventy eddies"],
  ["Leave that aside. Is ammo in stock? Keep my cap.", "ammo"],
  ["Leave that aside. Is ammo available if I pay cash?", "ammo"],
  ["Leave that aside. Is ammo not in stock?", "ammo not"],
])("keeps the firm price through %s", (input, item) => {
  const lookup = reviewPitch(input, { ...pitch, purpose: "stock", approach: null, item }, firm)!;
  expect(lookup.draft.conditions).toEqual(firm.conditions);
  const next = reviewPitch("Give me a break.", pitch, lookup.draft)!;
  expect(next.draft.conditions).toEqual(firm.conditions);
  expect(pitchOptions(next)).toEqual([]);
});

// A mention of regular custom need not be the entire basis of an appeal.
it.each([
  "I’m a regular. How much off if I buy three boxes today?",
  "I shop here often. Can I get two for less?",
  "I'm a regular here, but I'm only asking for a break on this crate.",
  "How much for eight if I shop here every week?",
])("keeps the choice of a quantity discount in a mixed request: %s", (input) => {
  const result = reviewPitch(input, { ...pitch, approach: "quantity" })!;
  expect(result.draft.approach).toBe("quantity");
  expect(pitchOptions(result).map((p) => p.label)).toContain("Ask for a quantity discount");
});
