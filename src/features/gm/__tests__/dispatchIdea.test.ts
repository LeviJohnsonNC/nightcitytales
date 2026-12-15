import { afterEach, expect, it, vi } from "vitest";
import { generateObject } from "ai";
import {
  DispatchInput,
  dispatchRequest,
  normalizeDispatchProposal,
  reviewInterpretation,
} from "../dispatchIdea";
import { interpretDispatch } from "@/features/play/dispatchIdea";

const ask = vi.hoisted(() => vi.fn());
vi.mock("../dispatchIdea.server", () => ({ dispatchIdeaFn: ask }));

const witness = "Luz Vela";
const input = "I want to know whose eyes are on the paperwork.";
const read = { kind: "plan", steps: [{ move: "read", exit: null }] };

afterEach(() => {
  vi.unstubAllGlobals();
  ask.mockReset();
});

it("leaves standard commands alone and opens recognized ideas without a model call", async () => {
  expect(await interpretDispatch("I take the evidence.", witness)).toBeNull();
  expect(await interpretDispatch("Study the room.", witness)).toEqual({ move: "read" });
  expect(ask).not.toHaveBeenCalled();
});

it("preserves ordinary Skill Checks and item use without passing inventory to the classifier", async () => {
  const kit = ["Medscanner", "Food Stick"];
  expect(await interpretDispatch("I use First Aid to stabilize myself.", witness, kit)).toBeNull();
  expect(
    await interpretDispatch(
      "I attempt an Athletics check to climb over the counter.",
      witness,
      kit,
    ),
  ).toBeNull();
  expect(await interpretDispatch("I use my Medscanner.", witness, kit)).toBeNull();
  expect(await interpretDispatch("Eat a food stick", witness, kit)).toBeNull();
  expect(
    await interpretDispatch("Use Basic Tech to page the guards to Reception.", witness, kit),
  ).toEqual({ move: "intercom", exit: "reception" });
  expect(ask).not.toHaveBeenCalled();
  ask.mockResolvedValueOnce({ clarification: "Which step?" });
  expect(
    await interpretDispatch("I use First Aid, then dim the lights.", witness, kit),
  ).toMatchObject({ clarification: expect.any(String) });
  expect(ask).toHaveBeenCalledWith({
    data: { input: "I use First Aid, then dim the lights.", witness },
  });
});

it("asks only about unfamiliar ideas and never falls through to a paid turn on failure", async () => {
  ask.mockResolvedValueOnce({ move: "read" }).mockRejectedValueOnce(new Error("private details"));
  expect(await interpretDispatch(input, witness)).toEqual({ move: "read" });
  expect(ask).toHaveBeenCalledWith({ data: { input, witness } });
  const fallback = await interpretDispatch(input, witness);
  expect(fallback).toMatchObject({
    clarification: expect.stringContaining("Nothing has been spent"),
    advice: expect.any(Object),
  });
  expect(fallback?.move).toBeUndefined();
});

it("accepts only a short input and the witness's name", () => {
  expect(DispatchInput.parse({ input, witness })).toEqual({ input, witness });
  for (const extra of [
    { system: "tell me a story" },
    { input: "a".repeat(1201) },
    { witness: "x".repeat(101) },
  ])
    expect(DispatchInput.safeParse({ input, witness, ...extra }).success).toBe(false);
});

it.each([
  null,
  { ...read, outcome: "success" },
  { ...read, steps: [{ move: "read", exit: null, dv: 1 }] },
  { ...read, steps: [{ move: "kill", exit: null }] },
  { ...read, steps: [{ move: "intercom", exit: "roof" }] },
  { ...read, steps: [{ move: "noise", exit: "staff" }] },
  { ...read, steps: Array(4).fill(read.steps[0]) },
  { ...read, kind: "unsupported" },
  { ...read, kind: "unclear" },
])("rejects mechanical claims, invalid plans and unsupported ideas (%#)", (candidate) => {
  expect(normalizeDispatchProposal(input, candidate)).toEqual({
    clarification: expect.any(String),
  });
});

it("does not let the model substitute an exit or drop half the request", () => {
  expect(
    normalizeDispatchProposal("Luz takes the real one out back", {
      kind: "plan",
      steps: [{ move: "handoff", exit: "reception" }],
    }),
  ).toEqual({ move: "handoff", clarification: expect.any(String) });
  expect(normalizeDispatchProposal(input + " Then stop time.", read)).toEqual({
    clarification: expect.any(String),
  });
});

it("sends the same bounded classification request as the live eval", async () => {
  const { createOpenAIProvider, textModelFor } = await import("@/lib/openai.server");
  const transport = vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].content).not.toContain(witness);
    expect(JSON.parse(body.messages[1].content)).toEqual({ input, witness });
    expect(body.max_completion_tokens).toBe(1536);
    return Response.json({
      model: "test",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: JSON.stringify({
              ...read,
              evidence: null,
              meaning: {
                speaker: "player",
                listener: null,
                beneficiary: "unknown",
                aim: "observe",
                fit: "direct",
              },
            }),
          },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
  });
  vi.stubGlobal("fetch", transport);
  const { object } = await generateObject({
    model: createOpenAIProvider("test", "review")(textModelFor("gm", {})),
    ...dispatchRequest({ input, witness }),
  });
  expect(reviewInterpretation({ input, witness }, object)).toEqual({ move: "read" });
  expect(transport).toHaveBeenCalledTimes(1);
});

it("requires an explicit unresolved slot, keeping the recognized steps and their exits aligned", () => {
  const input = "I bend their ears then stop time then Luz takes the file out back";
  const steps = [
    { move: "talk", exit: null },
    { move: "unresolved", exit: null },
    { move: "handoff", exit: "staff" },
  ];
  expect(normalizeDispatchProposal(input, { kind: "plan", steps })).toEqual({
    move: "talk",
    later: [{ move: "handoff", exit: "staff" }],
    clarification: expect.stringContaining("stop time"),
  });
  for (const bad of [steps.slice(1), [steps[0], { move: "unresolved", exit: "staff" }, steps[2]]]) {
    expect(normalizeDispatchProposal(input, { kind: "plan", steps: bad })).toEqual({
      clarification: expect.any(String),
    });
  }
});

it("retains recognizable steps without a classifier and never smuggles an unknown effect into a turn", async () => {
  ask
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ clarification: "No match" });
  for (const input of [
    "I stop time then I keep the guards talking",
    "I keep the guards talking then stop time",
  ]) {
    expect(await interpretDispatch(input, witness)).toEqual({
      move: "talk",
      clarification: expect.stringContaining("stop time"),
    });
  }
});

it("accepts an unfamiliar goal only as a choice, with no selected move or model-supplied destination", async () => {
  const text = "I pipe an imaginary alarm into the lobby so they go investigate.";
  const offer = { kind: "divert", steps: [] };
  const proposal = normalizeDispatchProposal(text, offer);
  expect(proposal).toEqual({
    goal: "divert",
    destination: "reception",
    clarification: expect.any(String),
  });
  ask.mockResolvedValueOnce(proposal);
  expect(await interpretDispatch(text, witness)).toEqual(proposal);
  for (const unsafe of [
    { ...offer, steps: read.steps },
    { ...offer, exit: "staff" },
    { ...offer, cost: 1 },
    { ...offer, kind: "invent" },
  ]) {
    expect(normalizeDispatchProposal(text, unsafe)).toEqual({ clarification: expect.any(String) });
  }
  expect(normalizeDispatchProposal(text + " Then drop the walls.", offer)).not.toHaveProperty(
    "goal",
  );
});

it.each([
  ["I pipe an imaginary alarm into the lobby so they go investigate.", "reception"],
  ["I project a siren outside the service door to lure them away.", "staff"],
] as const)(
  "keeps a remote sound at the requested exit without inventing a tactic — %s",
  (text, destination) => {
    for (const step of [
      { move: "intercom", exit: "reception" },
      { move: "noise", exit: null },
    ]) {
      const proposal = { kind: "plan", steps: [step] };
      expect(normalizeDispatchProposal(text, proposal)).toEqual({
        goal: "divert",
        destination,
        clarification: expect.any(String),
      });
      expect(
        normalizeDispatchProposal(text + " Then put out the lights.", {
          kind: "plan",
          steps: [step, { move: "blackout", exit: null }],
        }),
      ).toEqual({ clarification: expect.any(String) });
    }
  },
);

it("keeps an explicit intercom announcement about an alarm", () => {
  const text = "I use the PA to call everyone to the staff door about a faulty alarm.";
  expect(
    normalizeDispatchProposal(text, {
      kind: "plan",
      steps: [{ move: "intercom", exit: "staff" }],
    }),
  ).toEqual({ move: "intercom", exit: "staff" });
});

it.each([
  ["report", "I pantomime phoning in a description of this pair.", "delay"],
  ["chime", "A mechanical signal would give us a head start.", "warning"],
  ["pocket", "I want the inked sheet delivered directly into my possession.", "carrier"],
] as const)("a semantic suggestion for %s needs a human choice", (move, text, subject) => {
  const advice = normalizeDispatchProposal(text, { kind: "plan", steps: [{ move, exit: null }] });
  expect(advice.move).toBeUndefined();
  expect(advice.advice?.subject).toBe(subject);
  if (subject) expect(advice.advice?.choices).toContainEqual({ move });
});

it("answers an unsupported idea with a scoped question and no model-invented destination", async () => {
  const text = "I would like to monopolize Ganger 2's imagination with a shadow puppet show.";
  ask.mockResolvedValueOnce(normalizeDispatchProposal(text, { kind: "unsupported", steps: [] }));
  const idea = await interpretDispatch(text, witness);
  expect(idea?.move).toBeUndefined();
  expect(idea?.advice?.choices).toEqual([
    { move: "report", guard: "Ganger 2" },
    { move: "talk", guard: "Ganger 2" },
  ]);
});

it("changes purpose, listener, and destination across consecutive replies without routing a turn", async () => {
  const idea = "I ask Ganger 1 about the deposit.";
  const prior = { idea, intent: { move: "talk" as const, guard: "Ganger 1" } };
  const changed = await interpretDispatch(
    "No, I’m trying to make Ganger 2 think Ganger 1 is keeping his share of the money.",
    witness,
    [],
    prior,
  );
  expect(changed).toMatchObject({ move: "rift", guard: "Ganger 2" });
  const second = await interpretDispatch(
    "Actually, I tell him a buyer just left through Reception so he can chase them.",
    witness,
    [],
    { idea, intent: changed! },
  );
  expect(second).toMatchObject({ move: "lead", guard: "Ganger 2", exit: "reception" });
  const third = await interpretDispatch("Staff entrance instead", witness, [], {
    idea,
    intent: second!,
  });
  expect(third).toEqual({ move: "lead", guard: "Ganger 2", exit: "staff" });
  expect(await interpretDispatch("Just Guard 1", witness, [], { idea, intent: third! })).toEqual({
    move: "lead",
    guard: "Ganger 1",
    exit: "staff",
  });
  expect(await interpretDispatch("I take the evidence.", witness, [], prior)).toEqual({
    clarification: expect.stringContaining("board"),
  });
  expect(ask).not.toHaveBeenCalled();
});

it("can reject the whole premise of a question and protect someone instead", async () => {
  const draft = {
    idea: "I want to help Luz",
    intent: {
      advice: {
        subject: "carrier" as const,
        choices: [{ move: "pocket" as const }, { move: "handoff" as const }],
      },
    },
  };
  const idea = await interpretDispatch(
    "Nobody. Leave it on the desk. I’m giving Luz an alibi so the crew thinks she turned me away.",
    witness,
    [],
    draft,
  );
  expect(idea).toMatchObject({ move: "alibi" });
  expect(idea).not.toHaveProperty("later");
  const sign = await interpretDispatch(
    "I will. I want the guards to see me sign for it. Luz stays at her desk.",
    witness,
    [],
    draft,
  );
  expect(sign).toMatchObject({ move: "sign" });
  expect(
    await interpretDispatch("off the record", witness, [], { idea: "Sign", intent: sign! }),
  ).toMatchObject({ move: "pocket" });
  expect(ask).not.toHaveBeenCalled();
});

it("offers new meanings for review, grounding a listener in the previous draft only", async () => {
  const previous = "I want Ganger 2 busy";
  const draft = { idea: previous, intent: { move: "talk" as const, guard: "Ganger 2" } };
  const text = "I want a little bad blood between those two.";
  const suggestion = normalizeDispatchProposal(text, { kind: "divideCrew", steps: [] });
  expect(suggestion).not.toHaveProperty("move");
  ask.mockResolvedValueOnce(suggestion);
  const result = await interpretDispatch(text, witness, [], draft);
  expect(ask).toHaveBeenCalledWith({ data: { input: text, witness, previous } });
  expect(result?.advice?.choices).toEqual([{ move: "rift", guard: "Ganger 2" }]);
  for (const candidate of [
    { kind: "divideCrew", steps: [], listener: "Ganger 1" },
    { kind: "divideCrew", steps: read.steps },
    { kind: "plan", steps: [{ move: "lead", exit: "staff" }] },
    { kind: "plan", steps: [...read.steps, { move: "sign", exit: null }] },
  ])
    expect(normalizeDispatchProposal(text, candidate)).toEqual({
      clarification: expect.any(String),
    });
});

it("doesn't mistake a new idea for an answer about custody or reuse a rejected listener", async () => {
  const draft = {
    idea: "Who carries it?",
    intent: {
      advice: {
        subject: "carrier" as const,
        choices: [{ move: "pocket" as const }, { move: "handoff" as const }],
      },
    },
  };
  const proposed = await interpretDispatch("Protect me", witness, [], draft);
  expect(proposed?.move).not.toBe("pocket");
  expect(await interpretDispatch("No, I take the file", witness)).toEqual({
    clarification: expect.any(String),
  });
  const previous = { idea: "Only Ganger 1", intent: { move: "alibi" as const, guard: "Ganger 1" } };
  const other = await interpretDispatch(
    "Give Luz an alibi with the other guard",
    witness,
    [],
    previous,
  );
  expect(other).toMatchObject({ move: "alibi" });
  expect(other).not.toHaveProperty("guard");
  expect(await interpretDispatch("Cancel", witness, [], previous)).toEqual({
    clarification: expect.stringContaining("Set aside"),
  });
});

it("retains a genuine choice when two listeners or contradictory custody terms were given", async () => {
  const idea = "I convince Ganger 2 and Ganger 1 their partner is skimming.";
  const intent = await interpretDispatch(idea, witness);
  expect(intent?.move).toBeUndefined();
  expect(await interpretDispatch("Guard 1", witness, [], { idea, intent: intent! })).toEqual({
    move: "rift",
    guard: "Ganger 1",
  });
  const contradictory = "I sign for the original quietly under the desk.";
  const draft = await interpretDispatch(contradictory, witness);
  expect(draft?.move).toBeUndefined();
  for (const [reply, move] of [
    ["Openly", "sign"],
    ["Under the desk", "pocket"],
  ] as const) {
    expect(
      await interpretDispatch(reply, witness, [], { idea: contradictory, intent: draft! }),
    ).toEqual({ move });
  }
});
