import { beforeEach, describe, expect, it, vi } from "vitest";
import { interpretDispatch, type OfficeDraft } from "@/features/play/dispatchIdea";
import { protectionIntent } from "@/engine/protectionIntent";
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
  it("never invites a spent read", async () => {
    const result = await read(decoy, undefined, { ...scene, custody: "player", tried: ["read"] });
    expect(result?.clarification).not.toMatch(/read who/i);
    expect(result?.advice).toBeUndefined();
  });
});
