import { describe, expect, it } from "vitest";
import data from "@/data/rules/evening-checks.json";
import { eveningVenue } from "@/engine/eveningVenue";
import { checkSides, OPPOSITION } from "@/engine/eveningCheck";
import { tensionAt } from "@/engine/eveningTension";
import { faithful } from "../faithful";
import { ROLLER, step, table } from "./table";

const persuade = (person: string, more = {}) => step("persuade", { person, ...more });
const HIGH = [9, 2];
const LOW = [2, 9];

describe("the owner's own try", () => {
  it("gets no roll for the bartender's own gear, just a no", async () => {
    const g = table();
    const r = await g.say(
      "persuade him to let me have them for free",
      persuade("olin", { item: "sampler", task: "pass", detail: "the sampler pads, free" }),
    );
    expect(r).toMatchObject({ cost: 0, rolls: [] });
    expect(g.sheet).toHaveBeenCalled();
    expect(g.packet().beats[0]).toMatchObject({ notOnOffer: true });
    expect(g.state().moment?.objects).toEqual([]);
  });
});

describe("talking somebody into something", () => {
  it("can win a drink on the house, and says how the dice fell", async () => {
    const g = table();
    g.roll(...HIGH);
    const r = await g.say("I talk Olin into a free beer.", persuade("olin", { item: "beer" }));
    expect(r).toMatchObject({ cost: 0 });
    expect(r.rolls).toMatchObject([{ skill: "Persuasion", against: "Olin Soto", success: true }]);
    expect(r.rolls[0]!.formula).toMatch(/COOL\(6\) \+ Persuasion\(4\)/);
    expect(g.state().held).toEqual(["beer"]);
    expect(g.packet().beats[0]).toMatchObject({ decidedByTheirSkill: "it worked" });
    expect(r.summary).toContain("Persuasion check, success.");
    expect(g.view().history.at(-1)!.rolls).toHaveLength(1);
  });
  it("can fail, and then won't roll for the same thing again tonight", async () => {
    const g = table();
    g.roll(...LOW);
    const first = await g.say("Free beer?", persuade("olin", { item: "beer" }));
    expect(first.rolls[0]!.success).toBe(false);
    expect(g.state().held).toEqual([]);
    expect(g.packet().beats[0]).toMatchObject({ decidedByTheirSkill: "it didn't work" });
    g.roll(...HIGH);
    const again = await g.say("Come on, free beer.", persuade("olin", { item: "beer" }));
    expect(again.rolls).toEqual([]);
    expect(g.packet().beats[0]).toMatchObject({ notOnOffer: true });
    // A different ask is a different roll.
    g.roll(...HIGH);
    expect((await g.say("Fries?", persuade("olin", { item: "food" }))).rolls).toHaveLength(1);
  });
  it("gives one thing on the house per ask, not one per try", async () => {
    const g = table();
    g.roll(...HIGH);
    await g.say("Free beer?", persuade("olin", { item: "beer" }));
    await g.say("Another free one?", persuade("olin", { item: "beer" }));
    expect(g.state().held).toEqual(["beer"]);
  });
  it("lies with Acting against what they can read in a face", async () => {
    const g = table();
    g.roll(...HIGH);
    const r = await g.say(
      "I tell Olin I'm with the band, so the fries are on the house.",
      step("deceive", { person: "olin", item: "food", words: "I'm with the band." }),
    );
    expect(r.rolls[0]).toMatchObject({ skill: "Acting", success: true });
    expect(r.rolls[0]!.theirFormula).toMatch(/EMP\(6\) \+ Human Perception\(5\)/);
    expect(g.packet().beats[0]!.says).toBe("I'm with the band.");
  });
  it("counts a serious wound against the player", async () => {
    const g = table();
    g.as({ wound: "serious" });
    g.roll(...HIGH);
    const r = await g.say("Free beer?", persuade("olin", { item: "beer" }));
    expect(r.rolls[0]!.formula).toMatch(/- Wound\(2\)/);
  });
  it("can get somebody to hand over what's theirs to give", async () => {
    const g = table("g6");
    g.roll(...HIGH);
    await g.say(
      "I talk Gio into giving me a napkin.",
      persuade("gio", { item: "napkin", task: "pass" }),
    );
    expect(g.state().moment?.objects).toMatchObject([{ id: "napkin", where: "hand" }]);
  });
  it("gets somebody to open up, without the game making up what they say", async () => {
    const g = table();
    g.roll(...HIGH);
    await g.say(
      "I work on Olin until he tells me what's on the sampler.",
      persuade("olin", { detail: "what's on the sampler" }),
    );
    expect(g.packet().beats[0]!.settled).toMatch(/tells you what they know/);
    expect(g.packet().speaker?.knows).toEqual(expect.arrayContaining(g.venue.people[0]!.knowledge));
  });
  it("reads the sheet only when something is rolled", async () => {
    const g = table();
    await g.say("order a beer", step("order", { item: "beer" }));
    expect(g.sheet).not.toHaveBeenCalled();
  });
});

describe("when it stops for the Roll button", () => {
  const bribe = (amount: number) =>
    step("bribe", { person: "olin", item: "food", ceiling: amount, detail: "fries" });
  it("stops before money changes hands, and shows the odds", async () => {
    const g = table();
    g.next("You slide the bills across. Olin looks at them.");
    const r = await g.say(
      "I slip Olin 20 for the fries, and get a beer.",
      bribe(20),
      step("order", { item: "beer" }),
    );
    expect(r).toMatchObject({ cost: 0, rolls: [] });
    expect(g.state().held).toEqual([]);
    expect(g.view().choice).toMatchObject({ accept: "Roll Bribery", cost: 20, roll: true });
    expect(g.view().choice!.chance).toBeGreaterThan(0);
    expect(g.packet().beats.at(-1)).toMatchObject({ hangs: true });
    expect(g.packet().speaker).toBeDefined();
    // Nobody has answered yet, so nobody remembers an answer.
    expect(g.state().witnesses).toEqual([]);
  });
  it("rolls when pressed, and charges only if it works", async () => {
    const g = table();
    await g.say("I slip Olin 20 for the fries.", bribe(20));
    g.roll(...HIGH);
    const r = await g.press(true);
    expect(r).toMatchObject({ cost: 20 });
    expect(r.rolls[0]).toMatchObject({ skill: "Bribery", success: true });
    expect(g.state().held).toEqual(["food"]);
    expect(g.view().choice).toBeUndefined();
    expect(g.packet().beats[0]!.says).toBeUndefined();
    const h = table();
    await h.say("I slip Olin 20 for the fries.", bribe(20));
    h.roll(...LOW);
    expect(await h.press(true)).toMatchObject({ cost: 0 });
  });
  it("lets the player walk away from it, or just do something else", async () => {
    const g = table();
    await g.say("I slip Olin 20 for the fries.", bribe(20));
    expect(await g.press(false)).toMatchObject({ cost: 0, rolls: [] });
    expect(g.view().choice).toBeUndefined();
    await g.say("I slip Olin 20 for the fries.", bribe(20));
    await g.say("Never mind. A beer.", step("order", { item: "beer" }));
    expect(g.view().choice).toBeUndefined();
    expect(g.save().cash).toBe(490);
  });
  it("won't stop the scene with somebody answering before the roll", async () => {
    const g = table();
    g.next("“Twenty? For fries?” Olin laughs.");
    await g.say("I slip Olin 20 for the fries.", bribe(20));
    expect(g.packet().fix).toMatch(/Nobody answers yet/);
  });
  it("needs the money on them", async () => {
    const g = table("t10", { cash: 15 });
    await g.say("I slip Olin 20 for the fries.", bribe(20));
    expect(g.packet().beats[0]).toMatchObject({ didNotHappen: true });
    expect(g.view().choice).toBeUndefined();
  });
  it("stops where things are tense, even for something small", async () => {
    const g = table();
    await g.say("I walk to the rail.", step("walk", { area: "rail" }));
    await g.say(
      "I talk Winnie into telling me who the woman in the raincoat is.",
      persuade("winnie", { detail: "who the woman in the raincoat is" }),
    );
    expect(g.view().choice).toMatchObject({ accept: "Roll Persuasion", roll: true });
  });
});

describe("a check can change how the night goes", () => {
  const rival = tensionAt("t10")!.person.id;
  async function atRail() {
    const g = table();
    await g.say("I walk to the rail.", step("walk", { area: "rail" }));
    return g;
  }
  it("can talk the trouble into going home", async () => {
    const g = await atRail();
    await g.say("I talk her into calling it a night.", persuade(rival));
    expect(g.view().choice).toMatchObject({ roll: true });
    g.roll(...HIGH);
    await g.press(true);
    expect(g.tension()).toMatchObject({ stage: "settled", ending: "stood_down" });
  });
  it("makes things worse when it fails", async () => {
    const g = await atRail();
    await g.say("I talk her into calling it a night.", persuade(rival));
    g.roll(...LOW);
    await g.press(true);
    expect(g.tension().stage).toBe("warned");
  });
});

describe("only what they typed", () => {
  const v = eveningVenue("t10")!;
  const bribe = step("bribe", { person: "olin", item: "food", ceiling: 50 });
  it.each(["I slip him 50.", "Fifty bucks for the fries.", "I offer him 50 eb."])(
    "takes the amount from “%s”",
    (text) => expect(faithful(v, { steps: [bribe], unclear: "" }, text).steps).toHaveLength(1),
  );
  it("asks how much rather than make up a figure", () => {
    expect(faithful(v, { steps: [bribe], unclear: "" }, "I bribe him for the fries.")).toEqual({
      steps: [],
      unclear: "how much they're offering",
    });
  });
});

describe("the numbers", () => {
  it("only names people who are there to be asked", () => {
    for (const [where, cast] of Object.entries(OPPOSITION)) {
      const ids = [
        ...eveningVenue(where)!.people.map((p) => p.id),
        ...(tensionAt(where) ? [tensionAt(where)!.person.id] : []),
      ];
      for (const who of Object.keys(cast)) expect(ids).toContain(who);
    }
    expect(data.houseRule).toBe(true);
  });
  it("gives odds that move with the player's skill", () => {
    const olin = { id: "olin", name: "Olin Soto" };
    const good = checkSides(ROLLER, "persuade", "t10", olin).chance;
    const none = checkSides({ ...ROLLER, skills: [] }, "persuade", "t10", olin).chance;
    expect(good).toBeGreaterThan(none);
    expect(checkSides(ROLLER, "bribe", "t10", olin, 150).chance).toBeGreaterThan(
      checkSides(ROLLER, "bribe", "t10", olin, 5).chance,
    );
  });
});
