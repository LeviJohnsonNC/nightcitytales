import { it, expect } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { interpretTerms, type ProposalReading } from "@/engine/proposal";
import { reviseSelection } from "@/engine/proposalEdit";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { fieldReview } from "../fieldReview";

const live = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
live.origin = { version: 1 };
const voice = { cool: 7, persuasion: 4, acting: 4 };
const cast = {
  people: ["Val Reed", "Ren Seo", "Kit Flores"],
  opponents: ["Street enforcer", "Night lookout"],
  destinations: ["Vehicle bay", "Reception"],
};
const line = "I fake a stumble to draw Street enforcer closer.";
const first: ProposalReading = {
  aim: "diversion",
  actor: "player",
  approach: "acting",
  method: "fake a stumble",
  purpose: line,
  scope: "individual",
  limit: null,
  change: "fresh",
  motion: { effect: "approach", quote: "draw Street enforcer closer" },
  terms: {
    result: "attention",
    recipient: "Street enforcer",
    topic: null,
    performer: null,
    channel: "unspecified",
    beneficiary: null,
    place: null,
  },
};
const acting = interpretTerms(line, cast, first)!;

it.each([
  ["Have him hold his ground", "hold his ground"],
  ["hold his ground", null],
  ["Have him hold his ground instead.", null],
] as const)("does not take a motion quote for a change of tactic · %s", (method, quote) => {
  const input = "Have him hold his ground instead.";
  const changed = interpretTerms(
    input,
    cast,
    {
      ...first,
      change: "amend",
      aim: "stall",
      purpose: input,
      method,
      approach: "persuasion",
      motion: quote ? { effect: "hold", quote } : null,
      terms: { ...first.terms, result: "delay" },
    },
    acting,
  )!;
  expect(changed).toMatchObject({
    method: first.method,
    approach: "acting",
    listenerMotion: "hold",
  });
  expect(changed.motionQuote).not.toBe(first.motion?.quote);
  const result = fieldReview(live, voice, changed);
  expect(result.delay).toBeUndefined();
  expect(result.explanation).toContain("Persuasion");
  const fresh = "Use Persuasion instead";
  const resolution = interpretTerms(
    fresh,
    cast,
    {
      ...first,
      change: "amend",
      aim: "stall",
      purpose: fresh,
      method: null,
      approach: "persuasion",
      motion: null,
      terms: { ...first.terms, result: "delay" },
    },
    changed,
  )!;
  expect(resolution.method).not.toBe(first.method);
  expect(fieldReview(live, voice, resolution).delay).toMatchObject({
    method: "persuasion",
    standstill: true,
  });
});

it.each([
  "all but Ren",
  "every mechanic but Kit",
  "everyone other than Val",
  "workers excluding Ren",
  "Ren plus Marie",
])("does not collapse %s to one matching name", (beneficiary) => {
  const input = "Where would " + beneficiary + " first stop en route to Reception?";
  const plan = interpretTerms(input, cast, {
    ...first,
    aim: "question",
    scope: "unknown",
    method: null,
    approach: null,
    motion: null,
    purpose: input,
    terms: {
      ...first.terms,
      result: "information",
      topic: "firstStop",
      recipient: null,
      beneficiary,
      place: "Reception",
    },
  })!;
  expect(plan.terms?.beneficiary).toBe(beneficiary);
  const result = fieldReview(live, voice, plan);
  expect(result.knowledge).toEqual([]);
  expect(result.explanation).toContain("Which crew members");
});

it.each([true, false])(
  "keeps an active stationary request across an attention edit unless released (%s)",
  (released) => {
    const purpose = "Street enforcer, hold your ground while I argue with you.";
    const prior = interpretTerms(purpose, cast, {
      ...first,
      aim: "stall",
      approach: "persuasion",
      purpose,
      method: "I argue with you",
      motion: { quote: "hold your ground", effect: "hold" },
      terms: { ...first.terms, result: "delay" },
    })!;
    const words = released
      ? "Keep his focus on me. Movement is fine."
      : "Keep his focus on me. Same approach and restrictions.";
    const next = interpretTerms(
      words,
      cast,
      {
        ...first,
        change: "amend",
        aim: "stall",
        approach: null,
        method: null,
        purpose: words,
        motion: released ? { quote: "Movement is fine", effect: "free" } : null,
      },
      prior,
    )!;
    expect(next.method).toBe(prior.method);
    expect(next.listenerMotion).toBe(released ? undefined : "hold");
    expect(next.motionQuote).toBe(released ? undefined : "hold your ground");
    expect(fieldReview(live, voice, next).delay).toMatchObject({
      standstill: !released,
      method: "persuasion",
    });
  },
);

it.each(["beneficiary", "recipient"] as const)(
  "binds a unique first name for %s corrections and leaves mixed lists unresolved",
  (role) => {
    function read(name: string) {
      const purpose = "Where would " + name + " first stop en route to Reception?";
      return interpretTerms(purpose, cast, {
        ...first,
        purpose,
        aim: "question",
        scope: "unknown",
        method: null,
        approach: null,
        motion: null,
        terms: {
          ...first.terms,
          result: "information",
          topic: "firstStop",
          recipient: null,
          place: "Reception",
          [role]: name,
        },
      })!;
    }
    expect(fieldReview(live, voice, read("Ren and Marie")).knowledge).toEqual([]);
    const kit = read("Kit");
    expect(kit.participant?.name).toBe("Kit Flores");
    const ren = reviseSelection("Ren instead", kit, cast)!;
    expect(fieldReview(live, voice, ren).knowledge.map((k) => k.source)).toEqual(["Ren Seo"]);
  },
);

it.each([
  ["Ask her to wait on her square instead. I'll stay put.", null, "wait on her square"],
  ["Drop the performance. Just ask him to stay put.", "Just ask him", "stay put"],
  ["Have him stay on his tile by talking to him.", "talking to him", "stay on his tile"],
  ["Instead I ask him to freeze in place for a beat.", "ask him", null],
] as const)("can explicitly replace Acting and reverse a lure · %s", (input, method, quote) => {
  const next = interpretTerms(
    input,
    cast,
    {
      ...first,
      aim: "stall",
      change: "amend",
      purpose: input,
      approach: "persuasion",
      method,
      motion: quote ? { effect: "hold", quote } : null,
      terms: { ...first.terms, result: "delay" },
    },
    acting,
  )!;
  expect(next.approach).toBe("persuasion");
  expect(next.method).not.toBe(first.method);
  expect(next.listenerMotion).toBe("hold");
  expect(fieldReview(live, voice, next).delay).toMatchObject({
    method: "persuasion",
    standstill: true,
  });
});

it.each([
  ["Don't ask him to stay put. Same act.", "ask him"],
  ["Have him hold his ground, not by talking to him.", "talking to him"],
  ["I freeze in place. Same act.", null],
] as const)("does not infer a tactic from a negation or my own movement · %s", (input, method) => {
  const next = interpretTerms(
    input,
    cast,
    {
      ...first,
      change: "amend",
      purpose: input,
      approach: "persuasion",
      method,
      motion: null,
    },
    acting,
  )!;
  expect(next.approach).toBe("acting");
  expect(next.method).toBe(first.method);
  if (method === "ask him") expect(next.blocked).toBeTruthy();
  if (!method) expect(next.listenerMotion).toBe("approach");
});

it.each([
  ["I talk him into keeping both feet exactly where they are.", "hold"],
  ["Ask him to stand perfectly still.", "hold"],
  ["Convince him to remain completely still.", "hold"],
  ["I remain perfectly still while talking to him.", undefined],
  ["I'm keeping both feet where they are while talking to him.", undefined],
  ["Ask him not to remain perfectly still.", "clarify"],
] as const)(
  "resolves whose position is restricted even without a motion annotation · %s",
  (line, motion) => {
    const input = "Street enforcer. " + line;
    const plan = interpretTerms(input, cast, {
      ...first,
      aim: "stall",
      purpose: input,
      approach: "persuasion",
      method: null,
      motion: null,
      terms: { ...first.terms, result: "delay" },
    })!;
    const review = fieldReview(live, voice, plan);
    if (motion === "clarify") {
      expect(plan.blocked).toBeTruthy();
      expect(review.delay).toBeUndefined();
    } else {
      expect(plan.listenerMotion).toBe(motion);
      expect(review.delay?.standstill).toBe(motion === "hold");
    }
  },
);
