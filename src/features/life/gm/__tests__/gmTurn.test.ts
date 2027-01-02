/**
 * The one GM in ordinary Life, end to end over an in-memory campaign.
 *
 * Only the model is scripted. Its replies go through the server's own reading of
 * them, against the real places and prices, and everything the browser does with
 * the answer is the shipping code.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { campaignLog } from "@/features/campaign/campaignLog";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import {
  agentCallEventData,
  arcFor,
  freshArcState,
  generateCast,
  generateJob,
  getSkill,
  PLACE_SHOPS,
  placeVendorId,
  readArcState,
  readCounterTalk,
  readGmNotes,
  readGmStakes,
  shopsAt,
  turnMinutes,
} from "@/engine";
import { shopShelf } from "@/features/campaign/shopping";
import { consultWire } from "@/features/campaign/oracles";
import { saidYes } from "../../hookOffer";
import { postHookOffer } from "../../postHookOffer";
import { currentLifeRoll, lifeRollOutcome } from "../../lifeCheckView";
import { currentAgentCall } from "../../lifeAgentCall";
import { netReader, netWriter } from "../../netReader";
import { jobAt, rules } from "@/engine/netrun/afterHours";
import { perform } from "@/engine/netrun/turn";
import { sceneBeforeTrip } from "../../lifeArrival";
import type { SceneItem } from "@/lib/backend/chatInventory";
import {
  CAMPAIGN_ID,
  equipNetrunner,
  fakeBackend,
  freshDb,
  reply,
  type Db,
} from "../../__tests__/lifeTurnHarness";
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
const { lifepathTiesFrom } = await import("@/features/campaign/castSeeding");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "a quiet drink",
  scene: "Gio slides a glass across the bar.",
  roll: null,
  earn: null,
  go: null,
  does: [],
  buys: [],
  pays: [],
  hands: [],
  call: "",
  offer: "none",
  job: null,
  story: null,
  time: "a while",
  where: "the downstairs bar",
  met: [],
  remember: [],
  settled: [],
  numbers: [],
  warmer: [],
  room: null,
  faces: [],
  noticed: [],
  threat: null,
  fight: null,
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
  past: [],
  learns: false,
  step: "",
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
    cyberware: [],
    districtKey: null,
    reputation: 0,
  })[0]!;
  // The player's die, then a middling one for whoever resists.
  const rolls = [(face - 0.5) / 10, 0.45];
  const roll = rollPendingCheck(
    { campaign, character, vitals, inventory, cyberware: [], pending },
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

describe("Interface in Life", () => {
  beforeEach(() => {
    db = freshDb({ location: "x3", day: 1 });
    equipNetrunner(db);
  });
  it("answers scans, missing kit and unavailable sites without a GM or a roll", async () => {
    expect(await say("Can I jack in?")).toMatchObject({ approach: true });
    expect(await say("Scan for access points")).toMatchObject({ approach: true });
    expect(campaignLog(db.events).at(-1)).toMatchObject({
      player: "Scan for access points",
      source: "net",
      lines: [{ type: "reply", text: expect.stringContaining("Reader") }],
    });
    expect((await loadLife(CAMPAIGN_ID)).events).toEqual([]);
    db.inventory[0]!.condition = "broken";
    expect(await say("jack in")).toMatchObject({ notice: expect.stringContaining("cyberdeck") });
    db.campaign.location_key = "b9";
    expect(await say("Use Pathfinder")).toMatchObject({
      notice: expect.stringContaining("No usable access point"),
    });
    db.character.character.role = "solo";
    expect(await say("jack in")).toMatchObject({ notice: expect.stringContaining("Netrunner") });
    expect(packets).toHaveLength(0);
    expect(types()).not.toContain("check_prompt");
    expect(types()).not.toContain("life_net_action");
  });
  it("keeps a future intention out of the deck and a physical action outside the gate", async () => {
    turns.push(said());
    await say("I'll jack in when the guards leave.");
    expect(types()).not.toContain("life_net_action");
    expect(packets).toHaveLength(1);
    await say("Jack in.");
    const bundle = await loadLife(CAMPAIGN_ID);
    const save = netWriter(bundle);
    let run = netReader(bundle)!.run;
    for (const action of ["backdoor", "control", "open", "out"] as const) {
      const next = perform(run, action);
      await save(run, next, crypto.randomUUID());
      run = next;
    }
    turns.push(said());
    await say("I use the gate as cover");
    expect(netReader(await loadLife(CAMPAIGN_ID))!.crossed).toBe(false);
    expect(packets).toHaveLength(2);
  });
  it("respects a pending Life check before connecting", async () => {
    const otherTab = await loadLife(CAMPAIGN_ID);
    const run = netReader(otherTab)!.run;
    turns.push(said({ roll: lift() }));
    await say("I lift the wallet.");
    expect(await netWriter(otherTab)(run, perform(run, "jack"), crypto.randomUUID())).toBe(false);
    expect(await say("jack in")).toMatchObject({
      notice: expect.stringContaining("pending check"),
    });
    expect(types()).not.toContain("life_net_action");
  });
  it("enters from the transcript, resumes each step, and keeps crossing a separate choice", async () => {
    await say("jack in");
    const after = async () => netReader(await loadLife(CAMPAIGN_ID))!;
    expect((await after()).run).toMatchObject({ floor: "vault", left: 2 });
    expect(await say("What can I do now?")).toMatchObject({
      notice: expect.stringContaining("deck"),
    });
    expect(packets).toHaveLength(0);
    const save = netWriter(await loadLife(CAMPAIGN_ID));
    for (const action of [
      "backdoor",
      "control",
      "open",
      "descend",
      "slide",
      "identify",
      "out",
    ] as const) {
      const before = (await after()).run;
      const next = perform(before, action);
      await save(before, next, crypto.randomUUID());
      expect((await after()).run).toEqual(next);
    }
    expect(db.campaign.phase).toBe("life");
    expect(types()).not.toContain("job_moved");
    expect(types()).not.toContain("skill_check");
    expect(types()).not.toContain("player_input");
    expect((await after()).crossed).toBe(false);
    expect(jobAt((await after()).run)).toMatchObject({ door: true, lead: rules.stadium.intel });
    await say("I slip through the gate");
    expect((await after()).crossed).toBe(true);
    const count = types().filter((t) => t === "life_net_action").length;
    await say("cross the gate");
    await say("jack in");
    expect(types().filter((t) => t === "life_net_action")).toHaveLength(count);
    turns.push(said());
    await say("What can I do now?");
    expect(packets.at(-1)?.["network"]).toContain("Nobody saw you cross");
    expect(packets.at(-1)?.["network"]).toContain(rules.stadium.intel);
    db.campaign.day++;
    expect((await after()).run.history).toHaveLength(0);
    expect((await after()).crossed).toBe(false);
    expect(jobAt((await after()).run).door).toBe(false);
  });
  it("withholds the patrol and only reports the saved alarm after a forced exit", async () => {
    await say("I plug my deck into the reader");
    const bundle = await loadLife(CAMPAIGN_ID);
    const before = netReader(bundle)!.run;
    await netWriter(bundle)(before, perform(before, "pull"), crypto.randomUUID());
    await say("Walk through the service gate");
    expect(netReader(await loadLife(CAMPAIGN_ID))!.crossed).toBe(false);
    turns.push(said());
    await say("Look at the guards.");
    expect(packets.at(-1)?.["network"]).toContain("on alert");
    expect(JSON.stringify(packets.at(-1))).not.toContain(rules.stadium.intel);
  });
  it("lets an indirect request reveal a reader without spending the attempt", async () => {
    turns.push(said({ does: [{ what: "reader", with: "", much: 0 }] }));
    expect(await say("I reach for the data port on that panel")).toMatchObject({ approach: true });
    expect(types()).not.toContain("life_net_action");
    expect(types()).not.toContain("check_prompt");
  });
});

describe("typing in Life", () => {
  it("saves the established art room through omitted references and drops it after departure", async () => {
    const savedNotes = () =>
      readGmNotes(db.events.filter((row) => row.type === "life_narration").at(-1)?.data);
    turns = [
      said({
        where: "the Velvet alcove",
        area: "alcove",
        scene: "Lenora Winn sits beside the window.",
      }),
      said({
        where: "by the crescent seat",
        speaker: "lenora",
        scene: "Lenora Winn says, “They keep the place company.”",
      }),
      said({ where: "on the street outside Club Atlantis", scene: "You step out into the night." }),
      said({ where: "by a lamppost", scene: "You pause under the light." }),
    ];
    await say("I walk into the Velvet alcove.");
    await say("I ask Lenora about the paper fish.");
    expect(savedNotes()).toMatchObject({
      where: "by the crescent seat",
      view: { at: "g6", area: { id: "alcove", name: "Velvet alcove" }, speaker: { id: "lenora" } },
    });
    await say("I step outside.");
    expect(savedNotes()?.view?.area).toBeUndefined();
    await say("I look around.");
    expect(savedNotes()?.view?.area).toBeUndefined();
  });

  it("keeps a made-up room in the saved art view even after its entry row falls out of the loaded window", async () => {
    const room: NonNullable<GmTurn["room"]> = {
      name: "Rina's screening room",
      kind: "den",
      light: "lamps",
      walls: "plaster",
      color: "grey",
      state: "kept",
      things: [],
    };
    turns = [
      said({ where: room.name, room, scene: "You step into the screening room." }),
      said({ where: "by a chair", scene: "You count the rows of chairs." }),
    ];
    await say("I walk into Rina's screening room.");
    await say("I look around.");
    const newest = db.events.filter((row) => row.type === "life_narration").at(-1)!;
    const notes = readGmNotes(newest.data);
    expect(notes?.room).toBeUndefined();
    expect(notes?.view?.room).toMatchObject({
      name: room.name,
      kind: "den",
      light: "lamps",
      state: "kept",
    });
    const { roomScene } = await import("../../sceneMoment");
    expect(roomScene("g6", newest)).toMatchObject({
      title: room.name,
      artwork: { src: "/images/life-wave-three-v1/den-lamps-kept.webp" },
    });
  });

  it("answers in Life's own log, at the menu's price, with no question asked", async () => {
    turns = [
      said({
        buys: [{ item: "beer", quantity: 2 }],
        remember: [{ who: "Gio", what: "fact", fact: "Is learning the accordion.", days: -1 }],
        warmer: [{ who: "gio", by: 1 }],
      }),
    ];
    await say("Hey Gio, two beers");
    expect(types()).toEqual(["player_input", "life_narration", "people_remember", "life_action"]);
    expect(db.vitals.eurobucks).toBeLessThan(500);
    expect(db.events[3]!.summary).toMatch(/^Paid \d+eb — 2 × Amber beer$/);
    expect(db.campaign.minute).toBe(18 * 60 + 20);
    expect(db.prompts).toEqual([]);
    expect(campaignLog(db.events)).toMatchObject([
      {
        player: "Hey Gio, two beers",
        source: "typed",
        minute: 18 * 60,
        lines: [{ type: "life_narration" }, { type: "life_action", text: db.events[3]!.summary }],
      },
    ]);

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

  it("hands over one of two of the same thing, and not the one they have on", async () => {
    const jacket = (id: string, equipped: boolean) =>
      ({
        id,
        campaign_id: CAMPAIGN_ID,
        kind: "armor",
        item_id: "light_armorjack",
        quantity: 1,
        equipped,
        slot: equipped ? "armor_body" : "gear",
      }) as never;
    db.inventory.push(jacket("worn", true), jacket("spare", false));
    turns = [said({ hands: [{ item: "Light Armorjack", way: "gave", who: "Gio" }] })];
    await say("Here, take my jacket");
    const left = (id: string) => db.inventory.find((r) => r.id === id)!.quantity;
    expect([left("worn"), left("spare")]).toEqual([1, 0]);
    expect(types()).not.toContain("action_refused");
  });

  it("charges for a drink once, on whichever side of the dice it is written", async () => {
    const buys = [{ item: "beer", quantity: 1 }];
    const before = db.vitals.eurobucks;
    turns = [said({ roll: lift({ cash: "none", item: "" }), buys }), said({ buys })];
    await say("Buy a beer and lift the wallet of the man in the silver coat");
    const after = db.vitals.eurobucks;
    expect(after).toBeLessThan(before);
    await press(9);
    expect(db.vitals.eurobucks).toBe(after);
  });

  it("calls somebody by what they are when all the GM gives is an id", async () => {
    turns = [said({ roll: lift({ against: "motel-desk-clerk" }) })];
    await say("Talk the clerk round");
    expect(db.events.at(-1)!.summary).toContain("opposed by the motel desk clerk");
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

const go = (over: Partial<NonNullable<GmTurn["go"]>>) => ({
  to: "",
  kind: "",
  heading: "",
  blocks: 0,
  how: "" as const,
  ...over,
});
/** Somebody the campaign knows, with whatever they are carrying about. */
function knows(key: string, name: string, role: string, data: object = {}) {
  db.npcs.push({
    id: `npc-${key}`,
    campaign_id: CAMPAIGN_ID,
    npc_id: key,
    name,
    disposition: 0,
    status: "alive",
    data: { role, known: [], lastSeenDay: 0, ...data },
  } as never);
}
const dataOf = (key: string) =>
  db.npcs.find((n) => n.npc_id === key)!.data as Record<string, unknown>;

describe("what the game does with its answer", () => {
  it("takes them there, then finishes what they asked for through the new door", async () => {
    db.campaign.location_key = "o3";
    turns = [
      said({ scene: "You leave the market to its rain.", go: go({ to: "Club Atlantis" }) }),
      said({ buys: [{ item: "beer", quantity: 1 }], go: go({ to: "Xanadu" }) }),
    ];
    await say("Go to Club Atlantis and get a beer");
    expect(db.campaign.location_key).toBe("g6");
    expect(types()).toEqual([
      "player_input",
      "life_narration",
      "travelled",
      "life_narration",
      "life_action",
    ]);
    expect(packets[1]).toMatchObject({
      player: "Go to Club Atlantis and get a beer",
      arrived: expect.stringMatching(/^From .* to .*Atlantis.*, \d+ minutes/),
      place: { name: "Club Atlantis" },
    });
    expect(packets[1]).not.toHaveProperty("happened");
    expect(db.events.at(-1)!.summary).toContain("Amber beer");
    // What they did on the way out is still there to read above the arrival.
    const [left, arrived] = db.events.filter((e) => e.type === "life_narration");
    expect(sceneBeforeTrip(db.events, arrived!.seq)).toBe("You leave the market to its rain.");
    expect(sceneBeforeTrip(db.events, left!.seq)).toBeNull();
    expect(db.prompts).toEqual([]);
  });

  it("says so when there is no way there, and moves nobody", async () => {
    turns = [
      said({ scene: "You head for the door.", go: go({ to: "the Moon" }) }),
      said({ scene: "Nobody has heard of it." }),
    ];
    await say("Go to the Moon");
    expect(db.campaign.location_key).toBe("g6");
    expect(types()).toContain("action_refused");
    expect(packets[1]).toMatchObject({ player: "", happened: expect.any(String) });
  });

  it("sleeps the night at home, after the walk there", async () => {
    db.character.finance = { home_district_key: "b", home_place_key: null } as never;
    turns = [
      said({ go: go({ to: "home" }), does: [{ what: "sleep", with: "", much: 8 }] }),
      said({ scene: "Morning.", does: [{ what: "sleep", with: "", much: 8 }] }),
    ];
    await say("Head home and sleep");
    expect(packets[1]).toMatchObject({ arrived: expect.stringContaining("They are home") });
    expect(db.campaign.location_key).not.toBe("g6");
    expect(db.campaign.day).toBe(4);
    expect(db.campaign.minute).toBeGreaterThanOrEqual(2 * 60);
    expect(db.campaign.minute).toBeLessThan(5 * 60);
  });

  it("opens the counter of whoever sells here", async () => {
    const shop = shopsAt("o3")[0]!;
    db.campaign.location_key = "o3";
    turns = [said({ does: [{ what: "shop", with: "", much: 0 }] })];
    await say("What have you got?");
    expect(types()).toEqual(["player_input", "life_narration", "shop_browsed"]);
    expect(packets[0]!["people"]).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: shop.keeper!.name })]),
    );
  });

  it("is not asked for options, which nobody lived", async () => {
    db.replies = [reply()];
    await liveTurn(await loadLife(CAMPAIGN_ID), "", { options: true, minutes: 0 });
    expect(packets).toEqual([]);
    expect(types()).toEqual(["life_options"]);
  });

  it("shows a walk-on's face, and knows them by name the next time", async () => {
    db.campaign.location_key = "b1";
    const face = { id: "dive-bar-tender", gender: "" as const, name: "Rusk" };
    turns = [said({ scene: "“Rusk,” says the bartender.", faces: [face] }), said()];
    await say("What do they call you?");
    expect(db.events.at(-1)!.data).toMatchObject({
      walkOns: [expect.objectContaining({ subject: "dive-bar-tender", name: "Rusk" })],
    });
    await say("Thanks, Rusk");
    expect(packets[1]!["people"]).toEqual([
      expect.objectContaining({ id: "dive-bar-tender", name: "Rusk", looks: "woman, young" }),
    ]);
  });
});

describe("people the campaign knows", () => {
  async function jobCaller(key: string, name: string, call: string, day: number) {
    const { appendCampaignEvent, upsertSituation } = await import("@/lib/backend");
    knows(key, name, "friend");
    const person = { key, name, before: 0, after: 1 };
    const fact = `You got ${name} through the gates.`;
    const job = await appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "job_settled",
      summary: "Past the guards",
      data: {
        missionId: "guard_" + key,
        day,
        people: [person],
        jobAfter: { contacts: [{ key, name, fact, call }], places: [] },
      },
    });
    const deliver = () =>
      upsertSituation(CAMPAIGN_ID, {
        situationKey: "moved_" + key,
        npcKey: key,
        category: "opportunity",
        severity: 3,
        title: name + " left a message",
        summary: "“" + call + "”",
        dueDay: day + 5,
        data: { why: "calls", matter: "work_" + job.id },
      });
    return { person, fact, call, deliver };
  }

  it("puts the actual voicemail behind a callback even with a full day of other business", async () => {
    const { upsertSituation } = await import("@/lib/backend");
    const { workMessage } = await import("../../jobReturn");
    db.campaign.day = 9;
    const older = await jobCaller("poe", "Mara Poe", "Do you still have my number?", 6);
    const contact = await jobCaller(
      "mara",
      "Mara Voss",
      "The watchman found the other key. Which address should I give him?",
      7,
    );
    for (let i = 0; i < 10; i++)
      await upsertSituation(CAMPAIGN_ID, {
        situationKey: "workshop_" + i,
        category: "opportunity",
        severity: 4,
        title: "Shift " + i,
        summary: "They need help in the workshop.",
      });
    turns = [said(), said({ call: "mara", met: ["mara"] })];
    await say("I check my Agent.");
    expect(JSON.stringify(packets[0])).not.toContain(contact.call);
    await older.deliver();
    await contact.deliver();
    const b = await loadLife(CAMPAIGN_ID);
    const message = workMessage(b.situations, b.mapEvents, b.npcs, b.clock.day);
    expect(message?.words).toBe(contact.call);
    await liveTurn(b, message!.draft);
    expect(JSON.stringify(packets.at(-1))).toContain(contact.fact);
    expect(JSON.stringify(packets.at(-1))).toContain(contact.call);
    expect(db.situations.find((s) => s.situation_key === "moved_poe")?.status).toBe("live");
    expect(db.situations.find((s) => s.situation_key === "moved_mara")?.status).toBe("resolved");
    expect(
      db.situations.filter((s) => s.situation_key.startsWith("workshop_") && s.status === "live"),
    ).toHaveLength(10);
  });

  it("retires a voicemail from ordinary Life after quieter work with the same person", async () => {
    const { appendCampaignEvent } = await import("@/lib/backend");
    db.campaign.day = 8;
    const contact = await jobCaller("mara", "Mara Voss", "What did the note say?", 6);
    await contact.deliver();
    const pending = async () =>
      (await loadLife(CAMPAIGN_ID)).situations.some(
        (s) => s.key === "moved_mara" && s.status === "live",
      );
    expect(await pending()).toBe(true);
    await appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "job_settled",
      summary: "A favor",
      data: { missionId: "favor", day: 8, people: [contact.person] },
    });
    expect(await pending()).toBe(false);
    turns = [said()];
    await say("I check my Agent.");
    expect(JSON.stringify(packets.at(-1))).not.toContain(contact.call);
  });

  /** Their own trouble, turned up at the door. */
  function trouble(key: string) {
    const arc = arcFor("friend", `${CAMPAIGN_ID}:${key}`)!;
    const { dossier } = generateCast({ seed: 1, ties: lifepathTiesFrom(db.character) })[0]!;
    knows(key, "Mara Voss", "friend", {
      dossier,
      arc: { ...freshArcState(arc), stage: 2, lastDay: 2 },
    });
    db.situations.push({
      id: "sit-arc",
      campaign_id: CAMPAIGN_ID,
      situation_key: `arc_${key}`,
      category: "person",
      title: "Mara needs a word",
      summary: "They have been calling.",
      npc_key: key,
      status: "live",
      severity: 5,
      due_day: null,
      last_shown_day: null,
      data: { arcId: arc.id, stage: 2 },
      created_at: "",
      updated_at: "",
    } as never);
  }
  const open = async () => {
    const b = await loadLife(CAMPAIGN_ID);
    return { ...b, current: b.situations.find((x) => x.key === "arc_mara")!, inScene: false };
  };

  it("walk in with their trouble, which waits until somebody deals with it", async () => {
    trouble("mara");
    turns = [said({ met: ["mara"] }), said(), said({ met: ["mara"], call: "mara" })];
    await liveTurn(await open(), "");
    expect(packets[0]).toMatchObject({ player: "", arriving: expect.stringContaining("Mara") });
    expect(dataOf("mara")["lastSeenDay"]).toBe(0);
    // Ordering a drink with it hanging over them is not dealing with it.
    await liveTurn(await open(), "Order a drink");
    // It walks in once. After that it is on their mind, even through a new door.
    expect(packets[1]).not.toHaveProperty("arriving");
    expect(packets[1]).toMatchObject({
      onTheirMind: expect.arrayContaining([expect.stringContaining("Mara")]),
    });
    expect(db.situations[0]!.status).toBe("live");
    await liveTurn(await open(), "Call Mara back");
    expect(db.situations[0]!.status).toBe("resolved");
    // What the scene could tell them is what they now know.
    expect(packets[0]).not.toHaveProperty("behindIt");
    expect(readArcState(dataOf("mara")["arc"])!.learned).toEqual([packets[2]!["behindIt"]]);
    expect(dataOf("mara")["lastSeenDay"]).toBe(3);
    expect(readArcState(dataOf("mara")["arc"])!.involved).toBe(true);
    expect(currentAgentCall(db.events)).toMatchObject({
      contactKey: "mara",
      direction: "outgoing",
    });
  });

  it("stay on the line until somebody hangs up", async () => {
    knows("mara", "Mara Voss", "friend");
    turns = [said({ call: "mara" }), said({ call: "mara" }), said()];
    await say("Phone Mara");
    await say("So how is the leg?");
    expect(packets[1]).toMatchObject({ onTheLine: "mara" });
    expect(currentAgentCall(db.events)).toMatchObject({ contactKey: "mara" });
    await say("Bye");
    expect(currentAgentCall(db.events)).toBeNull();
  });

  it("warm to them on their own row, and stare back as themselves next time", async () => {
    knows("mara", "Mara Voss", "enemy");
    turns = [
      said({
        warmer: [{ who: "mara", by: -1 }],
        met: ["mara"],
        roll: lift({ skill: "facedown", against: "Mara Voss", item: "", cash: "none" }),
      }),
      said(),
    ];
    await say("Stare Mara down");
    expect(db.npcs[0]!.disposition).toBe(-1);
    expect(dataOf("mara")).toMatchObject({ lastSeenDay: 3, opposition: expect.anything() });
    const pending = await press(9);
    expect(pending.skillId).toBe("facedown");
    expect(packets[1]).toMatchObject({ rolled: { worked: true } });
  });
});

describe("being hurt", () => {
  const patch = (by = "") => said({ does: [{ what: "patch_up", with: by, much: 0 }] });
  it("is a little better for having somebody see to it, once a day", async () => {
    const { hp_max: most } = db.vitals;
    db.vitals.hp_current = 5;
    turns = [patch(), patch(), patch()];
    await say("I clean the cut and tape it shut");
    const once = db.vitals.hp_current;
    expect(once).toBeGreaterThan(5);
    expect(once).toBeLessThan(most);
    expect(db.events.at(-1)!.summary).toBe(`Patched up: ${once - 5} HP back, now ${once}/${most}`);
    await say("I do it again, better");
    expect(db.vitals.hp_current).toBe(once);
    expect(packets[1]).toMatchObject({ you: { seenTo: expect.any(String) } });
    db.campaign.day += 1;
    await say("I change the bandage");
    expect(db.vitals.hp_current).toBeGreaterThan(once);
  });
});

describe("work", () => {
  const tonight = () =>
    vi
      .mocked(consultWire)
      .mockResolvedValueOnce({ offered: true, key: "offer", rolled: false } as never);
  const onTheTable = async () => {
    await postHookOffer(CAMPAIGN_ID, "life", generateJob(144));
    db.events = [];
  };

  it.each(PLACE_SHOPS)(
    "quotes live prices and answers the follow-up at $label",
    async ({ place, vendor: type }) => {
      db = freshDb({ location: place, eurobucks: 20 });
      const sellers = shopsAt(place);
      const vendor = sellers.find((seller) => seller.id === placeVendorId(type, place))!;
      const bundle = await loadLife(CAMPAIGN_ID);
      const { shelf } = shopShelf({
        vendor,
        campaignId: CAMPAIGN_ID,
        day: bundle.clock.day,
        eurobucks: 20,
        context: { events: [], flags: [], places: bundle.places },
      });
      const top = shelf
        .filter((item) => item.available && !item.pickup)
        .sort((a, b) => b.price - a.price)[0]!;
      const ask = async (input: string) => {
        if (sellers.length === 1) await say(input);
        else await liveTurn(await loadLife(CAMPAIGN_ID), input, { replyTo: vendor.id });
      };
      await ask("Hey, what’s the most expensive thing you have here?");
      expect(db.events.at(-1)?.summary).toContain(
        `${top.name}. ${top.price.toLocaleString("en-US")} eb.`,
      );
      await ask("Can you actually name the item?");
      expect(db.events.at(-1)?.summary).toContain(top.name);
      expect(readCounterTalk(db.events.at(-1)?.data)?.vendorId).toBe(vendor.id);
      await ask(`How much is ${top.name}?`);
      expect(db.events.at(-1)?.summary).toContain(
        `${top.name}. ${top.price.toLocaleString("en-US")} eb.`,
      );
      expect(packets).toEqual([]);
      expect(db.vitals.eurobucks).toBe(20);
      expect(types()).not.toContain("shop_browsed");
    },
  );

  it("uses the named counter rather than the neighboring seller when asked from Life", async () => {
    db = freshDb({ location: "w1" });
    await say("Faisal, what’s the most expensive thing you have here?");
    expect(readCounterTalk(db.events.at(-1)?.data)?.vendorId).toBe("gun_shop@w1");
    expect(packets).toEqual([]);
  });

  it("keeps Marrow’s answer and follow-up at the counter with a job and open call in Life", async () => {
    const { appendCampaignEvent } = await import("@/lib/backend");
    db = freshDb({ location: "k3" });
    await onTheTable();
    const open = await loadLife(CAMPAIGN_ID);
    const broker = open.hook!.offer.brokerKey;
    await appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "life_narration",
      summary: "The broker is on the line.",
      data: agentCallEventData({
        contactKey: broker,
        name: open.hook!.offer.brokerName,
        role: "fixer",
        direction: "incoming",
      }),
    });
    const before = db.campaign.minute;
    await liveTurn(await loadLife(CAMPAIGN_ID), "Hey, what dented your mug?", {
      replyTo: "street@k3",
    });
    expect(db.events.at(-1)?.summary).toContain("Rabbit clipped it on a test run");
    expect(db.campaign.minute).toBe(before + turnMinutes("moments"));
    expect(packets).toEqual([]);
    turns = [
      said({
        scene: "“I should put it farther back,” says Marrow.",
        offer: "yes",
        call: "",
        does: [{ what: "sleep", with: "", much: 8 }],
        met: [broker],
      }),
    ];
    await liveTurn(await loadLife(CAMPAIGN_ID), "Why keep it so close to the edge?", {
      replyTo: "street@k3",
    });
    expect(packets[0]).toMatchObject({
      counter: { keeper: "Marrow", recent: [{ player: "Hey, what dented your mug?" }] },
    });
    for (const field of ["offered", "onTheLine", "arriving", "coming", "work", "contacts"])
      expect(packets[0]).not.toHaveProperty(field);
    expect(db.campaign.phase).toBe("hook");
    expect(db.campaign.minute).toBe(before + 2 * turnMinutes("moments"));
    expect(currentAgentCall(db.events)?.contactKey).toBe(broker);
    expect(types()).not.toContain("mission_started");
    expect(types()).not.toContain("people_remember");
  });

  it("goes on the table when the broker makes the offer, at the terms already set", async () => {
    tonight();
    turns = [said({ offer: "made" })];
    await say("Anybody need anything doing?");
    const { work } = packets[0] as { work: { title: string; pays: string } };
    expect(db.campaign.phase).toBe("hook");
    expect(db.events.at(-1)!.summary).toContain(`${work.title} (${work.pays})`);
  });

  it("is never made on a quiet night", async () => {
    turns = [said({ offer: "made" })];
    await say("Anybody need anything doing?");
    expect(packets[0]).not.toHaveProperty("work");
    // And the GM is told as much, so that it does not send them after some of its own.
    expect(packets[0]).toMatchObject({ noWork: true });
    expect(db.campaign.phase).toBe("life");
  });

  it.each([
    ["Yes", "yes"],
    ["I’ll take it.", "yes"],
    ["No, thanks.", "no"],
    ["I’ll pass.", "no"],
  ] as const)(
    "keeps an answer to the seller separate from the broker · %s",
    async (words, offer) => {
      await onTheTable();
      turns = [said({ offer })];
      await liveTurn(await loadLife(CAMPAIGN_ID), words, { replyTo: "counter" });
      expect(db.campaign.phase).toBe("hook");
      expect(packets[0]).not.toHaveProperty("offered");
      expect(types()).not.toContain("mission_started");
      expect(types()).not.toContain("hook_declined");
      expect(types()).toContain("life_narration");
    },
  );

  it("keeps a guest’s question separate from an offer", async () => {
    await onTheTable();
    turns = [said({ offer: "yes" })];
    await liveTurn(await loadLife(CAMPAIGN_ID), "Yes", { replyTo: "someone-else" });
    expect(db.campaign.phase).toBe("hook");
    expect(packets[0]).not.toHaveProperty("offered");
  });

  it("keeps a different caller’s question separate from an offer", async () => {
    await onTheTable();
    await fakeBackend(() => db).appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "life_narration",
      summary: "Yuri asks whether you still want the spare key.",
      data: agentCallEventData({
        contactKey: "yuri",
        name: "Yuri Pastrana",
        role: "Fixer",
        direction: "outgoing",
      }),
    });
    turns = [said({ offer: "no" })];
    await say("No thanks.");
    expect(db.campaign.phase).toBe("hook");
    expect(packets.at(-1)).not.toHaveProperty("offered");
    expect(types()).not.toContain("hook_declined");
  });

  it("still accepts an explicitly named job from another conversation", async () => {
    await onTheTable();
    await liveTurn(await loadLife(CAMPAIGN_ID), "I take the job.", { replyTo: "counter" });
    expect(types().filter((type) => type === "mission_started")).toHaveLength(1);
  });

  it("still accepts a yes addressed to the broker", async () => {
    await onTheTable();
    const current = await loadLife(CAMPAIGN_ID);
    await liveTurn(current, "Yes.", { replyTo: current.hook!.offer.brokerKey });
    expect(types().filter((type) => type === "mission_started")).toHaveLength(1);
  });

  it.each([
    ["Don’t assume I’m out.", "no"],
    ["I ask what I do after I accept.", "yes"],
    ["I haven’t told you I’m in.", "yes"],
  ] as const)("keeps the offer and clock when a broker mishears %s", async (words, offer) => {
    await onTheTable();
    const before = db.campaign.minute;
    turns = [said({ offer, time: "a while" })];
    await say(words);
    expect(db.campaign.phase).toBe("hook");
    expect(db.campaign.minute).toBe(before);
    expect(types()).not.toContain("mission_started");
    expect(types()).not.toContain("hook_declined");
    expect(db.events.filter((e) => e.type === "life_narration").at(-1)?.summary).toContain(
      "still waiting",
    );
  });

  it("keeps the offer when somebody else is being instructed", async () => {
    await onTheTable();
    const before = db.campaign.minute;
    turns = [said({ offer: "no", time: "a while" })];
    await say("I ask the guard to find somebody else.");
    expect(db.campaign.phase).toBe("hook");
    expect(types()).not.toContain("hook_declined");
    expect(db.campaign.minute).toBe(before);
    turns = [said({ offer: "no" })];
    await say("Not for that money. Find somebody else.");
    expect(db.campaign.phase).toBe("life");
    expect(types().filter((t) => t === "hook_declined")).toHaveLength(1);
  });

  it("starts when they say yes, and goes away when they say no", async () => {
    await onTheTable();
    turns = [said({ offer: "no" })];
    await say("Not for that money. Find somebody else");
    expect(packets[0]).toMatchObject({ offered: { stillToPush: ["pay", "patron", "risk"] } });
    expect(db.campaign.phase).toBe("life");
    // The scene they refused it in is the only one there is.
    expect(types().filter((t) => t === "life_narration")).toHaveLength(1);

    await onTheTable();
    turns = [said({ offer: "yes" })];
    await say("Fine. I'm in");
    expect(db.campaign.phase).toBe("job");
    expect(types()).toContain("mission_started");
  });

  it("loads a single known address on an explicit departure, even when the arrival reply drops", async () => {
    await onTheTable();
    await say("Yes, and I head over.");
    expect(db.campaign.phase).toBe("job");
    expect(types().filter((t) => t === "travelled")).toHaveLength(1);
    expect(types().filter((t) => t === "mission_started")).toHaveLength(1);
    expect(types().filter((t) => t === "player_input")).toHaveLength(1);
    const b = await loadLife(CAMPAIGN_ID);
    expect(b.campaign.location_key).toBe(b.job!.file.placeKey);
  });
  it("starts and sets off at once, when that is what they said", async () => {
    await onTheTable();
    const go = { to: "Afterlife", kind: "", heading: "", blocks: 0, how: "" as const };
    turns = [said({ offer: "yes", go }), said({ scene: "The Afterlife hums." })];
    await say("I'm in. On my way to the Afterlife");
    expect(db.campaign.phase).toBe("job");
    expect(types()).toEqual(expect.arrayContaining(["travelled", "mission_started"]));
    expect(types().at(-1)).toBe("life_narration");
    expect(packets[1]).toHaveProperty("arrived");
  });

  it("never starts because the GM says so, only because they did", async () => {
    await onTheTable();
    turns = [said({ offer: "yes" })];
    await say("Ask who else turned it down");
    expect(db.campaign.phase).not.toBe("job");
    expect(types()).not.toContain("mission_started");
    expect((await loadLife(CAMPAIGN_ID)).hook).not.toBeNull();
    for (const yes of ["Alright. I’m in", "Tell them they've got a deal", "I'll take the work"])
      expect(saidYes(yes), yes).toBe(true);
    for (const no of ["What does it pay?", "Order a drink and sleep on it"])
      expect(saidYes(no), no).toBe(false);
  });

  it("rolls the game's own dice when they push on it", async () => {
    await onTheTable();
    turns = [said({ offer: "pay", roll: lift() }), said({ scene: "“Fine. More.”" })];
    await say("Double it");
    const prompt = db.events.at(-1)!;
    expect(prompt.type).toBe("check_prompt");
    expect(prompt.data).toMatchObject({ negotiation: { ask: "pay" } });
    expect(readGmStakes(prompt.data)).toBeNull();
    const pending = await press(9);
    expect(getSkill(pending.skillId)).toBeTruthy();
    expect(packets[1]).toMatchObject({ happened: expect.any(String) });
  });
});

describe("earning eddies in Life", () => {
  const pitch = (over: Partial<NonNullable<GmTurn["earn"]>> = {}) =>
    said({
      after: "Keep the crowd from walking out",
      scene: "The manager nods toward the silent speakers. You have their attention.",
      earn: { payer: "house", skill: "acting", needs: "none", contact: "", fits: true, ...over },
    });
  const last = () => db.events.filter((e) => e.type === "life_narration").at(-1)!.summary;
  const give = (item_id: string) =>
    db.inventory.push({
      id: "my-" + item_id,
      campaign_id: CAMPAIGN_ID,
      kind: "gear",
      item_id,
      quantity: 1,
      equipped: false,
      notes: null,
    } as Db["inventory"][number]);

  it("quotes a one-hour search and works a four-hour shift without another search or a roll", async () => {
    db = freshDb({ location: "u8", eurobucks: 0 });
    db.campaign.minute = 600;
    await say("Look for a shift.");
    expect(last()).toMatch(/Tool Crib.*sort returned tools.*50eb.*4 hrs/);
    expect(db.campaign.minute).toBe(660);
    expect(db.vitals.eurobucks).toBe(0);
    await say("I take the shift.");
    const back = await loadLife(CAMPAIGN_ID);
    expect(back.clock.minute).toBe(900);
    expect(back.vitals.eurobucks).toBe(50);
    expect(back.income?.used).toContain("shift");
    await say("I work another shift.");
    expect(last()).toMatch(/tomorrow/);
    expect(db.campaign.minute).toBe(900);
    expect(db.vitals.eurobucks).toBe(50);
    expect(types()).not.toContain("check_prompt");
    expect(packets).toHaveLength(0);
  });

  it("a card can walk to a named shift for free, and a lost response cannot pay it twice", async () => {
    const { workCard } = await import("../../localWork");
    const { cardInput } = await import("../../lifeOptions");
    db = freshDb({ location: "p4", eurobucks: 0 });
    db.campaign.minute = 600;
    const bundle = await loadLife(CAMPAIGN_ID);
    const card = workCard(bundle)!;
    expect(card.knownCost).toBeNull();
    expect(card.description).toMatch(/on foot.*50eb/);
    const turn = { local: card.local, requestId: "walk-and-work", minutes: card.timeMinutes };
    await liveTurn(bundle, cardInput(card), turn);
    expect(db.campaign.location_key).toBe(card.local?.at);
    expect(db.campaign.minute).toBe(600 + card.timeMinutes);
    const result = last();
    await liveTurn(await loadLife(CAMPAIGN_ID), cardInput(card), turn);
    expect(last()).toBe(result);
    expect(types().filter((type) => type === "player_input")).toHaveLength(1);
    expect(types().filter((type) => type === "travelled")).toHaveLength(1);
    expect(db.vitals.eurobucks).toBe(50);
    expect(db.campaign.minute).toBe(600 + card.timeMinutes);
  });

  it("takes a shift without answering a pending Job, and time can still expire it", async () => {
    db = freshDb({ location: "u8", eurobucks: 0 });
    await postHookOffer(CAMPAIGN_ID, "life", generateJob(144));
    const due = db.situations.find((s) => s.category === "hook")!;
    due.due_day = db.campaign.day + 1;
    db.campaign.minute = 22 * 60;
    await say("Yes, I'll take the shift at The Tool Crib.");
    expect(db.campaign.phase).toBe("hook");
    expect(db.vitals.eurobucks).toBe(50);
    const morning = await loadLife(CAMPAIGN_ID);
    expect(morning.clock).toEqual({ day: due.due_day, minute: 120 });
    expect(morning.income?.earned).toBe(0);
    expect(morning.phase).toBe("life");
    expect(types()).not.toContain("mission_started");
    expect(types()).not.toContain("hook_declined");
    expect(due.status).toBe("expired");
  });

  it("an inquiry does not work the shift or answer a Job, even if misheard", async () => {
    db = freshDb({ location: "u8", eurobucks: 0 });
    db.campaign.minute = 600;
    await postHookOffer(CAMPAIGN_ID, "life", generateJob(144));
    turns = [{ ...pitch({ payer: "shift" }), offer: "yes" }];
    await say("How much if I take the shift?");
    expect(last()).toMatch(/50eb/);
    expect(db.campaign.phase).toBe("hook");
    expect(db.campaign.minute).toBe(600);
    expect(db.vitals.eurobucks).toBe(0);
  });

  async function buryFind(found: number) {
    const { appendCampaignEvent } = await import("@/lib/backend");
    await appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "life_action",
      summary: "Found it",
      data: { day: 3, found },
    });
    for (let n = 0; n < 210; ++n)
      await appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "life_narration",
        summary: "Later",
        data: {},
      });
  }

  it("keeps work hidden and honors old finds and wagers before the migration", async () => {
    const backend = await import("@/lib/backend");
    const { workCard } = await import("../../localWork");
    const reader = vi.spyOn(backend, "lifeIncomeDay").mockResolvedValue(null);
    const writer = vi.spyOn(backend, "applyLifeIncome");
    try {
      await buryFind(140);
      expect(workCard(await loadLife(CAMPAIGN_ID))).toBeNull();
      turns = [
        said({ roll: { ...lift({ item: "" }), skill: "athletics", against: "", dv: 13, bet: 20 } }),
        said(),
        said({ roll: lift({ item: "" }) }),
        said(),
      ];
      await say("Bet him twenty I can do it");
      await press(9);
      expect(db.vitals.eurobucks).toBe(510);
      await say("Lift his wallet");
      await press(9);
      expect(packets[3]).toMatchObject({ rolled: { worked: true } });
      expect(db.vitals.eurobucks).toBe(510);
      expect(writer).not.toHaveBeenCalled();
    } finally {
      reader.mockRestore();
      writer.mockRestore();
    }
  });

  it("the whole day counts after the turn window drops an old find", async () => {
    await buryFind(150);
    const b = await loadLife(CAMPAIGN_ID);
    expect(b.events.some((event) => event.summary === "Found it")).toBe(false);
    expect(b.income?.earned).toBe(150);
    turns = [pitch()];
    await say("I'll work the room for pay.");
    expect(last()).toMatch(/too little/);
    expect(db.vitals.eurobucks).toBe(500);
    expect(types()).not.toContain("check_prompt");
  });

  it("keeps a local gig out of a fixer's hands, and supplies a lead on a quiet wire", async () => {
    turns = [said({ offer: "made" }), said()];
    await say("I ask the bar for a gig tonight");
    expect(vi.mocked(consultWire).mock.calls.at(-1)?.[0]?.chasing).toBe(false);
    expect(last()).toMatch(/PA.*100eb.*2 hrs/);
    expect(types()).not.toContain("hook_offered");
    await say("How can I earn some eddies?");
    expect(vi.mocked(consultWire).mock.calls.at(-1)?.[0]?.chasing).toBe(true);
    expect(last()).toMatch(/100eb/);
    expect(db.vitals.eurobucks).toBe(500);
  });

  it.each([
    ["repair the amp", "basic_tech", "tools", "techtool"],
    ["borrow a friend's rig", "persuasion", "borrow", ""],
    ["hold a live set", "play_instrument", "instrument", "electric_guitar_other_instrument"],
  ] as const)("one PA, one fee when I %s", async (idea, skill, needs, gear) => {
    db = freshDb({ location: "g6", eurobucks: 0 });
    if (gear) give(gear);
    const start = await loadLife(CAMPAIGN_ID);
    const friend = db.npcs[0]!;
    friend.disposition = 2;
    turns = [pitch({ skill, needs, contact: friend.npc_id ?? friend.name }), said(), pitch()];
    await say("I " + idea + " to keep the crowd here for pay.");
    const quoted = await loadLife(CAMPAIGN_ID);
    expect(quoted.clock).toEqual(start.clock);
    expect(quoted.income?.pending).toMatchObject({ key: "house:g6", fee: 100, minutes: 120 });
    expect(last()).toMatch(/100eb.*2 hrs/);
    expect((await press(9)).skillId).toBe(skill);
    const saved = await loadLife(CAMPAIGN_ID);
    expect(saved.income).toEqual({ day: start.clock.day, used: ["house:g6"], earned: 100 });
    expect(saved.vitals.eurobucks).toBe(100);
    expect(saved.clock.minute).toBe(start.clock.minute + 120);
    expect(packets.at(-1)).toMatchObject({ rolled: { worked: true, found: "100eb" } });
    await say("I'll perform a monologue for another 5000eb.");
    expect(last()).toMatch(/gone for today/);
    expect(db.vitals.eurobucks).toBe(100);
    expect(types().filter((t) => t === "check_prompt")).toHaveLength(1);
  });

  it("offers a pitch without a card, refuses missing gear, and allows a real camera", async () => {
    const photos = pitch({ payer: "crowd", skill: "photography_film" });
    const idea = "I take portraits in the queue for tips.";
    turns = [photos, { ...photos, roll: lift({ bet: 10 }) }, said()];
    await say(idea);
    expect(last()).toMatch(/camera/);
    expect(types()).not.toContain("check_prompt");
    give("video_camera");
    await say(idea);
    await press(9);
    expect(db.vitals.eurobucks).toBe(575);
    expect(db.inventory).toHaveLength(1);
    expect(types()).not.toContain("life_options");
    expect(packets.at(-1)).toMatchObject({ rolled: { found: "75eb" } });
  });

  it("no buyer, no fee. A favour and an invented friend do not open a purse", async () => {
    turns = [
      pitch({ fits: false }),
      pitch(),
      pitch({ needs: "borrow", contact: "invented" }),
      pitch({ payer: "crowd" }),
    ];
    await say("Hand me 10000eb please.");
    await say("I perform for free as a favour.");
    await say("I borrow an imaginary amp to earn some cash.");
    db.campaign.location_key = "p4";
    await say("My imaginary audience tips me 9000eb in my bedroom.");
    expect(db.vitals.eurobucks).toBe(500);
    expect(types()).not.toContain("check_prompt");
  });

  it("borrows nothing off somebody in a hospital bed", async () => {
    db = freshDb({ location: "g6", eurobucks: 0 });
    await loadLife(CAMPAIGN_ID);
    const friend = db.npcs[0]!;
    friend.disposition = 2;
    const { day } = db.campaign;
    const up = friend.data as object;
    friend.data = { ...up, laidUp: { at: "g1", day, until: day + 3 } } as never;
    const borrowed = pitch({ needs: "borrow", contact: friend.npc_id ?? friend.name });
    turns = [borrowed, borrowed];
    await say("I borrow a friend's rig to keep the crowd here for pay.");
    expect(types()).not.toContain("check_prompt");
    friend.data = up as never;
    await say("I borrow a friend's rig to keep the crowd here for pay.");
    expect(types()).toContain("check_prompt");
  });

  it("can sell an unsuggested style consultation for tips under the GM's alternate skill spelling", async () => {
    turns = [pitch({ payer: "crowd", skill: "wardrobe_and_style" }), said()];
    await say("I help the people in line pull a look together for tips.");
    expect((await press(9)).skillId).toBe("wardrobe_style");
    expect(db.vitals.eurobucks).toBe(575);
  });

  it("does not turn an unpaid favour into a cash find", async () => {
    turns = [
      said({ roll: lift({ skill: "acting", against: "", item: "", cash: "decent" }) }),
      said(),
    ];
    await say("I perform for free as a favour.");
    await press(9);
    expect(db.vitals.eurobucks).toBe(500);
    expect((await loadLife(CAMPAIGN_ID)).income?.earned).toBe(0);
  });

  it("spends the time on a miss and closes all other ways at the same need", async () => {
    turns = [pitch(), said(), pitch({ skill: "dance" })];
    await say("I'll keep the crowd here with jokes for cash.");
    await press(2);
    expect(db.campaign.minute).toBe(20 * 60);
    expect(db.vitals.eurobucks).toBe(500);
    await say("I'll dance for pay this time.");
    expect(last()).toMatch(/gone for today/);
    expect(types().filter((t) => t === "check_prompt")).toHaveLength(1);
    expect((await loadLife(CAMPAIGN_ID)).income?.earned).toBe(0);
  });

  it("all three sources share one budget and a failed bet never reopens it", async () => {
    db = freshDb({ location: "u8", eurobucks: 50 });
    db.campaign.minute = 480;
    await say("Work a shift.");
    const bet = () =>
      said({ roll: lift({ skill: "athletics", against: "", dv: 13, bet: 60, item: "" }) });
    turns = [bet(), said(), bet(), said(), said({ roll: lift({ item: "" }) }), said()];
    await say("I wager 60eb in a race.");
    await press(9);
    await say("Another race, I bet 60eb.");
    await press(2);
    expect(db.vitals.eurobucks).toBe(120);
    await say("I go through a dropped wallet.");
    await press(9);
    const full = await loadLife(CAMPAIGN_ID);
    expect(full.income?.earned).toBe(150);
    expect(full.vitals.eurobucks).toBe(160);
    expect(
      full.events
        .filter((e) => e.type === "life_action")
        .map((r) => (r.data as { change: number }).change),
    ).toEqual([50, 60, -40, 40]);
  });

  it("rejects a stale roll and releases the reservation after another tab moved on", async () => {
    turns = [pitch(), pitch(), said()];
    await say("I offer to keep the audience with a comedy routine for pay.");
    const old = await loadLife(CAMPAIGN_ID);
    const pending = pendingChecksFrom(old.events, old.character)[0]!;
    const roll = rollPendingCheck({ ...old, pending }, () => 0.95);
    db.campaign.minute += 15;
    await expect(commitLifeCheck(old, pending, roll)).rejects.toThrow(/Life changed/);
    const fresh = await loadLife(CAMPAIGN_ID);
    expect(fresh.vitals.eurobucks).toBe(500);
    expect(fresh.vitals.luck_current).toBe(old.vitals.luck_current);
    expect(fresh.income?.pending).toBeUndefined();
    expect(pendingChecksFrom(fresh.events, fresh.character)).toHaveLength(0);
    await say("Can I still tell jokes to keep the customers here for a fee?");
    await press(9);
    expect(db.vitals.eurobucks).toBe(600);
    expect(types().filter((t) => t === "skill_check")).toHaveLength(1);
  });

  it("payment survives a failed narration across midnight with no extra minutes", async () => {
    db.campaign.minute = 23 * 60;
    turns = [pitch()];
    await say("Pay me to MC for the crowd.");
    await expect(press(9)).rejects.toThrow(/did not script/);
    const saved = await loadLife(CAMPAIGN_ID);
    const roll = currentLifeRoll(saved.events)!;
    expect(lifeRollOutcome(roll, saved.events)?.summary).toMatch(/Earned 100eb/);
    expect(saved.clock).toEqual({ day: 4, minute: 60 });
    expect(saved.income?.earned).toBe(0);
    expect(saved.vitals.eurobucks).toBe(600);
    expect(types().filter((t) => t === "day_began")).toHaveLength(1);
    expect(types().filter((t) => t === "skill_check")).toHaveLength(1);
    expect(db.events.find((e) => e.type === "life_action")?.data).toMatchObject({
      day: 3,
      found: 100,
    });
  });
});
