import { describe, expect, it } from "vitest";
import {
  simpleAgreement,
  acceptsWork,
  declinesWork,
  leavesWork,
  transfersCargo,
  choosesEnding,
  facesProblem,
} from "../jobIntent";

describe("the player makes the decision", () => {
  it.each([
    "Yes, and I head over",
    "I’m in. On my way",
    "Yes, I go there now!",
    "I accept and head there",
  ])("takes a single trip for %s", (words) => expect(simpleAgreement(words)).toBe("go"));
  it.each([
    "Yes, but I go home",
    "Yes, could we meet?",
    "I'm in the car",
    "Yes, and I head over to my apartment",
    "No",
    "I'll take a shift",
    "Yes if I have time",
  ])("leaves %s for the normal scene", (words) => expect(simpleAgreement(words)).toBeUndefined());
  it.each(["Yes", "I'm in.", "I take the job", "Yeah, I'm in"])(
    "stays at the phone for %s",
    (words) => expect(simpleAgreement(words)).toBe("stay"),
  );
  const cargo = { after: "a case of film", the: "the case", broker: "Dana Li" };
  it.each([
    "I don't accept",
    "If I take the job, how long do I have?",
    "I’m in the car",
    "Yes, I’m in the car.",
    "I'm not sure",
    "Is that a deal?",
    "He said 'sign me up'",
    "Okay, but double it.",
    "I take the bus",
    "Don't turn down the offer",
    "Did you say no?",
    "No more questions",
  ])("keeps an open offer for %s", (words) => {
    expect(acceptsWork(words)).toBe(false);
    expect(declinesWork(words)).toBe(false);
  });
  it.each([
    "Yes",
    "Tell him yes.",
    "I’m in, and I head there",
    "I'll take the job. Who else knows?",
    "Count me in",
  ])("honors %s", (words) => {
    expect(acceptsWork(words)).toBe(true);
  });
  it.each(["No, thanks.", "I’ll pass", "Find someone else."])("recognizes %s", (words) => {
    expect(declinesWork(words)).toBe(true);
  });
  it.each([
    "I won't quit.",
    "Why should I give up?",
    "I drop the gun",
    "I quit smoking.",
    "What if I walk away?",
    "I keep my hand on it.",
  ])("keeps the agreement for %s", (words) => {
    expect(leavesWork(words)).toBe(false);
  });
  it("separates a named recipient, ordinary gear and a prospective buyer", () => {
    expect(transfersCargo(cargo, "handed_over", "I hand it to Dana.")).toBe(true);
    expect(transfersCargo(cargo, "handed_over", "I give a stranger the case to carry")).toBe(false);
    expect(transfersCargo(cargo, "sold", "Ask what I should sell it for.")).toBe(false);
    expect(transfersCargo(cargo, "sold", "I'll sell my rifle.")).toBe(false);
    expect(transfersCargo(cargo, "sold", "I sell the film to the buyer.")).toBe(true);
    expect(transfersCargo(cargo, "gone", "I destroy the film.")).toBe(true);
  });
  it("doesn't pick an ending based on a shared word", () => {
    const choose = (s: string) => choosesEnding(s, "give Ali the tapes", ["Ali", "Jim"], "Ali");
    for (const s of [
      "I look at the tapes",
      "I won't give Ali the tapes",
      "Should I give Ali the tapes?",
      "I give Jim the tapes",
      "I say hello to Ali",
      "I go ahead.",
    ])
      expect(choose(s), s).toBe(false);
    expect(choose("I hand Ali the tapes.")).toBe(true);
  });
});

describe("a complication stays alive until someone deals with it", () => {
  it.each([
    ["I politely decline dinner", "buyer", false],
    ["I refuse to turn down the buyer", "buyer", false],
    ["I decline the offer", "buyer", true],
    ["I refuse the buyer’s offer", "buyer", true],
    ["I disable the tracker", "tag", true],
    ["I disable my phone", "tag", false],
    ["What if I disable the tracker?", "tag", false],
    ["I go back home", "owner", false],
    ["I convince her to lose my number", "owner", true],
  ] as const)("%s", (words, kind, result) => expect(facesProblem(words, kind)).toBe(result));
});
