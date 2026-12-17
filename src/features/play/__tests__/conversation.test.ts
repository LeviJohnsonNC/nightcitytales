import { battlefieldFor, playerCombatant } from "@/engine";
import { reachableTiles, tileOf } from "@/engine/grid";
import { observationPreview, socialPosition } from "@/engine/socialAttempt";
import { reviewOffice } from "./reviewOffice";
import { expect, it } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { interpretTerms, type ProposalReading } from "@/engine/proposal";
import { sceneContextForReview } from "@/engine/scenePlan";
import { reviseSelection, socialRetarget } from "@/engine/proposalEdit";
import { amendConditions, type ConditionEdit } from "@/engine/conversation";
import { reviewPitch, type PitchReading } from "@/engine/pitchReview";
import { pitchInput, pitchRequest } from "@/features/gm/pitchIdea";
import { SceneInput, ProposalSchema } from "@/features/gm/sceneIdea";
import { fieldReview } from "../fieldReview";

const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
garage.origin = { version: 1 };
const cast = { people: ["Kit Flores", "Ren Seo"], opponents: ["Night lookout", "Street enforcer"] };
const voice = { cool: 7, persuasion: 4, acting: 4 };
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
const cue = "I call out to Kit to see whether she flinches. No reply needed.";
const reaction: ProposalReading = {
  purpose: cue,
  perspective: "unknown",
  limit: "No reply needed",
  scope: "individual",
  change: "fresh",
  actor: "player",
  aim: "leadership",
  approach: null,
  method: null,
  terms: {
    performer: null,
    recipient: "Kit",
    beneficiary: null,
    channel: "unspecified",
    place: null,
    result: "reaction",
    topic: "leadership",
  },
  conditions: [add("noReply", "No reply needed")],
};
it("preserves a cue without a reply across a listener change and a switch to silent observation", () => {
  const before = structuredClone(garage);
  const first = interpretTerms(cue, cast, ProposalSchema.parse({ ...reaction, motion: null }))!;
  const other = reviseSelection("Ren instead.", first, cast)!;
  for (const [plan, person] of [
    [first, "Kit Flores"],
    [other, "Ren Seo"],
  ] as const) {
    const review = fieldReview(garage, voice, plan);
    expect(review.social).toEqual({
      kind: "probe",
      ids: [Object.values(garage.state.combatants).find((c) => c.name === person)!.id],
    });
    expect(review.explanation).toContain("No answer needed");
  }
  const input = "I just watch silently. No contact.";
  const data = SceneInput.parse({ input, ...cast, previous: sceneContextForReview(other) });
  expect(data.previous?.conditions).toEqual(first.conditions);
  const revised = interpretTerms(
    input,
    cast,
    {
      ...reaction,
      change: "amend",
      purpose: input,
      limit: "No contact",
      terms: { ...reaction.terms, result: "observation", recipient: null },
      conditions: [add("noContact", "No contact")],
    },
    other,
  )!;
  expect(revised.terms?.recipient).toBe("Ren Seo");
  expect(revised.conditions?.map((c) => c.rule)).toEqual(["noReply", "noContact"]);
  expect(fieldReview(garage, voice, revised).social).toMatchObject({ kind: "observe" });
  expect(garage).toEqual(before);
});
it.each(["noContact", "answer", "guarantee", "payment", "wholeGroup"] as const)(
  "cannot silently drop %s from the next action",
  (rule) => {
    const input = "Test Kit with a joke but keep this term";
    const first = interpretTerms(input, cast, {
      ...reaction,
      purpose: input,
      limit: null,
      conditions: [add(rule, "keep this term")],
    })!;
    const second = reviseSelection("Ren instead.", first, cast)!;
    for (const plan of [first, second]) {
      const r = fieldReview(garage, voice, plan);
      expect(r.social ?? r.delay ?? r.appeal ?? r.protection ?? r.relay).toBeUndefined();
      expect(r.options).toEqual([]);
    }
  },
);
it("releases only the stated restriction and preserves the previous draft", () => {
  const input = "Test Kit with a joke without contacting her";
  const first = interpretTerms(input, cast, {
    ...reaction,
    purpose: input,
    limit: "without contacting her",
    conditions: [add("noContact", "without contacting her")],
  })!;
  const words = "You can speak to her now";
  const next = interpretTerms(
    words,
    cast,
    {
      ...reaction,
      change: "amend",
      purpose: words,
      terms: { ...reaction.terms, recipient: null },
      limit: null,
      conditions: [lift("noContact", words)],
    },
    first,
  )!;
  expect(next.limit).toBeUndefined();
  expect(fieldReview(garage, voice, next).social).toMatchObject({ kind: "probe" });
  expect(fieldReview(garage, voice, first).social).toBeUndefined();
});
it("does not allow an ungrounded or conflicting release", () => {
  const previous = [{ rule: "private" as const, quote: "keep it private" }];
  expect(
    amendConditions("Keep it private", previous, [lift("private", "Keep it private")]),
  ).toBeUndefined();
  expect(
    amendConditions("Ren instead", previous, [lift("private", "public is fine")]),
  ).toBeUndefined();
  expect(
    amendConditions("Fine", previous, [lift("private", "Fine"), add("private", "Fine")]),
  ).toBeUndefined();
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

it("prices a reachable preview for the same person and respects a stationary player and a spent action", () => {
  const live = sceneReviewEncounter(reviewOffice());
  const field = { ...live, arena: battlefieldFor(live) };
  const saved = structuredClone(field);
  const player = playerCombatant(live.state)!;
  const me = live.data[player.id]!;
  const target = Object.values(live.state.combatants).find((c) => c.name === "Ganger 2")!;
  const choice = { kind: "observe" as const, ids: [target.id] };
  const perception = { emp: 6, humanPerception: 4 };
  const reach = reachableTiles({
    arena: field.arena,
    cover: field.cover,
    from: tileOf(field.arena, me.position),
    allowance: 6,
    occupied: live.state.order
      .filter((id) => id !== player.id)
      .map((id) => live.data[id]!.position),
  });
  const stop = socialPosition(field, reach, { perception, voice }, choice, undefined);
  expect(stop?.cost).toBeGreaterThan(0);
  const moved = { ...field, data: { ...field.data, [player.id]: { ...me, position: stop!.at } } };
  expect(observationPreview(moved, perception, choice)?.reason).toBeNull();
  expect(
    socialPosition(field, reach, { perception, voice }, choice, [
      { rule: "stayHere", quote: "I stay right here" },
    ]),
  ).toBeUndefined();
  expect(field).toEqual(saved);
  me.turn = { ...me.turn!, round: field.state.round, actionUsed: true };
  expect(socialPosition(field, reach, { perception, voice }, choice, undefined)).toBeUndefined();
});
it("accepts exact slot echoes on a listener amendment but never invented evidence", () => {
  const initial = interpretTerms(cue, cast, reaction)!;
  const change = {
    ...reaction,
    change: "amend" as const,
    conditions: [],
    terms: { ...reaction.terms, recipient: "Ren" },
  };
  const input = "Same idea with Ren now.";
  const revised = interpretTerms(input, cast, change, initial);
  expect(revised?.terms?.recipient).toBe("Ren Seo");
  expect(
    interpretTerms(input, cast, { ...change, limit: "someone made this up" }, initial),
  ).toBeUndefined();
  expect(interpretTerms(input, cast, { ...change, change: "replace" }, initial)).toBeUndefined();
  expect(
    interpretTerms(
      input,
      cast,
      { ...change, terms: { ...change.terms, result: "bargain" } },
      initial,
    ),
  ).toBeUndefined();
});
it("keeps a player's promise separate from the listener leaving", () => {
  const purpose = "I'll stay away if the lookout takes one step back.";
  const offer = {
    ...reaction,
    aim: "terms" as const,
    purpose,
    limit: null,
    terms: { ...reaction.terms, result: "bargain" as const, recipient: "lookout" },
    conditions: [],
  };
  expect(interpretTerms(purpose, cast, offer)?.terms?.result).toBe("bargain");
  expect(interpretTerms(purpose + " He must go outside.", cast, offer)?.terms?.result).toBe(
    "absence",
  );
});

it("distinguishes a grounded release from a cancellation in the same message", () => {
  const offer = "I'll offer the lookout some room if she steps back. Keep it private.";
  const bargain: ProposalReading = {
    ...reaction,
    purpose: offer,
    aim: "terms",
    limit: "Keep it private",
    terms: { ...reaction.terms, channel: "private", result: "bargain", recipient: "lookout" },
    conditions: [add("private", "Keep it private")],
  };
  const prior = interpretTerms(offer, cast, bargain)!;
  const words = "I don't mind others listening after all";
  const edit: ProposalReading = {
    ...bargain,
    purpose: words,
    limit: null,
    change: "amend",
    terms: { ...bargain.terms, recipient: null, channel: "unspecified" },
    conditions: [lift("private", words)],
  };
  const next = interpretTerms(words, cast, edit, prior)!;
  expect(next.limit).toBeUndefined();
  expect(fieldReview(garage, voice, next).social).toMatchObject({ bargain: true });
  for (const suffix of [". But do not proceed.", " and then I move closer."]) {
    const stopped = interpretTerms(words + suffix, cast, edit, prior)!;
    expect(stopped.blocked).toBeTruthy();
    expect(fieldReview(garage, voice, stopped).social).toBeUndefined();
  }
});
it("only opens a longer retarget for the exact prior subject and an unambiguous replacement", () => {
  const prior = interpretTerms(cue, cast, reaction)!;
  expect(socialRetarget("Call to Ren rather than Kit to check her mood", prior, cast)).toBe(
    "Ren Seo",
  );
  expect(socialRetarget("Call to Kit instead of Ren", prior, cast)).toBeUndefined();
  expect(socialRetarget("Call to Ren and the lookout instead of Kit", prior, cast)).toBeUndefined();
  expect(
    socialRetarget("Call Ren instead of Kit", prior, {
      ...cast,
      people: [...cast.people, "Ren Kim"],
    }),
  ).toBeUndefined();
});
it("an incentive can be disclosed as an unpaid alternative, a mandatory payment cannot", () => {
  const purpose = "I offer the lookout part of my fee for a step back";
  const bargain: ProposalReading = {
    ...reaction,
    purpose,
    aim: "payment",
    limit: null,
    terms: { ...reaction.terms, recipient: "lookout", result: "bargain" },
  };
  for (const rule of ["incentive", "payment"] as const) {
    const plan = interpretTerms(purpose, cast, {
      ...bargain,
      conditions: [add(rule, "part of my fee")],
    })!;
    const preview = fieldReview(garage, voice, plan);
    if (rule === "incentive") {
      expect(preview.explanation).toContain("unpaid alternative");
      expect(preview.social).toMatchObject({ bargain: true });
    } else expect(preview.social).toBeUndefined();
  }
});

it("shows only a first leg toward both people, or no route where only one can be seen", () => {
  const perception = { emp: 6, humanPerception: 4 };
  for (const live of [garage, sceneReviewEncounter(reviewOffice())]) {
    const field = { ...live, arena: battlefieldFor(live) };
    const saved = structuredClone(field);
    const id = playerCombatant(live.state)!.id;
    const me = live.data[id]!;
    const ids = live.state.order.filter((key) => live.state.combatants[key]!.side === "hostile");
    expect(ids).toHaveLength(2);
    const choice = { kind: "observe" as const, ids };
    const reach = (allowance: number) =>
      reachableTiles({
        arena: field.arena,
        cover: field.cover,
        from: tileOf(field.arena, me.position),
        allowance,
        occupied: live.state.order
          .filter((key) => key !== id)
          .map((key) => live.data[key]!.position),
      });
    const profile = { perception, voice };
    const stop = socialPosition(field, reach(me.move), profile, choice, undefined);
    expect(socialPosition(field, reach(0), profile, choice, undefined)).toBeUndefined();
    expect(
      socialPosition(field, reach(me.move), profile, choice, [
        { rule: "stayHere", quote: "stay here" },
      ]),
    ).toBeUndefined();
    const goal = socialPosition(field, reach(Infinity), profile, choice, undefined);
    if (live === garage) {
      expect(stop!.cost).toBeGreaterThan(0);
      expect(stop!.cost).toBeLessThanOrEqual(me.move);
      expect(stop!.total).toBeGreaterThan(me.move);
      expect(stop!.total).toBe(goal!.cost);
      const previewAt = (position: typeof me.position) =>
        observationPreview(
          { ...field, data: { ...field.data, [id]: { ...me, position } } },
          perception,
          choice,
        );
      expect(previewAt(stop!.at)?.reason).toBeTruthy();
      expect(previewAt(goal!.at)?.reason).toBeNull();
    } else {
      expect(stop).toBeUndefined();
      expect(goal).toBeUndefined();
      expect(
        socialPosition(field, reach(me.move), profile, { ...choice, ids: [ids[1]!] }, undefined),
      ).toBeDefined();
    }
    expect(field).toEqual(saved);
  }
});
