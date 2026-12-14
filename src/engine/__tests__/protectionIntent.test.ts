import { expect, it } from "vitest";
import { protectionIntent, type ProtectionRoster } from "../protectionIntent";
const office: ProtectionRoster = {
  courier: "luz",
  people: [{ name: "Luz Varela", id: "luz" }],
  opponents: [
    { name: "Ganger 1", id: "first" },
    { name: "Ganger 2", id: "second" },
  ],
};
const garage: ProtectionRoster = {
  people: [
    { name: "Val Reed", id: "val" },
    { name: "Ren Seo", id: "ren" },
    { name: "Kit Flores", id: "kit" },
  ],
  opponents: [
    { name: "Street enforcer", id: "enforcer" },
    { name: "Night lookout", id: "lookout" },
  ],
};
it.each([
  [
    "Keep Ganger 1 arguing with me while Luz gets to Staff.",
    office,
    "attention",
    "luz",
    "first",
    "persuasion",
  ],
  [
    "I feign a collapse to draw Ganger 2 away from the courier.",
    office,
    "attention",
    "luz",
    "second",
    "acting",
  ],
  ["I'll step between Val and the enforcer.", garage, "position", "val", "enforcer", undefined],
  [
    "I challenge the Night lookout to buy Ren some time.",
    garage,
    "attention",
    "ren",
    "lookout",
    "persuasion",
  ],
  ["I make room for Kit at Reception.", garage, "position", "kit", undefined, undefined],
  ["I screen the dispatcher from Ganger 1.", office, "position", "luz", "first", undefined],
  ["I keep the enforcer busy while Val runs", garage, "attention", "val", "enforcer", undefined],
  ["I get out of Luz's way", office, "position", "luz", undefined, undefined],
  [
    "I ask Ganger 2 for directions to delay him while Luz slips away",
    office,
    "attention",
    "luz",
    "second",
    "persuasion",
  ],
  ["I put myself between the lookout and Ren", garage, "position", "ren", "lookout", undefined],
  [
    "I wave my arms wildly so Ganger 1 watches me instead of Luz",
    office,
    "attention",
    "luz",
    "first",
    "acting",
  ],
  ["Don't let the lookout get to Val", garage, "clarify", undefined, undefined, undefined],
  ["I cover Val's escape", garage, "options", "val", undefined, undefined],
  [
    "I give myself up if they let the workers leave.",
    garage,
    "clarify",
    undefined,
    undefined,
    undefined,
  ],
] as const)("reviews %s", (text, roster, goal, personId, targetId, method) => {
  const draft = protectionIntent(text, roster);
  expect(draft?.goal).toBe(goal);
  expect(draft?.personId).toBe(personId);
  expect(draft?.targetId).toBe(targetId);
  expect(draft?.method).toBe(method);
});
it.each([
  "Protect Val from the lookout and the enforcer",
  "Keep Ren and Kit safe",
  "Val, distract the lookout to protect Kit",
  "If I shout at the lookout, will that protect Val?",
  "Don't challenge the enforcer to protect Kit",
  "I protect Val, then I move away",
  "I tell Ren to distract the lookout",
  "I call out to everyone to protect Val",
  "I ask the lookout to protect Kit",
  "Protect Kit, not Ren",
])("never picks an audience or method for %s", (text) => {
  const draft = protectionIntent(text, garage);
  expect(draft).toMatchObject({ goal: "clarify", note: expect.any(String) });
  expect(draft?.targetId).toBeUndefined();
  expect(draft?.method).toBeUndefined();
});
it.each([
  "I hand the file to Luz unseen",
  "I shove Ganger 1",
  "I play a fake announcement over the intercom",
  "I move closer to Ganger 2",
  "I scatter the papers to draw attention",
  "I take the file",
  "I fake backup",
  "I show the empty folder to Ganger 2",
  "I hold my Action",
  "I demand surrender from Ganger 1",
])("leaves the existing preview in charge of %s", (text) => {
  expect(protectionIntent(text, office)).toBeUndefined();
});
it("keeps partial names, rejects invented roster choices and never converts a draft to a command", () => {
  const text = "Protect Luz by pestering Ganger 1 about the paperwork";
  const model = { method: "persuasion" as const, listener: "Ganger 1", beneficiary: "Luz Varela" };
  expect(protectionIntent(text, office)).toMatchObject({
    goal: "options",
    personId: "luz",
    targetId: "first",
  });
  expect(protectionIntent(text, office, true, model)).toMatchObject({
    method: "persuasion",
    personId: "luz",
    targetId: "first",
  });
  expect(
    protectionIntent(text, office, true, { ...model, listener: "Ganger 2" })?.method,
  ).toBeUndefined();
  expect(protectionIntent("Protect the worker", garage, true, model)?.targetId).toBeUndefined();
  expect(protectionIntent("Shield Luz from Ganger 19", office)?.targetId).toBeUndefined();
  expect(
    protectionIntent("Give Val invincible armor to protect her", garage, true, model),
  ).toMatchObject({ goal: "options", note: expect.any(String) });
});
