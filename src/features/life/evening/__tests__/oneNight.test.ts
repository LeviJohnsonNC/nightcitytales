import { describe, expect, it } from "vitest";
import { eveningVenue } from "@/engine/eveningVenue";
import { startTension, tensionAt, tensionMoves } from "@/engine/eveningTension";
import { scene, says, step, table, type Table } from "./table";

const def = tensionAt("t10")!;
const rival = def.person.id;
const toRail = (g: Table) => g.say("I walk to the rail.", step("walk", { area: "rail" }));
async function warned() {
  const g = table();
  await toRail(g);
  g.next("“Look at the ice, not at me.”", { move: "warn" });
  await g.say("“What are you counting?”", says(rival, "What are you counting?"));
  expect(g.tension().stage).toBe("warned");
  return g;
}
const bluff = step("challenge", { person: rival, detail: "I call her bluff" });
const beer = step("order", { item: "beer" });

describe("everybody gets the whole evening", () => {
  it("needs no switch, and shows no secrets to the browser", async () => {
    const g = await warned();
    expect(g.session().venue.people.map((p) => p.id)).toContain(rival);
    const text = JSON.stringify(g.view());
    for (const secret of [
      def.person.motive,
      ...def.person.knowledge,
      ...Object.values(def.knows).flat(),
    ])
      expect(text).not.toContain(secret);
    expect(text).not.toMatch(/back_down|possibleMoves|stage/);
  });
  it("leaves the quieter venues to themselves", () => {
    for (const where of ["g6", "t9"]) expect(table(where).session().memory.tension).toBeUndefined();
  });
  it("lets somebody who only came for a drink have one", async () => {
    const g = table();
    await g.say("A beer.", beer);
    await g.say("Drink it.", step("consume", { item: "beer" }));
    expect(g.tension()).toMatchObject({ stage: "open", seen: [] });
    expect(g.fought()).toBe(false);
  });
});

describe("a threat, and what the player does with it", () => {
  it("gives her nothing violent to choose until somebody defies a threat she made", () => {
    const t = startTension(def, { day: 2, minute: 1100 });
    const ids = (stage: "open" | "warned", challenge: boolean, cash = 500) =>
      tensionMoves(def, { ...t, stage }, rival, { cash, challenge, exchanges: 3 }).map((m) => m.id);
    expect(ids("open", true)).not.toContain("draw");
    expect(ids("open", true)).not.toContain("back_down");
    expect(ids("warned", false)).not.toContain("draw");
    expect(ids("warned", true)).toEqual(
      expect.arrayContaining(["draw", "back_down", "stay_clear"]),
    );
    expect(ids("warned", true, 99)).not.toContain("cover_slip");
  });
  it.each([
    ["draw", "fight", undefined],
    ["back_down", "settled", "stood_down"],
    ["stay_clear", "warned", undefined],
    [null, "warned", undefined],
  ])("calls the bluff at once, and she may answer %s", async (move, stage, ending) => {
    const g = await warned();
    g.next("“Is that right.”", { move });
    await g.say("I call her bluff.", bluff);
    expect(g.fought()).toBe(move === "draw");
    expect(g.packet().speaker?.pushedBack).toBe(true);
    expect(g.state().tension!.stage).toBe(stage);
    expect(g.state().tension!.ending).toBe(ending);
  });
  it("ignores a move that wasn't hers to make", async () => {
    const g = table();
    await toRail(g);
    g.next("“Watch this.”", { move: "draw" });
    await g.say("I call her bluff.", bluff);
    expect(g.fought()).toBe(false);
    expect(g.tension().stage).toBe("open");
  });
  it("does not let a line of prose start a fight on its own", async () => {
    const g = await warned();
    g.write.mockResolvedValue(scene("She pulls the pistol and fires. “There.”"));
    const r = await g.say("I call her bluff.", bluff);
    expect(r.reply).not.toContain("fires");
    expect(g.fought()).toBe(false);
  });
  it("starts a fight only with somebody the engine can fight, in the player's words", async () => {
    const g = table();
    const r = await g.say(
      "I punch Olin.",
      step("attack", { person: "olin", detail: "punch Olin" }),
    );
    expect(r.cost).toBe(0);
    expect(g.fought()).toBe(false);
    expect(g.packet().beats[0]!.settled).toMatch(/nobody is hurt/);
    await toRail(g);
    await g.say("I get ready.", step("attack", { person: rival, detail: "swing at her" }));
    expect(g.fought()).toBe(false);
    const go = await g.say(
      "I shove her into the rail.",
      step("attack", { person: rival, detail: "shove her into the rail" }),
    );
    expect(g.fought()).toBe(true);
    expect(go.reply).toBeTruthy();
    expect(g.state().tension).toMatchObject({ drew: "player" });
  });
});

describe("being interrupted", () => {
  const talk = says(rival, "What are you counting?");
  it.each(["warn", "stay_clear", "cover_slip"])(
    "stops at %s, so nothing after it happens or costs anything",
    async (move) => {
      const g = table();
      await toRail(g);
      g.next("“You ask a lot.”", { move });
      const r = await g.say("Ask what she's counting, then go and get a beer.", talk, beer);
      expect(r.cost).toBe(0);
      expect(g.view().area).toBe(g.venue.areas.find((a) => a.id === "rail")!.name);
      expect(g.state().held).toEqual([]);
      expect(g.write).toHaveBeenCalledTimes(2);
    },
  );
  it("carries on with the rest when nobody steps in", async () => {
    const g = table();
    await toRail(g);
    g.next("“Laps.” MARKER");
    const r = await g.say("Ask what she's counting, then go and get a beer.", talk, beer);
    expect(r.cost).toBe(10);
    expect(g.state().held).toEqual(["beer"]);
    expect(r.reply).toContain("MARKER");
    // The bartender wasn't at the rail to hear it.
    expect(JSON.stringify(g.packet())).not.toContain("MARKER");
  });
  it("carries on after she gives it up", async () => {
    const g = await warned();
    g.next("“Fine.”", { move: "back_down" });
    const r = await g.say("Call her bluff, then a beer.", bluff, beer);
    expect(r.cost).toBe(10);
    expect(g.tension()).toMatchObject({ stage: "settled", ending: "stood_down" });
  });
  it("buys nothing once the shooting has started", async () => {
    const g = await warned();
    g.next("“I count everything.”", { move: "draw" });
    const r = await g.say("Call her bluff, then a beer.", bluff, beer);
    expect(g.fought()).toBe(true);
    expect(r.cost).toBe(0);
  });
});

describe("terms", () => {
  async function terms(id: string) {
    const g = await warned();
    g.next("“Here is how this goes.”", { move: id });
    await g.say("I call her bluff.", bluff);
    return g;
  }
  it("puts the price on the button, bills it once and she leaves", async () => {
    const g = await terms("cover_slip");
    expect(g.view().choice).toMatchObject({ accept: "Cover the slip", cost: 100 });
    await g.press(true);
    expect(g.save().cash).toBe(400);
    expect(g.session().venue.people.map((p) => p.id)).not.toContain(rival);
    await expect(g.press(true)).rejects.toThrow(/no longer available/);
  });
  it("takes a typed yes, but never a question", async () => {
    const g = await terms("cover_slip");
    const yes = step("accept", { person: rival });
    await g.say("A hundred? For what?", yes);
    expect(g.save().cash).toBe(500);
    expect(g.view().choice).toBeDefined();
    await g.say("Fine, I'll pay.", yes);
    expect(g.save().cash).toBe(400);
  });
  it("lets the player refuse and leaves the threat standing", async () => {
    const g = await terms("stay_clear");
    await g.press(false);
    expect(g.tension()).toMatchObject({ stage: "warned" });
    expect(g.view().choice).toBeUndefined();
  });
  it("reopens a deal the player walks back on", async () => {
    const g = await terms("stay_clear");
    await g.press(true);
    expect(g.view().area).toBe("Rinkside bar");
    expect(g.tension()).toMatchObject({ stage: "settled", ending: "agreed" });
    await toRail(g);
    expect(JSON.stringify(g.packet().beats)).toContain(def.reopened);
    expect(g.tension()).toMatchObject({ stage: "warned" });
  });
});

describe("the night goes on without the player", () => {
  const watch = step("pastime", { detail: "watch the derby", quantity: 50 });
  it("runs its course for somebody who only came to watch", async () => {
    const g = table();
    const r = await g.say("I watch the derby.", watch);
    expect(r.reply).toContain(def.outcomes["opened"]!.line);
    expect(g.tension().outcome).toBe("opened");
    expect(g.session().venue.people.map((p) => p.id)).not.toContain(rival);
  });
  it("does not show a player who left what they weren't there for", async () => {
    const g = await warned();
    await g.say("I walk off to the bar.", step("walk", { area: "bar" }));
    g.patch({ minute: 1200, seq: 9 });
    const { memory, view } = g.session();
    expect(memory.tension).toMatchObject({ outcome: "opened" });
    expect(JSON.stringify(view)).not.toContain(def.outcomes["opened"]!.line);
    expect(JSON.stringify(g.session())).toBe(JSON.stringify(g.session()));
  });
  it("ends differently when somebody was given a reason to hold", async () => {
    const g = table();
    await g.say("“Who's Pip?”", says("zuzu", "Who's Pip?"));
    expect(g.packet().moves).toEqual([]);
    g.next("“She trusts me. God help her.”", { move: "hold_line" });
    await g.say(
      "“She's looking at you after every lap.”",
      says("zuzu", "She's looking at you after every lap."),
    );
    const r = await g.say("I watch.", watch);
    expect(r.reply).toContain(def.outcomes["held"]!.line);
  });
  it("lets the bouncer act only on something she has been told about", async () => {
    const g = table();
    const talk = says("merle", "Check the raincoat.");
    await g.say("“Check the raincoat.”", talk);
    expect(g.packet().moves).toEqual([]);
    await toRail(g);
    await g.say("I look at the raincoat.", step("look", { focus: "raincoat", sense: "sight" }));
    g.next("“Stay here.”", { move: "step_in" });
    await g.say("“Check the raincoat.”", talk);
    expect(g.tension()).toMatchObject({ stage: "settled", ending: "escorted" });
  });
});

describe("coming back from the fight", () => {
  async function afterFight(
    ending: "won" | "lost" | "left",
    down: string[] = [],
    dead: string[] = [],
  ) {
    const g = await warned();
    g.next("“I count everything.”", { move: "draw" });
    await g.say("I call her bluff.", bluff);
    expect(() => g.session()).toThrow(/Finish the fight/);
    g.patch({ fight: { ending, down, dead }, seq: 12 });
    return g;
  }
  it.each(["won", "lost", "left"] as const)("reads a fight the player %s, once", async (ending) => {
    const g = await afterFight(ending);
    expect(g.view().history.at(-1)).toMatchObject({ reply: def.fight[ending], cost: 0 });
    expect(g.tension()).toMatchObject({ stage: "settled", outcome: "stopped" });
    await toRail(g);
    expect(g.view().history.filter((h) => h.action === def.fight.action)).toHaveLength(1);
  });
  it("gives each witness only what they were placed to know", async () => {
    const g = await afterFight("won", [rival]);
    await g.say("“You okay?”", says("winnie", "You okay?"));
    const winnie = JSON.stringify(g.packet().speaker?.firsthand);
    expect(winnie).toContain("drew first");
    await g.say("“You okay?”", says("zuzu", "You okay?"));
    const zuzu = JSON.stringify(g.packet());
    expect(zuzu).toContain("Shots at the rail");
    expect(zuzu).not.toContain("drew first");
    expect(zuzu).not.toContain("threatened");
  });
  it("does not talk about a killing as if she walked off", async () => {
    const g = await afterFight("won", [rival], [rival]);
    expect(g.view().history.at(-1)!.reply).toBe(def.fight.killed);
    expect(JSON.stringify(g.tension().seen)).toContain("was killed");
  });
  it("does not put somebody who was hurt back at the rail", async () => {
    const g = await afterFight("won", [rival, "winnie"]);
    expect(g.session().venue.people.map((p) => p.id)).not.toContain("winnie");
  });
  it("remembers on another day and never stages it twice", async () => {
    const g = await afterFight("left");
    await toRail(g);
    expect(g.view().description).toBe(def.outcomes["stopped"]!.rooms!["rail"]);
    g.patch({ day: 4, minute: 1080, fight: null });
    expect(g.view().description).toBe(eveningVenue("t10")!.areas[0]!.description);
    expect(g.tension()).toMatchObject({ outcome: "stopped", day: 2 });
    expect(g.session().venue.people.map((p) => p.id)).not.toContain(rival);
  });
});
