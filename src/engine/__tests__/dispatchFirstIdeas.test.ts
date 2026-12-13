import { expect, it } from "vitest";
import { dispatchIntent } from "../dispatchIntent";

// Author-written follow-up sample, kept apart from published regressions.
// Score local matches only. A classifier request earns no credit here.
const exact = [
  [
    "I ask Mina to sneak the document through the service entrance.",
    { move: "handoff", exit: "staff" },
  ],
  ["I show off a bogus envelope near the front door.", { move: "bluff", exit: "reception" }],
  [
    "I broadcast a fake evacuation notice over the speakers toward the lobby.",
    { move: "intercom", exit: "reception" },
  ],
  [
    "I shout that police are arriving at the employee exit.",
    { move: "reinforcements", exit: "staff" },
  ],
  ["I cut the overhead lighting.", { move: "blackout" }],
  ["I hide the evidence in a plain envelope.", { move: "conceal" }],
  ["I point out the stamp to dispute their authority.", { move: "verify" }],
  ["I meet both guards’ eyes and watch their reactions.", { move: "read" }],
  ["I whistle as loud as I can.", { move: "noise" }],
  ["I tie up security with endless questions.", { move: "talk" }],
  ["I swat the forms off the counter.", { move: "scatter" }],
  ["I adopt a county inspector persona and request their licenses.", { move: "inspect" }],
  ["I warn the lookout that he is the fall guy.", { move: "doubt" }],
  ["I tell the witness to stand by for my cue.", { move: "signal" }],
] as const;
it.each(exact)("matches a single decision with a new witness — %s", (input, plan) => {
  expect(dispatchIntent(input, "Mina Seo")).toEqual(plan);
});
it.each([
  ["I hide the document among outgoing correspondence.", "hide"],
  ["I ask Mina to blend the order into the invoices and take it via the lobby.", "smuggle"],
  ["I trade a certified copy for safe passage.", "bargain"],
  ["I plant a ringing handset by the employee exit as a decoy.", "divert"],
  ["I send the document through a mail chute.", "deliver"],
  ["I demand the guards accept responsibility for the exhibit.", "delay"],
])("offers a specific choice without authorizing a substitute — %s", (input, goal) => {
  const idea = dispatchIntent(input, "Mina Seo");
  expect(idea).toMatchObject({ goal, clarification: expect.any(String) });
  expect(idea).not.toHaveProperty("move");
});
it.each([
  ["I never hand Mina the paperwork via the lobby.", /No handoff/],
  ["Could I keep security busy with questions?", /talking/],
  ["I give Mina the file via the lobby or staff entrance.", /Reception.*Staff/],
  ["I ask the witness to deliver the original.", /Reception.*Staff/],
] as const)("asks one relevant question — %s", (input, expected) => {
  const idea = dispatchIntent(input, "Mina Seo");
  expect(idea).toMatchObject({ clarification: expect.stringMatching(expected) });
  expect(idea).not.toHaveProperty("exit");
  expect(idea).not.toHaveProperty("later");
});
