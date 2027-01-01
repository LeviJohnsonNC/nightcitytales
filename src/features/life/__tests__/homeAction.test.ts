import { describe, expect, it } from "vitest";
import { householdAnswer, homeAction } from "../homeAction";

import { homeMomentEventData, readHomeMoment } from "@/engine/ledger";
import type { Routine } from "@/engine/homeRoom";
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
describe("answering the person who lives here", () => {
  const coffee: Routine = {
    ...yuri,
    kind: "coffee",
    invite: "coffee",
    regular: false,
    variant: 0,
    day: 2,
    from: 420,
  };
  const take = (text: string, narration = "Yuri passes you a mug.") =>
    householdAnswer(text, narration, yuri, [yuri], coffee);
  it.each([
    "I'll join him.",
    "I join Yuri on the couch.",
    "Join Yuri Pastrana.",
    "I'll join them for coffee.",
    "I take the mug.",
    "I take the mug from Yuri and sit down on the couch.",
    "Yeah, pour me a cup.",
    "Yuri, I'd love a mug.",
    "I’ll have one, please.",
    "Sure, Yuri.",
    "Yuri, I'll join you on the sofa.",
    "Sure, I'd love some, Yuri.",
    "Yes please, Yuri Pastrana.",
    "I sit down beside him.",
    "Yes please!",
    "I accept the invitation.",
    "“Count me in.”",
  ])("lets the person with the pot serve on %s", (text) => {
    expect(take(text)).toMatchObject({ activity: "coffee", hosted: true });
  });
  it.each([
    "I join Sal.",
    "I take the mug from Sal.",
    "I take the mug from a stranger.",
    "Yeah, I'll have one if the job pays.",
    "Yuri says yes.",
    "Sure, Sal.",
    "No, I won't.",
    "I join him for a movie.",
    "I join his gang.",
    "Can I join him?",
    "Tell him I'll join later.",
    "I make my own coffee.",
    "I call Yuri.",
    "Yes.",
    "(To Sal) I'll join him.",
    "I'll join him if the job pays.",
    "I join him outside.",
  ])("doesn't accept on %s", (text) => expect(take(text)).toBeUndefined());
  it("accepts a portion only when food or coffee is on offer", () => {
    const answer = (kind: "dinner" | "watch") =>
      householdAnswer("Save me some.", "Here.", yuri, [yuri], { ...coffee, kind, invite: kind });
    expect(answer("dinner")?.activity).toBe("dinner");
    expect(answer("watch")).toBeUndefined();
    expect(take("Yuri, not right now.")?.activity).toBe("pass");
    expect(take("I'm good, thanks.")?.activity).toBe("pass");
  });
  it("lets a full name disambiguate two Yuris", () => {
    const here = [yuri, { key: "bell", name: "Yuri Bell" }];
    const join = (name: string) => householdAnswer("I join " + name, "OK.", yuri, here, coffee);
    expect(join("Yuri")).toBeUndefined();
    expect(join("Yuri Bell")).toBeUndefined();
    expect(join("Yuri Pastrana")?.activity).toBe("coffee");
  });
  it("directs a polite pass to the person named, even with company", () => {
    expect(householdAnswer("No thanks, Yuri.", "Fine.", yuri, [yuri, sal], coffee)?.activity).toBe(
      "pass",
    );
    expect(householdAnswer("No thanks, Sal.", "Fine.", yuri, [yuri, sal], coffee)).toBeUndefined();
  });
  it("distinguishes the host and seat from the person accepting", () => {
    expect(take("I sit with Yuri on the sofa.")).toEqual({
      activity: "coffee",
      hosted: true,
      seat: "sofa",
    });
    expect(take("I make us both coffee and sit on the floor.")).toEqual({
      activity: "coffee",
      hosted: false,
      seat: "floor",
    });
    expect(take("No thanks.")).toEqual({ activity: "pass", hosted: false });
    expect(take("I join Yuri.", "“No.” Yuri walks away.")).toBeUndefined();
    expect(take("I join Yuri.", "Yuri declines.")).toBeUndefined();
    expect(householdAnswer("I'll join him.", "Yes.", yuri, [yuri, sal], coffee)).toBeUndefined();
    expect(householdAnswer("I join Yuri.", "Yes.", yuri, [yuri, sal], coffee)).toMatchObject({
      activity: "coffee",
    });
    expect(householdAnswer("I'll join him.", "Yes.", yuri, [yuri])).toBeUndefined();
    expect(
      householdAnswer("I join Yuri.", "Yes.", yuri, [yuri], {
        ...yuri,
        kind: "shower",
        day: 2,
        from: 300,
        regular: false,
        variant: 0,
      }),
    ).toBeUndefined();
  });
  it("doesn't manufacture an action from a malformed or older narration", () => {
    const moment = { key: yuri.key, hosted: true, activity: "dinner" as const, visit: 4 };
    expect(readHomeMoment(homeMomentEventData(moment))).toEqual(moment);
    for (const extra of [{ key: "" }, { activity: "move" }, { hosted: "yes" }, { visit: 2.4 }])
      expect(readHomeMoment({ homeMoment: { ...moment, ...extra } })).toBeNull();
    expect(readHomeMoment({})).toBeNull();
  });
});
