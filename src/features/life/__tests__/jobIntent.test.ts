import { describe, expect, it } from "vitest";
import { STORIES } from "@/engine/stories";
import { PLOTS, truthIn, taleId, taleStory } from "@/engine/tales";
import {
  meetingDecision,
  simpleAgreement,
  holdingOffOnTravel,
  acceptsWork,
  declinesWork,
  leavesWork,
  transfersCargo,
  choosesEnding,
  unrelatedObject,
  facesProblem,
} from "../jobIntent";

describe("optional exchanges", () => {
  const ways: Record<string, [string, string]> = {
    nights: ["I forward the night shift roster to payroll.", "I redact the borrowed names."],
    parcel: [
      "I swap the shortcut for the dispatch lead.",
      "I rip the shortcut from the route sheet.",
    ],
    tenants: ["I hand the reporter the rent book.", "I lock the rent book away in the cash box."],
    chrome: [
      "I forward the pain recording to warranty.",
      "I remove the voice from the pain recording.",
    ],
    gig: ["I send the soundcheck to the bootlegger.", "I delete the bad take from the soundcheck."],
    pit: ["I give the odds clerk the weigh-in card.", "I tear up the weigh-in card."],
    tape: ["I hand the blackmail sample to the dealer.", "I blur the faces in the sample."],
    sickness: ["I send the guest list to the insurer.", "I remove the names from the guest list."],
    witness: ["I give the witness photo to the stringer.", "I delete the witness’s photo."],
    iron: ["I send the salvage crew the lock plan.", "I obscure the locks on the plan."],
    coffin: [
      "I send the mourners’ addresses to the undertaker.",
      "I seal the addresses in the guest book.",
    ],
    party: ["I send the seating chart to the society columnist.", "I tear up the seating chart."],
  };
  it.each(Object.entries(ways))(
    "accepts an explicit rewrite on %s only for its own side",
    (plot, answers) => {
      const story = taleStory(taleId({ plot, tier: 1, seed: 825, edition: 2 }))!;
      const actions = story.steps.filter((s) => s.offer);
      expect(actions).toHaveLength(2);
      for (const [i, s] of actions.entries()) {
        const plain = answers[i]!;
        expect(meetingDecision(plain, s.what), plain).toBe(true);
        expect(meetingDecision(`I ${s.what}.`, s.what)).toBe(true);
        for (const no of [
          answers[1 - i]!,
          `Should ${plain.slice(0, -1)}?`,
          `I won't ${plain.slice(2)}`,
          `She said “${plain}”`,
          `${plain} Only if they pay.`,
          `Maybe ${plain}`,
          `I plan to ${s.what}.`,
          `I might ${s.what}.`,
          `I ${s.what}, then change my mind.`,
          `What if I ${s.what}?`,
          "Go ahead.",
          "I send an empty file to insurance.",
          "I’m thinking about the offer.",
        ])
          expect(meetingDecision(no, s.what), no).toBe(false);
      }
    },
  );
});

describe("a story instruction belongs to its own scene", () => {
  it("can be acted on verbatim, without allowing an adjacent ending or an ordinary errand", () => {
    const generated = PLOTS.flatMap(({ id: plot, truths }) => {
      const left = new Set(truths);
      const stories = [];
      for (let i = 1; left.size && i < 300; i++) {
        const id = taleId({ plot, seed: Math.imul(i, 2654435761) >>> 0, tier: 2, edition: 2 });
        const truth = truthIn(id);
        if (truth && left.delete(truth)) stories.push(taleStory(id)!);
      }
      expect(left.size, plot).toBe(0);
      return stories;
    });
    for (const story of [...STORIES, ...generated]) {
      const names = story.people.map((p) => p.name);
      const endings = story.steps.filter((s) => s.final && !s.offer);
      for (const step of story.steps) {
        const line = "I " + step.what + ".";
        if (step.roll) expect(unrelatedObject(line, step.what), line).toBe(false);
        if (!step.final || step.offer) continue;
        for (const other of endings) {
          const who = story.people.find((p) => p.id === other.with)?.name;
          const picked = (words: string) =>
            choosesEnding(words, other.what, names, who, story.steps);
          expect(picked(line), line + " → " + other.id).toBe(other === step);
          if (other === step) {
            for (const hold of [
              "I won't " + step.what + ".",
              "She said “" + line + "”",
              "I might " + step.what + ".",
              "What if I " + step.what + "?",
              "I plan to " + step.what + ".",
              line + " Only if they pay.",
            ])
              expect(picked(hold), hold).toBe(false);
          }
        }
      }
    }
  });

  it("keeps directions, unrelated purchases and hypothetical questions separate", () => {
    const door = "get Magnus Haggard to open the bathroom door";
    const family = "buy a record from Birgit, and talk about family";
    for (const [step, yes, no] of [
      [
        door,
        "I ask Haggard to open the bathroom door.",
        [
          "Where is the bathroom?",
          "I open the bathroom door.",
          "Can I get Magnus Haggard to open the bathroom door?",
        ],
      ],
      [
        family,
        "I buy a record from Birgit and ask about her family.",
        [
          "I buy a record from Birgit.",
          "I buy a record from Stefan and talk about family.",
          "Maybe I buy a record from Birgit, and talk about family.",
        ],
      ],
    ] as const) {
      expect(unrelatedObject(yes)).toBe(true);
      expect(unrelatedObject(yes, step)).toBe(false);
      for (const words of no) expect(unrelatedObject(words, step), words).toBe(true);
    }
  });
});

describe("the player makes the decision", () => {
  it.each([
    "Yes, and I head over",
    "I’m in. On my way",
    "Yes, I go there now!",
    "I accept and head there",
    "Yes, let’s go.",
    "Yes, take me there.",
    "I’ll take the gig. Let’s head over.",
    "I take this job and go there now.",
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
  it("asks about a trip without going, or takes the ride before asking", () => {
    expect(holdingOffOnTravel("I ask where I hand it over.")).toBe("stay");
    expect(holdingOffOnTravel("I ask how I get to the Afterlife.")).toBe("route");
    expect(holdingOffOnTravel("I take the cab and ask what they know.")).toBeUndefined();
  });
  const cargo = { after: "a case of film", the: "the case", broker: "Dana Li" };
  it.each([
    "Do I decline",
    "Don't tell her I pass.",
    "Don't assume I'm out.",
    "I haven’t told you I’m in.",
    "I ask what I do after I accept.",
    "I ask when I pass.",
    "Tell me why I’m out.",
    "No way I pass.",
    "I pass or I take the job.",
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
    "I ask the guard to find someone else.",
    "I ask the guard to turn down the job.",
    "I don't want to turn down the offer.",
    "She tells me to turn down the offer.",
    "He wants me to turn down the job.",
    "I think I'll take the job.",
    "I'm out of ammunition",
    "I’m in danger",
    "I take this photo",
    "I pass him the paperwork",
    "I decline to comment",
    "I hire somebody else to drive",
    "I hire somebody else.",
    "I ask someone else.",
    "Yes, let's go home.",
    "Yeah, let's head over to the bar instead.",
    "I accept a drink",
    "I'm in for a drink",
    "He wants to take the job.",
    "I need to decide whether to take the job.",
    "I might get my partner to take the job.",
    "I ask Dana to take the job.",
    "I want to know who can take the job.",
  ])("keeps an open offer for %s", (words) => {
    expect(acceptsWork(words)).toBe(false);
    expect(declinesWork(words)).toBe(false);
  });
  it.each([
    "Yes",
    "Tell him yes.",
    "I accept. Where do I go?",
    "I accept and ask where I need to go.",
    "I accept. I ask where I hand it over.",
    "I’m in, and I head there",
    "I'll take the job. Who else knows?",
    "Count me in",
    "Take the job.",
    "I'll take the job for 500eb.",
    "I'll take it and catch a cab.",
  ])("honors %s", (words) => {
    expect(acceptsWork(words)).toBe(true);
  });
  it.each([
    "No, thanks.",
    "I’ll pass",
    "Tell her I’m out.",
    "No, I can't take it.",
    "Thanks, I'll pass.",
    "I tell my fixer I refuse the job.",
    "Find someone else.",
    "Not for that money. Find somebody else.",
    "I turn down the offer.",
  ])("recognizes %s", (words) => {
    expect(declinesWork(words)).toBe(true);
  });
  it.each([
    "I ask her why I quit.",
    "I ask what changes when I quit.",
    "I haven't decided whether I quit.",
    "Let me know why I quit.",
    "I won't quit.",
    "Why should I give up?",
    "I drop the gun",
    "I quit smoking.",
    "I give up my seat.",
    "I walk away from the counter.",
    "I walk away.",
    "I back out. I'll try the rear door.",
    "I give up. There's another way in.",
    "I step away and wait.",
    "I'm out of luck.",
    "I keep it hidden.",
    "I back out of the garage.",
    "What if I walk away?",
    "I keep my hand on it.",
  ])("keeps the agreement for %s", (words) => {
    expect(leavesWork(words)).toBe(false);
  });
  it.each(["I quit.", "I'm out.", "I walk away from the job.", "I drop the contract."])(
    "honors an explicit withdrawal %s",
    (s) => expect(leavesWork(s)).toBe(true),
  );
  it.each([
    ["sold", "I ask how I sell it."],
    ["handed_over", "I ask where I hand it over."],
    ["handed_over", "I want to know where I deliver the case to Dana."],
    ["handed_over", "I accept. I ask where I hand it over."],
    ["taken", "I check when I can pick it up."],
    ["gone", "I ask how I destroy the film."],
    ["sold", "I sell my rifle to pay for it"],
    ["sold", "I ask him to sell it"],
    ["sold", "She asks me to take it and sell it."],
    ["sold", "I sell it back to Dana."],
    ["sold", "I sell it to my fixer."],
    ["handed_over", "I hand it to her for a moment."],
    ["handed_over", "I give Dana the case as collateral."],
    ["handed_over", "I give the case to Dana and take it back."],
    ["gone", "I give the case to Dana then take it back."],
    ["gone", "I throw my coat over it"],
    ["gone", "I break it open"],
    ["gone", "I give it to Dana"],
    ["gone", "I destroy the label on it"],
    ["handed_over", "I pass it to a stranger for Dana"],
    ["handed_over", "I hand it to Dana for a minute"],
    ["handed_over", "I hand a stranger the case"],
    ["handed_over", "I hand a drink to Dana and put the film away"],
    ["taken", "I put it on the floor."],
    ["taken", "I take a picture of it."],
  ] as const)("rejects an inconsistent %s tag on %s", (action, s) =>
    expect(transfersCargo(cargo, action, s)).toBe(false),
  );
  it.each([
    ["handed_over", "I hand it to Dana and ask what she saw."],
    ["handed_over", "I pass Dana Li the film."],
    ["handed_over", "I hand over the case to my fixer."],
    ["handed_over", "Here you go."],
    ["taken", "I tuck it into my coat."],
    ["taken", "I pick the case up."],
    ["taken", "I pocket the film."],
    ["gone", "I throw it away."],
    ["gone", "I give it back to its owner."],
    ["sold", "I’ll sell the case for 500eb."],
  ] as const)("recognizes a direct %s instruction %s", (action, s) =>
    expect(transfersCargo(cargo, action, s)).toBe(true),
  );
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
      "I ask when I give Ali the tapes.",
      "I look at the tapes",
      "I won't give Ali the tapes",
      "Should I give Ali the tapes?",
      "I give Jim the tapes",
      "I give Jim the tapes and call Ali.",
      "I give Ali a drink and Jim the tapes.",
      "I give the tapes to Jim for Ali.",
      "I give Ali a call.",
      "I give Ali a drink.",
      "I hand Ali the tapes for a moment.",
      "I give Ali the tapes as a loan.",
      "I say hello to Ali",
      "I go ahead.",
    ])
      expect(choose(s), s).toBe(false);
    expect(choose("I hand Ali the tapes.")).toBe(true);
    const tell = (s: string) =>
      choosesEnding(
        s,
        "tell Ali that the fight is over, and that he isn't by himself",
        ["Ali"],
        "Ali",
      );
    expect(tell("I tell Ali that the fight is over, and that he isn't by himself.")).toBe(true);
    expect(tell("I tell Ali it isn't over.")).toBe(false);
  });
});

describe("a complication stays alive until someone deals with it", () => {
  it.each([
    ["I politely decline dinner", "buyer", false],
    ["I refuse to turn down the buyer", "buyer", false],
    ["I decline the offer", "buyer", true],
    ["I refuse the buyer’s offer", "buyer", true],
    ["I check how I disable the tracker", "tag", false],
    ["I disable the tracker", "tag", true],
    ["I disable my phone", "tag", false],
    ["What if I disable the tracker?", "tag", false],
    ["I go back home", "owner", false],
    ["I convince her to lose my number", "owner", true],
  ] as const)("%s", (words, kind, result) => expect(facesProblem(words, kind)).toBe(result));
});
