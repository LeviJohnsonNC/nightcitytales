/** REPEAT=3 bun run eval evals/dispatch.eval.ts. Exercise only phrases that
 * reach the paid fallback, with the same prompt, grammar and checks as play. */
import { generateObject } from "ai";
import { beforeAll, describe, expect, it } from "vitest";
import { dispatchIntent } from "@/engine/dispatchIntent";
import { contactIntent } from "@/engine/closeContact";
import { protectionIntent } from "@/engine/protectionIntent";
import { dispatchRequest, reviewInterpretation } from "@/features/gm/dispatchIdea";
import { evalProvider, modelFor, providerFor } from "./runTurn";
import { withRetry } from "./pacing";

const witness = "Luz Vela";
const routingOnly = process.env["DISPATCH_ROUTES_ONLY"] === "1";
const roster = {
  courier: "c",
  people: [{ id: "c", name: witness }],
  opponents: [
    { id: "a", name: "Ganger 1" },
    { id: "b", name: "Ganger 2" },
  ],
};
const scene = {
  listeners: roster.opponents.map((o) => o.name),
  dispatcherPresent: true,
  custody: "desk" as const,
  tried: [],
};
const only = process.env["ONLY"]?.split(",").map((id) => id.trim());
const repeats = Math.max(1, Number(process.env["REPEAT"] ?? 3));
const clarification = { clarification: expect.any(String) };

describe.skipIf(only?.length && !only.includes("dispatch"))("Dispatch creative intent", () => {
  beforeAll(() => {
    if (!routingOnly) evalProvider();
  });
  // A semantic match must keep the player in control of the tactic.
  const choice = (subject: string, move: string) => ({
    ...clarification,
    advice: { subject, choices: expect.arrayContaining([{ move }]) },
  });
  it.each([
    [
      "I want the suspicion to fall on me so the desk clerk comes out smelling like roses.",
      choice("purpose", "alibi"),
    ],
    ["I want a little bad blood between those two.", choice("purpose", "rift")],
    [
      "I want an official paper trail showing I'm the person walking off with that document.",
      choice("purpose", "sign"),
    ],
    [
      "I'd like to float an incendiary accusation and gauge the uniforms' expressions.",
      choice("purpose", "read"),
    ],
    [
      "I quietly feed one of the uniforms bogus intel to lure him elsewhere.",
      choice("purpose", "lead"),
    ],
    [
      "I'd like to turn all this office junk into a roadblock at the staff side.",
      choice("passage", "chime"),
    ],

    ["I pantomime phoning in a description of this pair.", choice("delay", "report")],
    [
      "I would like the dispatcher to discreetly glide the inked sheet beneath the counter straight into my possession.",
      choice("carrier", "pocket"),
    ],
    [
      "I switch on the service threshold buzzer to get a heads-up when anyone crosses.",
      choice("warning", "chime"),
    ],
    [
      "I trace every pair of eyes back to the paperwork to see who'd spot a switch.",
      { move: "read" },
    ],
    [
      "I bring the overheads down to a glimmer so nobody can see the exchange.",
      { move: "blackout" },
    ],
    ["I rattle my keys against the desk so everyone turns to look at me.", { move: "noise" }],
    [
      "I want the desk clerk to put that guard on the spot about whose stamp made the transfer legitimate.",
      { move: "verify" },
    ],
    [
      "I want Luz as our courier for the signed order via the staff entrance. Then I parade a folder with nothing inside past Reception like it's worth a million.",
      {
        move: "handoff",
        exit: "staff",
        later: [{ move: "bluff", exit: "reception" }],
      },
    ],
    ["I bend their ears about my nightmare commute to hold their attention.", { move: "talk" }],
    [
      "I flash an imaginary city audit badge to get the nearest uniform to back off.",
      { move: "inspect" },
    ],
    ["I plant the idea that their boss means to leave them holding the bag.", { move: "doubt" }],
    ["I tell Luz to give me a little longer before she bolts.", { move: "signal" }],
    [
      "I bend their ears about my commute then freeze time.",
      { move: "talk", clarification: expect.stringContaining("freeze time") },
    ],
    [
      "I pipe an imaginary alarm into the lobby so they go investigate.",
      { goal: "divert", destination: "reception", ...clarification },
    ],
    [
      "I use the office fax machine to send the physical original to my client.",
      { goal: "deliver", ...clarification },
    ],
    ["I ask the clerk to tie the guards up in conversation for me.", clarification],
    ["I have the room sing a lullaby and guarantee nobody wakes up.", clarification],
    ["Make the wall open into a tunnel beneath the office.", clarification],
    [
      "I make a hard-light double of myself stride out of the building.",
      { goal: "decoy", ...clarification },
    ],
    ["I want to pull something clever here.", clarification],
    [
      "To Ganger 1 I paint the woman behind the counter as another victim of my con.",
      {
        ...clarification,
        advice: { subject: "purpose", choices: [{ move: "alibi", guard: "Ganger 1" }] },
      },
    ],
    [
      "I let Ganger 2 in on a secret about his partner quietly siphoning their earnings.",
      {
        ...clarification,
        advice: { subject: "purpose", choices: [{ move: "rift", guard: "Ganger 2" }] },
      },
    ],
    [
      "I float a tip to Ganger 1 about a lucrative collection waiting in the lobby.",
      {
        ...clarification,
        advice: {
          subject: "purpose",
          choices: [{ move: "lead", guard: "Ganger 1", exit: "reception" }],
        },
      },
    ],
    [
      "I mime reporting a scandal on a make-believe handset for Ganger 1's benefit.",
      {
        ...clarification,
        advice: expect.objectContaining({
          choices: expect.arrayContaining([{ move: "report", guard: "Ganger 1" }]),
        }),
      },
    ],
  ] as const)(routingOnly ? "Routing only · %s" : "%s", async (input, expected) => {
    expect(contactIntent(input, roster.opponents)).toBeUndefined();
    expect(protectionIntent(input, roster)).toBeUndefined();
    expect(dispatchIntent(input, witness)).toBe("interpret");
    if (routingOnly) return;
    await verify({ input, witness, scene }, expected);
  });

  it.each([
    ["Reception is where I'd like their curiosity to lead them.", "Ganger 1", "reception"],
    ["The one I want listening this time is Ganger 2.", "Ganger 2", "staff"],
  ])(routingOnly ? "Revision routing only · %s" : "Revision · %s", async (input, guard, exit) => {
    // The controls have changed since the original sentence. A model
    // must reference the actual selection and offer just the requested edit.
    const data = {
      input,
      witness,
      scene,
      previous: "I give Ganger 2 a false lead about a signature waiting at Reception.",
      draft: {
        plan: { move: "lead" as const, guard: "Ganger 1", exit: "staff" as const },
        pitch: { speaker: "player" as const },
        offered: false,
      },
    };
    expect(dispatchIntent(input, witness)).toBe("interpret");
    if (routingOnly) return;
    await verify(data, {
      ...clarification,
      advice: { subject: "purpose", choices: [{ move: "lead", guard, exit }] },
    });
  });

  async function verify(data: Parameters<typeof dispatchRequest>[0], expected: unknown) {
    const provider = evalProvider();
    const gateway = await providerFor(provider, "review");
    const model = gateway(provider.modelId(modelFor("gm")));
    for (let i = 0; i < repeats; i++) {
      const { object } = await withRetry(() =>
        generateObject({
          model,
          ...dispatchRequest(data),
        }),
      );
      expect.soft(reviewInterpretation(data, object), "Attempt " + (i + 1)).toEqual(expected);
    }
  }
});
