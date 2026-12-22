import { describe, expect, it } from "vitest";
import { eveningVenue } from "@/engine/eveningVenue";
import { ONE_GM } from "../prompt";
import { answerGm, type Reply } from "../answer.server";
import type { GmAsk, GmTurn } from "../schema";

const ask = (over: Partial<GmAsk> = {}): GmAsk => ({
  location: "g6",
  you: { name: "Vin", role: "solo", cash: 200, skills: { persuasion: 4 }, carrying: [] },
  time: "Day 1, MONDAY · 9:00 PM",
  visits: 0,
  where: "",
  contacts: [],
  lyingHere: [],
  feelings: {},
  remembered: {},
  tonight: [],
  player: "Hey Gio",
  ...over,
});
const turn = (over: Partial<GmTurn> = {}): GmTurn => ({
  after: "a chat",
  elsewhere: false,
  scene: "Gio nods.",
  roll: null,
  buys: [],
  pays: [],
  hands: [],
  time: "moments",
  where: "the bar",
  remember: [],
  warmer: [],
  ...over,
});
const roll = {
  skill: "stealth",
  against: "",
  dv: 12,
  win: "In.",
  lose: "Seen.",
  cash: "none" as const,
  bet: 0,
  item: "",
};
const answer = (over: Partial<GmTurn>, asked: Partial<GmAsk> = {}) =>
  answerGm(ask(asked), "m", async () => ({ turn: turn(over), servedModel: "served" }));

describe("reading the GM's reply", () => {
  it("prices only what is on the menu", async () => {
    const { costs } = await answer({
      buys: [
        { item: "beer", quantity: 2 },
        { item: "a yacht", quantity: 1 },
        // It writes the name as often as the id, and a named beer is not a free one.
        { item: "Sesame dumplings", quantity: 1 },
      ],
    });
    const beer = eveningVenue("g6")!.menu.find((i) => i.id === "beer")!;
    const food = eveningVenue("g6")!.menu.find((i) => i.name === "Sesame dumplings")!;
    expect(costs).toEqual([
      { what: `2 × ${beer.name}`, amount: beer.price * 2 },
      { what: food.name, amount: food.price },
    ]);
  });

  it("puts a difficulty back on the printed ladder, and a made-up Skill on a real one", async () => {
    expect((await answer({ roll })).check).toMatchObject({ skillId: "stealth", dv: 13 });
    const invented = await answer({ roll: { ...roll, skill: "charisma" } });
    expect(invented.check).toMatchObject({ skillId: "perception" });
  });

  it("has a stranger resist as an ordinary person", async () => {
    const { check } = await answer({ roll: { ...roll, against: "the man at the rail" } });
    expect(check).toMatchObject({
      opposition: { npcName: "the man at the rail", skillId: "perception", statValue: 5 },
    });
    expect(check).not.toHaveProperty("dv");
  });

  it("knows the thing in their pocket by its name there", async () => {
    const carrying = ["Sunglasses", "Agent", "Glow Paint (3)"];
    const gave = async (item: string) =>
      (
        await answer(
          { hands: [{ item, way: "gave", who: "gio" }] },
          { you: { ...ask().you, carrying } },
        )
      ).hands[0]!.item;
    expect(await gave("the mirrored sunglasses")).toBe("Sunglasses");
    expect(await gave("a can of glow paint")).toBe("Glow Paint");
    expect(await gave("gold watch")).toBe("gold watch");
  });

  it("asks for nothing more once the dice have settled it", async () => {
    const after = await answer(
      { roll, elsewhere: true, pays: [{ amount: 5, to: "gio" }] },
      { sofar: "You lean in.", rolled: { skill: "Stealth", worked: true, win: "In." } },
    );
    expect(after).toMatchObject({ check: null, elsewhere: false, costs: [], hands: [] });
  });
});

describe("asking", () => {
  it("shows the GM who is here and what they want, and tries an empty reply again", async () => {
    const seen: unknown[] = [];
    const replies = [turn({ scene: "" }), turn()];
    const askModel = async (packet: unknown): Promise<Reply> => {
      seen.push(packet);
      return { turn: replies.shift()!, servedModel: null };
    };
    expect((await answerGm(ask({ feelings: { gio: 2 } }), "m", askModel)).scene).toBe("Gio nods.");
    expect(seen).toHaveLength(2);
    const { people, prices } = seen[0] as {
      people: { id: string; wants?: string; feelsAboutThem?: number }[];
      prices: object[];
    };
    expect(people.find((p) => p.id === "gio")).toMatchObject({
      wants: expect.any(String),
      feelsAboutThem: 2,
    });
    expect(prices.length).toBeGreaterThan(0);
  });

  it("refuses somewhere it has nobody written for", async () => {
    await expect(answer({}, { location: "o3" })).rejects.toThrow("does not run this place");
  });

  it("names nobody from the three places in its own instructions", () => {
    // An example that is also in the game is an answer the GM will hand back.
    for (const at of ["t10", "g6", "t9"])
      for (const { name } of eveningVenue(at)!.people) {
        if (name.startsWith("Olin")) continue; // the owner's own sample line
        expect(ONE_GM, name).not.toContain(name.split(" ")[0]!);
      }
  });
});
