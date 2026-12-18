import { describe, expect, it } from "vitest";
import { pitchOptions, reviewPitch, type PitchReading } from "@/engine/pitchReview";
import { getVendor } from "@/engine/vendors";
import { shopStock } from "@/engine/shopStock";
import { shelfAnswer } from "../shopViewModel";

// The reader can mistake a habit for a future promise or miss an exchange.
// Simulate those fallible readings at the same boundary as the composer.
const own: PitchReading = {
  approach: "own",
  target: "seller",
  speaker: "player",
  purpose: "discount",
  conditions: [],
};
const loyalty = { ...own, approach: "bulk" };
const scuffs = reviewPitch("The case is scuffed.", { ...own, approach: "flaws" })!.draft;
const fixed = "I can go to 61 eb, exactly";
const privateTerm = "Only in private";
const price = reviewPitch(fixed + ", or I walk.", {
  ...own,
  approach: "walk",
  conditions: [{ rule: "payment", quote: fixed, operation: "add" }],
})!.draft;
const twoTerms = reviewPitch(
  privateTerm,
  {
    ...own,
    conditions: [{ rule: "private", quote: privateTerm, operation: "add" }],
  },
  price,
)!.draft;
const stock = { ...own, approach: null, purpose: "stock", item: "EMP Ammunition" } as const;
const shelf = shopStock({
  vendor: getVendor("street@o3"),
  seed: "counter",
  day: 1,
  regular: false,
  backRoomOpen: false,
});
const emp = {
  ...shelf[0]!,
  name: "EMP Ammunition",
  kind: "ammunition" as const,
  key: "last_one" as const,
  available: true,
  left: 1,
  affordable: true,
};
const question = "Is EMP Ammunition on the shelf today?";

// Each contrast starts at the same discussion checkpoint. Neither branch
// may consume a pitch, change the checkpoint, or make a promise for a keeper.
describe.each([false, true])("Counter revisions · contrast=%s", (contrast) => {
  it("distinguishes past patronage from suggesting future business", () => {
    const input = contrast
      ? "I will shop here often instead."
      : "I’m asking because I shop here often instead.";
    const result = reviewPitch(input, loyalty, scuffs)!;
    expect(pitchOptions(result).map((p) => p.id)).toEqual(contrast ? ["own", "bulk"] : ["own"]);
    if (!contrast) expect(result.draft.ownWords).toBe(input);
  });
  it("distinguishes a regular from buying several today", () => {
    const input = contrast
      ? "I want several today instead."
      : "I'm a regular here. Can you do better?";
    const result = reviewPitch(input, { ...own, approach: "quantity" }, scuffs)!;
    expect(pitchOptions(result).map((p) => p.id)).toEqual(contrast ? ["own", "bulk"] : ["own"]);
  });
  it("separates sending people in exchange from word of mouth", () => {
    const input = contrast
      ? "A fair deal would be worth a recommendation."
      : "Give me a better price and I’ll bring my building’s tenants here.";
    const result = reviewPitch(input, own, scuffs)!;
    expect(result.draft.purpose).toBe(contrast ? "discount" : "exchange");
    expect(pitchOptions(result)).toHaveLength(contrast ? 1 : 0);
  });
  it("distinguishes a required referral from a discount alone", () => {
    const input = contrast
      ? "I'm asking only for a discount on the scratches."
      : "Only if my referrals count toward the price.";
    const result = reviewPitch(input, own, scuffs)!;
    expect(result.draft.purpose).toBe(contrast ? "discount" : "exchange");
    expect(pitchOptions(result)).toHaveLength(contrast ? 1 : 0);
  });
  it("checks the shelf with or without withdrawing a sole demand", () => {
    const input = (contrast ? "" : "Leave that aside. ") + question;
    const next = reviewPitch(input, stock, price)!;
    expect(next.draft.conditions).toEqual(contrast ? price.conditions : []);
    expect(pitchOptions(next)).toEqual([]);
    expect(price.conditions[0]?.quote).toBe(fixed);
  });
  it("requires a specific withdrawal with two active restrictions", () => {
    const input = (contrast ? "Leave that aside. " : "Drop the price limit. ") + question;
    const next = reviewPitch(input, stock, twoTerms)!;
    expect(next.draft.conditions.map((c) => c.rule)).toEqual(
      contrast ? ["payment", "private"] : ["private"],
    );
    expect(pitchOptions(next)).toEqual([]);
  });
  it("preserves a replacement amount rather than silently lifting it", () => {
    const quote = contrast ? "No more than 72 eb" : "Exactly 52 eb";
    const next = reviewPitch(
      "Leave that aside. " + quote + ". " + question,
      { ...stock, conditions: [{ rule: "payment", quote, operation: "add" }] },
      price,
    )!;
    expect(next.draft.conditions).toEqual([{ rule: "payment", quote }]);
    expect(pitchOptions(next)).toEqual([]);
  });
  it("checks the shelf only for the quoted item", () => {
    const next = reviewPitch(
      question,
      { ...stock, item: contrast ? "Basic Ammunition" : "EMP Ammunition" },
      price,
    );
    if (contrast) expect(next).toBeUndefined();
    else expect(next?.draft.item).toBe(stock.item);
  });
  it("recognizes a visible last-one label without manufacturing one", () => {
    const item = "EMP Ammunition marked last one";
    const result = reviewPitch("Is there " + item + "?", { ...stock, item }, price)!;
    const row = contrast ? { ...emp, key: "in" as const, left: 2 } : emp;
    const answer = shelfAnswer([row], result.draft.item!);
    if (contrast) expect(answer).toContain("No visible shelf match");
    else expect(answer).toContain("EMP Ammunition · " + row.price + " eb");
  });
  it("keeps a refusal distinct from an unavailable stock listing", () => {
    const result = reviewPitch(
      question,
      { ...stock, target: contrast ? "other" : "seller" },
      price,
    )!;
    if (contrast) expect(result.reason).toContain("this counter");
    else
      expect(shelfAnswer([{ ...emp, available: false }], result.draft.item!)).toContain(
        "unavailable",
      );
    expect(pitchOptions(result)).toEqual([]);
  });
  it("applies a private restriction without replacing a personal appeal", () => {
    const prior = reviewPitch("Could you cut me a break?", own)!.draft;
    const input = contrast ? "I shop here often." : privateTerm;
    const result = reviewPitch(
      input,
      contrast
        ? loyalty
        : { ...loyalty, conditions: [{ rule: "private", quote: input, operation: "add" }] },
      prior,
    )!;
    expect(result.draft.ownWords).toBe(contrast ? input : prior.ownWords);
    expect(pitchOptions(result)).toHaveLength(contrast ? 1 : 0);
  });
  it("keeps the seller and speaker requirement on a price edit", () => {
    const invalid = reviewPitch("I shop here every week.", {
      ...loyalty,
      ...(contrast ? { speaker: "other" as const } : { target: "other" as const }),
    })!;
    const next = reviewPitch(
      fixed,
      { ...own, conditions: [{ rule: "payment", quote: fixed, operation: "add" }] },
      invalid.draft,
    )!;
    expect(next.reason).toContain(contrast ? "Only you" : "seller at this counter");
    expect(pitchOptions(next)).toEqual([]);
  });
});
