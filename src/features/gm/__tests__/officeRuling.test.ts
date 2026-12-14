import { describe, expect, it, vi, afterEach } from "vitest";
import { protectionIntent } from "@/engine/protectionIntent";
import { contactIntent } from "@/engine/closeContact";
import { dispatchIntent } from "@/engine/dispatchIntent";
import { interpretDispatch } from "@/features/play/dispatchIdea";
import { reviewInterpretation } from "../dispatchIdea";
import type { OfficeContext } from "@/engine/officeMeaning";
const ask = vi.hoisted(() => vi.fn());
vi.mock("../dispatchIdea.server", () => ({ dispatchIdeaFn: ask }));
afterEach(() => ask.mockReset());

const witness = "Luz Varela";
const roster = {
  people: [{ id: "clerk", name: witness }],
  courier: "clerk",
  opponents: [
    { id: "a", name: "Ganger 1" },
    { id: "b", name: "Ganger 2" },
  ],
};
const scene: OfficeContext = {
  listeners: ["Ganger 1", "Ganger 2"],
  custody: "desk",
  dispatcherPresent: true,
  tried: [],
};
const tryIdea = (input: string) => interpretDispatch(input, witness, [], undefined, scene);
const study =
  "I want to read their body language for a clue about which of them is paying attention to Luz’s desk.";
const prop =
  "I scrawl a bogus signature on my shopping list and flash it like the prize so their eyes follow the wrong sheet.";
const pockets =
  "I turn my pockets inside out in front of the pair of them to convince them nothing has changed hands yet.";
const tip = "I give Ganger 2 a false lead that the signed order is waiting at Reception.";
describe("Published #491 directed evidence", () => {
  it.each([
    [study, { move: "read" }],
    [prop, { move: "bluff", clarification: expect.stringContaining("prop") }],
    [tip, { move: "lead", guard: "Ganger 2", exit: "reception" }],
    [
      pockets,
      {
        advice: { choices: [{ move: "read" }, { move: "talk" }] },
        clarification: expect.stringContaining("nothing changed hands"),
      },
    ],
  ] as const)("recognizes %s before a different planner claims it", async (text, expected) => {
    expect(contactIntent(text, roster.opponents)).toBeUndefined();
    expect(protectionIntent(text, roster)).toBeUndefined();
    const result = await tryIdea(text);
    expect(result).toMatchObject(expected);
    if (text === prop) expect(result).not.toHaveProperty("exit");
    if (text === pockets) expect(result).not.toHaveProperty("move");
    expect(ask).not.toHaveBeenCalled();
  });
  it("does not broadcast or spend on someone who has already escaped", () => {
    const idea = protectionIntent(
      "I pretend I'm on a live call with dispatch to distract the enforcer so Val can escape.",
      {
        people: [{ name: "Ren Seo", id: "r" }],
        absent: [{ name: "Val Reed", id: "v" }],
        opponents: [{ id: "e", name: "Street enforcer" }],
      },
    );
    expect(idea).toMatchObject({ goal: "clarify", note: expect.stringContaining("Val Reed") });
    expect(idea).not.toHaveProperty("personId");
    expect(idea).not.toHaveProperty("method");
  });
  it("answers for the actual board even if circumstances have changed", async () => {
    const current = { ...scene, custody: "player" as const, listeners: ["Ganger 1"] };
    for (const text of [prop, pockets]) {
      const result = await interpretDispatch(text, witness, [], undefined, current);
      expect(result?.advice?.choices).toEqual([{ move: "read" }]);
      expect(result).not.toHaveProperty("move");
    }
    expect(await interpretDispatch(tip, witness, [], undefined, current)).toEqual({
      clarification: expect.stringContaining("isn’t here"),
    });
  });
});
const data = {
  input: "I drone on to Ganger 1 about last decade’s tax codes until he stops checking the desk.",
  witness,
  scene,
};
const evidence = {
  technique: "engage",
  method: "drone on to Ganger 1 about last decade’s tax codes",
  purpose: "he stops checking the desk",
};
const suggestion = {
  meaning: {
    speaker: "player",
    listener: "Ganger 1",
    beneficiary: "unknown",
    aim: "occupy",
    fit: "alternative",
  },
  kind: "unsupported",
  evidence,
  steps: [],
};
describe("Bounded improvisation", () => {
  it("anchors a new method in both quotes, then waits for explicit consent", async () => {
    expect(dispatchIntent(data.input, witness)).toBe("interpret");
    ask.mockResolvedValueOnce(reviewInterpretation(data, suggestion));
    const result = await tryIdea(data.input);
    expect(result).toMatchObject({
      via: "model",
      evidence,
      advice: { choices: [{ move: "talk", guard: "Ganger 1" }] },
    });
    expect(result).not.toHaveProperty("move");
    const accepted = await interpretDispatch(
      "Yes",
      witness,
      [],
      { idea: data.input, intent: result! },
      scene,
    );
    expect(accepted).toMatchObject({ move: "talk", guard: "Ganger 1", evidence });
    expect(accepted).not.toHaveProperty("later");
    expect(ask).toHaveBeenCalledTimes(1);
  });
  it.each([
    { evidence: { ...evidence, method: "Use the loudspeaker" } },
    { evidence: { ...evidence, purpose: "give me the signed order" } },
    { evidence: { ...evidence, technique: "showDecoy" } },
    { evidence: { ...evidence, cost: 0 } },
    { meaning: { ...suggestion.meaning, listener: "Ganger 2" } },
    { meaning: { ...suggestion.meaning, speaker: "dispatcher" } },
    { kind: "plan", steps: [{ move: "handoff", exit: "staff" }] },
    { steps: [{ move: "read", exit: null }] },
  ])("rejects malformed or ungrounded suggestions · %j", (change) => {
    expect(reviewInterpretation(data, { ...suggestion, ...change })).toEqual({
      clarification: expect.any(String),
    });
  });
  it("can't turn an information request into an intervention", () => {
    const result = reviewInterpretation(
      { ...data, input: study },
      {
        ...suggestion,
        evidence: null,
        meaning: { ...suggestion.meaning, listener: null, fit: "direct" },
        kind: "plan",
        steps: [{ move: "talk", exit: null }],
      },
    );
    expect(result).not.toHaveProperty("move");
    expect(result.advice?.choices).toEqual([{ move: "read" }]);
  });
  it.each([
    "Cancel. ",
    "I don't want to. ",
    "If Luz agrees, ",
    "First I take the file. ",
    "I attack. ",
  ])("refuses an unsafe prefix · %s", (prefix) => {
    const result = reviewInterpretation({ ...data, input: prefix + data.input }, suggestion);
    expect(result).not.toHaveProperty("move");
    expect(result).not.toHaveProperty("advice");
  });
  it("replaces a mistaken interpretation instead of filling a slot in it", async () => {
    const draft = {
      idea: "Keep Ganger 2 occupied.",
      intent: { move: "talk" as const, guard: "Ganger 2" },
      followUp: [{ move: "handoff" as const, exit: "staff" as const }],
    };
    const result = await interpretDispatch(
      "No, I’m trying to learn something. I don’t want them to notice me.",
      witness,
      [],
      draft,
      scene,
    );
    expect(result).toEqual({ move: "read" });
    expect(ask).not.toHaveBeenCalled();
  });
});

it("checks before widening a private tip to public speakers on a reply", async () => {
  const prior = { idea: tip, intent: (await tryIdea(tip))! };
  const changed = await interpretDispatch(
    "Use the desk intercom to call the crew to Reception",
    witness,
    [],
    prior,
    scene,
  );
  expect(changed).not.toHaveProperty("move");
  expect(changed?.advice?.choices).toEqual([
    { move: "lead", guard: "Ganger 2", exit: "reception" },
    { move: "intercom", exit: "reception" },
  ]);
});

it("doesn't promote a named guard's visual trick to a broadcast", async () => {
  const result = await tryIdea("I flash my fake ledger to Ganger 2 alone by the staff entrance.");
  expect(result).not.toHaveProperty("move");
  expect(result?.advice?.choices).toEqual([{ move: "lead", guard: "Ganger 2", exit: "staff" }]);
});

it("distinguishes performing a call from making somebody else call", async () => {
  for (const text of [
    "I make my complaint sound like a live report on my Agent.",
    "I pretend to make a live call so both guards hear my report.",
    "I make a phone call as though I'm reporting both guards.",
  ]) {
    expect(await tryIdea(text)).toMatchObject({ move: "report" });
  }
  for (const text of [
    "I make Luz call in a fake report.",
    "I ask her to pretend to make a live call while I wait.",
  ]) {
    expect(await tryIdea(text)).not.toHaveProperty("move");
  }
});

it("never silently changes who performs a visual deception", async () => {
  const result = await tryIdea("I ask Luz to flash a bogus docket like the prize by Reception.");
  expect(result).not.toHaveProperty("move");
  expect(result?.advice?.choices).toEqual([{ move: "bluff", exit: "reception" }]);
  expect(result?.clarification).toContain("yourself");
});
