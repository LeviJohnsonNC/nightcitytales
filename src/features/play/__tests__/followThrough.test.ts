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
