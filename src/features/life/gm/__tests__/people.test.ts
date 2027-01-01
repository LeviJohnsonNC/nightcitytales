/**
 * People who remember the player, end to end over an in-memory campaign.
 *
 * Only the model is scripted. What it says was said goes through the server's own
 * reading, the ledger and the real world tick, and comes back in the next packet.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { everyMatter, openMatters, readHomeMoment, readHomeSequence } from "@/engine";
import { acquaintanceOf, peopleRemember } from "@/features/campaign/people";
import { buryTheDead, readTheDead } from "@/features/campaign/theDead";
import { runWorldTick } from "@/features/campaign/worldTick";
import { alsoHereAt, faceOfContact } from "@/features/life/alsoHere";
import {
  cameIn,
  NO_GUESTS,
  seeOut,
  sharedWith,
  welcome,
  withHousehold,
  type KeptGuests,
} from "@/engine/homeRoom";
import { homeOf } from "@/features/campaign/home";
import { HOME_ROOM_FLAG } from "@/features/campaign/homeRoom";
import { homeInLife } from "../../homeEvening";
import { PACKET_BUDGET } from "@/features/narration/packetBudget";
import { callersOf, HOME_GUESTS_FLAG, HOME_VISIT, noteVisit } from "@/features/campaign/homeGuests";
import { hauntPeople, lifePeople } from "../../lifeModel";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let turns: GmTurn[] = [];
type Packet = {
  people: { id: string; name?: string; feelsAboutThem?: number }[];
  contacts: {
    id: string;
    name: string;
    standing?: string;
    hereTonight?: string;
    alsoId?: string;
    readsAs?: string;
  }[];
  remembered: Record<string, string[]>;
  between?: { id: string; who: string; what: string; when: string }[];
  arriving?: string;
};
let packets: Packet[] = [];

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
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema } = await import("../schema");
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) =>
      answerGm(askSchema.parse(data), "test-model", async (packet) => {
        packets.push(packet as Packet);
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

const { liveTurn, loadLife } = await import("../../lifeOps");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "a chat",
  scene: "A glass slides across the bar.",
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
  time: "moments",
  where: "the bar",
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
const load = () => loadLife(CAMPAIGN_ID);
/** The player says something, the GM answers with this, and here is what it was shown. */
async function say(text: string, over: Partial<GmTurn> = {}): Promise<Packet> {
  turns = [said(over)];
  await liveTurn(await load(), text);
  return packets.at(-1)!;
}
const promise = (who: string, days = -1) => ({
  remember: [{ who, what: "promise" as const, fact: "bring her amp back", days }],
});
const tomorrow = (days = 1) => {
  db.campaign.day += days;
};
const row = (key: string) => db.npcs.find((n) => n.npc_id === key)!;
/** Everybody in the phone who is not one of the six. */
const met = () => db.npcs.filter((n) => n.npc_id!.startsWith("met_"));

// Club Atlantis has people of its own. This one has only the staff any bar has.
const BAR = "g2";
const TENDER = "dive-bar-tender";

beforeEach(() => {
  db = freshDb({ location: "g6" });
  turns = [];
  packets = [];
  // Nobody stirs in the night, and nobody comes through, unless a test says so.
  vi.spyOn(Math, "random").mockReturnValue(0);
});
afterEach(() => void vi.restoreAllMocks());

describe("a promise", () => {
  it("is brought up next time, and keeping it is worth something", async () => {
    await say("Tell Gio I'll bring the amp back tomorrow", promise("gio", 1));
    tomorrow();
    const { between, people } = await say("Hey Gio, here's the amp");
    expect(people.find((p) => p.id === "gio")!.feelsAboutThem).toBeUndefined();
    expect(between).toEqual([
      expect.objectContaining({
        who: "gio",
        what: expect.stringContaining("bring her amp back"),
        when: "today",
      }),
    ]);
    const next = await say("There you go", { settled: [{ id: between![0]!.id, how: "kept" }] });
    expect(next.between).toHaveLength(1);
    const after = await say("How's it sound?");
    expect(after.between).toBeUndefined();
    expect(after.people.find((p) => p.id === "gio")!.feelsAboutThem).toBe(1);
    expect(after.remembered["gio"]![0]).toMatch(/In the end you did$/);
  });

  it("does not follow the player to another bar, unless the person can", async () => {
    await say("I'll bring it back, Gio", promise("gio", 1));
    db.campaign.location_key = BAR;
    expect((await say("Evening")).between).toBeUndefined();
  });

  it("is only ever the player's own", async () => {
    turns = [said(promise("gio", 1))];
    await liveTurn(await load(), "", { minutes: 0 });
    expect(everyMatter(peopleRemember(await load()))).toEqual([]);
  });

  it("cannot be settled by an id the player was never shown", async () => {
    await say("I'll bring it back, Gio", promise("gio", 1));
    const { id } = everyMatter(peopleRemember(await load()))[0]!;
    db.campaign.location_key = BAR;
    await say("Evening", { settled: [{ id, how: "kept" }] });
    expect(openMatters(peopleRemember(await load()), 3)).toHaveLength(1);
  });
});

describe("a stranger who becomes somebody", () => {
  const swap = () =>
    say("Ask Ines for her number", {
      numbers: [{ who: "Ines", is: "mends amps over the laundry, shaved head, red overalls" }],
      ...promise("Ines", 1),
      warmer: [{ who: "Ines", by: 1 }],
    });

  it("is in the player's phone, with their own face and what was said", async () => {
    await swap();
    const ines = row("met_ines");
    expect(ines).toMatchObject({ name: "Ines", disposition: 1 });
    expect(acquaintanceOf(ines)).toMatchObject({
      was: { who: "Ines", at: "g6" },
      look: { hair: "bald" },
    });
    // Across town, she is on the phone and what is between them came along.
    db.campaign.location_key = BAR;
    const { contacts, between } = await say("Call Ines about the amp");
    const phoned = contacts.find((c) => c.id === "met_ines")!;
    expect(phoned).toMatchObject({ name: "Ines", feelsAboutThem: 1 });
    expect(phoned.standing).toBe(
      "Mends amps over the laundry, shaved head, red overalls. You met at Club Atlantis on day 3.",
    );
    expect(between).toEqual([expect.objectContaining({ who: "met_ines", when: "tomorrow" })]);
  });

  it("is only ever one person", async () => {
    await swap();
    await swap();
    await say("Text ines", { warmer: [{ who: "ines", by: 1 }], met: ["Ines"] });
    expect(met()).toHaveLength(1);
    expect(row("met_ines").disposition).toBe(3);
    expect(everyMatter(peopleRemember(await load()))).toHaveLength(1);
  });

  it("needs a name before anybody can call them", async () => {
    await say("Get the bouncer's number", { numbers: [{ who: "the bouncer", is: "huge" }] });
    expect(met()).toEqual([]);
  });

  it("can be run into again, and nags nobody by going quiet", async () => {
    await swap();
    const bundle = await load();
    const ines = hauntPeople(bundle.npcs, bundle.campaign).find((p) => p.key === "met_ines");
    expect(ines).toMatchObject({ role: "met" });
    expect(ines!.haunts).toContain("g6");
    db.campaign.day += 40;
    const later = await load();
    expect(lifePeople(later.npcs, 43).some((p) => p.key === "met_ines")).toBe(true);
    expect(later.situations.some((s) => s.key === "person_met_ines")).toBe(false);
    expect(later.situations.some((s) => s.key.startsWith("person_"))).toBe(true);
  });

  it("happens by itself, to somebody they keep coming back to", async () => {
    const warm = {
      warmer: [{ who: "Dex", by: 1 }],
      remember: [{ who: "Dex", what: "fact" as const, fact: "Drives nights.", days: -1 }],
    };
    await say("Buy Dex a drink", warm);
    expect(met()).toEqual([]);
    tomorrow();
    await say("Dex! Another one?", warm);
    expect(row("met_dex")).toMatchObject({ name: "Dex", disposition: 2 });
    expect(acquaintanceOf(row("met_dex"))!.is).toBe("Drives nights.");
  });

  it("is still behind the bar when they are the bartender", async () => {
    db.campaign.location_key = BAR;
    const here = alsoHereAt(CAMPAIGN_ID, BAR).people.map((p) => p.subject);
    expect(here).toContain(TENDER);
    await say("Swap numbers with the bartender", {
      scene: "“Ines,” she says.",
      faces: [{ id: TENDER, gender: "", name: "Ines" }],
      numbers: [{ who: TENDER, is: "tends bar, never smiles" }],
    });
    const { people, contacts } = await say("Hi Ines", { met: ["Ines"] });
    expect(people.some((p) => p.id === TENDER)).toBe(false);
    expect(contacts[0]).toMatchObject({ id: "met_ines", hereTonight: "yes" });
    expect(contacts[0]!.readsAs).toBeTruthy();
    expect(faceOfContact(CAMPAIGN_ID, row("met_ines"))).toMatch(/dive-bar-tender.*-face\.webp$/);
    const originalFace = faceOfContact(CAMPAIGN_ID, row("met_ines"));
    expect(row("met_ines").data).toMatchObject({ portraitFace: expect.any(String) });
    expect(faceOfContact(CAMPAIGN_ID, structuredClone(row("met_ines")))).toBe(originalFace);

    // The GM is told one name for one person, and the player still sees the face.
    expect(contacts[0]!.alsoId).toBeUndefined();
    expect(db.events.at(-1)!.data).toMatchObject({ walkOns: [{ subject: TENDER, name: "Ines" }] });
    db.campaign.location_key = "g6";
    expect((await say("Evening")).contacts[0]!.hereTonight).toBeUndefined();
  });

  it("stays dead under both names", async () => {
    db.campaign.location_key = BAR;
    await say("Swap numbers with the bartender", {
      faces: [{ id: TENDER, gender: "", name: "Ines" }],
      scene: "“Ines,” she says.",
      numbers: [{ who: TENDER, is: "tends bar" }],
      ...promise(TENDER, 1),
    });
    const bundle = await load();
    expect(openMatters(peopleRemember(bundle), 3)).toHaveLength(1);
    await buryTheDead({
      campaignId: CAMPAIGN_ID,
      npcs: bundle.npcs,
      people: [{ id: "met_ines", name: "Ines" }],
      at: "o3",
      day: 3,
    });
    expect(readTheDead(db.flags).map((d) => d.id)).toEqual(["met_ines", TENDER]);
    const { people, contacts, between } = await say("Where's Ines?");
    expect(people.some((p) => p.id === TENDER)).toBe(false);
    expect(contacts.some((c) => c.id === "met_ines")).toBe(false);
    // Nobody is waiting on a promise to her any more.
    expect(between).toBeUndefined();
    expect(openMatters(peopleRemember(await load()), 3)).toEqual([]);
  });
});

describe("money lent", () => {
  const lend = (amount: number, text: string) =>
    say(text, {
      numbers: [{ who: "Ines", is: "mends amps" }],
      pays: [{ amount, to: "Ines" }],
      remember: [{ who: "Ines", what: "owes_you", fact: "pay it back", days: 2 }],
    });

  it("comes back in full when they come through", async () => {
    await lend(100, "Lend Ines 100, she can pay me back in two days");
    expect(db.vitals.eurobucks).toBe(400);
    tomorrow(2);
    vi.mocked(Math.random).mockReturnValue(0.95);
    await say("Morning");
    expect(db.vitals.eurobucks).toBe(500);
    expect(db.events.some((e) => e.summary === "Ines paid you back 100eb")).toBe(true);
    const told = await say("Check my messages");
    expect(JSON.stringify(told)).toContain("paid back all 100eb");
    // Once.
    tomorrow();
    await say("Morning");
    expect(db.vitals.eurobucks).toBe(500);
  });

  it("is still in their pocket when they buy a drink the turn it lands", async () => {
    await lend(100, "Lend Ines 100");
    tomorrow(2);
    vi.mocked(Math.random).mockReturnValue(0.95);
    await say("A beer, please", { buys: [{ item: "beer", quantity: 1 }] });
    const beer = db.events.find((e) => /Amber beer/.test(e.summary ?? ""))!;
    expect(db.vitals.eurobucks).toBe(500 - (beer.data as { amount: number }).amount);
  });

  it("comes back when she hands it over in the scene, beside what the round cost", async () => {
    await lend(100, "Lend Ines 100");
    const { between } = await say("So, about that hundred?");
    await say("Cheers. Beer to celebrate", {
      settled: [{ id: between![0]!.id, how: "kept" }],
      buys: [{ item: "beer", quantity: 1 }],
    });
    const beer = db.events.find((e) => /Amber beer/.test(e.summary ?? ""))!;
    const { amount } = beer.data as { amount: number };
    expect(db.vitals.eurobucks).toBe(500 - amount);
  });

  it("is never money they did not have to lend", async () => {
    db.vitals.eurobucks = 30;
    await lend(1000, "Lend Ines 1000");
    expect(db.vitals.eurobucks).toBe(30);
    expect(everyMatter(peopleRemember(await load()))[0]!.lent).toBeUndefined();
  });
});

describe("the day it is due", () => {
  const tick = async () => {
    const bundle = await load();
    return runWorldTick({
      campaignId: CAMPAIGN_ID,
      day: bundle.clock.day,
      minute: bundle.clock.minute,
      npcs: bundle.npcs,
      situations: bundle.situations,
      people: peopleRemember(bundle),
      eurobucks: bundle.vitals.eurobucks,
    });
  };
  const live = () =>
    db.situations.filter((s) => s.status === "live" && s.situation_key.startsWith("moved_"));

  it("has them in touch once, and colder when it goes by", async () => {
    await say("Promise Ines", {
      numbers: [{ who: "Ines", is: "mends amps" }],
      ...promise("Ines", 1),
      warmer: [{ who: "Ines", by: 1 }],
    });
    tomorrow();
    expect((await tick()).personName).toBe("Ines");
    expect(live()[0]).toMatchObject({
      title: "Ines is counting on you today",
      npc_key: "met_ines",
    });
    tomorrow();
    // Whoever else is about that day, it is not Ines again.
    expect((await tick()).personName).not.toBe("Ines");
    tomorrow();
    expect((await tick()).personName).toBe("Ines");
    expect(
      live()
        .filter((s) => s.npc_key === "met_ines")
        .map((s) => s.title),
    ).toEqual(["You let Ines down"]);
    expect(row("met_ines").disposition).toBe(0);
  });

  it("still counts when they turn up with it the morning after", async () => {
    await say("Promise Ines", {
      numbers: [{ who: "Ines", is: "mends amps" }],
      ...promise("Ines", 1),
      warmer: [{ who: "Ines", by: 1 }],
    });
    tomorrow(3);
    const { id } = everyMatter(peopleRemember(await load()))[0]!;
    // Given up on in the night, before the player says a word.
    await say("Sorry I'm late. Here's your amp", { settled: [{ id, how: "kept" }] });
    expect(everyMatter(peopleRemember(await load()))[0]!.how).toBe("kept");
    expect(row("met_ines").disposition).toBe(1);
    expect(live()).toEqual([]);
  });

  it("does not forget the let-down when the scene goes well", async () => {
    await say("Promise Ines", {
      numbers: [{ who: "Ines", is: "mends amps" }],
      ...promise("Ines", 1),
      warmer: [{ who: "Ines", by: 1 }],
    });
    tomorrow(3);
    // Broken in the night, and then a good evening on top of it.
    await say("Buy Ines a drink", { warmer: [{ who: "Ines", by: 1 }] });
    expect(row("met_ines").disposition).toBe(1);
  });

  it("leaves the board as soon as it is done", async () => {
    await say("Promise Ines", {
      numbers: [{ who: "Ines", is: "mends amps" }],
      ...promise("Ines", 1),
    });
    tomorrow();
    await tick();
    expect(live()).toHaveLength(1);
    const { between, arriving } = await say("Hand her the amp");
    expect(arriving).toContain("Ines is counting on you today");
    await say("Here", { settled: [{ id: between![0]!.id, how: "kept" }] });
    expect(live()).toEqual([]);
  });
});

describe("somebody who has come round", () => {
  /** At home, with whoever these are let in. */
  async function home(roles: string[]) {
    db.campaign.location_key = homeOf(db).at;
    const { clock, npcs, homeVisit } = await load();
    const guests = roles.map((r) => callersOf(npcs).find((c) => c.role === r)!);
    let kept: KeptGuests = NO_GUESTS;
    for (const g of guests)
      kept = cameIn(kept, { ...g, who: g.key }, { ...clock, visit: homeVisit, seed: "s" });
    db.flags.push({
      campaign_id: CAMPAIGN_ID,
      flag: HOME_GUESTS_FLAG,
      value: JSON.parse(JSON.stringify(kept)),
    } as never);
    return guests;
  }
  it("is in the room for the GM, and may be who speaks", async () => {
    const [friend, fixer] = await home(["friend", "fixer"]);
    const packet = await say("How was the drive?", { speaker: friend!.key });
    const here = packet.contacts.filter((c) => c.hereTonight);
    expect(here.map((c) => c.id).sort()).toEqual([friend!.key, fixer!.key].sort());
    for (const c of here) expect(c.hereTonight).toMatch(/guest/);
    expect((packet as unknown as { you: { home: string } }).you.home).toContain(
      `asked in: ${friend!.name} and ${fixer!.name}`,
    );
  });
  it("keeps the actual guests, wall, furniture and game through the server limit without sending their JPEG", async () => {
    const visitors = await home(["friend", "fixer"]);
    const { room, at } = (await load()).homeRoom!;
    const photo = {
      id: "supper",
      day: 1,
      minute: 1080,
      frame: "brass",
      wall: "left",
      occasion: "friends",
      jpeg: "data:image/jpeg;base64,/9j/" + "abcD".repeat(2400),
      people: visitors.map(({ key, name }) => ({ key, name })),
    };
    db.flags.push({
      campaign_id: CAMPAIGN_ID,
      flag: HOME_ROOM_FLAG,
      value: {
        v: 1,
        rev: 1,
        by: "test",
        at,
        bill: null,
        charge: 0,
        tab: 0,
        room: { ...room, album: [photo] },
      },
    } as never);
    await say("I make dinner for everyone and we play cards.", {
      scene: "Everybody sits, eats and picks up a hand.",
      where: "at home",
    });
    const data = (await say("Who took that photo?", { where: "at home" })) as unknown as GmAsk;
    const words = data.you.home!;
    expect(words).toContain("photo on the left wall");
    expect(words).toContain("Cards with");
    expect(words).toContain("unfinished card game");
    expect(words).toMatch(/(mattress|bed|sink)/i);
    expect(JSON.stringify(data)).not.toMatch(/base64|abcDabcD/);
    const bundle = await load();
    expect(homeInLife(bundle)).toBe(words);
    const pet = { coat: 0, collar: null, since: 1, fond: 1, last: {}, sulk: 0, had: [] };
    const withPets = homeInLife({
      ...bundle,
      pets: {
        ...bundle.pets,
        here: [
          { ...pet, kind: "cat", name: "Midnight" },
          { ...pet, kind: "dog", name: "Detective Marlowe" },
        ],
      },
    });
    expect(withPets.length).toBeLessThanOrEqual(PACKET_BUDGET.homeChars);
    expect(withPets).toContain("Midnight");
    expect(withPets).toContain("Detective Marlowe");
    expect(withPets).toContain("Cards with");
    expect(withPets).toContain("photo on the left wall");
    expect(withPets).toMatch(/(mattress|bed|sink)/i);
    // Even a saved photo with three long, single-word names can't
    // crowd out the people now playing cards or cut a fact in half.
    const here = bundle.homeRoom!;
    const long = homeInLife({
      ...bundle,
      homeRoom: {
        ...here,
        room: {
          ...here.room,
          album: [
            {
              ...here.room.album![0]!,
              people: ["A", "B", "C"].map((key) => ({ key, name: key.repeat(145) })),
            },
          ],
        },
      },
    });
    expect(long.length).toBeLessThanOrEqual(PACKET_BUDGET.homeChars);
    expect(long).not.toMatch(/AAAA|BBBB|CCCC/);
    expect(long).toContain("Cards with");
    expect(long).toContain("unfinished card game");
    expect(long).toMatch(/(mattress|bed|sink)/i);
  });
  it("saves the whole evening on one narration and keeps the table for the next question", async () => {
    const visiting = await home(["friend", "fixer"]);
    const keys = visiting.map((g) => g.key);
    const before = await load();
    await say("I make dinner for everyone and we play cards.", {
      scene: "Everybody pulls up a chair and gets a bowl. You deal the first hand.",
      where: "at home",
    });
    const saved = await load();
    const event = saved.events.filter((e) => e.type === "life_narration").at(-1)!;
    const playing = readHomeSequence(event.data);
    expect(playing?.steps).toEqual([
      { kind: "dinner", keys },
      { kind: "cards", keys },
    ]);
    expect(saved.guests.kept.evening).toMatchObject({
      table: { kind: "cards", visit: before.homeVisit },
      left: { bowls: 3, cards: true },
    });
    expect(saved.events.filter((e) => e.type === HOME_VISIT)).toHaveLength(0);
    const question = (await say("Whose deal is it?", { where: "at home" })) as unknown as GmAsk;
    expect(question.you.home).toContain("Cards with");
    expect(question.you.home).toContain("dishes, an unfinished card game");
    const next = await load();
    expect(next.guests.kept.evening).toEqual(saved.guests.kept.evening);
    expect(
      readHomeSequence(next.events.filter((e) => e.type === "life_narration").at(-1)!.data),
    ).toBeNull();
    await say("I get up and tidy up.", { where: "at home" });
    const clean = await load();
    expect(clean.guests.kept.evening?.left).toBeUndefined();
    expect(clean.guests.kept.evening?.table).toBeUndefined();
  });
  async function beforeCoffee() {
    const [contact] = await home(["friend"]);
    const friend = { ...contact!, who: contact!.key, trusted: true, disposition: 2 };
    row(friend.key).disposition = 2;
    const { clock, guests, homeVisit } = await load();
    const now = { ...clock, seed: "s", visit: homeVisit };
    const key = welcome(guests.kept, friend, now, "key");
    tomorrow();
    const evening = { ...now, day: db.campaign.day, minute: 1140 };
    const moved = welcome(withHousehold(key, evening, [friend]), friend, evening, "move");
    const flag = db.flags.find((f) => f.flag === HOME_GUESTS_FLAG)!;
    flag.value = JSON.parse(JSON.stringify(moved));
    tomorrow();
    db.campaign.minute = 479;
    return friend;
  }

  it.each(["coffee", "call"])(
    "keeps a job message separate from a housemate’s invitation when choosing %s",
    async (choice) => {
      const { appendCampaignEvent, upsertSituation } = await import("@/lib/backend");
      const { currentAgentCall } = await import("../../lifeAgentCall");
      const { workMessage } = await import("../../jobReturn");
      const friend = await beforeCoffee();
      const { key, name } = callersOf((await load()).npcs).find((p) => p.role === "fixer")!;
      const day = db.campaign.day;
      const call = "How did they know which locker you used?";
      const fact = "You sold the case to another buyer.";
      const job = await appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "job_settled",
        summary: "A different buyer",
        data: {
          missionId: "the_case",
          day: day - 1,
          brokerKey: key,
          brokerName: name,
          jobAfter: { contacts: [{ key, name, fact, call }], places: [] },
        },
      });
      await upsertSituation(CAMPAIGN_ID, {
        situationKey: "moved_" + key,
        npcKey: key,
        category: "opportunity",
        severity: 3,
        title: name + " left a message",
        summary: "“" + call + "”",
        dueDay: day + 3,
        data: { why: "calls", matter: "work_" + job.id },
      });
      const message = async () => {
        const b = await load();
        return workMessage(b.situations, b.mapEvents, b.npcs, b.clock.day);
      };
      const pending = await message();
      expect(pending?.words).toBe(call);
      const packet =
        choice === "call"
          ? await say(pending!.draft, {
              call: key,
              met: [key],
              speaker: key,
              where: "at home",
              scene: "A mug rattles. The fixer waits for an answer.",
            })
          : await say("I'll join them on the couch.", {
              speaker: friend.key,
              where: "at home",
              scene: "A mug changes hands.",
            });
      expect((packet as unknown as GmAsk).you.home).toContain("is making coffee");
      const saved = await load();
      const moment = readHomeMoment(
        saved.events.filter((e) => e.type === "life_narration").at(-1)!.data,
      );
      if (choice === "call") {
        expect(JSON.stringify(packet)).toContain(call);
        expect(currentAgentCall(saved.events)?.contactKey).toBe(key);
        expect(moment).toBeFalsy();
        expect(saved.guests.kept.people[friend.key]?.mug).not.toBe(true);
        expect(await message()).toBeNull();
      } else {
        expect(moment).toMatchObject({ activity: "coffee", key: friend.key });
        expect(currentAgentCall(saved.events)).toBeFalsy();
        expect(await message()).toEqual(pending);
      }
    },
  );

  it("remembers a typed invitation before the stage opens, without extra turns, then recalls it next time", async () => {
    const friend = await beforeCoffee();
    const share = async () =>
      (await say("I'll join them on the couch.", {
        scene: "A mug changes hands.",
        speaker: friend.key,
        where: "at home",
      })) as unknown as GmAsk;
    const before = await share();
    expect(before.you.home).toContain("is making coffee");
    expect(before.you.home).toContain("jacket");
    const saved = await load();
    const row1 = saved.events.filter((e) => e.type === "life_narration").at(-1)!;
    expect(readHomeMoment(row1.data)).toMatchObject({
      activity: "coffee",
      key: friend.key,
      hosted: true,
      seat: "sofa",
    });
    expect(saved.guests.kept.people[friend.key]?.mug).toBe(true);
    expect(saved.events.filter((e) => e.type === HOME_VISIT)).toHaveLength(0);
    const after = (await say("Thanks.", { where: "at home" })) as unknown as GmAsk;
    expect(after.you.home).toContain("shared coffee");
    expect(after.you.home).not.toContain("is making coffee");
    tomorrow();
    db.campaign.minute = 480;
    await share();
    tomorrow();
    db.campaign.minute = 480;
    const third = (await say("No thanks.", { where: "at home" })) as unknown as GmAsk;
    expect(third.you.home).toContain("Your usual?");
    expect(third.you.home).toContain("coffee for two");
    const passed = await load();
    expect(
      readHomeMoment(passed.events.filter((e) => e.type === "life_narration").at(-1)!.data)
        ?.activity,
    ).toBe("pass");
    expect(passed.guests.kept.people[friend.key]?.memories?.coffee?.last).toBe(db.campaign.day - 1);
    expect(packets).toHaveLength(4);
    expect(row(friend.key).disposition).toBe(2);
  });
  it("recognizes a housemate before the apartment opens and respects recovery and time alone", async () => {
    const [contact] = await home(["friend"]);
    const friend = { ...contact!, who: contact!.key, trusted: true, disposition: 2 };
    const npc = row(friend.key);
    npc.disposition = 2;
    const { clock, guests, homeVisit } = await load();
    const now = { ...clock, seed: "s", visit: homeVisit };
    const key = welcome(guests.kept, friend, now, "key");
    db.campaign.day++;
    db.campaign.minute = 1140;
    const later = { ...now, day: db.campaign.day, minute: db.campaign.minute };
    const back = withHousehold(key, later, [friend]);
    const moved = welcome(back, friend, later, "move");
    const coffee = sharedWith(moved, friend.key, "coffee");
    const flag = db.flags.find((f) => f.flag === HOME_GUESTS_FLAG)!;
    flag.value = JSON.parse(JSON.stringify(coffee));
    const packet = await say("Can you pass the sugar?");
    expect(packet.contacts.find((p) => p.id === friend.key)?.hereTonight).toBe("yes");
    const homeDescription = (packet as unknown as GmAsk).you.home;
    expect(homeDescription).toContain("lives here");
    expect(homeDescription).toContain("shared coffee");
    const prior = npc.data;
    npc.data = { ...(prior as object), laidUp: { at: "g2", day: later.day, until: later.day + 2 } };
    expect((await load()).guests.here).toEqual([]);
    npc.data = prior;
    expect((await load()).guests.here.map((g) => g.key)).toEqual([friend.key]);
    flag.value = JSON.parse(JSON.stringify(seeOut(coffee, friend.key, later)));
    expect((await load()).guests.here).toEqual([]);
    expect(db.events.some((e) => e.type === HOME_VISIT)).toBe(false);
  });

  it("is not there once the player has gone out, or once they are dead", async () => {
    const [friend] = await home(["friend"]);
    expect((await load()).guests.here).toHaveLength(1);
    const lives = db.campaign.location_key;
    db.campaign.location_key = "g6" === lives ? "g2" : "g6";
    expect((await load()).guests.here).toEqual([]);
    db.campaign.location_key = lives;
    row(friend!.key).status = "dead";
    expect((await load()).guests.here).toEqual([]);
  });
  it("goes home when the visit is over, by the campaign's own clock", async () => {
    await home(["friend"]);
    expect((await load()).guests.here).toHaveLength(1);
    db.campaign.day += 1;
    expect((await load()).guests.here).toEqual([]);
  });
  it("thinks better of the player for a good evening, and the record says so once", async () => {
    const [friend] = await home(["friend"]);
    const was = row(friend!.key);
    was.disposition = 1;
    const { clock } = await load();
    await noteVisit(CAMPAIGN_ID, clock.day, friend!.key, "came");
    await noteVisit(CAMPAIGN_ID, clock.day, friend!.key, "warmer");
    expect(row(friend!.key).disposition).toBe(2);
    expect(db.events.filter((e) => e.type === HOME_VISIT).map((e) => e.summary)).toEqual([
      `${friend!.name} came over.`,
      `A good time at home with ${friend!.name}, who thinks better of you for it.`,
    ]);
    // And nobody has gone quiet on somebody they had round today.
    expect((was.data as { lastSeenDay?: number }).lastSeenDay).toBe(clock.day);
    // As far as an evening in takes anybody.
    await noteVisit(CAMPAIGN_ID, clock.day, friend!.key, "warmer");
    expect(row(friend!.key).disposition).toBe(2);
  });
});
