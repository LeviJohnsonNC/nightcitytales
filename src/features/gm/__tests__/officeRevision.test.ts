import { beforeEach, describe, expect, it, vi } from "vitest";
import { draftFocus, interpretDispatch, type OfficeDraft } from "@/features/play/dispatchIdea";
import { reviseProtection, protectionIntent } from "@/engine/protectionIntent";
import { DispatchInput, reviewInterpretation } from "../dispatchIdea";
import type { OfficeContext } from "@/engine/officeMeaning";

const ask = vi.hoisted(() => vi.fn());
vi.mock("../dispatchIdea.server", () => ({ dispatchIdeaFn: ask }));
beforeEach(() => {
  ask.mockReset().mockRejectedValue(new Error("private detail"));
});

const witness = "Luz Varela";
const scene: OfficeContext = {
  listeners: ["Ganger 1", "Ganger 2"],
  dispatcherPresent: true,
  custody: "desk",
  tried: [],
};
const read = (input: string, draft?: OfficeDraft, room = scene) =>
  interpretDispatch(input, witness, [], draft, room);
async function turn(idea: string, prior?: OfficeDraft): Promise<OfficeDraft> {
  return {
    idea,
    intent: (await read(idea, prior))!,
    history: prior ? [...(prior.history ?? []), prior.idea] : [],
  };
}
const decoy =
  "I scrawl a bogus signature on my shopping list and flash it like the prize so their eyes follow the wrong sheet.";
const lead = "I give Ganger 2 a false lead that the signed order is waiting at Reception.";
const pair = {
  people: [
    { name: "Val Reed", id: "v" },
    { name: "Ren Seo", id: "r" },
  ],
  opponents: [
    { id: "e", name: "Street enforcer" },
    { id: "l", name: "Night lookout" },
  ],
  absent: [{ id: "k", name: "Kit Flores" }],
};
describe("The Game Master Remembers · published proposals", () => {
  it("keeps the physical decoy through two conversational revisions", async () => {
    const first = await turn(decoy);
    const front = await turn("I want them following that sheet toward Reception.", first);
    expect(front.intent).toMatchObject({ move: "bluff", exit: "reception" });
    const back = await turn("Actually, draw them to the Staff entrance instead.", front);
    expect(back.intent).toMatchObject({ move: "bluff", exit: "staff" });
    expect(ask).not.toHaveBeenCalled();
  });
  it("keeps the latest private target, discloses a public change and waits", async () => {
    const first = await turn(lead);
    const back = await turn("Tell him it’s at the Staff entrance instead.", first);
    expect(back.intent).toMatchObject({ move: "lead", guard: "Ganger 2", exit: "staff" });
    const swap = await turn("Make that Ganger 1 instead.", back);
    expect(swap.intent).toMatchObject({ move: "lead", guard: "Ganger 1", exit: "staff" });
    const publicPage = await turn(
      "Actually I want to announce it publicly to the whole office.",
      swap,
    );
    expect(publicPage.intent.move).toBeUndefined();
    expect(publicPage.intent.clarification).toContain("whole office");
    expect(publicPage.intent.advice?.choices).toEqual([{ move: "intercom", exit: "staff" }]);
    expect(await read("Yes", publicPage)).toMatchObject({ move: "intercom", exit: "staff" });
    expect(ask).not.toHaveBeenCalled();
  });
  it("resolves the direction of receipt even when the cover story includes a signature", async () => {
    const first = await turn(
      "Can I get Luz to tuck the order inside a stack of routine forms and let me sign for the whole pile so nobody spots which page matters?",
    );
    expect(first.intent.advice?.choices).toEqual([{ move: "pocket" }]);
    expect(first.intent.move).toBeUndefined();
    expect(
      await read(
        "Luz should pass me the real sheet under cover of the other paperwork at her desk.",
        first,
      ),
    ).toMatchObject({ move: "pocket" });
  });
  it("distinguishes a story about pay from a transfer of money", async () => {
    const pitch = await turn(
      "I ask Ganger 1 how much his partner got paid, then whistle and say I’d be furious too. I want him to go compare pay with Ganger 2.",
    );
    expect(pitch.intent.advice?.choices).toEqual([{ move: "rift", guard: "Ganger 1" }]);
    const answer = await read(
      "I’m sowing distrust between the two of them so they argue with each other.",
      pitch,
    );
    expect(answer?.advice?.choices ?? [answer]).toContainEqual(
      expect.objectContaining({ move: "rift", guard: "Ganger 1" }),
    );
  });
  it("distinguishes my planned exit from the false lead", async () => {
    const result = await read(
      "I tell Ganger 1 privately the signed file is at Staff entrance. I want him to look there while I get out through Reception.",
    );
    expect(result).toMatchObject({ move: "lead", guard: "Ganger 1", exit: "staff" });
    expect(result?.pitch).toMatchObject({ escape: "reception", beneficiary: "player" });
  });
  it("replaces an absent worker without discarding both supplied names", () => {
    expect(
      protectionIntent("I want to protect Val Reed from the Street enforcer instead.", pair, true),
    ).toMatchObject({ personId: "v", targetId: "e" });
  });
  it("asks before a signature replaces a courier and changes custody", async () => {
    const first: OfficeDraft = {
      idea: "Send Luz through Staff.",
      intent: { move: "handoff", exit: "staff" },
    };
    const sign = await turn("In my name", first);
    expect(sign.intent.move).toBeUndefined();
    expect(sign.intent.advice?.choices).toEqual([{ move: "sign" }]);
    expect(await read("Yes", sign)).toMatchObject({ move: "sign" });
    expect(draftFocus(sign, witness)?.recipient).toBe("player");
  });
  it("never invites a spent read", async () => {
    const result = await read(decoy, undefined, { ...scene, custody: "player", tried: ["read"] });
    expect(result?.clarification).not.toMatch(/read who/i);
    expect(result?.advice).toBeUndefined();
  });
});

describe("bounded interpretation of a revision", () => {
  const draft: OfficeDraft = {
    idea: lead,
    intent: { move: "lead", guard: "Ganger 2", exit: "reception" },
    selected: { move: "lead", guard: "Ganger 1", exit: "staff" },
  };
  const query = {
    input: "Reception is where I'd like their curiosity to lead them.",
    previous: lead,
    witness,
    scene,
    draft: draftFocus(draft, witness)!,
  };
  const edit = {
    kind: "changeDestination",
    meaning: {
      speaker: "player",
      listener: null,
      beneficiary: "unknown",
      aim: "misdirect",
      fit: "alternative",
    },
    steps: [],
    evidence: null,
  };
  it("takes the actual selection, a single grounded field and no game state", async () => {
    const data = DispatchInput.parse(query);
    expect(data.draft?.plan).toEqual(draft.selected);
    expect(
      DispatchInput.safeParse({ ...query, draft: { ...query.draft, version: 123 } }).success,
    ).toBe(false);
    const result = reviewInterpretation(data, edit);
    expect(result.move).toBeUndefined();
    expect(result.advice?.choices).toEqual([{ ...draft.selected, exit: "reception" }]);
    ask.mockResolvedValueOnce(result);
    const response = await read(query.input, draft);
    expect(ask).toHaveBeenCalledWith({ data: query });
    expect(response).toMatchObject({ via: "model", advice: result.advice });
    expect(response?.move).toBeUndefined();
  });
  it("refuses guessed, stale, compound, conflicting and ungrounded edits", () => {
    const refused = (response: ReturnType<typeof reviewInterpretation>) => {
      expect(response.move).toBeUndefined();
      expect(response.advice).toBeUndefined();
    };
    for (const input of [
      "That one instead.",
      "Reception and Staff entrance.",
      "Not Reception.",
      "Reception and then grab Ganger 1.",
      "I want to leave through Reception myself.",
      "If it works, Reception.",
      "Page everyone at Reception.",
      "I'll whisper at Reception.",
      "Luz should carry it to Reception.",
      "Look for a clue at Reception.",
    ]) {
      refused(reviewInterpretation({ ...query, input }, edit));
    }
    for (const result of [
      { ...edit, steps: [{ move: "lead", exit: "staff" }] },
      { ...edit, kind: "changeListener" },
      { ...edit, guard: "Ganger 2" },
      { ...edit, meaning: { ...edit.meaning, fit: "direct" } },
      { ...edit, meaning: { ...edit.meaning, speaker: "dispatcher" } },
    ]) {
      refused(reviewInterpretation(query, result));
    }
    refused(reviewInterpretation({ ...query, scene: { ...scene, listeners: ["Ganger 2"] } }, edit));
    refused(
      reviewInterpretation(
        { ...query, input: "Ganger 3 should be my audience." },
        { ...edit, kind: "changeListener" },
      ),
    );
  });
  it("offers the last selection on transport failure, retains edits and never implies acceptance", async () => {
    const prompt = "I'll use shadow puppets.";
    const result = await read(prompt, draft);
    expect(result).toMatchObject({
      via: "fallback",
      fallbackReason: "unavailable",
      advice: { choices: [draft.selected] },
    });
    expect(result?.move).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain("private detail");
    const follow = await turn("Make that Ganger 2 instead.", { idea: prompt, intent: result! });
    expect(follow.intent.move).toBeUndefined();
    expect(follow.intent.advice?.choices).toEqual([{ ...draft.selected, guard: "Ganger 2" }]);
    expect(await read("Yes", follow)).toMatchObject({ ...draft.selected, guard: "Ganger 2" });
    expect((await read("Cancel", follow))?.advice).toBeUndefined();
  });
  it("does not turn a destination into a new method when a provider is offline", async () => {
    const result = await read(query.input, draft);
    expect(result?.move).toBeUndefined();
    expect(result?.advice?.choices).toEqual([{ ...draft.selected, exit: "reception" }]);
    expect(result?.fallbackReason).toBe("unavailable");
  });
  it("keeps the selected lead and location through a listener edit even offline", async () => {
    const input = "The one I want listening this time is Ganger 2.";
    const result = await read(input, draft);
    expect(result?.advice?.choices).toEqual([{ ...draft.selected, guard: "Ganger 2" }]);
    expect(result?.move).toBeUndefined();
    expect(result?.fallbackReason).toBe("unavailable");
    const proposed = {
      ...edit,
      kind: "changeListener",
      meaning: { ...edit.meaning, listener: "Ganger 2" },
    };
    expect(reviewInterpretation({ ...query, input }, proposed).advice).toEqual(result?.advice);
    expect(
      reviewInterpretation(
        { ...query, input },
        { ...proposed, meaning: { ...edit.meaning, listener: "Ganger 1" } },
      ).advice,
    ).toBeUndefined();
  });
  it("keeps an explicit courier route edit separate from a lure", async () => {
    const change = await read("Staff entrance instead.", {
      idea: "Pass the original",
      intent: { move: "handoff", exit: "reception" },
    });
    expect(change).toMatchObject({ move: "handoff", exit: "staff" });
    expect(change?.later).toBeUndefined();
  });
  it("retains a live partner, never a departed one, for a name-only correction", () => {
    const old = { personId: "v", targetId: "e", method: "acting" as const };
    expect(reviseProtection("Ren instead.", pair, old)).toMatchObject({ ...old, personId: "r" });
    expect(reviseProtection("Lookout", pair, old)).toMatchObject({ ...old, targetId: "l" });
    expect(reviseProtection("Ren", { ...pair, opponents: [] }, old)?.targetId).toBeUndefined();
    for (const invalid of [
      "Kit",
      "Not Val",
      "Protect the lookout",
      "Distract Val",
      "Ren and Val",
      "Don't distract the lookout",
    ]) {
      expect(reviseProtection(invalid, pair, old)).toBeUndefined();
    }
  });
  it("recognizes a performance intended to give a particular person breathing room", () => {
    const office = {
      people: [{ name: witness, id: "w" }],
      courier: "w",
      opponents: [{ name: "Ganger 1", id: "a" }],
    };
    for (const input of [
      "I start a ridiculous slow clap for Ganger 1 like he just won employee of the month, hoping he’ll turn on me and give Luz a moment to breathe.",
      "I’m putting on a show myself to draw Ganger 1’s attention away from Luz.",
      "I applaud wildly so Ganger 1 looks at me and Luz has room to breathe.",
    ])
      expect(protectionIntent(input, office)).toMatchObject({
        goal: "attention",
        method: "acting",
        personId: "w",
        targetId: "a",
      });
  });
});

it("classifies a cooperative correction before any accusation or betrayal heuristic", async () => {
  const first = await turn("Tell them their partner kept their cut.");
  const reply =
    "I want them on the same side as each other and us, against the boss who sold them out.";
  const revised = await read(reply, first);
  expect(revised?.field).toMatchObject({ aim: "solidarity", scope: "group" });
  expect(revised?.move).toBeUndefined();
  expect(revised?.advice).toBeUndefined();
  expect(await read("Could I black out the room lights instead?", first)).toMatchObject({
    move: "blackout",
  });
});

it("accepts only grounded field proposals without executable steps", () => {
  const input = "We could all get back to our families with our dignity intact.";
  const data = { input, witness, scene };
  const field = {
    actor: "player",
    aim: "withdraw",
    method: null,
    scope: "group",
    perspective: "unknown",
    purpose: "get back to our families",
    limit: "with our dignity intact",
    approach: null,
  };
  const proposal = {
    kind: "unsupported",
    meaning: {
      speaker: "player",
      aim: "unknown",
      fit: "alternative",
      beneficiary: "unknown",
      listener: null,
    },
    evidence: null,
    steps: [],
    field,
  };
  expect(reviewInterpretation(data, proposal)).toMatchObject({
    field: { aim: "withdraw", purpose: field.purpose },
  });
  for (const candidate of [
    { ...proposal, field: { ...field, method: "invented detail" } },
    { ...proposal, field: { ...field, listenerId: "invented" } },
    { ...proposal, steps: [{ move: "rift", exit: null }] },
    { ...proposal, kind: "plan" },
  ]) {
    expect(reviewInterpretation(data, candidate).field).toBeUndefined();
    expect(reviewInterpretation(data, candidate).move).toBeUndefined();
  }
});

it("retains the private tip, destination and explicit consent to a wider audience", async () => {
  const first = await turn(
    "I give Ganger 2 a false lead that the signed order is waiting at Reception.",
  );
  const second = await turn("Make that Ganger 1 instead. Everything else stays the same.", first);
  expect(second.intent).toMatchObject({ move: "lead", guard: "Ganger 1", exit: "reception" });
  const page = await read(
    "Actually, put that same story over the public intercom so everyone hears it.",
    second,
  );
  expect(page?.move).toBeUndefined();
  expect(page?.advice?.choices).toContainEqual({ move: "intercom", exit: "reception" });
  expect(page?.clarification).toMatch(/whole office|public/i);
  expect(ask).not.toHaveBeenCalled();
});
