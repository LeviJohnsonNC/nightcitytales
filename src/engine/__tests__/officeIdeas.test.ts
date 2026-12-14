import { describe, expect, it } from "vitest";
import { dispatchIntent, type DispatchIdea } from "../dispatchIntent";
import { askAboutGoal, answerOfficeQuestion } from "../officeIdeas";
import { protectionIntent } from "../protectionIntent";
import { playtestProfile, playtestRoles } from "../playtestProfiles";
import { validateSkillEntries } from "../skillAllocation";

const witness = "Luz Varela";
const office = (text: string): DispatchIdea => {
  const idea = dispatchIntent(text, witness);
  if (!idea || idea === "interpret") throw new Error("No local review for " + text);
  return idea;
};
const roster = {
  courier: "d",
  people: [{ id: "d", name: witness }],
  opponents: [
    { id: "a", name: "Ganger 1" },
    { id: "b", name: "Ganger 2" },
  ],
};
const call =
  "I put my Agent to my ear and start reading out descriptions of the two guys to an imaginary dispatcher, like I’m giving a live witness statement.";
const pass =
  "I quietly ask Luz to feed the signed original under the desk into my open bag while she keeps typing like nothing’s happened.";
const chair =
  "I drag one of those waiting-room chairs into the doorway between Reception and the hall so I can hear it scrape if somebody comes through behind us.";

describe("Published #488 misses", () => {
  it.each([call, pass, chair])("leaves the office idea on the right planner: %s", (input) => {
    expect(protectionIntent(input, roster)).toBeUndefined();
  });
  it("a performance, not a real radio order or a promise of reinforcements", () => {
    expect(office(call)).toMatchObject({ move: "report" });
    expect(office(call).guard).toBeUndefined();
  });
  it("the player becomes the carrier without issuing an exit order", () => {
    expect(office(pass)).toMatchObject({ move: "pocket" });
    expect(office(pass).exit).toBeUndefined();
  });
  it("explains the material and location change before offering a choice", () => {
    const idea = office(chair);
    expect(idea.move).toBeUndefined();
    expect(idea.clarification).toMatch(/Reception.*Staff/);
    expect(idea.advice?.choices).toEqual([{ move: "chime" }, { move: "intercom" }]);
    expect(answerOfficeQuestion(idea.advice!, "Use that door chime")).toEqual({ move: "chime" });
    expect(answerOfficeQuestion(idea.advice!, "Page them to Reception")).toEqual({
      move: "intercom",
      exit: "reception",
    });
  });
});

// Authored permutation deck. Deliberately separate from the hosted examples
// and from any independent evaluation. No model request or game mutation.
describe("method, audience, receiver and limits", () => {
  it.each([
    ["I mime a live phone interview to occupy Ganger 2.", "report", "Ganger 2"],
    ["Stage a call so both guards keep looking at me.", "report", undefined],
    ["I describe the guards over a pretend headset.", "report", undefined],
    ["I act like I am on the line with dispatch to distract Guard 1.", "report", "Ganger 1"],
    ["I feign calling the hotline and identify everyone.", "report", undefined],
    ["I ask the clerk to slip the paperwork to me under the counter.", "pocket", undefined],
    ["Luz, secretly slide me the papers.", "pocket", undefined],
    ["I ask the dispatcher to quietly tuck the order in my satchel.", "pocket", undefined],
    ["The courier can palm me the envelope out of sight.", "pocket", undefined],
    ["I discreetly receive the signed document from Luz.", "pocket", undefined],
    ["Activate the chime on the service door.", "chime", undefined],
    ["I set the threshold chime as an early warning.", "chime", undefined],
  ] as const)("reviews %s", (text, move, guard) => {
    const idea = office(text);
    expect(idea.move).toEqual(move);
    expect(idea.guard).toEqual(guard);
    expect(idea.later).toBeUndefined();
  });
  it.each([
    ["Put a bell over the hallway door so we hear them.", "warning"],
    ["Can I set up an alarm at the front entrance?", "warning"],
    ["Leave a tripwire at the threshold as a warning.", "warning"],
    ["Slip the papers into my briefcase secretly.", "carrier"],
    ["Ask the clerk to palm the fake file to me.", "carrier"],
    ["I stage a phone call.", "audience"],
    ["I pretend to call so Ganger 1 and Ganger 2 listen.", "audience"],
    ["The dispatcher should slip the envelope to me while I attack.", "compound"],
  ])("asks before choosing: %s", (text, subject) => {
    const read = office(text);
    expect(read.move).toBeUndefined();
    expect(read.advice?.subject).toBe(subject === "compound" ? undefined : subject);
    expect(read.clarification).toBeTruthy();
  });
  it.each([
    "Don't stage a call to distract Ganger 1",
    "Only if they move, I pretend to report Ganger 1 over my radio",
    "Luz should fake a call to distract the guards",
    "I ask the dispatcher to act out a phone call to distract everyone",
    "I fake a phone call to distract Ganger 2 and then grab him",
    "Do not have Luz slip the original to me under the counter",
    "I quietly pass the file to Luz from my pocket",
    "I won't arm the door chime",
  ])("never selects a negated, compound or delegated step: %s", (text) => {
    expect(office(text).move).toBeUndefined();
  });
  it("pins only a requested follow-up with the same carrier and exit", () => {
    expect(
      office(
        "I mime a call to distract Ganger 1. Then I have Luz ferry the signed order out the service door.",
      ),
    ).toEqual({ move: "report", guard: "Ganger 1", later: [{ move: "handoff", exit: "staff" }] });
    expect(
      office(
        "I ask Luz to palm me the order. Then I have Luz ferry the signed order out the service door.",
      ).move,
    ).toBeUndefined();
  });
  it("never puts an early warning at Reception, even on the second reply", () => {
    const idea = office("Can I set up an alarm at the front entrance?");
    expect(idea.clarification).toMatch(/Reception.*Staff/);
    const q = idea.advice!;
    for (const reply of ["Reception", "I want the front door chime", "the alarm at the lobby"]) {
      const result = answerOfficeQuestion(q, reply);
      expect(result.move).toBeUndefined();
      expect(result.advice).toEqual(q);
      expect(result.clarification).toContain("Reception has no chime");
    }
    expect(answerOfficeQuestion(q, "Use Staff")).toEqual({ move: "chime" });
    expect(answerOfficeQuestion(q, "Page them to the service door")).toEqual({
      move: "intercom",
      exit: "staff",
    });
    expect(
      office("I use the PA to call everyone to the staff door about a faulty alarm."),
    ).toMatchObject({ move: "intercom", exit: "staff" });
  });
  it("keeps the named guard when a player chooses a different method", () => {
    const q = askAboutGoal("I want Ganger 1 occupied with my puzzle").advice!;
    expect(answerOfficeQuestion(q, "Keep them talking with questions")).toEqual({
      move: "talk",
      guard: "Ganger 1",
    });
    expect(answerOfficeQuestion(q, "I'll perform")).toEqual({ move: "report", guard: "Ganger 1" });
    expect(answerOfficeQuestion(q, "Everyone").move).toBeUndefined();
    expect(answerOfficeQuestion(q, "Not Ganger 1").move).toBeUndefined();
  });
  it("asks for a receiver and distinguishes a carrier from a destination", () => {
    const q = askAboutGoal("Can we just duplicate the file?").advice!;
    expect(answerOfficeQuestion(q, "Luz, via Staff")).toEqual({ move: "handoff", exit: "staff" });
    expect(answerOfficeQuestion(q, "I carry it")).toEqual({ move: "pocket" });
    expect(answerOfficeQuestion(q, "Staff").move).toBeUndefined();
    expect(answerOfficeQuestion(q, "Have Luz slip it to me")).toEqual({ move: "pocket" });
  });
});

it.each(playtestRoles)(
  "the %s launcher uses a legal skill budget with no change to the check",
  (role) => {
    const { method, skills, scene, challenge } = playtestProfile(role);
    expect(validateSkillEntries({ method, roleId: role, entries: skills }).valid).toBe(true);
    if (role === "fixer") expect([scene, challenge]).toEqual([14, 14]);
  },
);
