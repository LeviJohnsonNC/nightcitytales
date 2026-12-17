import { expect, it } from "vitest";
import { battlefieldFor, composeEvacuation, LAST_CALL_SITES, playerCombatant } from "@/engine";
import { reachableTiles, tileOf } from "@/engine/grid";
import { interventionPreview } from "@/engine/intervention";
import { socialPosition } from "@/engine/socialAttempt";
import { reviewPitch, type PitchReading } from "@/engine/pitchReview";
import { interpretTerms, type ProposalReading, type ProposalTerms } from "@/engine/proposal";
import { reviewScenePlan, sceneContextForReview } from "@/engine/scenePlan";
import { reviseSelection } from "@/engine/proposalEdit";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { pitchRequest, pitchInput } from "@/features/gm/pitchIdea";
import { reviewOffice } from "./reviewOffice";
import { fieldReview } from "../fieldReview";
import { crewPreview } from "../crewRoute";
import { sceneRoster } from "../sceneKnowledge";

const own: PitchReading = {
  item: null,
  speaker: "player",
  target: "seller",
  purpose: "discount",
  approach: "own",
  conditions: [],
};
it.each([
  "I've a hungry family to feed. Can you help on price?",
  "Give me a break and I'll tell my neighbors about the shop.",
])("ordinary Trading keeps the pitch %s through a restriction and its release", (input) => {
  const request = pitchRequest({ input, seller: "Seller", counter: "Counter" });
  const reading = request.schema.parse(own);
  expect(() => request.schema.parse({ ...own, ownWords: "fabricated" })).toThrow();
  const first = reviewPitch(input, reading)!;
  expect(first.reason).toBeNull();
  expect(first.draft).toMatchObject({ ownWords: input, approach: "own" });
  const previous = pitchInput.parse({
    input: "In private",
    seller: "Seller",
    counter: "Counter",
    previous: first.draft,
  }).previous;
  const next = reviewPitch(
    "In private",
    {
      ...own,
      approach: "bulk",
      conditions: [{ rule: "private", operation: "add", quote: "In private" }],
    },
    previous,
  )!;
  expect(next.reason).toMatch(/overhear/);
  const last = reviewPitch(
    "They can hear",
    {
      ...own,
      approach: null,
      conditions: [{ rule: "private", operation: "lift", quote: "They can hear" }],
    },
    next.draft,
  )!;
  expect(last).toEqual(first);
  const walk = reviewPitch(
    "I'll take my business elsewhere",
    { ...own, approach: "walk" },
    last.draft,
  )!;
  expect(walk.draft.ownWords).toBeUndefined();
});

it("doesn't infer a tactic, waive a binding transaction or introduce a promise", () => {
  expect(reviewPitch("A discount?", { ...own, approach: null })?.reason).toBeTruthy();
  const exchange = reviewPitch("I work for two hours in return", { ...own, purpose: "exchange" })!;
  expect(exchange.reason).toContain("exchange");
  expect(
    reviewPitch(
      "No spending",
      { ...own, conditions: [{ rule: "noSpend", operation: "add", quote: "No spending" }] },
      exchange.draft,
    )?.reason,
  ).toContain("exchange");
  for (const rule of [
    "incentive",
    "payment",
    "answer",
    "guarantee",
    "noContact",
    "private",
  ] as const)
    expect(
      reviewPitch("Required", {
        ...own,
        conditions: [{ rule, operation: "add", quote: "Required" }],
      })?.reason,
    ).toBeTruthy();
  for (const change of [{ target: "other" }, { speaker: "other" }, { purpose: "other" }] as const)
    expect(reviewPitch("Appeal", { ...own, ...change })?.reason).toBeTruthy();
});

const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
garage.origin = { version: 1 };
const office = sceneReviewEncounter(reviewOffice());
office.origin = { version: 1 };
const roster = sceneRoster(garage);
const cast = {
  people: roster.people.map((c) => c.name),
  opponents: roster.opponents.map((c) => c.name),
  destinations: garage.sceneContext!.evacuation!.exits.map((e) => e.label),
};
const voice = { cool: 7, acting: 4, persuasion: 4 };
const blank: ProposalTerms = {
  result: "information",
  topic: "firstStop",
  recipient: null,
  beneficiary: null,
  performer: null,
  channel: "unspecified",
  place: null,
};
const reading = (purpose: string, terms: Partial<ProposalTerms> = {}): ProposalReading => ({
  aim: "question",
  scope: "unknown",
  actor: "player",
  purpose,
  method: null,
  limit: null,
  approach: null,
  change: "fresh",
  conditions: [],
  terms: { ...blank, ...terms },
});
const first = (purpose: string, terms: Partial<ProposalTerms> = {}) =>
  interpretTerms(purpose, cast, reading(purpose, terms))!;
it("asks which exit, then compares the first stops on that route without issuing an order", () => {
  const before = structuredClone(garage);
  const ask = first("Where will they be exposed after one Move?");
  const result = fieldReview(garage, voice, ask);
  expect(result.explanation).toMatch(/Which exit/);
  expect(result.knowledge).toEqual([]);
  let current = ask;
  for (const [index, label] of cast.destinations.entries()) {
    current = reviseSelection(label + " instead", current, cast)!;
    const review = fieldReview(garage, voice, current);
    expect(review.explanation).toContain(label);
    expect(review.explanation).toContain("No signal");
    const preview = crewPreview(garage, index === 0 ? "primary" : "secondary");
    expect(review.knowledge).toHaveLength(3);
    expect(review.knowledge.map((k) => k.text.startsWith("Exposed"))).toEqual(
      preview.plans.map((p) => !!p?.exposed),
    );
    if (label === "Reception")
      expect(review.knowledge.filter((k) => k.text.startsWith("Exposed"))).toHaveLength(1);
    expect(review.relay || review.delay || review.social).toBeFalsy();
    expect(review.options).toEqual([]);
  }
  const missing = first("How about the roof?", { place: "roof" });
  expect(fieldReview(garage, voice, missing).knowledge).toEqual([]);
  const one = first("Ask Kit about Reception", { recipient: "Kit", place: "Reception" });
  const answer = fieldReview(garage, voice, one);
  expect(answer.knowledge.map((k) => k.source)).toEqual(["Kit Flores"]);
  expect(answer.explanation).toContain("no reply");
  expect(garage).toEqual(before);
});
it("separates physical evidence and the approach from legibility, authorship and absent evidence", () => {
  const question = first("Is there a paper original or a display?", { topic: "document" });
  const live = structuredClone(office);
  const result = fieldReview(live, voice, question);
  expect(result.knowledge[0]?.text).toMatch(/paper original at the desk/);
  expect(result.knowledge[1]?.text).toContain("approach");
  expect(result.explanation).toContain("can’t establish");
  expect(result.options).toEqual([]);
  expect(live).toEqual(office);
  const actor = live.data[playerCombatant(live.state)!.id]!;
  actor.evidenceTakenRound = 1;
  const taken = fieldReview(live, voice, question);
  expect(taken.knowledge).toHaveLength(1);
  expect(taken.knowledge[0]?.text).toContain("You have");
  expect(fieldReview(garage, voice, question).knowledge).toEqual([]);
  expect(
    fieldReview(office, voice, first("Who authorized this?", { topic: "authority" })).knowledge,
  ).toEqual([]);
});
it.each(["acting", "persuasion"] as const)(
  "offers a legal first leg for the same listener and %s attempt only",
  (method) => {
    const saved = structuredClone(garage);
    const player = playerCombatant(garage.state)!;
    const field = { ...garage, arena: battlefieldFor(garage) };
    const me = field.data[player.id]!;
    const reach = reachableTiles({
      arena: field.arena,
      cover: field.cover,
      from: tileOf(field.arena, me.position),
      allowance: me.move,
      occupied: garage.state.order
        .filter((id) => id !== player.id)
        .map((id) => garage.data[id]!.position),
    });
    const words = "I need a moment from the enforcer for the mechanics";
    const pause = method === "persuasion";
    const ask = reading(words, {
      result: pause ? "delay" : "attention",
      topic: null,
      recipient: "enforcer",
      beneficiary: "the mechanics",
    });
    const plan = interpretTerms(words, cast, {
      ...ask,
      aim: pause ? "pause" : "stall",
      approach: method,
    })!;
    const result = fieldReview(garage, voice, plan);
    expect(result.delay?.listener?.name).toBe("Street enforcer");
    expect(result.explanation).toContain("one activation");
    const choice = {
      method,
      personId: result.delay!.personId,
      targetId: result.delay!.listener!.id,
      ...(pause && { standstill: true as const }),
    };
    expect(interventionPreview(field, voice, choice)?.reason).toMatch(/within/);
    const profile = { voice, perception: { emp: 6, humanPerception: 4 } };
    const step = socialPosition(field, reach, profile, choice, undefined)!;
    expect(step.cost).toBeGreaterThan(0);
    const advanced = {
      ...field,
      data: { ...field.data, [player.id]: { ...me, position: step.at } },
    };
    expect(interventionPreview(advanced, voice, choice)?.reason === null).toBe(
      step.cost === step.total,
    );
    expect(
      socialPosition(field, reach, profile, choice, [{ rule: "stayHere", quote: "stay" }]),
    ).toBeUndefined();
    expect(
      fieldReview(garage, voice, { ...plan, conditions: [{ rule: "payment", quote: "mandatory" }] })
        .delay,
    ).toBeUndefined();
    expect(garage).toEqual(saved);
  },
);
it("withdraws a payment deadline without releasing unrelated limits", () => {
  const words = "Offer the enforcer 80 eb for a pause, payable when the last worker exits";
  const amount = "80 eb";
  const deadline = "payable when the last worker exits";
  const request = {
    ...reading(words, { result: "delay", topic: null, recipient: "enforcer" }),
    aim: "payment" as const,
    limit: deadline,
    conditions: [{ operation: "add" as const, rule: "incentive" as const, quote: amount }],
  };
  const prior = interpretTerms(words, cast, request)!;
  const now = "No cash involved";
  const amendment = {
    ...request,
    change: "amend" as const,
    limit: null,
    purpose: now,
    terms: { ...request.terms, recipient: null },
    conditions: [{ operation: "lift" as const, rule: "incentive" as const, quote: now }],
  };
  const next = interpretTerms(now, cast, amendment, {
    ...prior,
    limit: deadline + " · stay here",
  })!;
  expect(next.limit).toBe("stay here");
  expect(next.aim).toBe("pause");
  expect(fieldReview(garage, voice, next).explanation).not.toMatch(/bribe/);
  expect(next.conditions).toBeUndefined();
  expect(prior.limit).toBe(deadline);
});

it("a withdrawn offer cannot supply a replacement pitch, even if the reader returns no tactic", () => {
  const offer = "Cut the price if you can use my photographs";
  const first = reviewPitch(offer, { ...own, purpose: "exchange" })!;
  const replacement = "Retract my offer. Ask for a break because business is slow.";
  for (const approach of ["own", null]) {
    const next = reviewPitch(replacement, { ...own, approach }, first.draft)!;
    expect(next.reason).toBeNull();
    expect(next.draft.ownWords).toBe(replacement);
  }
  const dropped = reviewPitch("No deal", { ...own, approach: null }, first.draft)!;
  expect(dropped.draft.ownWords).toBeUndefined();
  expect(dropped.reason).toBeTruthy();
  expect(first.draft.ownWords).toBe(offer);
});

it("retains the price, privacy and exact wording without turning terms into an appeal", () => {
  const offer = "Maybe I could recommend your shop?";
  const personal = reviewPitch(offer, own)!;
  const price = "must agree to 70 eb";
  const next = reviewPitch(
    "They " + price,
    { ...own, conditions: [{ rule: "payment", quote: price, operation: "add" }] },
    personal.draft,
  )!;
  expect(next.draft.ownWords).toBe(offer);
  expect(next.reason).toMatch(/price/);
  const secret = reviewPitch(
    "Only if this stays secret.",
    {
      ...own,
      approach: "bulk",
      conditions: [{ rule: "private", quote: "this stays secret", operation: "add" }],
    },
    next.draft,
  )!;
  expect(secret.draft.ownWords).toBe(offer);
  expect(secret.draft.conditions.map((c) => c.rule)).toEqual(["payment", "private"]);
  expect(secret.reason).toMatch(/overhear/);
});

it("keeps the proposed work and amended duration in a blocked deal", () => {
  const labor = "Can I pay by washing dishes?";
  const edit = "Only half an hour.";
  const exchange = { ...own, purpose: "exchange" as const, approach: null };
  const first = reviewPitch(labor, exchange)!;
  const next = reviewPitch(edit, exchange, first.draft)!;
  expect(next.draft.ownWords).toContain(labor);
  expect(next.draft.ownWords).toContain(edit);
  expect(next.reason).toContain("exchange");
  expect(reviewPitch("Use my charm", own, next.draft)?.draft.ownWords).toBe("Use my charm");
});

it("checks an echoed diversion against the active slots and keeps both people on a constraint edit", () => {
  const input = "I dance so the lookout watches me while the crew gets out";
  const action: ProposalReading = {
    ...reading(input, {
      result: "attention",
      topic: null,
      recipient: "lookout",
      beneficiary: "the crew",
    }),
    aim: "diversion",
    approach: "acting",
    method: "I dance",
    scope: "individual",
  };
  const prior = interpretTerms(input, cast, action)!;
  const words = "I need to stay right here.";
  const quote = "stay right here";
  const edit: ProposalReading = {
    ...action,
    change: "amend",
    terms: prior.terms!,
    limit: quote,
    conditions: [{ rule: "stayHere", quote, operation: "add" }],
  };
  const next = interpretTerms(words, cast, edit, prior)!;
  expect(next).toMatchObject({
    purpose: prior.purpose,
    method: prior.method,
    terms: prior.terms,
    conditions: [{ rule: "stayHere", quote }],
  });
  expect(fieldReview(garage, voice, next).delay?.listener?.name).toBe(prior.listener);
  expect(next.limit).toBe(quote);
  const lift = "I can move again";
  const resumed = interpretTerms(
    lift,
    cast,
    {
      ...edit,
      purpose: lift,
      method: null,
      limit: null,
      conditions: [{ rule: "stayHere", quote: lift, operation: "lift" }],
    },
    next,
  )!;
  expect(resumed.conditions).toBeUndefined();
  expect(resumed.limit).toBeUndefined();
  expect(resumed.purpose).toBe(prior.purpose);
  for (const change of [
    { method: "I sing" },
    { purpose: "I dance" },
    { actor: "other" as const },
    { approach: "persuasion" as const },
    { limit: "stay by that wall" },
    { terms: { ...edit.terms, recipient: "Street enforcer" } },
    { terms: { ...edit.terms, beneficiary: "Kit Flores" } },
    { conditions: [{ rule: "stayHere" as const, operation: "lift" as const, quote }] },
  ])
    expect(interpretTerms(words, cast, { ...edit, ...change }, prior)).toBeUndefined();
  expect(interpretTerms(words + " Then shoot.", cast, edit, prior)).toBeUndefined();
  expect(prior.conditions).toBeUndefined();
});

it("a listener asked to stay put must not approach, even if the tactic is read as a stall", () => {
  const input = "Ask the lookout to stay put while the crew escapes";
  const action: ProposalReading = {
    ...reading(input, {
      topic: null,
      result: "delay",
      recipient: "lookout",
      beneficiary: "the crew",
    }),
    aim: "stall",
    scope: "individual",
    approach: "persuasion",
    limit: "stay put",
  };
  const prior = interpretTerms(input, cast, action)!;
  const changed = reviseSelection("Enforcer instead", prior, cast)!;
  for (const plan of [prior, changed]) {
    const preview = fieldReview(garage, voice, plan);
    expect(preview.delay).toMatchObject({ standstill: true, listener: { name: plan.listener } });
    expect(preview.protection).toBeUndefined();
    expect(preview.explanation).toMatch(/hold position/);
    expect(fieldReview(garage, voice, { ...plan, approach: "acting" }).delay).toBeUndefined();
    expect(fieldReview(garage, voice, { ...plan, holdPosition: false }).delay).toBeUndefined();
  }
  // Interpret a fresh request so it cannot inherit the earlier listener constraint.
  const separate = interpretTerms("Keep the lookout busy while I stay put for the crew", cast, {
    ...action,
    limit: "I stay put",
    purpose: "Keep the lookout busy",
  })!;
  expect(separate.listenerMotion).toBeUndefined();
  expect(fieldReview(garage, voice, separate).delay?.standstill).toBe(false);
});

it("projects a whole crew, but never silently widens a subset or a named restriction", () => {
  const route = "if they move through Reception";
  const words = "Compare the entire crew " + route;
  const group = interpretTerms(words, cast, {
    ...reading(words, { beneficiary: "the entire crew", place: "Reception" }),
    scope: "group",
    limit: route,
  })!;
  expect(fieldReview(garage, voice, group).knowledge).toHaveLength(3);
  const next = reviseSelection("Vehicle bay instead", group, cast)!;
  expect(next.limit).toBe("if they move through Vehicle bay");
  expect(next.blocked).toBeUndefined();
  expect(fieldReview(garage, voice, next).knowledge).toHaveLength(3);
  expect(group.limit).toBe(route);
  for (const limit of [
    "only if they move through Reception",
    route + " together",
    "without crossing Reception",
  ]) {
    expect(reviseSelection("Vehicle bay", { ...group, limit }, cast)?.blocked).toContain(
      "Reception",
    );
  }
  const subset = first("Compare the new workers via Reception", {
    beneficiary: "the new workers",
    place: "Reception",
  });
  expect(fieldReview(garage, voice, subset).knowledge).toHaveLength(0);
  const one = first("Kit via Reception", { beneficiary: "Kit", place: "Reception" });
  expect(fieldReview(garage, voice, one).knowledge.map((k) => k.source)).toEqual(["Kit Flores"]);
});

it("does not revive a withdrawn clause embedded in the player's original words", () => {
  const text = "I need a break but the price must be 18 eb";
  const initial = reviewPitch(text, {
    ...own,
    conditions: [{ rule: "payment", quote: "must be 18 eb", operation: "add" }],
  })!;
  const waive = "Never mind the fixed price";
  const next = reviewPitch(
    waive,
    { ...own, approach: null, conditions: [{ rule: "payment", quote: waive, operation: "lift" }] },
    initial.draft,
  )!;
  expect(next.draft.conditions).toEqual([]);
  expect(next.draft.ownWords).toBeUndefined();
  expect(next.reason).toMatch(/what would you say/i);
  expect(initial.draft.ownWords).toBe(text);
});

it("keeps the exchange block alongside an exact price, even with overlapping quotes", () => {
  const appeal = "Could you give me a break on rent day?";
  const prior = reviewPitch(appeal, own)!;
  const quote = "must sell the bundle for 32 eb";
  const price = reviewPitch(
    "They " + quote + ".",
    {
      ...own,
      purpose: "exchange",
      conditions: [
        { rule: "wholeGroup", quote: "the bundle", operation: "add" },
        { rule: "payment", quote, operation: "add" },
      ],
    },
    prior.draft,
  )!;
  expect(price.reason).toMatch(/price.*exchange/);
  expect(price.draft.conditions).toHaveLength(2);
  expect(price.draft.ownWords).toBe(appeal);
  expect(price.draft.purpose).toBe("exchange");
});

it("retires an embedded term even when the rest of the exchange remains blocked", () => {
  const price = "exactly 40 eb";
  const offer = "I'll clean the shop in exchange for the lot at " + price;
  const deal = { ...own, purpose: "exchange" as const };
  const first = reviewPitch(offer, {
    ...deal,
    conditions: [{ rule: "payment", operation: "add", quote: price }],
  })!;
  const release = "Drop the exact price";
  const updated = reviewPitch(
    release,
    {
      ...deal,
      approach: null,
      conditions: [{ rule: "payment", operation: "lift", quote: release }],
    },
    first.draft,
  )!;
  expect(updated.draft.conditions).toEqual([]);
  expect(updated.reason).toContain("exchange");
  expect(updated.draft.ownWords).toBeUndefined();
  expect(first.draft.ownWords).toBe(offer);
});

it("keeps the listener's location separate from the player's move and button selection", () => {
  const words = "Get the lookout to remain right where she is for the crew.";
  const request: ProposalReading = {
    ...reading(words, {
      topic: null,
      result: "delay",
      recipient: "lookout",
      beneficiary: "the crew",
    }),
    scope: "individual",
    aim: "stall",
    approach: "persuasion",
  };
  const first = interpretTerms(words, cast, request)!;
  expect(first.listenerMotion).toBe("hold");
  const swap = "Street enforcer in her place.";
  const amend = {
    ...request,
    change: "amend" as const,
    terms: { ...first.terms!, recipient: "Street enforcer" },
  };
  expect(interpretTerms(swap, cast, amend, first)?.listenerMotion).toBe("hold");
  expect(
    interpretTerms(
      swap,
      cast,
      { ...amend, terms: { ...amend.terms, beneficiary: "Street enforcer" } },
      first,
    ),
  ).toBeUndefined();
  expect(interpretTerms(swap, cast, { ...amend, approach: "acting" }, first)).toBeUndefined();
  const change = "Draw the lookout toward me for the crew";
  const switched = interpretTerms(
    change,
    cast,
    { ...request, change: "amend", purpose: change },
    { ...first, holdPosition: true },
  )!;
  expect(switched.listenerMotion).toBe("approach");
  expect(switched.holdPosition).toBeUndefined();
  expect(fieldReview(garage, voice, { ...switched, holdPosition: true }).delay).toBeUndefined();
  const unsure = "Keep the lookout rooted to her spot for the crew";
  expect(interpretTerms(unsure, cast, { ...request, purpose: unsure })?.blocked).toContain(
    "stay in place",
  );
  expect(first.listenerMotion).toBe("hold");
});

it("keeps a real price when a blocked exchange also mentions paying customers", () => {
  const amount = "25 eb";
  const offer = reviewPitch("Price must be " + amount, {
    ...own,
    conditions: [{ operation: "add", rule: "payment", quote: amount }],
  })!;
  const quote = "five paying customers";
  const revised = reviewPitch(
    "I promise " + quote + " as my side of the deal",
    { ...own, purpose: "exchange", conditions: [{ operation: "add", rule: "payment", quote }] },
    offer.draft,
  )!;
  expect(revised.draft.conditions).toEqual(offer.draft.conditions);
  expect(revised.reason).toMatch(/price.*exchange/);
});

it("uses a verified silent method for composure without changing an explicit question or resolve check", () => {
  const plan = {
    actor: "player",
    aim: "leadership",
    scope: "individual",
    purpose: "to see whether she is anxious",
    limit: "in silence",
    method: "watch the lookout in silence",
    listener: "Night lookout",
  } as const;
  expect(fieldReview(garage, voice, plan).social).toMatchObject({ kind: "observe" });
  expect(
    fieldReview(garage, voice, { ...plan, method: "speak to the lookout" }).social,
  ).toBeUndefined();
  for (const result of ["information", "resolve"] as const)
    expect(
      fieldReview(garage, voice, {
        ...plan,
        terms: { ...blank, result, recipient: "Night lookout" },
      }).social,
    ).toBeUndefined();
});

it("requires the same listener motion in a local delay and a structured review", () => {
  const input = "I distract the lookout to buy time and keep her in place.";
  const local = reviewScenePlan(input, cast)!;
  expect(local.listenerMotion).toBe("hold");
  expect(sceneContextForReview(local)).not.toHaveProperty("listenerMotion");
  expect(fieldReview(garage, voice, { ...local, approach: "acting" }).delay).toBeUndefined();
  const change = reviewScenePlan("Street enforcer instead", cast, undefined, local)!;
  expect(change.listenerMotion).toBe("hold");
  expect(fieldReview(garage, voice, change).delay).toMatchObject({
    standstill: true,
    listener: { name: "Street enforcer" },
  });
});
