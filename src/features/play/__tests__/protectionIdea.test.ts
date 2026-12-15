import { beforeEach, expect, it, vi } from "vitest";
import { composeEvacuation, LAST_CALL_SITES } from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { interpretProtection } from "../protectionIdea";

const interpret = vi.hoisted(() => vi.fn());
vi.mock("@/features/gm/protectionIdea.server", () => ({ protectionIdeaFn: interpret }));
const live = sceneReviewEncounter(
  composeEvacuation(
    "closing",
    "north_heywood",
    LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
  ),
);
beforeEach(() => {
  interpret.mockReset();
});
it("keeps ordinary commands and explicit plans local", async () => {
  expect(await interpretProtection(live, "I step between the enforcer and Val")).toMatchObject({
    personId: "shift_val",
    targetId: "raider_one",
    goal: "position",
  });
  expect(await interpretProtection(live, "Send the crew to Reception")).toBeUndefined();
  expect(await interpretProtection(live, "I shout at both guards to protect Val")).toMatchObject({
    goal: "clarify",
  });
  expect(await interpretProtection(live, "I shoot the enforcer while Kit gets out")).toMatchObject({
    goal: "clarify",
  });
  expect(
    await interpretProtection(live, "I mime an opera for the enforcer while Kit gets clear"),
  ).toMatchObject({ method: "acting", personId: "shift_kit", targetId: "raider_one" });
  expect(interpret).not.toHaveBeenCalled();
});
it("uses just the original words and roster for an unfamiliar approach, preserving both people on failure", async () => {
  const text = "I belt out a show tune at the enforcer while Kit gets clear";
  const before = structuredClone(live);
  interpret
    .mockResolvedValueOnce({
      method: "acting",
      beneficiary: "Kit Flores",
      listener: "Street enforcer",
    })
    .mockRejectedValueOnce(new Error("timeout"));
  const idea = await interpretProtection(live, text);
  expect(idea).toMatchObject({ method: "acting", personId: "shift_kit", targetId: "raider_one" });
  expect(interpret).toHaveBeenCalledWith({
    data: {
      input: text,
      people: expect.arrayContaining(["Kit Flores", "Ren Seo", "Val Reed"]),
      opponents: expect.arrayContaining(["Street enforcer", "Night lookout"]),
    },
  });
  const fallback = await interpretProtection(live, text);
  expect(fallback).toMatchObject({
    goal: "options",
    note: expect.stringMatching(/nothing spent/i),
    personId: "shift_kit",
    targetId: "raider_one",
  });
  expect(fallback?.method).toBeUndefined();
  expect(live).toEqual(before);
});
it("rejects a model substitution and never confuses the last worker with the dispatcher", async () => {
  interpret.mockResolvedValueOnce({
    method: "persuasion",
    listener: "Night lookout",
    beneficiary: "Ren Seo",
  });
  const proposal = await interpretProtection(
    live,
    "I haggle with the enforcer until Ren gets free",
  );
  expect(proposal?.targetId).toBe("raider_one");
  expect(proposal?.method).toBeUndefined();
  const late = structuredClone(live);
  late.state.combatants["shift_ren"]!.defeated = true;
  late.state.combatants["shift_kit"]!.defeated = true;
  expect(
    (await interpretProtection(late, "I shield the courier from the lookout"))?.personId,
  ).toBeUndefined();
});

it("sends only reviewed names on an unfamiliar correction and binds the edit to the words", async () => {
  const previous = { personId: "shift_kit", targetId: "raider_one", method: "persuasion" as const };
  const text = "Val Reed is the one who needs those precious seconds.";
  const suggestion = {
    edit: "beneficiary",
    method: "unknown",
    listener: null,
    beneficiary: "Val Reed",
  };
  interpret
    .mockResolvedValueOnce(suggestion)
    .mockResolvedValueOnce({ ...suggestion, beneficiary: "Ren Seo" });
  const accepted = await interpretProtection(live, text, true, previous);
  expect(accepted).toMatchObject({ ...previous, personId: "shift_val", via: "model" });
  expect(interpret.mock.calls[0]![0].data.draft).toEqual({
    listener: "Street enforcer",
    beneficiary: "Kit Flores",
    method: "persuasion",
  });
  const rejected = await interpretProtection(live, text, true, previous);
  expect(rejected?.via).toBe("fallback");
  expect(rejected?.personId).not.toBe("shift_ren");
  expect(rejected?.method).toBeUndefined();
});

it("keeps a purely cosmetic edit and never trusts a replacement name from the model", async () => {
  const earlier = { targetId: "raider_one", personId: "shift_kit", method: "acting" as const };
  const detail =
    "Give the last beep a little wobble, like the truck has a dying battery. Same audience and same opening.";
  expect(await interpretProtection(live, detail, true, earlier)).toMatchObject(earlier);
  expect(interpret).not.toHaveBeenCalled();
  interpret.mockResolvedValueOnce({
    edit: "detail",
    listener: null,
    beneficiary: null,
    method: "unknown",
  });
  expect(
    await interpretProtection(live, "A little falsetto on the last note", true, earlier),
  ).toMatchObject({ ...earlier, via: "model" });
});
