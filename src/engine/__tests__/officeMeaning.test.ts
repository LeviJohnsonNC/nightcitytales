import { expect, it } from "vitest";
import { contactIntent } from "../closeContact";
import { dispatchIntent } from "../dispatchIntent";
import { officeReading } from "../officeMeaning";
import { protectionIntent } from "../protectionIntent";

const witness = "Luz Varela";
const roster = {
  people: [{ id: "l", name: witness }],
  courier: "l",
  opponents: [
    { id: "one", name: "Ganger 1" },
    { id: "two", name: "Ganger 2" },
  ],
};
function route(input: string) {
  expect(contactIntent(input, roster.opponents)).toBeUndefined();
  return protectionIntent(input, roster) ?? dispatchIntent(input, witness);
}

// Published #490 observations, never used for the blind score.
const page =
  "Luz just had to double back. I ask her to send the guards a routine pickup notice for Reception while she slips through Staff.";
it("separates the announcement, its author and the escape route", () => {
  expect(officeReading(page, witness).reading).toMatchObject({
    aim: "misdirect",
    speaker: "dispatcher",
    beneficiary: "dispatcher",
    diversion: "reception",
    escape: "staff",
  });
  const result = route(page);
  expect(result).toMatchObject({
    clarification: expect.stringMatching(/Luz.*can’t.*Reception.*yourself.*Staff.*won’t move/),
    advice: { choices: [{ move: "intercom", exit: "reception" }] },
  });
  expect(result).not.toHaveProperty("move");
  expect(result).not.toHaveProperty("later");
});
it("preserves a past observer as backstory and only targets the person addressed", () => {
  const text =
    "Ganger 2 saw Luz take it, but his partner didn’t. I hold up my receipt and call out to Ganger 1 that I’ve got the original, so he follows me and leaves her a lane to Staff.";
  expect(route(text)).toMatchObject({
    goal: "attention",
    method: "persuasion",
    targetId: "one",
    personId: "l",
  });
  expect(officeReading(text, witness).reading).not.toHaveProperty("diversion");
});
it.each([
  [
    "I raise my voice so Ganger 1 hears me complain that Luz refused to show me a single page. I want him blaming me, not her.",
    "alibi",
  ],
  [
    "I pretend I’m making a live witness report on my Agent so Ganger 1 watches me instead of Luz.",
    "report",
  ],
])("separates a contrast from a veto: %s", (text, move) => {
  expect(route(text!)).toMatchObject({ move, guard: "Ganger 1" });
});
it("doesn't silently transfer a lie to the player", () => {
  const result = route("I ask Luz to lie to the guards on my behalf.");
  expect(result).toMatchObject({
    clarification: expect.stringMatching(/Luz.*can’t.*yourself/),
    advice: { choices: [{ move: "talk" }, { move: "report" }] },
  });
  expect(result).not.toHaveProperty("move");
});
it("understands terms without promising the protection of a deal", () => {
  const result = route(
    "Both men are watching the desk. I offer to stay here as their witness if they let Luz clock out without searching her bag.",
  );
  expect(result).toMatchObject({
    clarification: expect.stringMatching(/safe passage for Luz.*no binding deal/),
    advice: { choices: [{ move: "talk" }, { move: "alibi" }] },
  });
  expect(result).not.toHaveProperty("move");
});

it.each([
  "Do not give Luz an alibi. Blame me, not her.",
  "I don’t want to fake a call to Ganger 1 instead of Ganger 2.",
  "Never tell Ganger 1 that Luz is innocent.",
  "If she agrees, I give Luz an alibi with Ganger 1.",
  "I ask Luz to pretend to call Ganger 2.",
  "I want Ganger 1 and Ganger 2 to think Luz had nothing to do with it.",
  "I tell Ganger 1 about Luz's alibi and then grab Ganger 2.",
  "I ask Luz to lie to Ganger 1 then I move.",
  "I cancel my staged phone call.",
])("never assumes a decision or charges a turn · %s", (text) => {
  const idea = route(text);
  expect(idea).toBeTruthy();
  expect(idea).not.toHaveProperty("move");
  expect(idea).not.toHaveProperty("method");
  expect(idea).not.toHaveProperty("later");
});

it.each([
  ["1", "2"],
  ["2", "1"],
] as const)(
  "keeps only the intended listener, even when the other guard is named first",
  (a, b) => {
    const text =
      "Guard " + b + " knows everything. I tell Guard " + a + " that Luz was under duress.";
    expect(route(text)).toMatchObject({ move: "alibi", guard: "Ganger " + a });
    const apart = "I give Luz an alibi for Ganger " + a + ", not Ganger " + b + ".";
    expect(route(apart)).toMatchObject({ move: "alibi", guard: "Ganger " + a });
  },
);
it("adapts to a different dispatcher and reversed door assignments", () => {
  const result = dispatchIntent(
    "I ask Mina to broadcast a summons at the service exit as she heads to the lobby.",
    "Mina Seo",
  );
  expect(result).toMatchObject({
    advice: { choices: [{ move: "intercom", exit: "staff" }] },
    clarification: expect.stringMatching(/Mina.*Staff.*Reception/),
  });
});
it("doesn't misread a delay or veto as the name of a protected person", () => {
  for (const s of [
    "I stage a call to get Ganger 2 watching me, not now.",
    "I want Ganger 1 watching me instead of calling. I fake a report on my phone.",
  ])
    expect(route(s)).not.toHaveProperty("move");
});
it.each([
  "I bend their ears about my nightmare commute to hold their attention.",
  "I rattle my keys against the desk so everyone turns to look at me.",
])("lets a room-wide idea reach the office interpreter · %s", (text) => {
  expect(route(text)).toBe("interpret");
});
it.each([
  [
    "I page the guards to Reception while Luz slips through Staff.",
    { move: "intercom", exit: "reception" },
  ],
  [
    "I tell Ganger 1 the buyer left via Staff so he can chase them while Luz escapes through Reception.",
    { move: "lead", guard: "Ganger 1", exit: "staff" },
  ],
  [
    "Ganger 2 knows already. I give Ganger 1 an alibi for Luz.",
    { move: "alibi", guard: "Ganger 1" },
  ],
  ["I tell Ganger 2 that Luz is not involved.", { move: "alibi", guard: "Ganger 2" }],
] as const)("a single pitch can include a motive or a negative belief · %s", (input, plan) => {
  expect(route(input)).toEqual(plan);
});
it("doesn't treat the wrong person's innocence as an alibi for the dispatcher", () => {
  expect(
    route("I tell Ganger 2 that the other clerk is innocent and Luz took the file."),
  ).not.toMatchObject({ move: "alibi" });
});
