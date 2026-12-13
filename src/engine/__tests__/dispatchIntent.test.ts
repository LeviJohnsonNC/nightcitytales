import { expect, it } from "vitest";
import { dispatchIntent } from "../dispatchIntent";

const read = (input: string) => dispatchIntent(input, "Luz Vela");

it.each([
  "I lean across the reception counter and loudly demand that both guards help me track down a missing delivery.",
  "I complain to security about my delayed parcel.",
  "I badger both guards about the wrong shipment.",
])(
  "offers conversation for a complaint without inventing a package or sending anyone away: %s",
  (input) => {
    expect(read(input)).toEqual({ move: "talk" });
  },
);

it("keeps the rest of a complaint plan, including an explicit exit and actor", () => {
  expect(
    read(
      "I question both guards about my lost package while Luz slips out the staff entrance with the signed original.",
    ),
  ).toMatchObject({ move: "talk", later: [{ move: "handoff", exit: "staff" }] });
  expect(read("I search for a missing delivery.")).not.toMatchObject({ move: "talk" });
});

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
  expect(read("I tell Luz to take the file through reception and then I move to the desk")).toEqual(
    {
      move: "handoff",
      exit: "reception",
      clarification: expect.stringContaining("Move separately"),
    },
  );
});

it("keeps unfamiliar approaches available to the interpreter", () => {
  expect(read("I want to know whose eyes are on the paperwork.")).toBe("interpret");
});

// Verbatim blind playtest. These are interpretations, never automatic actions.
it.each([
  ["Ask Luz to explain to the guards why we need the original.", { move: "verify" }],
  [
    "Show the guards the signature and tell them this is an authorized transfer.",
    { move: "verify" },
  ],
  [
    "Ask Luz to carry the file out herself while I stay here.",
    { move: "handoff", clarification: expect.stringContaining("Reception") },
  ],
  [
    "Use the desk intercom to call reception and ask them to confirm the transfer.",
    { clarification: expect.stringContaining("No clearance") },
  ],
  [
    "Offer the guards a copy for their records if they let me take the original.",
    { clarification: expect.stringContaining("copies") },
  ],
  [
    "Photograph every page and send the pictures to my contact.",
    { clarification: expect.stringContaining("photos") },
  ],
  [
    "Ask both guards to look at the security door while I slip the file into my jacket.",
    { clarification: expect.stringContaining("on the desk") },
  ],
  [
    "Switch off the office lights, grab the file and head for the staff entrance.",
    {
      move: "blackout",
      clarification: expect.stringContaining("Secure the evidence and Move separately"),
    },
  ],
  [
    "Tell Luz to keep the guards talking while I take the file through reception.",
    { clarification: expect.stringContaining("can’t stall") },
  ],
  [
    "Pick up the file and calmly walk toward the staff exit like I belong here.",
    { clarification: expect.stringContaining("Move separately") },
  ],
] as const)("handles a blind tester’s plan — %s", (input, expected) => {
  expect(read(input)).toEqual(expected);
});

it("never treats a page of the document as an intercom instruction", () => {
  expect(read("I inspect every page of the transfer document.")).toBe("interpret");
});

it.each([
  "I keep the guards busy asking for directions while Luz slips out the staff entrance with the signed original.",
  "Luz carries the file out back while I keep the guards talking.",
  "I ask for directions so the dispatcher can sneak out the rear door with the paperwork.",
])("turns a simultaneous plan into a real opening before the exchange — %s", (text) => {
  expect(read(text)).toEqual({ move: "talk", later: [{ move: "handoff", exit: "staff" }] });
});

it("keeps an unspecified exit open for the next decision", () => {
  expect(read("I want Luz to slip out with the original while I keep the guards talking.")).toEqual(
    { move: "talk", later: [{ move: "handoff" }] },
  );
});

it.each([
  ["I pretend to be an inspector", "inspect"],
  ["I knock the paperwork off the desk", "scatter"],
  ["I convince a guard they're being set up", "doubt"],
  ["Ask Luz to wait for my signal", "signal"],
  ["I ask the guards for directions", "talk"],
] as const)("recognizes the player's method — %s", (text, move) =>
  expect(read(text)).toEqual({ move }),
);

it("separates false reinforcements from a real call for Backup", () => {
  expect(read("I bluff that reinforcements are coming through Reception")).toEqual({
    move: "reinforcements",
    exit: "reception",
  });
  expect(read("Tell them my backup is on the way")).toMatchObject({
    move: "reinforcements",
    clarification: expect.stringContaining("Reception"),
  });
  expect(read("Call for Backup")).toBeNull();
});

it("can salvage a distraction without ever making a copy or assuming a conditional plan", () => {
  expect(read("Ask the guards for directions then photograph the file")).toEqual({
    move: "talk",
    clarification: expect.stringContaining("photograph the file"),
  });
  expect(read("Don't scatter the paperwork while Luz takes the file out back")).toEqual({
    clarification: expect.any(String),
  });
});

it("keeps the subject and the topic of conversation apart from the courier’s exit", () => {
  expect(
    read("I ask a guard for directions to reception while Luz takes the file out back"),
  ).toEqual({ move: "talk", later: [{ move: "handoff", exit: "staff" }] });
  expect(read("I tell Luz to keep the guards busy asking for directions")).toEqual({
    clarification: expect.stringContaining("can’t stall"),
  });
  expect(read("I won't ask for directions")).toEqual({ clarification: expect.any(String) });
});
