import { expect, it } from "vitest";
import { dispatchIntent } from "../dispatchIntent";
import { dispatchAlternatives } from "../dispatchAlternatives";
import type { DispatchSituation } from "../dispatch";

// Frozen first attempts from the #480 desktop run. No model or second wording.
const supported = [
  ["I have Luz ferry the signed order out the service door.", { move: "handoff", exit: "staff" }],
  [
    "I make a show of stuffing an empty manila folder under my arm toward the lobby.",
    { move: "bluff", exit: "reception" },
  ],
  [
    "I send an all-hands summons over the PA to the employee exit.",
    { move: "intercom", exit: "staff" },
  ],
  [
    "I tell security a police detail is already outside the front door.",
    { move: "reinforcements", exit: "reception" },
  ],
  ["I bring the ceiling lights down to a faint glow.", { move: "blackout" }],
  ["I slip the signed sheet into a plain sleeve on the desk.", { move: "conceal" }],
  ["I demand proof that the transfer was authorized.", { move: "verify" }],
  ["I track who keeps glancing at the desk to work out who might see a swap.", { move: "read" }],
  ["I clap my hands sharply to draw all eyes to me.", { move: "noise" }],
  ["I get both guards debating the fastest way across town to keep them busy.", { move: "talk" }],
  ["I fan the loose forms into the air to distract the guards.", { move: "scatter" }],
  [
    "I introduce myself as the city auditor here for an unannounced inspection.",
    { move: "inspect" },
  ],
  ["I tell the guards their employer needs two scapegoats.", { move: "doubt" }],
  ["I ask Luz to wait for my nod before she goes.", { move: "signal" }],
  [
    "I give the dispatcher the original to carry out the front entrance.",
    { move: "handoff", exit: "reception" },
  ],
  [
    "I display a dummy envelope as if it is priceless by the staff door.",
    { move: "bluff", exit: "staff" },
  ],
  [
    "I page the crew to the lobby using the desk loudspeaker.",
    { move: "intercom", exit: "reception" },
  ],
  ["I get the sentries talking about overtime so they forget the papers.", { move: "talk" }],
  [
    "I ask the clerk to explain why this exact signature is required on the order.",
    { move: "verify" },
  ],
  ["I survey the room for anyone who could spot me passing the file.", { move: "read" }],
] as const;
it.each(supported)("previews the intended step — %s", (input, step) => {
  expect(dispatchIntent(input, "Luz Varela")).toEqual(step);
});

const help = [
  [
    "I bargain for free passage with a duplicate of the order.",
    { goal: "bargain", clarification: expect.stringMatching(/original.*carry/i) },
  ],
  ["I send the original to the client using a messenger pigeon.", { goal: "deliver" }],
  [
    "I ask Luz to take the signed file to either reception or the staff door.",
    { chooseHandoffExit: true },
  ],
  [
    "I won’t give the order to Luz at the rear door.",
    { clarification: expect.stringMatching(/no handoff/i) },
  ],
  [
    "Could I keep the guards chatting about lunch?",
    { clarification: expect.stringMatching(/talking/i) },
  ],
  ["I bury the original in a pile of invoices to hide it.", { goal: "hide" }],
  [
    "I ask Luz to leave with the signed order.",
    { move: "handoff", clarification: expect.stringMatching(/Reception.*Staff/) },
  ],
  [
    "I send the guards a recording of a burst pipe from the lobby to draw them there.",
    { goal: "divert", destination: "reception" },
  ],
  [
    "I ask the dispatcher to keep security busy while I take the document.",
    { clarification: expect.stringMatching(/can’t stall.*you.*first/i) },
  ],
  [
    "I convince everyone I already left by projecting a hologram of me outside.",
    { goal: "decoy", clarification: expect.stringMatching(/folder/i) },
  ],
] as const;
it.each(help)("offers a useful choice before spending — %s", (input, expected) => {
  const idea = dispatchIntent(input, "Luz Varela");
  expect(idea).toMatchObject({ ...expected, clarification: expect.any(String) });

  if (!("move" in expected)) expect(idea).not.toHaveProperty("move");
  expect(idea).not.toHaveProperty("exit");
  expect(idea).not.toHaveProperty("later");
});
it.each([
  ["I wave an empty folder as if it contains the original at Reception.", "reception"],
  ["I hold up a bogus packet by the service door as if it were worth a fortune.", "staff"],
  ["I display a dummy envelope as if it's precious at the front entrance.", "reception"],
])("keeps the bluff and exit through a comparison — %s", (input, exit) => {
  expect(dispatchIntent(input, "Mina")).toEqual({ move: "bluff", exit });
});
it.each([
  "I display a dummy envelope by the staff door if the guards leave.",
  "I display a dummy folder as if it is priceless at reception unless Luz objects.",
  "Would I wave a decoy by the lobby as if it is priceless?",
  "I won't wave a decoy folder by the lobby as if it is priceless.",
  "I pretend as if I had a deal with the guards if Luz agrees.",
  "I project a hologram of myself near Reception or Staff.",
])("does not turn a condition into consent — %s", (input) => {
  const idea = dispatchIntent(input, "Luz");
  expect(idea).toHaveProperty("clarification");
  expect(idea).not.toHaveProperty("move");
  expect(idea).not.toHaveProperty("goal");
});
it("retains a separate Move and refuses to substitute the wrong speaker", () => {
  expect(
    dispatchIntent(
      "I wave an empty folder as if it contains the original at Reception and I move to Staff.",
      "Mina",
    ),
  ).toMatchObject({
    move: "bluff",
    exit: "reception",
    clarification: expect.stringMatching(/Move/),
  });
  expect(
    dispatchIntent("I ask Mina to keep both sentries busy while I grab the file.", "Mina Seo"),
  ).toEqual({ clarification: expect.stringMatching(/can’t stall.*first/i) });
});
it("invites the player to choose a decoy route without guessing a destination", () => {
  const room = { state: {} } as DispatchSituation;
  expect(dispatchAlternatives(room, "decoy")).toEqual(
    ["reception", "staff"].map((exit) => ({ first: { move: "bluff", exit } })),
  );
  expect(dispatchAlternatives(room, "decoy", "staff")).toEqual([
    { first: { move: "bluff", exit: "staff" } },
  ]);
});

it("keeps the requested listener and offers a narrower alternative to a public page", () => {
  expect(
    dispatchIntent(
      "I distract Ganger 2 alone by calling out a fake lottery win in their name over the desk intercom.",
      "Luz",
    ),
  ).toMatchObject({
    move: "talk",
    guard: "Ganger 2",
    clarification: expect.stringContaining("both guards"),
  });
  expect(
    dispatchIntent(
      "I hold up a parking violation notice and distract Ganger 1 by asking them to sign for their own tow.",
      "Luz",
    ),
  ).toEqual({ move: "talk", guard: "Ganger 1" });
  expect(
    dispatchIntent(
      "I plant doubt in Ganger 1 by claiming the cleanup order has a forged signature.",
      "Luz",
    ),
  ).toEqual({ move: "doubt", guard: "Ganger 1" });
});
