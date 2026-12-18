import { describe, expect, it, vi } from "vitest";
import { dispatchExitLabel } from "@/engine/dispatch";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { reviewOffice } from "./reviewOffice";
import { reviewEncounterIdea } from "../encounterIdea";
import { interpretProtection, protectionRoster } from "../protectionIdea";
import { type OfficeDraft } from "../dispatchIdea";

vi.mock("@/features/gm/protectionIdea.server", () => ({
  sceneIdeaFn: async () => ({ failure: "unavailable" }),
  protectionIdeaFn: async () => ({ failure: "unavailable" }),
}));
vi.mock("@/features/gm/dispatchIdea.server", () => ({
  dispatchIdeaFn: async () => ({ failure: "unavailable" }),
}));

const live = sceneReviewEncounter(reviewOffice());
live.origin = { version: 1 };
const roster = protectionRoster(live);
const witness = roster.people.find((p) => p.id === roster.courier)!;
const id = (guard: string) => roster.opponents.find((p) => p.name === guard)!.id;
function read(words: string, draft?: OfficeDraft) {
  return reviewEncounterIdea(live, words, witness.name, [], draft);
}

async function offer(idea: string) {
  const intent = await read(idea);
  expect(intent?.move).toBeUndefined();
  expect(intent?.advice?.choices).toHaveLength(2);
  return {
    idea,
    intent: intent!,
    offers: intent!.advice!.choices.map((first) => ({ first })),
  };
}

const roles = { speaker: "player", beneficiary: "dispatcher" };

// Each pair changes the actual listener. Cover both possible methods,
// a fresh selection after retargeting and the no-selection case.
for (const [guard, other] of [
  ["Ganger 1", "Ganger 2"],
  ["Ganger 2", "Ganger 1"],
] as const) {
  describe(guard, () => {
    it("1. keeps both options when the listener changes", async () => {
      const first = await offer("I distract " + guard + " for Luz.");
      const next = await read(other, first);
      expect(next?.move).toBeUndefined();
      expect(next?.pitch).toMatchObject(roles);
      expect(next?.advice?.choices).toEqual([
        { move: "talk", guard: other },
        { move: "report", guard: other },
      ]);
    });
    it("2. refuses to choose between two offers on assent", async () => {
      const first = await offer("I stall " + guard + " for Luz.");
      const next = await read("Yes.", first);
      expect(next?.move).toBeUndefined();
      expect(next?.pitch).toMatchObject(roles);
      expect(next?.advice?.choices).toEqual([
        { move: "talk", guard },
        { move: "report", guard },
      ]);
    });
    for (const [number, label, move] of [
      [3, "Keep them talking.", "talk"],
      [4, "Stage a call.", "report"],
    ] as const) {
      it(number + ". retargets a chosen " + move + " for the same witness", async () => {
        const first = await offer("I distract " + guard + " for Luz.");
        const intent = (await read(label, first))!;
        expect(intent).toMatchObject({ move, guard, pitch: roles });
        const revised = await read(other, {
          idea: label,
          history: [first.idea],
          selected: { move, guard },
          intent,
        });
        expect(revised).toMatchObject({ move, guard: other, pitch: roles });
      });
    }
    it("5. a protection listener change preserves a challenge", async () => {
      const first = (await interpretProtection(live, "I challenge " + guard + " to protect Luz."))!;
      const next = await interpretProtection(live, other, true, first);
      expect(next).toMatchObject({
        method: "persuasion",
        personId: witness.id,
        targetId: id(other),
      });
    });
    it("6. a protection listener change keeps the positioning warning", async () => {
      const first = (await interpretProtection(live, "I shield Luz and distract " + guard + "."))!;
      const next = await interpretProtection(live, other, true, first);
      expect(next).toMatchObject({ personId: witness.id, targetId: id(other) });
      expect(next?.method).toBeUndefined();
      expect(next?.note).toContain("Preview a position first");
    });
  });
}

// The named exit describes the intended escape, never the distraction target.
for (const [exit, place, replacement] of [
  ["staff", "the staff exit", "Reception"],
  ["reception", "Reception", "Staff entrance"],
] as const) {
  describe(place, () => {
    const label = dispatchExitLabel(exit);
    const opening = "I distract Ganger 1 while Luz walks to " + place + ".";
    const initial = async () => (await interpretProtection(live, opening))!;
    it("7. carries the exit and witness through a listener change", async () => {
      const first = await initial();
      const next = await interpretProtection(live, "Ganger 2", true, first);
      expect(next).toMatchObject({ targetId: id("Ganger 2"), personId: witness.id });
      expect(next?.method).toBeUndefined();
      expect(next?.note).toContain(label);
      expect(next?.note).toContain("without issuing a route order");
    });
    it("8. names the exit even with a direct method", async () => {
      const first = (await interpretProtection(
        live,
        "I challenge Ganger 1 while Luz walks to " + place + ".",
      ))!;
      const next = await interpretProtection(live, "Ganger 2", true, first);
      expect(first.note).toContain(label);
      expect(next).toMatchObject({
        method: "persuasion",
        targetId: id("Ganger 2"),
        personId: witness.id,
      });
      expect(next?.note).toContain(label);
    });
    it("9. changes only the exit on a short correction", async () => {
      const next = await interpretProtection(
        live,
        replacement + " instead.",
        true,
        await initial(),
      );
      expect(next).toMatchObject({ targetId: id("Ganger 1"), personId: witness.id });
      expect(next?.method).toBeUndefined();
      expect(next?.note).toContain(replacement);
      expect(next?.note).not.toContain(label);
    });
    it("10. preserves the exit on a change to performance", async () => {
      const next = await interpretProtection(
        live,
        "Same listener, I fake a stumble instead.",
        true,
        await initial(),
      );
      expect(next).toMatchObject({
        method: "acting",
        personId: witness.id,
        targetId: id("Ganger 1"),
      });
      expect(next?.note).toContain(label);
    });
    it("11. a new plan may remove the old escape", async () => {
      const next = await interpretProtection(
        live,
        "I challenge Ganger 2 to protect Luz.",
        true,
        await initial(),
      );
      expect(next).toMatchObject({
        personId: witness.id,
        targetId: id("Ganger 2"),
        method: "persuasion",
      });
      expect(next?.note ?? "").not.toContain(label);
    });
    it("12. changing a route cannot authorize an order", async () => {
      const next = await interpretProtection(
        live,
        "Tell Luz to run to " + replacement + " instead.",
        true,
        await initial(),
      );
      expect(next?.goal).toBe("clarify");
      expect(next?.method).toBeUndefined();
      expect(next?.targetId).toBeUndefined();
    });
  });
}
