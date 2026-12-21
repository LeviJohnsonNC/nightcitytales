import { describe, expect, it } from "vitest";
import { faithful } from "../faithful";
import { sceneProblem, theirWords, tidy } from "../scene";
import { scene, says, step, table } from "./table";

const beer = step("order", { item: "beer" });
const fries = step("order", { item: "food" });
const HELLO = "Hey! Hows it going Olin - I'd like to order a beer and chili fries.";

// The four things the owner typed on 21 December 2026, and what he wanted back.
describe("it just happens", () => {
  it("greets, orders both and comes back as one scene from one message", async () => {
    const g = table();
    const r = await g.say(HELLO, says("olin", "Hey! Hows it going Olin"), beer, fries);
    expect(r).toMatchObject({ cost: 20, minutes: 10 });
    expect(g.state().held).toEqual(["beer", "food"]);
    expect(g.read).toHaveBeenCalledTimes(1);
    expect(g.write).toHaveBeenCalledTimes(1);
    const { beats, speaker } = g.packet();
    expect(speaker?.name).toBe("Olin Soto");
    expect(beats.map((b) => b.settled ?? b.says)).toEqual([
      "Hey! Hows it going Olin",
      "Olin Soto serves you Draft beer.",
      "Olin Soto serves you Chili fries.",
    ]);
  });
  it("lets the greeting be overheard without asking", async () => {
    const g = table();
    await g.say("Hey! Hows it going Olin", says("olin", "Hey! Hows it going Olin"));
    expect(g.state().witnesses.at(-1)).toMatchObject({ to: "olin", heard: ["olin", "merle"] });
  });
  it("orders two things as one round", async () => {
    const g = table();
    expect(await g.say("order a beer and chili fries", beer, fries)).toMatchObject({
      cost: 20,
      minutes: 5,
    });
  });
  it("hands eating and drinking to the writer, with what the food is like", async () => {
    const g = table();
    await g.say("order a beer and chili fries", beer, fries);
    g.next("The fries fight back.\n\nThe beer loses.");
    const r = await g.say(
      "eat the fries and drink the beer",
      step("consume", { item: "food" }),
      step("consume", { item: "beer" }),
    );
    expect(r.reply).toBe("The fries fight back.\n\nThe beer loses.");
    expect(g.state().held).toEqual([]);
    expect(g.packet().playerWrote).toBe("eat the fries and drink the beer");
  });
});

describe("the whole message", () => {
  it("walks over, gives and talks in the order they were typed", async () => {
    const g = table();
    const r = await g.say(
      "I grab a soda, take it to Zuzu and ask how the shoulder is.",
      step("order", { item: "soda" }),
      step("offer", { item: "soda", person: "zuzu" }),
      says("zuzu", "How's the shoulder?"),
    );
    expect(r.cost).toBe(10);
    expect(g.view().area).toBe(g.venue.areas.find((a) => a.id === "booth")!.name);
    // Two people speak, so neither is written with what the other one knows.
    expect(g.write).toHaveBeenCalledTimes(2);
    expect(g.packet(0).speaker?.name).toBe("Olin Soto");
    expect(g.packet(1).speaker?.name).toBe("Zuzu Max");
    expect(JSON.stringify(g.packet(1).speaker)).not.toContain(g.venue.people[0]!.motive);
  });
  it("does the rest when one part can't be done, and says why", async () => {
    const g = table("t10", { cash: 15 });
    const r = await g.say("order a beer and chili fries", beer, fries);
    expect(r.cost).toBe(10);
    expect(g.state().held).toEqual(["beer"]);
    expect(g.packet().beats.at(-1)).toMatchObject({ didNotHappen: true });
    expect(g.packet().beats.at(-1)!.settled).toMatch(/can’t cover/);
  });
  it("leaves nothing half done by an act that fails", async () => {
    const g = table();
    await g.say("Finish the fries.", step("consume", { item: "food" }));
    expect(g.save()).toMatchObject({ cash: 500, minute: 1100 });
    expect(g.packet().beats[0]).toMatchObject({ didNotHappen: true });
  });
  it("keeps a private limit private and sticks to it", async () => {
    const g = table();
    const r = await g.say("A beer, if it's under five.", { ...beer, ceiling: 5 });
    expect(r.cost).toBe(0);
    const quote = await g.say(
      "Ask the price. Under twenty I say hello, otherwise goodnight.",
      step("quote", { item: "beer", ceiling: 20 }),
      says("olin", "Hello.", { otherwise: "Goodnight." }),
    );
    expect(quote.cost).toBe(0);
    expect(g.packet().beats.at(-1)!.says).toBe("Hello.");
    expect(JSON.stringify(g.packet())).not.toContain("twenty");
  });
  it("gives the room back when the message holds no act at all", async () => {
    const g = table();
    expect(await g.say("Hmm.")).toMatchObject({ cost: 0, minutes: 0 });
    expect(g.packet().beats).toHaveLength(1);
  });
  it("stops short of midnight", async () => {
    const g = table("t10", { minute: 1438 });
    expect(await g.say("order a beer", beer)).toMatchObject({ cost: 0, minutes: 0 });
    expect(g.packet().beats[0]!.settled).toMatch(/midnight/);
  });
  it.each(["t10", "g6", "t9"])("buys and talks in one go at %s", async (where) => {
    const g = table(where);
    const item = g.venue.menu[0]!;
    const units = item.units ?? 1;
    const r = await g.say(
      "Evening. " + units + " " + item.name + ", please.",
      says(item.server, "Evening."),
      step("order", { item: item.id, quantity: units }),
    );
    expect(r.cost).toBe(item.price);
    expect(g.write).toHaveBeenCalledTimes(1);
  });
});

describe("the few things it stops for", () => {
  it("has somebody ask which one, and still does the rest", async () => {
    const g = table();
    g.ask("which drink");
    g.next("Olin holds up both. “Beer or soda?”");
    const r = await g.say("Fries and a drink.", fries);
    expect(r.cost).toBe(10);
    expect(g.packet()).toMatchObject({ ask: "which drink" });
    expect(g.packet().speaker?.name).toBe("Olin Soto");
    // The answer is an ordinary message. There is no form to go back to.
    expect(await g.say("The soda.", step("order", { item: "soda" }))).toMatchObject({ cost: 10 });
  });
  it("keeps a secret unsaid where somebody would hear it, and carries on", async () => {
    const g = table();
    await g.say(
      "I quietly tell Olin I'm broke, then get a beer.",
      says("olin", "I'm broke.", { quiet: true }),
      beer,
    );
    expect(g.packet().beats[0]).toMatchObject({ didNotHappen: true });
    expect(g.state().witnesses.map((w) => w.words)).not.toContain("I'm broke.");
    expect(g.save().cash).toBe(490);
  });
});

describe("only what they asked for", () => {
  const v = table().venue;
  const read = (text: string, steps = [beer], unclear = "") =>
    faithful(v, { steps, unclear }, text);
  it.each([
    "order a beer",
    "A beer.",
    "Can I get a beer?",
    "Pint please",
    "I'll have a cold one.",
    "Another round.",
    "I don't want fries, just a beer.",
    "How much is a beer? I'll take one either way.",
  ])("buys one beer on “%s”", (text) =>
    expect(read(text).steps).toMatchObject([{ kind: "order", item: "beer", quantity: 1 }]),
  );
  it.each(["How much is a beer?", "What's a beer going to cost me?"])("only asks on “%s”", (text) =>
    expect(read(text).steps).toMatchObject([{ kind: "quote" }]),
  );
  it.each(["I don't want a beer.", "No beer for me.", "I lean on the bar and listen."])(
    "buys nothing on “%s”",
    (text) => expect(read(text).steps).toEqual([]),
  );
  it("won't pick a drink for them, or a number", () => {
    expect(read("I'll have a drink.")).toMatchObject({ steps: [], unclear: /./ });
    expect(read("A beer.", [{ ...beer, quantity: 4 }]).steps[0]!.quantity).toBe(1);
    expect(read("Two beers.", [{ ...beer, quantity: 2 }]).steps[0]!.quantity).toBe(2);
  });
  it("won't throw a punch they didn't describe", () => {
    const swing = step("attack", { person: "quill", detail: "swing at her" });
    expect(read("I get ready.", [swing]).steps[0]!.kind).toBe("think");
    expect(read("I swing at her.", [swing]).steps[0]!.kind).toBe("attack");
  });
  it("won't take a question about a price as a yes to it", () => {
    const yes = step("accept", { person: "quill" });
    const plan = { steps: [yes], unclear: "" };
    expect(faithful(v, plan, "A hundred? For what?", { demand: 100 }).steps[0]).toMatchObject({
      kind: "speak",
      words: "A hundred? For what?",
    });
    expect(faithful(v, plan, "Fine.", { demand: 100 }).steps[0]!.kind).toBe("accept");
  });
  it("says a written line as written, and never the thought beside it", () => {
    const said = says("olin", "I'm tired. Quiet night?");
    expect(read("I'm tired of this. “Quiet night?”", [said]).steps[0]!.words).toBe("Quiet night?");
  });
});

describe("the scene", () => {
  it("shows a plain account, and keeps the turn, when no scene can be had", async () => {
    const g = table();
    g.write.mockRejectedValue(Error("down"));
    const r = await g.say(HELLO, says("olin", "Hey! Hows it going Olin"), beer, fries);
    expect(g.write).toHaveBeenCalledTimes(2);
    expect(r.cost).toBe(20);
    expect(r.reply).toMatch(/serves you Draft beer.*serves you Chili fries/);
  });
  it("asks once more, saying what was wrong", async () => {
    const g = table();
    g.next("“That's 25 eb,” Olin says.");
    g.next("“Cheap at the price,” Olin says.");
    const r = await g.say("order a beer", beer);
    expect(r.reply).toBe("“Cheap at the price,” Olin says.");
    expect(g.packet().fix).toMatch(/money/);
  });
  it("lets the bartender say what a drink costs", async () => {
    const g = table();
    g.next("“Ten. 10 eb, same as yesterday.”");
    const r = await g.say("How much is a beer?", beer);
    expect(r).toMatchObject({ cost: 0, minutes: 0, reply: "“Ten. 10 eb, same as yesterday.”" });
    expect(g.packet().speaker?.name).toBe("Olin Soto");
    expect(g.packet().beats[0]!.settled).toContain("10 eb");
  });
  it("remembers what they said, and not what the player said", async () => {
    const g = table();
    g.next("“Hows it going, Olin?”\n\nHe shrugs. “Sticky.” A beat. “You?”");
    await g.say("Hows it going Olin", says("olin", "Hows it going Olin"));
    expect(g.state().witnesses.at(-1)!.answer).toBe("Sticky. You?");
  });
  it("puts a pushed-back person's answer above everything else it could check", () => {
    expect(theirWords("“Hey! How's it going, Olin?” “Fine.”", ["Hey! Hows it going Olin"])).toEqual(
      ["Fine."],
    );
  });
  it("keeps house punctuation", () => {
    expect(tidy(`He nods — once. "Sure, it's fine," he says.`)).toBe(
      "He nods, once. “Sure, it’s fine,” he says.",
    );
    expect(tidy("“Wait—” He stops. “Fine,” he says—and means it.")).toBe(
      "“Wait...” He stops. “Fine,” he says, and means it.",
    );
  });
  it.each([
    ["She draws a pistol and smiles.", /weapon/],
    ["You lose 3 HP.", /game itself/],
    ["It costs $20.", /money/],
    ["Nobody answers him.", /has to answer/],
  ])("won't use “%s”", async (passage, why) => {
    const g = table();
    g.next(passage);
    await g.say("Hello Olin", says("olin", "Hello Olin"));
    expect(g.packet().fix).toMatch(why);
  });
  it("won't hand over something that wasn't given", async () => {
    const g = table("g6");
    const prop = g.venue.areas.flatMap((a) => a.props ?? []).find((p) => p.id === "napkin")!;
    g.next("“Here.” Gio slides you a " + prop.name + ".");
    await g.say("Hello", says("gio", "Hello"));
    expect(g.packet().fix).toContain(prop.name);
  });
  it("leaves a quiet moment without anybody talking at the player", async () => {
    const g = table();
    g.next("“Nice seat,” says a stranger.");
    await g.say("I watch the skaters.", step("pastime", { detail: "watch the skaters" }));
    expect(g.packet().fix).toMatch(/no spoken lines/);
    expect(typeof sceneProblem).toBe("function");
  });
});

describe("who can know what", () => {
  it("never shows the player's own message to a scene with somebody in it", async () => {
    const g = table();
    await g.say("I hate this place. “Quiet night?”", says("olin", "Quiet night?"));
    expect(JSON.stringify(g.packet())).not.toContain("hate");
  });
  it("retells an earlier scene only among people who were there for it", async () => {
    const g = table();
    g.next("“Keep it under your hat,” Olin says. MARKER");
    await g.say("“Any gossip?”", says("olin", "Any gossip?"));
    await g.say("“Go on.”", says("olin", "Go on."));
    expect(JSON.stringify(g.packet().earlier)).toContain("MARKER");
    await g.say("“Hi.”", says("zuzu", "Hi."));
    expect(JSON.stringify(g.packet())).not.toContain("MARKER");
  });
  it("keeps what only the player noticed out of everybody else's memory", async () => {
    const g = table();
    g.next("Something is off about the till. MARKER");
    await g.say("I look around.", step("notice", { detail: "look around" }));
    await g.say("“Hi.”", says("olin", "Hi."));
    expect(JSON.stringify(g.packet())).not.toContain("MARKER");
  });
  it("sends the general narrator receipts, never what was said", async () => {
    const g = table();
    const r = await g.say("“My brother is in trouble.”", says("olin", "My brother is in trouble."));
    expect(r.summary).not.toContain("brother");
  });
  it("reports only what was really seen", async () => {
    const g = table();
    await g.say(
      "I tell Olin what I saw.",
      says("olin", "{observation}", { requires: 1, focus: "" }),
    );
    expect(g.packet().beats[0]).toMatchObject({ didNotHappen: true });
  });
  it("reads an evening saved before any of this", async () => {
    const old = {
      v: 1,
      day: 2,
      area: "bar",
      held: ["beer"],
      history: [
        {
          action: "Hi",
          reply: "Olin Soto · “Hey.”",
          minutes: 5,
          cost: 0,
          experience: { day: 2, area: "bar" },
          attempt: { purpose: "", subject: "", method: "", conditions: [], remaining: "x" },
        },
      ],
      witnesses: [{ to: "olin", heard: ["olin"], words: "Hi", answer: "Hey." }],
    };
    const g = table("t10", { state: old });
    expect(g.view()).toMatchObject({ held: ["Draft beer"], history: [{ action: "Hi" }] });
    await g.say("Drink it.", step("consume", { item: "beer" }));
    expect(g.state().held).toEqual([]);
    expect(scene("x").move).toBeNull();
  });
});
