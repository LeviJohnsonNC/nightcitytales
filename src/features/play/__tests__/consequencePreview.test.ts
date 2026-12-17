import { expect, it } from "vitest";
import { pitchOptions, reviewPitch, type PitchReading } from "@/engine/pitchReview";
import { shelfAnswer } from "@/features/life/shop/shopViewModel";
import { getVendor, hagglePitchModifier } from "@/engine/vendors";
import { shopStock } from "@/engine/shopStock";
import { reviseSelection } from "@/engine/proposalEdit";
import { interpretTerms, type ProposalReading } from "@/engine/proposal";

const discount: PitchReading = {
  target: "seller",
  speaker: "player",
  approach: "quantity",
  purpose: "discount",
  conditions: [],
};
it("offers neutral Trading and loyalty as distinct, unselected previews, never for binding prices", () => {
  const first = reviewPitch("Buying a dozen. Can you make me a deal?", discount)!;
  const vendor = getVendor("street@o3");
  const options = pitchOptions(first);
  expect(options.map((p) => p.id)).toEqual(["own", "bulk"]);
  expect(options.map((p) => hagglePitchModifier(vendor, p.id))).toEqual([0, 2]);
  const quote = "Only for exactly 50 eb";
  const blocked = reviewPitch(
    quote,
    { ...discount, conditions: [{ quote, operation: "add", rule: "payment" }] },
    first.draft,
  )!;
  expect(pitchOptions(blocked)).toEqual([]);
  expect(pitchOptions(first)).toEqual(options);
});
it("retires a previous pitch to check only the visible stock, requiring a real item quote", () => {
  const prior = reviewPitch("Can I get a deal for a whole box?", discount)!;
  const check = { ...discount, approach: null, purpose: "stock", item: "ammo" } as const;
  const review = reviewPitch("Any ammo?", check, prior.draft)!;
  expect(pitchOptions(review)).toEqual([]);
  expect(reviewPitch("Show your stock", check, prior.draft)).toBeUndefined();
  const shelf = shopStock({
    vendor: getVendor("street@o3"),
    seed: "33",
    day: 1,
    regular: false,
    backRoomOpen: false,
  }).map((row) => ({ ...row, affordable: true }));
  const listed = shelf.find((r) => r.available)!;
  expect(shelfAnswer([listed], listed.name)).toContain(listed.price + " eb");
  expect(shelfAnswer([{ ...listed, available: false }], listed.name)).toContain("unavailable");
  expect(shelfAnswer([], listed.name)).toContain("No visible shelf match");
});
const people = { people: ["Helper"], opponents: ["First", "Second"] };
const proposal: ProposalReading = {
  aim: "stall",
  purpose: "give Helper time",
  actor: "player",
  approach: "persuasion",
  scope: "individual",
  method: "Ask First",
  limit: "stay planted",
  perspective: "unknown",
  change: "fresh",
  motion: { effect: "hold", quote: "stay planted" },
  terms: {
    result: "delay",
    channel: "unspecified",
    recipient: "First",
    performer: null,
    beneficiary: "Helper",
    place: null,
    topic: null,
  },
};
it("accepts same-slot echoes on edits but refuses a motion inferred from unrelated words", () => {
  const earlier = interpretTerms(
    "Ask First to stay planted to give Helper time",
    people,
    proposal,
  )!;
  const next = {
    ...proposal,
    change: "amend",
    method: "Ask Second",
    terms: { ...proposal.terms, recipient: "Second", beneficiary: null },
  } as const;
  expect(interpretTerms("Ask Second instead", people, next, earlier)).toMatchObject({
    listener: "Second",
    listenerMotion: "hold",
    terms: { beneficiary: "Helper" },
  });
  expect(
    interpretTerms(
      "Ask Second instead",
      people,
      { ...next, motion: { effect: "approach", quote: "stay planted" } },
      earlier,
    ),
  ).toBeUndefined();
  expect(earlier.listener).toBe("First");
});
it("distinguishes a stationary performer from a moving listener", () => {
  const words = "I won't move";
  const first = interpretTerms("Ask First to approach to give Helper time. " + words, people, {
    ...proposal,
    limit: words,
    motion: { effect: "approach", quote: "approach" },
    conditions: [{ operation: "add", quote: words, rule: "stayHere" }],
  })!;
  expect(first.listenerMotion).toBe("approach");
  expect(first.conditions?.[0]?.rule).toBe("stayHere");
  expect(first.blocked).toBeUndefined();
});

it("applies a single named correction with explicit carry-over, never eating another edit", () => {
  const prior = interpretTerms("Ask First to stay planted to give Helper time", people, proposal)!;
  expect(reviseSelection("I meant the Second. Same request.", prior, people)).toMatchObject({
    listener: "Second",
    listenerMotion: "hold",
    terms: { beneficiary: "Helper" },
  });
  expect(
    reviseSelection("I meant the Second. Same request, but don't speak.", prior, people),
  ).toBeUndefined();
});
