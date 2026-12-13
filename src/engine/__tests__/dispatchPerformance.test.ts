import { describe, expect, it } from "vitest";
import { dispatchIntent, proposeDispatchAlternative, reviewDispatch } from "../dispatchIntent";

const trainee =
  "I pretend to be a new hire and get the guards to walk me through the entire sign-out procedure.";
const alarm = "I point urgently past the guards at Reception and mouth the word fire.";

// Two published misses and twelve new, authored regression examples. These
// are not blind test data, and a fallback is never scored as an exact match.
describe("one performance, one decision", () => {
  it.each([
    trainee,
    "I pose as a visiting contractor and ask security to explain shift rotation.",
    "I pass myself off as an intern and have both guards talk me through check-in.",
    "I act like a lost temp and ask the crew how the time clock works.",
    "I introduce myself as a new driver and get the sentries to explain the loading rules.",
    "I ask the guards to teach me the closing routine.",
    "I ask both gangers for a rundown of local customs.",
    "I pretend I'm a temp and ask the guards where to sign in.",
    "I get the guards to tell me about their last shift.",
  ])("recognizes the conversation in %s", (input) => {
    expect(dispatchIntent(input, "Luz")).toEqual({ move: "talk" });
    expect(reviewDispatch([{ move: "talk" }], input)).toEqual({ move: "talk" });
  });

  it.each([
    [alarm, "reception"],
    ["I gesture toward the service exit and silently mouth danger.", "staff"],
    ["I whisper a warning and point to the front door.", "reception"],
    ["I frantically motion toward the lobby and mime an emergency.", "reception"],
    ["I point behind the sentries toward the back door, mouthing a warning.", "staff"],
  ])("preserves a direction without inventing a method in %s", (input, destination) => {
    const idea = dispatchIntent(input, "Luz");
    expect(idea).toMatchObject({ goal: "divert", destination });
    expect(idea).not.toHaveProperty("move");
    expect(idea).toEqual(proposeDispatchAlternative(input, "divert"));
  });

  it("reads a conversational pretext without a conjunction", () => {
    expect(
      dispatchIntent("I pose as a contractor, asking the guards how to check in.", "Luz"),
    ).toEqual({ move: "talk" });
  });

  it("keeps a real second decision, its direction and its order", () => {
    expect(
      dispatchIntent(trainee + " Then I pass the original to Luz via the staff door.", "Luz"),
    ).toEqual({
      move: "talk",
      later: [{ move: "handoff", exit: "staff" }],
    });
    expect(dispatchIntent(trainee + " Then I move to Reception.", "Luz")).toMatchObject({
      move: "talk",
      clarification: expect.stringContaining("Move"),
    });
  });

  it.each([
    "I ask the guards to walk me through the door.",
    "I pretend to be a temp and ask security to take me through the checkpoint.",
    "I have the guards walk me through the staff entrance.",
  ])("does not turn a request for an escort into a distraction — %s", (input) => {
    expect(dispatchIntent(input, "Luz")).not.toMatchObject({ move: "talk" });
    expect(reviewDispatch([{ move: "talk" }], input)).not.toHaveProperty("move");
  });

  it.each([
    "I ask the guards to explain the procedure and head for Reception.",
    "I ask a guard for directions and head for Reception.",
    "I pose as a temp and ask security to walk me through the office rules and head for Reception.",
  ])("keeps the Move separate from the conversation — %s", (input) => {
    expect(dispatchIntent(input, "Luz")).toEqual({
      move: "talk",
      clarification: expect.stringContaining("Move separately"),
    });
    expect(reviewDispatch([{ move: "talk" }], input)).not.toHaveProperty("move");
  });

  it("never accepts a model-selected substitute for a warning inside a longer plan", () => {
    const input = alarm + " Then I ask Luz to wait.";
    const signal = { move: "signal" } as const;
    expect(
      reviewDispatch([{ move: "intercom", exit: "reception" }, signal], input),
    ).not.toHaveProperty("move");
    expect(reviewDispatch([{ move: "noise" }, signal], input)).not.toHaveProperty("move");
    expect(reviewDispatch([null, signal], input)).toEqual({
      ...signal,
      clarification: expect.stringContaining("mouth the word fire"),
    });
  });

  it.each([
    "I pretend to be a visitor and ask Luz to explain the procedure to the guards.",
    "I ask the guards to walk me to Reception.",
    "I ask security to take me through the staff door.",
    "I ask the guards to explain the protocol if Luz is ready.",
    "I don't ask the sentries to explain their job.",
    "I ask the guards to let me through.",
    "I gesture at Reception and ask Luz to wait.",
    "I point to the lobby and mouth a warning unless Luz objects.",
    "I point to the lobby or the staff entrance and whisper a warning.",
  ])("does not substitute a conversation or a diversion for %s", (input) => {
    const idea = dispatchIntent(input, "Luz");
    expect(idea).not.toMatchObject({ move: "talk" });
    expect(idea).not.toMatchObject({ goal: "divert" });
  });

  it.each([
    "I pretend to be a temp then ask the guards to explain the rules.",
    "I read the room and ask the guards to explain the rules.",
    "I pose as a temp and take the file and ask the guards to explain the rules.",
    "I pose as a temp and ask the guards to explain the rules and move to Reception.",
    "I point toward the front door and shout a warning and take the file.",
    "I point at the staff exit while I whisper a warning.",
  ])("rejects a proposal that erases another instruction in %s", (input) => {
    expect(reviewDispatch([{ move: "talk" }], input)).not.toHaveProperty("move");
    expect(proposeDispatchAlternative(input, "divert")).not.toHaveProperty("goal");
  });
});
