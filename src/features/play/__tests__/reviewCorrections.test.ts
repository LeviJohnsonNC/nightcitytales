import { describe, it, expect, vi } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { interpretTerms, type ProposalReading } from "@/engine/proposal";
import { reviewPitch, pitchOptions, type PitchReading } from "@/engine/pitchReview";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { reviewOffice } from "./reviewOffice";
import { opensSceneReview, reviewEncounterIdea } from "../encounterIdea";
import { fieldReview } from "../fieldReview";
import { sceneRoster } from "../sceneKnowledge";
import { reviseSelection, socialRetarget } from "@/engine/proposalEdit";

const { scene, dispatch } = vi.hoisted(() => ({ scene: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/features/gm/protectionIdea.server", () => ({ sceneIdeaFn: scene }));
vi.mock("@/features/gm/dispatchIdea.server", () => ({ dispatchIdeaFn: dispatch }));

const office = sceneReviewEncounter(reviewOffice());
const garage = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
const voice = { cool: 7, persuasion: 4, acting: 4 };
const request = (purpose: string, recipient: string | null): ProposalReading => ({
  aim: "stall",
  purpose,
  method: null,
  limit: null,
  change: "fresh",
  actor: "player",
  approach: "persuasion",
  scope: "individual",
  terms: {
    result: "delay",
    recipient,
    channel: "unspecified",
    place: null,
    performer: null,
    beneficiary: null,
    topic: null,
  },
});
for (const live of [office, garage]) {
  live.origin = { version: 1 };
  const roster = sceneRoster(live);
  const cast = {
    people: roster.people.map((p) => p.name),
    opponents: roster.opponents.map((p) => p.name),
  };
  const guard = cast.opponents[0]!;
  describe(guard, () => {
    it.each(["a single guard", "one of those opponents", "one of our enemies"])(
      "keeps %s open until one listener is chosen",
      (recipient) => {
        const input = "Persuade " + recipient + " to stay put";
        const plan = interpretTerms(input, cast, request(input, recipient))!;
        const review = fieldReview(live, voice, plan);
        expect(review.delay?.guards.map((g) => g.name)).toEqual(cast.opponents);
        expect(review.delay?.listener).toBeUndefined();
        const edit = "Specifically " + guard + ", don't let him get any closer";
        const other = interpretTerms(
          edit,
          cast,
          {
            ...request(edit, guard),
            change: "amend",
            motion: { effect: "hold", quote: "don't let him get any closer" },
          },
          plan,
        )!;
        expect(other.blocked).toBeUndefined();
        expect(fieldReview(live, voice, other).delay).toMatchObject({
          listener: { name: guard },
          motion: "hold",
        });
      },
    );
    it("keeps a named person outside the roster unavailable", () => {
      const plan = interpretTerms("Convince Eli to wait", cast, request("Convince Eli", "Eli"))!;
      expect(fieldReview(live, voice, plan).delay).toBeUndefined();
    });
    it.each(["I cannot leave this square", "I won't step anywhere", "I can't move"])(
      "separates a stationary player from a stationary listener · %s",
      (quote) => {
        const input = "Ask " + guard + " not to move. " + quote;
        const reading: ProposalReading = {
          ...request(input, guard),
          motion: { effect: "hold", quote: "not to move" },
          conditions: [{ rule: "stayHere", operation: "add", quote }],
        };
        const plan = interpretTerms(input, cast, reading)!;
        expect(plan.blocked).toBeUndefined();
        expect(fieldReview(live, voice, plan).delay).toMatchObject({
          motion: "hold",
          conditions: [{ rule: "stayHere" }],
        });
        for (const wrong of [
          "Don't " + input,
          input + ". Don't ask him.",
          input + " and then shoot him.",
        ]) {
          const denied = interpretTerms(wrong, cast, reading);
          expect(denied?.blocked).toBeTruthy();
          expect(fieldReview(live, voice, denied!).delay).toBeUndefined();
        }
      },
    );
    it("routes a constrained performance into review while leaving direct orders alone", () => {
      expect(
        opensSceneReview(
          live,
          "I fake an argument to draw " + guard + " toward me. I can't leave my spot.",
        ),
      ).toBe(true);
      expect(opensSceneReview(live, "Shoot " + guard)).toBe(false);
    });
  });
}
it("amends a Dispatch conversation without picking an offer or dropping roles", async () => {
  const witness = sceneRoster(office).people[0]!.name;
  const input = "Keep him waiting in place.";
  scene.mockResolvedValueOnce({
    ...request(input, null),
    motion: { effect: "hold", quote: "waiting in place" },
    change: "amend",
  });
  const answer = await reviewEncounterIdea(office, input, witness, [], {
    idea: "Keep Ganger 1 busy for " + witness,
    intent: {
      advice: {
        subject: "purpose",
        choices: [
          { move: "talk", guard: "Ganger 1" },
          { move: "report", guard: "Ganger 1" },
        ],
      },
    },
  });
  expect(answer?.field).toMatchObject({
    listener: "Ganger 1",
    participant: { name: witness },
    listenerMotion: "hold",
  });
  expect(answer?.move).toBeUndefined();
  expect(dispatch).not.toHaveBeenCalled();
});
it("allows a numbered observation correction only when the outgoing guard matches", () => {
  const prior = {
    ...request("study", "Ganger 2"),
    terms: { ...request("study", "Ganger 2").terms, result: "observation" as const },
    listener: "Ganger 2",
    method: "watch",
    limit: "silence",
    approach: undefined,
  };
  const cast = { people: [], opponents: ["Ganger 1", "Ganger 2"] };
  const { approach: _, ...plan } = prior;
  expect(socialRetarget("Check Ganger 1 instead of the second guard", plan, cast)).toBe("Ganger 1");
  expect(socialRetarget("Check Ganger 2 instead of the first guard", plan, cast)).toBeUndefined();
});
it("preserves a forecast of the whole crew when everyone changes exit, without expanding an individual", () => {
  const input = "Check everyone via Vehicle bay";
  const reading = request(input, null);
  const plan = {
    aim: "observe" as const,
    actor: "player" as const,
    scope: "group" as const,
    purpose: input,
    conditions: [{ rule: "wholeGroup" as const, quote: "the whole crew" }],
    terms: {
      ...reading.terms,
      result: "information" as const,
      topic: "firstStop" as const,
      beneficiary: "everyone",
      place: "Vehicle bay",
    },
  };
  const crew = sceneRoster(garage).people;
  expect(
    fieldReview(garage, voice, plan)
      .knowledge.map((k) => k.source)
      .sort(),
  ).toEqual(crew.map((p) => p.name).sort());
  expect(
    fieldReview(garage, voice, { ...plan, terms: { ...plan.terms, beneficiary: crew[0]!.name } })
      .knowledge,
  ).toEqual([]);
});
it("an ultimatum alone cannot silently choose a new approach", () => {
  const first: PitchReading = {
    purpose: "discount",
    speaker: "player",
    target: "seller",
    conditions: [],
    approach: "flaws",
  };
  const prior = reviewPitch("The case is dented", first)!;
  const quote = "price capped at 70 eb";
  const price: PitchReading = {
    ...first,
    approach: "walk",
    conditions: [{ rule: "payment", operation: "add", quote }],
  };
  const result = reviewPitch("I need the " + quote + " or no deal.", price, prior.draft)!;
  expect(result.draft.approach).toBe("flaws");
  expect(pitchOptions(result)).toEqual([]);
  const switched = reviewPitch(
    "Instead I pretend to leave. I need the " + quote,
    price,
    prior.draft,
  )!;
  expect(switched.draft.approach).toBe("walk");
  expect(pitchOptions(switched)).toEqual([]);
});

describe("repeating the active request with another listener", () => {
  const cast = { people: ["Jun"], opponents: ["East sentry", "West sentry"] };
  const listener = "East sentry";
  const hold = "Keep East sentry still";
  const prior = interpretTerms(hold, cast, {
    ...request(hold, listener),
    limit: hold,
    motion: { effect: "hold", quote: hold },
  })!;
  it("moves the listener's response with the listener, preserving the original", () => {
    const next = reviseSelection("Direct that same appeal to West sentry alone.", prior, cast);
    expect(next).toMatchObject({
      listener: "West sentry",
      motionQuote: "Keep West sentry still",
      limit: "Keep West sentry still",
      listenerMotion: "hold",
    });
    expect(next?.blocked).toBeUndefined();
    expect(prior.motionQuote).toBe(hold);
    expect(reviseSelection("Try West sentry instead. No other changes!", prior, cast)).toEqual(
      next,
    );
  });
  it("does not move a separate restriction or choose between ambiguous names", () => {
    for (const limit of [
      "If East sentry waits",
      "Never stop East sentry",
      "Keep East sentry still until Jun leaves",
    ]) {
      const next = reviseSelection(
        "Try West sentry instead",
        { ...prior, limit, motionQuote: limit },
        cast,
      );
      expect(next?.blocked).toBeTruthy();
      expect(next?.limit).toBe(limit);
    }
    for (const text of [
      "Try the sentry instead",
      "Direct the same request to Jun",
      "Try West sentry instead and offer 70 eb",
      "Try West sentry instead, but not in public",
      "Don't try West sentry instead",
    ]) {
      expect(reviseSelection(text, prior, cast)).toBeUndefined();
    }
  });
  it("accepts a repeated silent study only if the previous action was a silent study", () => {
    const input = "Assess the West sentry instead, still in silence.";
    const study = {
      ...prior,
      aim: "observe" as const,
      method: "study East sentry",
      terms: { ...prior.terms!, result: "observation" as const },
      limit: "without speaking",
    };
    expect(reviseSelection(input, prior, cast)).toBeUndefined();
    expect(reviseSelection(input, study, cast)).toMatchObject({
      listener: "West sentry",
      limit: "without speaking",
      method: "study West sentry",
    });
    expect(
      reviseSelection("Assess West sentry instead, this time aloud", study, cast),
    ).toBeUndefined();
  });
});

it("separates a quoted observation method from the subject but keeps any named prohibition", () => {
  const cast = { people: [], opponents: ["Red sentry", "Blue sentry"] };
  const purpose = "watch Red sentry for nerves";
  const update = (method: string, tail = "") => {
    const base = request(purpose, "Red sentry");
    const prior = interpretTerms(method + ", I " + purpose + tail + ".", cast, {
      ...base,
      aim: "observe",
      approach: null,
      method,
      terms: { ...base.terms, result: "observation", topic: "leadership" },
    })!;
    return reviseSelection("Study Blue sentry instead", prior, cast)!;
  };
  const shifted = update("Without speaking");
  expect(shifted).toMatchObject({
    purpose: "watch Blue sentry for nerves",
    limit: "Without speaking",
    listener: "Blue sentry",
  });
  expect(shifted.blocked).toBeUndefined();
  expect(update("Without alerting Red sentry").blocked).toBeTruthy();
  expect(update("Without speaking", " until Red sentry moves").blocked).toBeTruthy();
});

it.each(["Ganger 1", "Ganger 2"])(
  "keeps an unchosen method open for %s and the witness",
  async (guard) => {
    const witness = sceneRoster(office).people[0]!.name;
    const input = "I stall " + guard + " for " + witness + ".";
    expect(opensSceneReview(office, input)).toBe(true);
    const intent = await reviewEncounterIdea(office, input, witness, []);
    expect(intent?.advice?.choices).toEqual([
      { move: "talk", guard },
      { move: "report", guard },
    ]);
    expect(intent?.move).toBeUndefined();
    const preview = await reviewEncounterIdea(office, "Keep them talking.", witness, [], {
      idea: input,
      intent: intent!,
      offers: intent!.advice!.choices.map((first) => ({ first })),
    });
    expect(preview).toMatchObject({
      move: "talk",
      guard,
      pitch: { speaker: "player", beneficiary: "dispatcher" },
    });
    expect(opensSceneReview(office, "I challenge " + guard + " to protect " + witness + ".")).toBe(
      false,
    );
  },
);

describe("Office distraction handoff", () => {
  const witness = sceneRoster(office).people[0]!.name;
  const first = witness.split(" ")[0]!;
  const idea = "Distract Guard 1 for " + first + ".";

  it("changes both listeners without choosing either method or mutating the original", async () => {
    expect(opensSceneReview(office, idea)).toBe(true);
    const intent = (await reviewEncounterIdea(office, idea, witness, []))!;
    const edit = "Make that Ganger 2 instead of Ganger 1.";
    const revised = (await reviewEncounterIdea(office, edit, witness, [], { idea, intent }))!;
    expect(revised.advice?.choices).toEqual([
      { move: "talk", guard: "Ganger 2" },
      { move: "report", guard: "Ganger 2" },
    ]);
    expect(revised.move).toBeUndefined();
    expect(revised.clarification).toContain("Ganger 2 busy for " + first);
    expect(intent.advice?.choices.map((c) => c.guard)).toEqual(["Ganger 1", "Ganger 1"]);
    const stale = await reviewEncounterIdea(office, edit, witness, [], {
      idea: edit,
      history: [idea],
      intent: revised,
    });
    expect(stale?.move).toBeUndefined();
    expect(stale?.clarification).toMatch(/current listener/i);
  });

  it("keeps a bare yes pending, then previews only the requested method for the revised listener", async () => {
    const intent = (await reviewEncounterIdea(office, idea, witness, []))!;
    const next = "Ganger 2";
    const revised = (await reviewEncounterIdea(office, next, witness, [], { idea, intent }))!;
    const draft = {
      idea: next,
      history: [idea],
      intent: revised,
      offers: revised.advice!.choices.map((first) => ({ first })),
    };
    const pending = await reviewEncounterIdea(office, "Yes.", witness, [], draft);
    expect(pending?.move).toBeUndefined();
    expect(pending?.advice).toEqual(revised.advice);
    for (const [answer, move] of [
      ["Keep them talking", "talk"],
      ["Stage a call", "report"],
    ] as const) {
      const chosen = await reviewEncounterIdea(office, answer, witness, [], draft);
      expect(chosen).toMatchObject({
        move,
        guard: "Ganger 2",
        pitch: { speaker: "player", beneficiary: "dispatcher" },
      });
    }
  });

  it.each([
    "I shield " + first + " and distract Ganger 1.",
    "I distract Ganger 1 while " + first + " walks to the staff exit.",
    "I stall Ganger 1 for " + first + " with a dance.",
    "I distract Ganger 1 for " + first + " in private.",
    first + ", distract Ganger 1 for me.",
    first + " should distract Ganger 1.",
    "Distract Ganger 1 and Ganger 2 for " + first + ".",
    "I stall Ganger 1.",
  ])("does not intercept %s", (input) => {
    expect(opensSceneReview(office, input)).toBe(false);
  });

  it("ignores missing participants and other scenes", () => {
    const missing = structuredClone(office);
    const guard = Object.values(missing.state.combatants).find((c) => c.name === "Ganger 1")!;
    guard.defeated = true;
    expect(opensSceneReview(missing, idea)).toBe(false);
    expect(opensSceneReview(garage, "I distract the lookout for Kit.")).toBe(false);
  });
});
