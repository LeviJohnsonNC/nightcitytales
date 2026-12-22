/**
 * The one GM in ordinary Life, end to end over an in-memory campaign.
 *
 * Only the model is scripted. Its replies go through the server's own reading of
 * them, against the real people and prices of Club Atlantis, and everything the
 * browser does with the answer is the shipping code.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { readGmStakes } from "@/engine";
import type { SceneItem } from "@/lib/backend/chatInventory";
import { CAMPAIGN_ID, freshDb, reply, type Db } from "../../__tests__/lifeTurnHarness";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let items: SceneItem[] = [];
let turns: GmTurn[] = [];
let packets: Record<string, unknown>[] = [];

vi.mock("@/lib/backend", async () => {
  const { fakeBackend } = await import("../../__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/campaigns", async () => {
  const { fakeBackend } = await import("../../__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/life", async () => {
  const { fakeBackend } = await import("../../__tests__/lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/chatInventory", () => ({
  listSceneItems: async (_c: string, at: string) => items.filter((r) => r.location_key === at),
  putSceneItems: async (rows: SceneItem[]) => {
    for (const row of rows) items.push({ ...row, id: `item-${items.length}` });
  },
  commitChatInventory: async (p: Record<string, unknown>) => {
    const take = p["mode"] === "take";
    const from = take
      ? items.find((r) => r.id === p["scene_item_id"])
      : db.inventory.find((r) => r.id === p["inventory_item_id"]);
    if (!from || from.quantity < 1) return { ok: false, summary: "It is not there." };
    from.quantity -= 1;
    if (take)
      db.inventory.push({
        id: `kit-${db.inventory.length}`,
        campaign_id: CAMPAIGN_ID,
        kind: (from as SceneItem).item_kind,
        item_id: from.item_id,
        quantity: 1,
        equipped: false,
        slot: from.slot,
      } as never);
    db.events.push({
      id: `inv-${db.events.length}`,
      seq: 10_000 + db.events.length,
      type: "inventory_changed",
      summary: `${take ? "+" : "−"}1 × ${p["name"]}`,
      data: p,
    } as never);
    return { ok: true };
  },
}));
vi.mock("../../lifeTurn.server", async () => {
  const { normalizeLifeResponse } = await import("../../lifeResponse");
  return {
    lifeTurnFn: async ({ data }: { data: { userPrompt: string } }) => {
      db.prompts.push(data.userPrompt);
      return {
        ...normalizeLifeResponse(db.replies.shift()!, { onWarn: () => {} }),
        provenance: { narrator: "life", promptVersion: "t", model: "m", servedModel: null },
      };
    },
  };
});
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema } = await import("../schema");
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) =>
      answerGm(askSchema.parse(data), "test-model", async (packet) => {
        packets.push(packet as Record<string, unknown>);
        const turn = turns.shift();
        if (!turn) throw new Error("The GM was asked for a turn the test did not script.");
        return { turn, servedModel: "served" };
      }),
  };
});
vi.mock("@/features/campaign/oracles", async (original) => ({
  ...(await original<object>()),
  askOracle: vi.fn(async () => {}),
  answerPendingQuestion: vi.fn(async () => null),
  consultWire: vi.fn(async () => ({ offered: false })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
vi.mock("@/features/campaign/worldTick", async (original) => ({
  ...(await original<object>()),
  runWorldTick: vi.fn(async () => {}),
}));

const { liveTurn, loadLife, commitLifeCheck } = await import("../../lifeOps");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  after: "a quiet drink",
  elsewhere: false,
  scene: "Gio slides a glass across the bar.",
  roll: null,
  buys: [],
  pays: [],
  hands: [],
  time: "a while",
  where: "the downstairs bar",
  remember: [],
  warmer: [],
  ...over,
});
const lift = (over: Partial<NonNullable<GmTurn["roll"]>> = {}) => ({
  skill: "pick_pocket",
  against: "the man in the silver coat",
  dv: 0,
  win: "The wallet is in your sleeve.",
  lose: "He claps a hand to his pocket.",
  cash: "decent" as const,
  bet: 0,
  item: "their wallet",
  ...over,
});
const types = () => db.events.map((e) => e.type);
const say = async (text: string) => liveTurn(await loadLife(CAMPAIGN_ID), text);

/** Press Roll on what is waiting, with every die showing the same face. */
async function press(face: number) {
  const b = await loadLife(CAMPAIGN_ID);
  const { campaign, character, vitals, inventory } = b;
  const pending = pendingChecksFrom(b.events, character, "none", {
    vitals,
    inventory,
    districtKey: null,
    reputation: 0,
  })[0]!;
  // The player's die, then a middling one for whoever resists.
  const rolls = [(face - 0.5) / 10, 0.45];
  const roll = rollPendingCheck(
    { campaign, character, vitals, inventory, pending },
    () => rolls.shift() ?? 0.45,
  );
  await commitLifeCheck(b, pending, roll);
  return pending;
}

beforeEach(() => {
  db = freshDb({ location: "g6" });
  items = [];
  turns = [];
  packets = [];
});

describe("typing in Life where the GM runs", () => {
  it("answers in Life's own log, at the menu's price, with no question asked", async () => {
    turns = [
      said({
        buys: [{ item: "beer", quantity: 2 }],
        remember: [{ who: "Gio", fact: "Is learning the accordion." }],
        warmer: [{ who: "gio", by: 1 }],
      }),
    ];
    await say("Hey Gio, two beers");
    expect(types()).toEqual(["player_input", "life_narration", "life_action"]);
    expect(db.vitals.eurobucks).toBeLessThan(500);
    expect(db.events[2]!.summary).toMatch(/^Paid \d+eb — 2 × Amber beer$/);
    expect(db.campaign.minute).toBe(18 * 60 + 20);
    expect(db.prompts).toEqual([]);

    // What it made up is still true on the next message, under one name.
    turns = [said({ scene: "Gio hums something in three-four." })];
    await say("How's the accordion?");
    const packet = packets[1]! as {
      remembered: object;
      tonight: { player: string; scene: string; then?: string[] }[];
      people: { id: string; feelsAboutThem?: number }[];
      where: string;
    };
    expect(packet.remembered).toEqual({ gio: ["Is learning the accordion."] });
    expect(packet.tonight).toHaveLength(1);
    expect(packet.tonight[0]).toMatchObject({ player: "Hey Gio, two beers" });
    expect(packet.tonight[0]!.then![0]).toContain("Amber beer");
    expect(packet.people.find((p) => p.id === "gio")!.feelsAboutThem).toBe(1);
    expect(packet.where).toBe("the downstairs bar");
  });

  it("refuses a round they cannot cover and says so", async () => {
    db.vitals.eurobucks = 3;
    turns = [said({ buys: [{ item: "beer", quantity: 8 }] })];
    await say("Beers for everybody");
    expect(db.vitals.eurobucks).toBe(3);
    expect(types()).toContain("action_refused");
  });

  it("hands over only an amount the player named, or a small tip", async () => {
    turns = [said({ pays: [{ amount: 50, to: "gio" }] })];
    await say("Slip Gio fifty for his trouble");
    expect(db.vitals.eurobucks).toBe(450);
    turns = [said({ pays: [{ amount: 200, to: "gio" }] })];
    await say("Tip Gio generously");
    expect(db.vitals.eurobucks).toBe(450);
    expect(db.events.at(-1)!.summary).toBe("No money changed hands. Say how much.");
    turns = [said({ pays: [{ amount: 5, to: "gio" }] })];
    await say("Leave a tip");
    expect(db.vitals.eurobucks).toBe(445);
  });

  it("does not charge twice for a card the engine already priced", async () => {
    turns = [said({ buys: [{ item: "beer", quantity: 1 }] })];
    await liveTurn(await loadLife(CAMPAIGN_ID), "Have a drink", {
      minutes: 30,
      spend: { amount: 20, reason: "Have a drink" },
    });
    expect(db.vitals.eurobucks).toBe(480);
    expect(db.campaign.minute).toBe(18 * 60 + 30);
    expect(packets[0]).toMatchObject({ paid: "20eb for Have a drink" });
  });
});

describe("a roll", () => {
  it("wins the thing they named, and it stays that thing", async () => {
    turns = [
      said({ scene: "Your shoulder meets silver.", roll: lift() }),
      said({ scene: "He walks on, lighter.", after: "" }),
    ];
    await say("Bump into the man in the silver coat and lift his wallet");
    const pending = await press(9);
    expect(pending.opposition).toMatchObject({ npcName: "the man in the silver coat" });
    expect(db.inventory.map((r) => r.item_id)).toEqual(["Wallet"]);
    const found = db.vitals.eurobucks - 500;
    expect(found).toBeGreaterThanOrEqual(50);
    expect(found).toBeLessThanOrEqual(150);
    // The scene is written from what is really in their pocket.
    expect(packets[1]).toMatchObject({
      sofar: "Your shoulder meets silver.",
      player: "Bump into the man in the silver coat and lift his wallet",
      tonight: [],
      rolled: { worked: true, found: `${found}eb`, got: "Wallet" },
    });
    expect((packets[1]!["rolled"] as object) ?? {}).not.toHaveProperty("lose");
    const outcome = db.events.filter((e) => e.type === "life_narration").at(-1)!;
    expect(outcome.data).toMatchObject({ resolvedCheckId: pending.eventId });
    expect(db.clocks).toEqual([]);

    // Later it is still a wallet, and it can be handed back.
    turns = [said({ hands: [{ item: "wallet", way: "gave", who: "the man in the silver coat" }] })];
    await say("Give it back. Say I found it on the floor");
    expect((packets[2]!["you"] as { carrying: string[] }).carrying).toContain("Wallet");
    expect(db.inventory[0]!.quantity).toBe(0);
  });

  it("costs something when it goes wrong, and the city hears of it", async () => {
    turns = [said({ roll: lift() }), said({ scene: "“Hey.” His hand is on your wrist." })];
    await say("Lift his wallet");
    await press(2);
    expect(db.inventory).toEqual([]);
    expect(db.vitals.eurobucks).toBe(500);
    expect(packets[1]).toMatchObject({
      rolled: { worked: false, lose: "He claps a hand to his pocket." },
    });
    expect(db.clocks.length + db.places.length).toBeGreaterThan(0);
  });

  it("never hands over a pistol, and says it stayed out of reach", async () => {
    turns = [said({ roll: lift({ item: "heavy pistol", cash: "none" }) }), said()];
    await say("Lift his gun");
    await press(9);
    expect(db.inventory).toEqual([]);
    expect(packets[1]).toMatchObject({ rolled: { worked: true, kept: "heavy pistol" } });
  });

  it("keeps what was won when the reply never comes, and the next turn knows it", async () => {
    turns = [said({ roll: lift({ cash: "none" }) })];
    await say("Lift his wallet");
    await expect(press(9)).rejects.toThrow();
    expect(db.inventory.map((r) => r.item_id)).toEqual(["Wallet"]);
    expect(types().filter((t) => t === "skill_check")).toHaveLength(1);
    packets = [];
    turns = [said()];
    await say("Keep walking");
    const { tonight } = packets[0] as { tonight: { then?: string[] }[] };
    expect(tonight.at(-1)!.then).toContain("Pick Pocket worked: The wallet is in your sleeve.");
  });

  it("wins or loses a bet for exactly what they put on it", async () => {
    const bet = () =>
      said({ roll: { ...lift({ item: "" }), skill: "athletics", against: "", dv: 13, bet: 20 } });
    turns = [bet(), said()];
    await say("Bet him twenty I can do it");
    await press(9);
    expect(db.vitals.eurobucks).toBe(520);
    expect(packets[1]).toMatchObject({ rolled: { worked: true, bet: "20eb" } });
    turns = [bet(), said()];
    await say("Double or nothing. Another 20");
    await press(2);
    expect(db.vitals.eurobucks).toBe(500);
    expect(packets[3]).toMatchObject({ rolled: { worked: false, bet: "20eb" } });
    // Not a figure they said, so nothing rides on it.
    turns = [bet()];
    await say("Bet him everything he's got");
    expect(readGmStakes(db.events.at(-1)!.data)).toMatchObject({ bet: 0, cash: "none" });
  });

  it("only turns up so much in a day", async () => {
    for (let i = 0; i < 4; i++) {
      turns = [said({ roll: lift({ item: "" }) }), said()];
      await say(`Lift another one, number ${i}`);
      await press(9);
    }
    expect(db.vitals.eurobucks).toBeLessThanOrEqual(650);
  });

  it("uses the numbers written for the people who are here", async () => {
    turns = [said({ roll: lift({ skill: "persuasion", against: "Gio", item: "", cash: "none" }) })];
    await say("Talk Gio into letting me pick the next track");
    const prompt = db.events.at(-1)!;
    expect(prompt.data).toMatchObject({
      skillId: "persuasion",
      opposition: { npcKey: "gio", npcName: expect.stringContaining("Gio"), skillLevel: 5 },
    });
    expect(readGmStakes(prompt.data)).toMatchObject({ cash: "none", item: "" });
  });
});

describe("what is not the GM's", () => {
  it("goes to ordinary Life in the same breath", async () => {
    turns = [said({ elsewhere: true, scene: "" })];
    db.replies = [reply({ resolution: "You find a corner and shut your eyes." })];
    await say("Sleep it off in the corner for a few hours");
    expect(types()).toEqual(["player_input", "life_narration"]);
    expect(db.prompts).toHaveLength(1);
  });

  it("is never asked outside its three places, or for options", async () => {
    db.replies = [reply(), reply(), reply()];
    await liveTurn(await loadLife(CAMPAIGN_ID), "", { options: true, minutes: 0 });
    db.campaign.location_key = "o3";
    await say("Look around");
    expect(packets).toEqual([]);
  });

  it("writes them in through the door when they came here by asking", async () => {
    db.campaign.location_key = "o3";
    db.replies = [
      reply({
        proposedActions: [{ kind: "travel", destination: "Club Atlantis", minutes: 0 }] as never,
      }),
    ];
    turns = [said({ buys: [{ item: "beer", quantity: 1 }] })];
    await say("Go to Club Atlantis and get a beer");
    expect(db.campaign.location_key).toBe("g6");
    expect(packets[0]).toMatchObject({
      player: "Go to Club Atlantis and get a beer",
      arrived: expect.stringContaining("Club Atlantis"),
    });
    expect(db.events.at(-1)!.summary).toContain("Amber beer");
  });
});
