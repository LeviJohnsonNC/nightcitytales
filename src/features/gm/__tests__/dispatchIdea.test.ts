import { afterEach, expect, it, vi } from "vitest";
import { generateObject } from "ai";
import { DispatchInput, dispatchRequest, normalizeDispatchProposal } from "../dispatchIdea";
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
  expect(await interpretDispatch(input, witness)).toEqual({
    clarification: expect.stringContaining("Nothing has been spent"),
  });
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
    expect(body.max_completion_tokens).toBe(512);
    return Response.json({
      model: "test",
      choices: [
        {
          index: 0,
          finish_reason: "stop",
          message: { role: "assistant", content: JSON.stringify(read) },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
  });
  vi.stubGlobal("fetch", transport);
  const { object } = await generateObject({
    model: createOpenAIProvider("test")(textModelFor("gm", {})),
    ...dispatchRequest({ input, witness }),
  });
  expect(normalizeDispatchProposal(input, object)).toEqual({ move: "read" });
  expect(transport).toHaveBeenCalledTimes(1);
});
