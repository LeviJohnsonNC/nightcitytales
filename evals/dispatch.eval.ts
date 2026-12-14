/** REPEAT=3 bun run eval evals/dispatch.eval.ts. Exercise only phrases that
 * reach the paid fallback, with the same prompt, grammar and checks as play. */
import { generateObject } from "ai";
import { beforeAll, describe, expect, it } from "vitest";
import { dispatchIntent } from "@/engine/dispatchIntent";
import { dispatchRequest, normalizeDispatchProposal } from "@/features/gm/dispatchIdea";
import { evalProvider, modelFor, providerFor } from "./runTurn";
import { withRetry } from "./pacing";

const witness = "Luz Vela";
const only = process.env["ONLY"]?.split(",").map((id) => id.trim());
const repeats = Math.max(1, Number(process.env["REPEAT"] ?? 3));
const clarification = { clarification: expect.any(String) };

describe.skipIf(only?.length && !only.includes("dispatch"))("Dispatch creative intent", () => {
  beforeAll(() => {
    evalProvider();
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
  ] as const)("%s", async (input, expected) => {
    expect(dispatchIntent(input, witness)).toBe("interpret");
    const provider = evalProvider();
    const gateway = await providerFor(provider);
    const model = gateway(provider.modelId(modelFor("gm")));
    for (let i = 0; i < repeats; i++) {
      const { object } = await withRetry(() =>
        generateObject({
          model,
          ...dispatchRequest({ input, witness }),
        }),
      );
      expect.soft(normalizeDispatchProposal(input, object), "Attempt " + (i + 1)).toEqual(expected);
    }
  });
});
