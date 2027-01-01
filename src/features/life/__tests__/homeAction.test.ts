import { describe, expect, it } from "vitest";
import { homeAction } from "../homeAction";

const yuri = { key: "yuri", name: "Yuri Pastrana", speaking: true };
const sal = { key: "sal", name: "Sal Ozturk", by: "door" };
const make = (input: string, narration = "You do.") => homeAction(input, narration, [sal, yuri]);

describe("what the apartment can show", () => {
  it.each([
    ["I make us both coffee and sit down with Yuri.", "coffee"],
    ["Brew two cups of coffee.", "coffee"],
    ["I go to the kitchen and make us two coffees.", "coffee"],
    ["I make coffee and I sit down next to Yuri.", "coffee"],
    ["I talk with Yuri about the job.", "talk"],
    ["I put the kettle on for both of us.", "coffee"],
    ["I make some coffee for him.", "coffee"],
    ["I pour Yuri Pastrana an espresso.", "coffee"],
    ["Let's share a meal.", "dinner"],
    ["Yuri and I eat noodles on the floor.", "dinner"],
    ["I cook dinner for us.", "dinner"],
    ["We sit down and watch a movie.", "watch"],
    ["Sit with Yuri on the couch.", "sit"],
    ["I dance with Yuri.", "dance"],
    ["I have a talk with Yuri.", "talk"],
  ])("%s", (words, activity) => expect(make(words)).toMatchObject({ activity, with: "yuri" }));
  it.each([
    ["I take a quick shower.", "shower"],
    ["Soak in the tub.", "soak"],
    ["Wash my hands.", "wash"],
    ["Read my book.", "read"],
    ["I water the plants.", "water"],
    ["Play guitar.", "play"],
    ["I practice piano.", "keys"],
    ["I hit the punching bag.", "punch"],
    ["I make coffee.", "coffee"],
    ["I brew coffee with milk and sugar.", "coffee"],
    ["I make coffee just for myself while Yuri watches.", "coffee"],
    ["Sit on the sofa.", "sit"],
    ["I play video games.", "game"],
  ])("keeps a solo action solo: %s", (words, activity) => {
    expect(make(words)?.activity).toBe(activity);
    expect(make(words)?.with).toBeUndefined();
  });
  it.each([
    "Don't make coffee.",
    "I tell Yuri I make coffee for a living.",
    "Would you make us coffee?",
    "I say “dance with me.”",
    "If we sit down, will they leave?",
    "I think about dinner.",
    "I take the coffee table outside.",
    "I grab my coffee money.",
    "Call Yuri for coffee.",
    "I make coffee for Sal.",
    "Sit with Sunny.",
    "I go to bed.",
    "I sit this one out.",
  ])("won't stage %s", (text) => expect(make(text)).toBeUndefined());
  it("leaves ambiguous, absent and refused company alone", () => {
    expect(homeAction("I brew coffee for Yuri.", "You pour it.", [])).toBeUndefined();
    expect(
      homeAction("I sit with Yuri.", "You do.", [yuri, { key: "another", name: "Yuri Bell" }]),
    ).toBeUndefined();
    expect(make("I make us coffee.", "You can't find any coffee.")).toBeUndefined();
    expect(make("I cook us dinner.", "Yuri declines.")).toBeUndefined();
    expect(make("I make coffee.", "You try, but the pot is empty.")).toBeUndefined();
    expect(make("I make coffee.", "There isn't any coffee.")).toBeUndefined();
    expect(make("I make us coffee.", "“No, thanks.” Yuri shrugs.")).toBeUndefined();
    expect(
      homeAction("We dance.", "They join you.", [yuri, { ...sal, by: "room" }]),
    ).toBeUndefined();
  });
});
