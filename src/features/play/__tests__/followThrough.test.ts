import { beforeEach, expect, it, vi } from "vitest";
import { reviewInterpretation } from "@/features/gm/dispatchIdea";
import { reviewScenePlan } from "@/engine/scenePlan";
import { reviseProtection } from "@/engine/protectionIntent";
import { interpretDispatch } from "../dispatchIdea";

const ask = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/dispatchIdea.server", () => ({ dispatchIdeaFn: ask }));
beforeEach(() => {
  ask.mockReset().mockResolvedValue({ failure: "unavailable" });
});
const witness = "Luz Varela";
const scene = {
  listeners: ["Ganger 1", "Ganger 2"],
  dispatcherPresent: true,
  custody: "desk" as const,
  tried: [],
};
const cast = { people: [witness], opponents: scene.listeners };
const read = (input: string, previous?: Parameters<typeof interpretDispatch>[3]) =>
  interpretDispatch(input, witness, [], previous, scene);
function suggestion(move: string, aim: string) {
  return {
    kind: "plan",
    steps: [{ move, exit: null }],
    evidence: null,
    field: null,
    meaning: { speaker: "player", listener: null, beneficiary: "unknown", aim, fit: "direct" },
  };
}
it.each([
  [
    "I tell Luz to give me a little longer before she bolts.",
    "signal",
    "delayPursuit",
    { move: "signal" },
  ],
  [
    "I switch on the service threshold buzzer to get a heads-up when anyone crosses.",
    "chime",
    "observe",
    { advice: { subject: "warning", choices: expect.arrayContaining([{ move: "chime" }]) } },
  ],
  [
    "I flash an imaginary city audit badge to get the nearest uniform to back off.",
    "inspect",
    "passage",
    { move: "inspect" },
  ],
  [
    "I plant the idea that their boss means to leave them holding the bag.",
    "doubt",
    "separate",
    { move: "doubt" },
  ],
] as const)(
  "keeps a grounded tactic through validation and client review · %s",
  async (input, move, aim, expected) => {
    ask.mockImplementation(({ data }) => reviewInterpretation(data, suggestion(move, aim)));
    expect(await read(input)).toMatchObject({ ...expected, via: "model" });
  },
);
it("never turns an unrelated or cancelled request into a specific tactic", () => {
  for (const input of [
    "Don't ask Luz to wait.",
    "I look at the guards.",
    "I ask Luz to distract them.",
    "If Luz goes, switch on the buzzer.",
  ]) {
    const result = reviewInterpretation(
      { input, witness, scene },
      suggestion("signal", "delayPursuit"),
    );
    expect(result.move).toBeUndefined();
    expect(result.advice?.subject).not.toBe("passage");
  }
});
it("grounds a request for a short extension in the named witness and the time requested", () => {
  const check = (input: string) =>
    reviewInterpretation({ input, witness, scene }, suggestion("signal", "unknown"));
  expect(check("I whisper to Luz that I need another thirty seconds.")).toEqual({ move: "signal" });
  for (const input of [
    "I ask Ganger 1 for another minute while Luz works.",
    "I promise Luz I can deliver the file in a few more minutes.",
    "I give the clerk a countdown of thirty seconds.",
    "I need a few more seconds.",
  ])
    expect(check(input).move).toBeUndefined();
});
it("distinguishes warning one listener about a setup from accusing their partner", async () => {
  const check = (input: string) =>
    reviewInterpretation({ input, witness, scene }, suggestion("doubt", "separate"));
  expect(check("I warn Ganger 1 that the people upstairs have set them up.")).toEqual({
    move: "doubt",
    guard: "Ganger 1",
  });
  for (const subject of ["their partner", "the other guard", "Ganger 2"]) {
    const input = "I warn Ganger 1 that " + subject + " set them up.";
    expect(check(input).move).toBeUndefined();
    expect((await read(input))?.move).not.toBe("doubt");
  }
});
it("accepts the actual page offered with its exit and asks when choices compete", async () => {
  const draft = {
    idea: "Draw them to the staff entrance.",
    intent: { goal: "divert" as const, destination: "staff" as const },
    offers: [
      { first: { move: "intercom" as const, exit: "staff" as const } },
      { first: { move: "noise" as const } },
    ],
  };
  expect(
    await read("Fine, use the false page to get both of them looking toward that entrance.", draft),
  ).toMatchObject({ move: "intercom", exit: "staff" });
  expect(await read("Yes", draft)).not.toHaveProperty("move");
  expect(await read("Yes", { ...draft, offers: draft.offers.slice(0, 1) })).toMatchObject({
    move: "intercom",
    exit: "staff",
  });
  expect(await read("Don't use the false page.", draft)).not.toHaveProperty("move");
  expect(await read("Use the false page then move.", draft)).not.toMatchObject({
    move: "intercom",
    exit: "staff",
  });
});
it("keeps custody restrictions when switching purpose and narrowing an invitation", async () => {
  const idea =
    "I ask both guards for a temporary truce while the signed paper stays on the desk. Nobody takes it.";
  const first = await read(idea);
  const invite = "I invite both guards to join me against their employer.";
  const second = await read(invite, { idea, intent: first! });
  const third = await read("Make that invitation to Ganger 2 alone.", {
    idea: invite,
    intent: second!,
  });
  for (const ruling of [first, second, third])
    expect(ruling?.field?.limit).toContain("Nobody takes it");
  expect(third?.field).toMatchObject({
    aim: "solidarity",
    scope: "individual",
    listener: "Ganger 2",
  });
  expect(third?.field?.blocked).toBeUndefined();
});
it("keeps concealment in the room and makes an actor change explicit", async () => {
  const idea =
    "I ask Luz to slip the signed order into the office storage cabinet before the crew sees it.";
  const first = await read(idea);
  expect(first?.field).toMatchObject({
    aim: "hideInPlace",
    participant: { role: "performer", name: witness },
  });
  expect(first?.move).toBeUndefined();
  const prior = reviewScenePlan("I ask Luz to duck behind the desk.", cast)!;
  const next = await read("Then let me draw Ganger 1 away from Luz while she stays at the desk.", {
    idea: "I ask Luz to duck behind the desk.",
    intent: { field: prior },
  });
  expect(next?.field).toMatchObject({
    aim: "diversion",
    actor: "player",
    listener: "Ganger 1",
    participant: { role: "beneficiary", name: witness },
  });
  expect(next?.field?.blocked).toBeUndefined();
  expect(next?.field?.method).toBeUndefined();
});
it("distinguishes a trailing then from a queued command", () => {
  const prior = reviewScenePlan("I ask everybody for a truce so Luz can speak.", cast);
  const plan = reviewScenePlan(
    "Just get Ganger 2 to give Luz a moment to talk about the shard, then.",
    cast,
    undefined,
    prior,
  );
  expect(plan).toMatchObject({
    aim: "pause",
    scope: "individual",
    listener: "Ganger 2",
    participant: { name: witness, role: "beneficiary" },
  });
  expect(plan?.blocked).toBeUndefined();
  expect(
    reviewScenePlan("Ask for a truce then move.", cast, undefined, prior)?.blocked,
  ).toBeTruthy();
});
it("distinguishes a read of resolve from a read of the exchange across settings", async () => {
  const idea = "I check who is calling the shots and who looks likely to bolt.";
  const intent = await read(idea);
  const question =
    "From their body language alone, can I tell which of those two would be the first to call it quits?";
  const second = await read(question, { idea, intent: intent! });
  expect(second?.field?.aim).toBe("leadership");
  expect(second?.field?.blocked).toBeUndefined();
  expect(second?.field?.scope).not.toBe("individual");
  expect(second?.move).toBeUndefined();
  const other = { people: ["Cashier"], opponents: ["Door staff", "Bouncer"] };
  expect(reviewScenePlan("Which of them is ready to stand down?", other)?.aim).toBe("leadership");
  expect(reviewScenePlan("I ask everyone to stand down.", other)?.aim).toBe("withdraw");
  expect(
    (await read("Which one would notice an exchange?", { idea: question, intent: second! }))?.field
      ?.aim,
  ).toBe("witnesses");
});
it("validates repeated names against the actual selection during a beneficiary edit", () => {
  const person = (name: string) => ({ name, id: name });
  const roster = {
    people: [person("cashier"), person("bartender")],
    opponents: [person("older bouncer"), person("manager")],
  };
  const prior = { personId: "bartender", targetId: "older bouncer", method: "acting" as const };
  const edit = {
    edit: "beneficiary" as const,
    method: "acting" as const,
    listener: "older bouncer",
    beneficiary: "cashier",
  };
  const change = (x: Parameters<typeof reviseProtection>[3]) =>
    reviseProtection("The cashier is the one who needs those precious seconds.", roster, prior, x);
  expect(change(edit)).toMatchObject({ ...prior, personId: "cashier" });
  expect(change({ ...edit, listener: "manager" })).toBeUndefined();
  expect(change({ ...edit, method: "persuasion" })).toBeUndefined();
  expect(change({ ...edit, beneficiary: "bartender" })).toBeUndefined();
});

it("keeps the proposed words, beneficiary and listener on natural acceptance", async () => {
  const idea =
    "I keep the second guard busy with a terrible joke while Luz slips out through Reception.";
  const evidence = {
    technique: "engage" as const,
    method: "a terrible joke",
    purpose: "keep the second guard busy",
  };
  const pitch = {
    speaker: "player" as const,
    beneficiary: "dispatcher" as const,
    escape: "reception" as const,
  };
  const first = { move: "talk" as const, guard: "Ganger 2" };
  const intent = {
    evidence,
    pitch,
    via: "model" as const,
    advice: { subject: "purpose" as const, choices: [first] },
  };
  expect(await read("Yes, please.", { idea, intent, offers: [{ first }] })).toMatchObject({
    ...first,
    evidence,
    pitch,
    via: "model",
  });
  expect(
    await read("Yes", { idea, intent, offers: [{ first }], otherOptions: true }),
  ).not.toHaveProperty("move");
});

it("carries a restriction across dialog changes and refuses a contradictory transfer", async () => {
  const idea = "I invite both guards to join me against the boss. Nobody takes the paper.";
  const intent = await read(idea);
  const invite = await read("Make that invitation to Ganger 2 alone.", { idea, intent: intent! });
  const first = { move: "doubt" as const, guard: "Ganger 2" };
  const choice = await read("Use Plant doubt.", {
    idea,
    intent: invite!,
    offers: [{ first }],
    otherOptions: true,
  });
  expect(choice).toMatchObject({ ...first, limit: "Nobody takes the paper" });
  const transfer = await read("I pass the original to Luz through the Staff entrance.", {
    idea: "Use Plant doubt.",
    intent: choice!,
  });
  expect(transfer?.move).toBeUndefined();
  expect(transfer?.limit).toBe("Nobody takes the paper");
  expect(await read("Cancel", { idea, intent: choice! })).not.toHaveProperty("limit");
});

it("asks for a missing private listener without guessing one or turning it into a page", () => {
  const model = {
    kind: "unclear",
    steps: [],
    field: null,
    evidence: null,
    meaning: {
      speaker: "player",
      listener: null,
      beneficiary: "unknown",
      fit: "uncertain",
      aim: "misdirect",
    },
  };
  const input = "I quietly feed one of the uniforms bogus intel to lure him elsewhere.";
  expect(reviewInterpretation({ input, witness, scene }, model)).toEqual({
    clarification: expect.any(String),
    advice: { subject: "purpose", choices: [{ move: "lead" }] },
  });
  for (const veto of [
    "Don't spread that story in private.",
    "I tell everyone a rumor.",
    "If I share a tip privately then run.",
  ]) {
    const ruling = reviewInterpretation({ input: veto, witness, scene }, model);
    expect(ruling.move).toBeUndefined();
    expect(ruling.advice).toBeUndefined();
  }
});
