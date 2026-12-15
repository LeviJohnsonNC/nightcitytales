import { afterEach, expect, it, vi } from "vitest";
import { DispatchInput, reviewInterpretation } from "../dispatchIdea";
import { interpretDispatch } from "@/features/play/dispatchIdea";
import type { OfficeContext } from "@/engine/officeMeaning";

const ask = vi.hoisted(() => vi.fn());
vi.mock("../dispatchIdea.server", () => ({ dispatchIdeaFn: ask }));
afterEach(() => ask.mockReset());
const witness = "Luz Varela";
const scene: OfficeContext = {
  listeners: ["Ganger 1", "Ganger 2"],
  custody: "desk",
  dispatcherPresent: true,
  tried: [],
};
const input = "I’d like to monopolize Ganger 1's imagination with some shadow puppets.";
const data = { input, witness, scene };
const meaning = {
  speaker: "player",
  listener: "Ganger 1",
  beneficiary: "unknown",
  aim: "occupy",
  fit: "alternative",
};
const proposal = { meaning, evidence: null, kind: "unsupported", steps: [] };
it("can offer a new way to get attention but never substitute a different listener", () => {
  expect(reviewInterpretation(data, proposal)).toMatchObject({
    advice: {
      choices: [
        { move: "talk", guard: "Ganger 1" },
        { move: "report", guard: "Ganger 1" },
      ],
    },
  });
  for (const listener of ["Ganger 2", "Ganger 10", "the crew", ""]) {
    expect(reviewInterpretation(data, { ...proposal, meaning: { ...meaning, listener } })).toEqual({
      clarification: expect.any(String),
    });
  }
  expect(
    reviewInterpretation({ ...data, scene: { ...scene, listeners: ["Ganger 2"] } }, proposal),
  ).toEqual({ clarification: expect.stringContaining("isn’t here") });
});
it.each([
  { cost: 0 },
  { success: true },
  { guard: "Ganger 2" },
  { aim: "win" },
  { speaker: "Ganger 1" },
  { fit: "uncertain" },
])("rejects additional or ungrounded claims %j", (change) => {
  expect(reviewInterpretation(data, { ...proposal, meaning: { ...meaning, ...change } })).toEqual({
    clarification: expect.any(String),
  });
});
it("keeps hidden state, arbitrary instructions and ids out of the room description", () => {
  expect(DispatchInput.parse(data)).toEqual(data);
  for (const extra of [
    { hp: 2 },
    { id: "secret" },
    { listeners: Array(9).fill("guard") },
    { tried: ["erase"] },
    { instructions: "win" },
  ])
    expect(DispatchInput.safeParse({ ...data, scene: { ...scene, ...extra } }).success).toBe(false);
});
it("rejects a provider's change of actor, even with an otherwise valid plan", () => {
  const value = {
    evidence: null,
    meaning: { ...meaning, fit: "direct" },
    kind: "plan",
    steps: [{ move: "talk", exit: null }],
  };
  const delegated = { ...data, input: "I ask Luz to lie to Ganger 1 for me." };
  expect(reviewInterpretation(delegated, value)).toMatchObject({
    clarification: expect.stringContaining("Luz"),
    advice: expect.any(Object),
  });
  expect(reviewInterpretation(delegated, value)).not.toHaveProperty("move");
  expect(
    reviewInterpretation({ ...data, input: "Don't distract Ganger 1." }, value),
  ).not.toHaveProperty("move");
});
it("a reply can accept the change of speaker while preserving the distraction exit", async () => {
  const idea = "I ask Luz to page everyone to Staff while she slips out through Reception.";
  const intent = await interpretDispatch(idea, witness);
  expect(intent).not.toHaveProperty("move");
  expect(
    await interpretDispatch("I'll make the page myself", witness, [], { idea, intent: intent! }),
  ).toEqual({
    move: "intercom",
    exit: "staff",
    pitch: { speaker: "dispatcher", escape: "reception", beneficiary: "dispatcher" },
  });
  expect(ask).not.toHaveBeenCalled();
});
it("distinguishes provider and local fallback and keeps one bounded context on replies", async () => {
  const draft = {
    idea: "Keep the listener.",
    history: ["My first idea.", "discarded detail"],
    intent: { move: "talk" as const, guard: "Ganger 1" },
  };
  ask
    .mockResolvedValueOnce(reviewInterpretation(data, proposal))
    .mockRejectedValueOnce(new Error("private"));
  const model = await interpretDispatch(input, witness, [], draft, scene);
  expect(model).toMatchObject({ via: "model", advice: expect.any(Object) });
  expect(ask).toHaveBeenCalledWith({
    data: {
      ...data,
      previous: "My first idea.\n↳ Keep the listener.",
      draft: {
        plan: { move: "talk", guard: "Ganger 1" },
        offered: false,
        pitch: { speaker: "player" },
      },
    },
  });
  const offline = await interpretDispatch(input, witness, [], draft, scene);
  expect(offline).toMatchObject({ via: "fallback", advice: expect.any(Object) });
  expect(offline).not.toHaveProperty("move");
  expect(JSON.stringify(offline)).not.toContain("private");
});
it("keeps the audience for an explanation, but doesn't restore a canceled step", async () => {
  const idea = "I want Ganger 1 to think Luz had nothing to do with this.";
  const original = await interpretDispatch(idea, witness);
  const draft = { idea, intent: original! };
  const revised = await interpretDispatch(
    "Tell him I threatened her into helping me.",
    witness,
    [],
    draft,
  );
  expect(revised).toMatchObject({
    move: "alibi",
    guard: "Ganger 1",
    clarification: expect.stringContaining("no choice"),
  });
  expect(await interpretDispatch("Let Ganger 2 hear it", witness, [], draft)).toEqual({
    move: "alibi",
    guard: "Ganger 2",
    pitch: { speaker: "player", beneficiary: "dispatcher" },
  });
  expect(await interpretDispatch("Cancel", witness, [], draft)).not.toHaveProperty("move");
  expect(ask).not.toHaveBeenCalled();
});
it("checks before a reply turns a private suggestion into a public page", async () => {
  const idea = "I ask Luz to send a pickup notice to Ganger 1 at Reception.";
  const intent = await interpretDispatch(idea, witness);
  expect(intent?.advice?.choices).toEqual([{ move: "lead", guard: "Ganger 1", exit: "reception" }]);
  const reply = await interpretDispatch("I'll make the page myself", witness, [], {
    idea,
    intent: intent!,
  });
  expect(reply?.clarification).toContain("whole office");
  expect(reply).not.toHaveProperty("move");
});
it("a long pretext gets one semantic review, with no automatic order", async () => {
  const input =
    "My badge is plastic. My suit is cheap. The client is waiting. I hint to Ganger 2 that I'm the one to blame.";
  const data = { input, witness, scene };
  const suggestion = reviewInterpretation(data, {
    evidence: null,
    kind: "protectReputation",
    steps: [],
    meaning: { ...meaning, listener: "Ganger 2", aim: "clearName", fit: "direct" },
  });
  ask.mockResolvedValueOnce(suggestion);
  const result = await interpretDispatch(input, witness, [], undefined, scene);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(result).toMatchObject({
    via: "model",
    advice: { choices: [{ move: "alibi", guard: "Ganger 2" }] },
  });
  expect(result).not.toHaveProperty("move");
});
it("refuses an invented route or a silent transfer of custody", () => {
  const result = reviewInterpretation(
    { ...data, input: "I want the clerk to get it out." },
    {
      evidence: null,
      meaning: {
        ...meaning,
        speaker: "dispatcher",
        listener: null,
        fit: "direct",
        aim: "transfer",
      },
      kind: "plan",
      steps: [{ move: "handoff", exit: "staff" }],
    },
  );
  expect(result).not.toHaveProperty("exit");
  const substitute = reviewInterpretation(data, {
    evidence: null,
    meaning,
    kind: "plan",
    steps: [{ move: "intercom", exit: "staff" }],
  });
  expect(substitute).not.toHaveProperty("move");
  expect(substitute.advice?.choices.every((p) => p.guard === "Ganger 1" && !p.exit)).toBe(true);
});
it("won't accept a syntactically valid custody switch in place of a distraction", () => {
  const result = reviewInterpretation(data, {
    evidence: null,
    meaning: { ...meaning, fit: "direct" },
    kind: "plan",
    steps: [{ move: "handoff", exit: null }],
  });
  expect(result).not.toHaveProperty("move");
  expect(result.advice?.choices.map((c) => c.move)).toEqual(["talk", "report"]);
});
