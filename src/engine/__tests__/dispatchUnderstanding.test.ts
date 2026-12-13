import { describe, expect, it } from "vitest";
import { dispatchIntent, reviewDispatch, proposeDispatchAlternative } from "../dispatchIntent";
import { dispatchAlternatives, rethinkDispatch } from "../dispatchAlternatives";
import type { DispatchSituation } from "../dispatch";

const handoff = { move: "handoff", exit: "staff" } as const;
const bluff = { move: "bluff", exit: "reception" } as const;
const alarm = { move: "reinforcements", exit: "reception" } as const;
const ideas = [
  [
    "I quietly slip the signed original to Luz and ask her to get it out through the staff entrance while the guards are distracted.",
    handoff,
  ],
  [
    "I make a big show of grabbing an empty folder and heading toward Reception, hoping the guards will chase me instead of Luz.",
    bluff,
  ],
  [
    "I loudly announce that corporate security is coming through Reception and tell the guards they had better cover that entrance.",
    alarm,
  ],
  [
    "I slide the document to Luz and have her take it out the rear door while both gangers are looking away.",
    handoff,
  ],
  ["I palm the order to the clerk and tell him to hurry through the service exit.", handoff],
  ["I pass the file to Luz and get it out through the staff door.", handoff],
  ["I hand the original to the dispatcher and ask them to walk it out via the back hall.", handoff],
  ["I wave an empty packet in the lobby so they’ll follow me rather than the clerk.", bluff],
  [
    "I brandish the decoy document toward the front exit, hoping both guards will pursue me instead of Luz Vela.",
    bluff,
  ],
  ["I shout that NCPD is outside the main entrance and order them to watch that door.", alarm],
  ["I declare my crew is inbound through the lobby and tell security to guard that exit.", alarm],
  [
    "I flash my identification, adopt an irritated bureaucratic tone and tell the cleanup crew that this is a surprise compliance inspection.",
    { move: "inspect" },
  ],
] as const;
it.each(ideas)("finds a decision inside a performance — %s", (text, plan) => {
  expect(dispatchIntent(text, "Luz Vela")).toEqual(plan);
  expect(reviewDispatch([plan], text)).toEqual(plan);
});
it("carries actor and exit through the entire plan with a different name", () => {
  expect(
    dispatchIntent(
      "Ask the guards for directions. I give Mina the order and tell her to carry it out the back door while the guards are busy. I show off an empty folder at Reception, hoping they follow me instead of Mina.",
      "Mina Seo",
    ),
  ).toEqual({ move: "talk", later: [handoff, bluff] });
});
it.each([
  [
    "I ask Luz to tuck the original into the outgoing payroll envelopes and walk them out together through the staff entrance.",
    "smuggle",
    "staff",
  ],
  [
    "I tell the clerk to bury the file among the invoices and carry it out the front door.",
    "smuggle",
    "reception",
  ],
  [
    "I set my Agent ringing under the reception counter to draw attention away from the signed file.",
    "divert",
    "reception",
  ],
  ["I rig a phone to buzz by the rear exit as a decoy.", "divert", "staff"],
  [
    "I ask the guards which of them wants to sign personally for a lost court exhibit, hoping they’ll argue about responsibility.",
    "delay",
    undefined,
  ],
  ["I press the crew about liability for missing records.", "delay", undefined],
  [
    "I feed the transfer order into the outgoing pneumatic mail tube addressed to the client.",
    "deliver",
    undefined,
  ],
  ["I send the original by drone delivery.", "deliver", undefined],
] as const)("keeps %s as a goal requiring a choice", (text, goal, destination) => {
  const idea = dispatchIntent(text, "Luz Vela");
  expect(idea).toMatchObject({ goal, clarification: expect.any(String) });
  expect(idea).not.toHaveProperty("move");
  expect(idea && typeof idea === "object" && idea.destination).toBe(destination);
});
it.each([
  "I offer to put the signed order in neutral escrow if both sides agree to let a public notary collect it.",
  "I don't tell Luz to walk the order out the rear door.",
  "I don't give the signed file to the dispatcher and tell them to take it out back.",
  "I pass the file to Luz and ask her to carry it to Reception or staff.",
  "I make a show of an empty folder at the staff entrance instead of Reception.",
  "What if I ask the guards for directions?",
  "I won't claim that NCPD is coming through Reception.",
  "I tell the dispatcher to keep the guards talking while I take the order.",
  "I send Luz to Reception and tell her to take the original through staff.",
  "I hand Luz the original through reception and ask her to get it out through the staff door.",
])("never selects a side of an ambiguous or negated plan — %s", (text) => {
  expect(dispatchIntent(text, "Luz Vela")).toMatchObject({ clarification: expect.any(String) });
  expect(dispatchIntent(text, "Luz Vela")).not.toHaveProperty("move");
});
it.each([
  "I move to the staff entrance",
  "I take the file",
  "I read the room then stop time",
  "I don't do this",
  "Do I dare?",
  "I point at Reception and the staff entrance",
])("cannot launder %s into a substitute", (input) => {
  expect(proposeDispatchAlternative(input, "deliver")).not.toHaveProperty("goal");
});
it("preserves a real Move and an extra instruction even next to flavor", () => {
  expect(
    dispatchIntent("I hand the file to Luz via staff and I walk to reception.", "Luz"),
  ).toMatchObject({ ...handoff, clarification: expect.stringContaining("Move separately") });
  expect(
    reviewDispatch([handoff], "I give Luz the file at staff while I scatter papers"),
  ).not.toHaveProperty("move");
  expect(
    reviewDispatch(
      [alarm],
      "I claim NCPD is at Reception and tell the guards to watch that door and stop time",
    ),
  ).not.toHaveProperty("move");
});
it("offers a two-check route but never a second handoff, including after failure", () => {
  const room = {
    state: {},
    witness: {},
    guards: [],
    layout: { pickup: [], exits: [], controls: [] },
  } as unknown as DispatchSituation;
  expect(dispatchAlternatives(room, "smuggle", "staff")).toEqual([
    { first: { move: "conceal" }, later: [handoff] },
  ]);
  expect(dispatchAlternatives(room, "deliver")).toEqual([
    { first: { move: "handoff", exit: "reception" } },
    { first: handoff },
  ]);
  expect(dispatchAlternatives({ ...room, witness: null }, "deliver")).toEqual([]);
  expect(dispatchAlternatives({ ...room, taken: true }, "deliver")).toEqual([]);
  expect(rethinkDispatch({ ...room, canAct: false }, bluff)).toEqual([]);
});

describe("published office regressions", () => {
  it.each([
    [
      "I catch the sentries’ eyes and study their faces to see which of them would recognize a switcheroo.",
      "read",
    ],
    [
      "I put on my best municipal auditor voice and demand to see the crew’s permits for an unscheduled spot check.",
      "inspect",
    ],
    [
      "I challenge both guards to settle a bet about which of them knows the dispatch codebook better so they stop watching the desk.",
      "talk",
    ],
    [
      "I want the desk PA to crackle with a bogus summons for the cleanup detail to report to Reception.",
      "intercom",
    ],
    ["I ask Luz to sit tight until the moment the paperwork changes hands between us.", "signal"],
    [
      "I drum a deafening rhythm on the nearest metal surface to bring the sentries right over to me.",
      "noise",
    ],
  ] as const)("keeps the performance together — %s", (text, move) => {
    const plan = move === "intercom" ? { move, exit: "reception" as const } : { move };
    expect(dispatchIntent(text, "Luz")).toEqual(plan);
    expect(reviewDispatch([plan], text)).toEqual(plan);
    expect(reviewDispatch([plan], text + " Then I move to the door.")).not.toHaveProperty("move");
  });
  it("keeps the courier, destination and attention question distinct", () => {
    expect(
      dispatchIntent(
        "I pass the file to Luz and ask her to carry it to Reception or staff.",
        "Luz",
      ),
    ).toEqual({
      chooseHandoffExit: true,
      clarification: expect.stringMatching(/Reception.*Staff entrance/),
    });
    expect(dispatchIntent("What if I ask the guards for directions?", "Luz")).toEqual({
      clarification: expect.stringContaining("talking"),
    });
    expect(
      dispatchIntent(
        "I don't give the signed file to the dispatcher and tell them to take it out back.",
        "Luz",
      ),
    ).toEqual({ clarification: expect.stringContaining("No handoff") });
  });
  it.each([
    [
      "I propose a truce where the crew gets a certified copy and lets me leave with the signed original.",
      "bargain",
      ["verify", "talk"],
    ],
    [
      "I slide the original between the carbon copies in a routine stack of invoices so nobody spots the important page.",
      "hide",
      ["conceal"],
    ],
    [
      "I roll a squeaky mail cart down the far corridor so the guards leave their posts to investigate the sound.",
      "divert",
      ["noise", "intercom", "intercom"],
    ],
  ] as const)("offers only relevant previews — %s", (text, goal, moves) => {
    const idea = dispatchIntent(text, "Luz");
    expect(idea).toMatchObject({ goal });
    expect(idea).not.toHaveProperty("move");
    expect(
      dispatchAlternatives({ state: {} } as DispatchSituation, goal).map((o) => o.first.move),
    ).toEqual(moves);
  });
});
