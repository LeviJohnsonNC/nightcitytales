import { describe, expect, it } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { reviewOffice } from "./reviewOffice";
import { interpretTerms, type ProposalReading } from "@/engine/proposal";
import { alignSelection, reviseSelection } from "@/engine/proposalEdit";
import { amendConditions, type ConditionEdit } from "@/engine/conversation";
import { reviewPitch, type PitchReading } from "@/engine/pitchReview";
import { fieldChanges, fieldReview } from "../fieldReview";
import { sceneRoster } from "../sceneKnowledge";

const voice = { cool: 7, persuasion: 4, acting: 4 };
const edit = (
  rule: ConditionEdit["rule"],
  quote: string,
  operation: ConditionEdit["operation"] = "add",
): ConditionEdit => ({ rule, quote, operation });
const office = sceneReviewEncounter(reviewOffice());
const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);

for (const [name, live] of [
  ["Office", office],
  ["Garage", garage],
] as const)
  describe(name, () => {
    live.origin = { version: 1 };
    const roster = sceneRoster(live);
    const cast = {
      people: roster.people.map((c) => c.name),
      opponents: roster.opponents.map((c) => c.name),
    };
    const person = cast.people[0]!,
      listener = cast.opponents[0]!,
      other = cast.opponents[1]!;
    const cue: ProposalReading = {
      aim: "leadership",
      purpose: "read composure",
      method: "whistle",
      actor: "player",
      scope: "individual",
      approach: null,
      change: "fresh",
      limit: "no reply needed",
      conditions: [edit("noReply", "no reply needed")],
      terms: {
        recipient: person,
        result: "reaction",
        channel: "public",
        performer: null,
        beneficiary: null,
        topic: "leadership",
        place: null,
      },
    };
    const start = () =>
      interpretTerms("I whistle at " + person + " to read composure, no reply needed", cast, cue)!;
    const preview = (plan: ReturnType<typeof start>) => fieldReview(live, voice, plan);
    it("retires a public cue, retains the subject of a question, and keeps the independent ban on contact", () => {
      const first = start();
      const silent = interpretTerms(
        "Watch silently, no contact",
        cast,
        {
          ...cue,
          change: "amend",
          purpose: "Watch silently",
          method: null,
          limit: "no contact",
          terms: { ...cue.terms, recipient: null, result: "observation", channel: "unspecified" },
          conditions: [edit("noContact", "no contact")],
        },
        first,
      )!;
      expect(silent.method).toBeUndefined();
      expect(silent.terms).toMatchObject({ channel: "unspecified", recipient: person });
      expect(preview(silent).social).toEqual({ kind: "observe", ids: [roster.people[0]!.id] });
      const demand = "I need a real answer";
      const next = interpretTerms(
        demand,
        cast,
        {
          ...cue,
          aim: "question",
          purpose: demand,
          change: "replace",
          limit: demand,
          method: null,
          terms: {
            ...cue.terms,
            recipient: null,
            topic: "other",
            result: "information",
            channel: "unspecified",
          },
          conditions: [edit("answer", demand)],
        },
        silent,
      )!;
      expect(next.terms?.recipient).toBe(person);
      expect(next.conditions?.map((c) => c.rule)).toEqual(["noContact", "answer"]);
      expect(next.limit).not.toContain("no reply");
      expect(preview(next).explanation).toContain(person);
      expect(preview(next).explanation).toMatch(/contact/);
      expect(preview(next).social).toBeUndefined();
      expect(preview(first).social).toEqual({ kind: "probe", ids: [roster.people[0]!.id] });
    });
    it("an audible cue cannot return until contact is explicitly released", () => {
      const prior = start();
      const words = "No contact";
      const blocked = interpretTerms(
        words,
        cast,
        {
          ...cue,
          change: "amend",
          purpose: words,
          method: null,
          limit: words,
          terms: { ...cue.terms, recipient: null },
          conditions: [edit("noContact", words)],
        },
        prior,
      )!;
      expect(preview(blocked).social).toBeUndefined();
      const allow = "You may contact them";
      const ok = interpretTerms(
        allow,
        cast,
        {
          ...cue,
          change: "amend",
          purpose: allow,
          method: null,
          limit: null,
          terms: { ...cue.terms, recipient: null },
          conditions: [edit("noContact", allow, "lift")],
        },
        blocked,
      )!;
      expect(preview(ok).social).toMatchObject({ kind: "probe" });
      expect(ok.method).toBe("whistle");
      expect(ok.conditions).toEqual(prior.conditions);
      expect(ok.purpose).toBe(prior.purpose);
    });
    it("narrows a group cue without rewriting an independent group", () => {
      const plan = {
        ...start(),
        scope: "group" as const,
        participant: undefined,
        terms: { ...cue.terms, recipient: null },
        method: "whistle to both intruders",
        purpose: "watch both",
        limit: "keep both workers still",
      };
      const { participant: _, ...group } = plan;
      const narrowed = reviseSelection(listener + " instead.", group, cast)!;
      expect(narrowed.method).toBe("whistle to " + listener);
      expect(narrowed.purpose).toBe("watch " + listener);
      for (const mark of ["'", "’"]) {
        const possessive = { ...group, purpose: "read both guards" + mark + " composure" };
        expect(reviseSelection(listener + " instead.", possessive, cast)?.purpose).toBe(
          "read " + listener + mark + "s composure",
        );
      }
      expect(narrowed.limit).toBe(group.limit);
      expect(preview(narrowed).social).toEqual({ kind: "probe", ids: [roster.opponents[0]!.id] });
      const required = { ...group, conditions: [edit("wholeGroup", "both intruders")] };
      expect(
        preview(reviseSelection(listener + " instead.", required, cast)!).social,
      ).toBeUndefined();
    });
    it("preserves a mandatory amount until waived, with no stale offered amount after release", () => {
      const amount = "80 eb",
        goal = "room for the crew";
      const terms = {
        ...cue.terms,
        result: "bargain" as const,
        recipient: listener,
        channel: "unspecified" as const,
      };
      const offer = {
        ...cue,
        terms,
        aim: "payment" as const,
        purpose: goal,
        method: null,
        limit: null,
        conditions: [edit("incentive", amount)],
      };
      const before = interpretTerms(
        "Offer " + listener + " " + amount + " for " + goal,
        cast,
        offer,
      )!;
      expect(preview(before).social).toMatchObject({ bargain: true });
      for (const sum of ["80", "60"]) {
        const wording = "No deal unless I actually pay the " + sum;
        const amended = interpretTerms(
          wording,
          cast,
          {
            ...offer,
            purpose: "No deal",
            method: "actually pay the " + sum,
            limit: wording,
            change: "amend",
            terms: { ...terms, recipient: null },
            conditions: [edit("incentive", wording, "lift"), edit("payment", wording)],
          },
          before,
        )!;
        expect(amended.purpose).toBe(goal);
        expect(amended.conditions).toEqual([{ rule: "payment", quote: wording }]);
        expect(fieldChanges(before, amended)).toContain("Payment required · " + wording);
        expect(fieldChanges(before, amended).join()).not.toContain("Dropped");
        expect(preview(amended).social).toBeUndefined();
      }
      const input = "The fee is mandatory";
      const required = interpretTerms(
        input,
        cast,
        {
          ...offer,
          change: "amend",
          purpose: input,
          terms: { ...terms, recipient: null },
          conditions: [edit("incentive", input, "lift"), edit("payment", input)],
        },
        before,
      )!;
      expect(required.conditions).toEqual([{ rule: "payment", quote: amount }]);
      expect(required.purpose).toBe(goal);
      expect(fieldChanges(before, required).join()).not.toContain("Dropped");
      expect(preview(required).social).toBeUndefined();
      const waive = "Drop the fee";
      const unpaid = interpretTerms(
        waive,
        cast,
        {
          ...offer,
          change: "amend",
          purpose: waive,
          terms: { ...terms, recipient: null },
          conditions: [edit("payment", waive, "lift")],
        },
        required,
      )!;
      expect(unpaid.conditions).toBeUndefined();
      expect(fieldChanges(required, unpaid)).toContain("Dropped · " + amount);
      expect(preview(unpaid).social).toMatchObject({ bargain: true });
      expect(before.conditions).toEqual([{ rule: "incentive", quote: amount }]);
    });
    it("distinguishes my distance pledge from refusing the deal or requesting another action", () => {
      const pledge = "I won’t come any closer";
      const offer = (limit: string, suffix = "") =>
        interpretTerms(limit + " if " + listener + " takes a step back" + suffix, cast, {
          ...cue,
          aim: "terms",
          purpose: "takes a step back",
          method: null,
          limit,
          conditions: [],
          terms: { ...cue.terms, recipient: listener, result: "bargain" },
        })!;
      expect(preview(offer(pledge)).social).toMatchObject({ bargain: true });
      expect(offer(pledge).limit).toBe(pledge);
      expect(offer("I will not make the deal").blocked).toBeTruthy();
      expect(offer(pledge, ". Do not proceed.").blocked).toBeTruthy();
      expect(offer(pledge, " and then I move").blocked).toBeTruthy();
    });
    it("changing one party cannot rewrite a named restriction or change who benefits", () => {
      const first = {
        ...start(),
        listener,
        aim: "terms" as const,
        terms: {
          ...cue.terms,
          recipient: listener,
          result: "bargain" as const,
          beneficiary: person,
        },
        participant: { name: person, role: "beneficiary" as const },
        purpose: "Offer " + listener + " space for " + person,
        limit: "if the " + listener + " takes one step back · no spending",
      };
      const next = { ...first, listener: other, terms: { ...first.terms, recipient: other } };
      const revised = alignSelection(first, next, cast);
      expect(revised.limit).toBe("if the " + other + " takes one step back · no spending");
      expect(revised.terms?.beneficiary).toBe(person);
      expect(preview(revised).social).toMatchObject({ targetId: roster.opponents[1]!.id });
      for (const limit of ["without naming " + listener, "if " + listener + " stays at the door"]) {
        const ambiguous = alignSelection({ ...first, limit }, { ...next, limit }, cast);
        expect(ambiguous.limit).toBe(limit);
        expect(ambiguous.blocked).toContain(listener);
        expect(preview(ambiguous).social).toBeUndefined();
      }
      const named = { ...first, conditions: [edit("private", "Do not let " + listener + " hear")] };
      const guarded = alignSelection(named, { ...next, conditions: named.conditions }, cast);
      expect(guarded.conditions).toEqual(named.conditions);
      expect(guarded.blocked).toBeTruthy();
    });
  });
describe("Counter", () => {
  const regular: PitchReading = {
    target: "seller",
    speaker: "player",
    purpose: "discount",
    approach: "flaws",
    conditions: [],
  };
  it.each(["speaker", "target", "purpose"] as const)(
    "a privacy edit cannot fix a different %s",
    (role) => {
      const first = reviewPitch("Send someone", { ...regular, [role]: "other" })!;
      const changed = reviewPitch(
        "Private",
        { ...regular, approach: "bulk", conditions: [edit("private", "Private")] },
        first.draft,
      )!;
      const restored = reviewPitch(
        "Let them hear",
        { ...regular, conditions: [edit("private", "Let them hear", "lift")] },
        changed.draft,
      )!;
      expect(restored.reason).toBeTruthy();
      expect(restored.draft).toEqual(first.draft);
      expect(
        reviewPitch("I will ask the seller myself about those seams", regular, restored.draft)
          ?.reason,
      ).toBeNull();
    },
  );
  it("replaces the price without cancelling a separate restriction or mutating history", () => {
    const a = reviewPitch("55 eb, in private", {
      ...regular,
      conditions: [edit("payment", "55 eb"), edit("private", "in private")],
    })!;
    const b = reviewPitch(
      "75 eb instead",
      { ...regular, conditions: [edit("payment", "75 eb")] },
      a.draft,
    )!;
    expect(b.draft.conditions.map((c) => c.quote)).toEqual(["75 eb", "in private"]);
    expect(a.draft.conditions[0]?.quote).toBe("55 eb");
    expect(b.reason).toBeTruthy();
  });
});
it("refuses opposite instructions in either order and a punctuation-only release", () => {
  const edits = [edit("answer", "ask"), edit("noReply", "watch")];
  for (const pair of [edits, [...edits].reverse()])
    expect(amendConditions("ask or watch", [], pair)).toBeUndefined();
  expect(
    amendConditions(
      "PRIVATE!",
      [{ rule: "private", quote: "private" }],
      [edit("private", "PRIVATE!", "lift")],
    ),
  ).toBeUndefined();
  expect(
    amendConditions(
      "no answer needed",
      [{ rule: "answer", quote: "ask" }],
      [edit("noReply", "no answer needed")],
    )?.active,
  ).toEqual([{ rule: "noReply", quote: "no answer needed" }]);
});

it("a request for the whole group cannot be satisfied by a one-opponent delay", () => {
  const terms = {
    recipient: null,
    beneficiary: null,
    performer: null,
    place: null,
    result: "delay",
    topic: null,
    channel: "public",
  } as const;
  const delay = { aim: "pause", actor: "player", purpose: "pause", scope: "group", terms } as const;
  expect(fieldReview(garage, voice, delay).delay).toBeDefined();
  const guarded = fieldReview(garage, voice, {
    ...delay,
    conditions: [edit("wholeGroup", "everyone must stop")],
  });
  expect(guarded.delay ?? guarded.protection).toBeUndefined();
  expect(guarded.explanation).toMatch(/whole group/);
  const appeal = { ...delay, aim: "withdraw", terms: { ...terms, result: "absence" } } as const;
  expect(fieldReview(garage, voice, appeal).appeal).toBeDefined();
  for (const rule of ["payment", "noContact", "private", "guarantee"] as const) {
    expect(
      fieldReview(garage, voice, { ...appeal, conditions: [edit(rule, "required")] }).appeal,
    ).toBeUndefined();
  }
});
it("a delivery restriction cannot make a third party act or silently deputize the player", () => {
  const cast = {
    people: ["Kit Flores"],
    opponents: ["Street enforcer"],
    destinations: ["Reception"],
  };
  const input = "Kit makes the public call to Reception";
  const announce: ProposalReading = {
    aim: "redirect",
    actor: "other",
    scope: "individual",
    purpose: input,
    method: null,
    limit: null,
    approach: null,
    change: "fresh",
    terms: {
      performer: "Kit",
      recipient: null,
      place: "Reception",
      channel: "public",
      beneficiary: null,
      result: "destination",
      topic: null,
    },
  };
  const first = interpretTerms(input, cast, announce)!;
  const input2 = "I will require privacy";
  const next = interpretTerms(
    input2,
    cast,
    {
      ...announce,
      change: "amend",
      actor: "player",
      purpose: input2,
      terms: { ...announce.terms, performer: null, place: null },
      conditions: [edit("private", input2)],
    },
    first,
  )!;
  expect(next.terms).toMatchObject({
    performer: "Kit Flores",
    place: "Reception",
    channel: "private",
  });
  expect(fieldReview(garage, voice, next).relay).toBeUndefined();
  const takeover = "I will speak myself";
  const change = interpretTerms(
    takeover,
    cast,
    {
      ...announce,
      change: "amend",
      actor: "player",
      purpose: takeover,
      terms: { ...announce.terms, performer: null, place: null },
    },
    next,
  )!;
  expect(change.terms).toMatchObject({ performer: null, place: "Reception", channel: "private" });
  expect(fieldReview(garage, voice, change).relay).toBeUndefined();
});
