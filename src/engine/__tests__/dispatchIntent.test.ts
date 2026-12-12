import { expect, it } from "vitest";
import { dispatchIntent } from "../dispatchIntent";

const read = (input: string) => dispatchIntent(input, "Luz Vela");

it("distinguishes the person carrying the original from my performance at the other exit", () => {
  expect(
    read(
      "I quietly ask Luz to slip the real document into her jacket and leave through the staff entrance. I'll make a big show of grabbing an empty folder and heading for reception.",
    ),
  ).toEqual({ move: "handoff", exit: "staff", later: [{ move: "bluff", exit: "reception" }] });
});

it("retains the order of separate decisions without bundling their effects", () => {
  expect(
    read(
      "Dim the lights, then tell the dispatcher to carry the original out the back door while I wave a dummy folder in the lobby.",
    ),
  ).toEqual({
    move: "blackout",
    later: [
      { move: "handoff", exit: "staff" },
      { move: "bluff", exit: "reception" },
    ],
  });
});

it.each([
  [
    "Persuade the source to take the signed order through the front entrance.",
    { move: "handoff", exit: "reception" },
  ],
  ["I bluff with a fake envelope at the rear exit", { move: "bluff", exit: "staff" }],
  ["Spoof a page over the PA to draw them to the lobby", { move: "intercom", exit: "reception" }],
  ["Cut the lights", { move: "blackout" }],
  ["Switch to emergency lighting.", { move: "blackout" }],
  ["Tuck the original in a plain sleeve", { move: "conceal" }],
  ["Plain sleeve", { move: "conceal" }],
  ["Challenge the order", { move: "verify" }],
  ["Ask for authorization", { move: "verify" }],
  ["I ask the guard, who authorised this transfer?", { move: "verify" }],
  ["I verify the chain of custody", { move: "verify" }],
  ["I ask Luz to explain why we need the original document.", { move: "verify" }],
  ["I study the guards’ sight lines", { move: "read" }],
  ["I make a racket right here!", { move: "noise" }],
] as const)("grounds %s", (input, plan) => expect(read(input)).toEqual(plan));

it.each([
  "I secure the evidence.",
  "Leave with the signed file.",
  "Close the security door",
  "Open the security door",
  "I move closer to the guard without attacking.",
  "I take cover behind the desk.",
  "I attack the guard.",
  "Reload.",
  "Call for Backup.",
])("leaves ordinary orders alone — %s", (input) => expect(read(input)).toBeNull());

it.each([
  "Can I get the dispatcher out through the staff entrance?",
  "I don't ask Luz to carry the file out back.",
  "I fake a page for reception or staff",
  "I bribe the nearest guard to ignore the paperwork",
  "I ask Luz to make a copy of the order",
  "I photocopy the original",
  "I improvise a plan and secure the evidence",
  "I throw something to make noise across the hall",
  "I read the room then cut the lights then hide the file then page the guards",
  "I close the security door while I wave the decoy toward reception.",
  "I ask Luz to take the signed file to reception then wave an empty folder",
])("returns a free clarification without proposing half an order — %s", (input) => {
  expect(read(input)).toEqual({ clarification: expect.any(String) });
});

it("asks for a missing destination instead of steering to the nearer exit", () => {
  expect(read("I ask the witness to take the file to safety.")).toEqual({
    move: "handoff",
    clarification: expect.stringContaining("Reception"),
  });
});

it.each([
  "I turn the lights off, then pick up the real file and move to Reception.",
  "I dim the lights, grab the signed order, move to the staff exit.",
])("previews only the lights and accounts for both ordinary follow-ups — %s", (plan) => {
  expect(read(plan)).toEqual({
    move: "blackout",
    clarification: expect.stringMatching(/first step only.*Secure the evidence.*Move.*separately/),
  });
});

it("does not execute a subsequent move or make it a tactic", () => {
  expect(read("I tell Luz to take the file through reception and then I move to the desk")).toEqual({
    move: "handoff", exit: "reception", clarification: expect.stringContaining("Move separately"),
  });
});

it("keeps unfamiliar approaches available to the interpreter", () => {
  expect(read("I want to know whose eyes are on the paperwork.")).toBe("interpret");
});
