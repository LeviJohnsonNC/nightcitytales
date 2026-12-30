/**
 * A friend who comes to trust the player, and what that is worth, played through: every kind of
 * friend, from the first evening of a campaign. Only the model is scripted and the database is a
 * stand-in, so the world moves by its own rules and every row is one the game wrote.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { friendOf, friendsOffered, generateJob, isOpenJob, seededRng } from "@/engine";
import { LEDGER_EVENTS, readFriendCame, readGrewCloser, readLifeFightMarks } from "@/engine/ledger";
import { arcSituationKey } from "@/features/campaign/arcs";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { noteCloser } from "@/features/campaign/closer";
import { causesFor, laidUp, turningOf } from "@/features/campaign/friendState";
import { noteVisit } from "@/features/campaign/homeGuests";
import { madeCharacter, seedWhere } from "@/features/campaign/__tests__/startingCharacter";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, makeCharacter, type Db } from "../../__tests__/lifeTurnHarness";
import type { GmAsk, GmTurn } from "../schema";
let db: Db = freshDb();
let turns: Partial<GmTurn>[] = [];
let asked: GmAsk[] = [];
let ground: Ground = { scene: null, fight: null };
const backend = vi.hoisted(() => async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend", () => backend());
vi.mock("@/lib/backend/campaigns", () => backend());
vi.mock("@/lib/backend/life", () => backend());
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema, turnSchema } = await import("../schema");
  const quiet = {
    ...{ speaker: "", area: "", after: "a look", scene: "Nothing stirs.", roll: null, go: null },
    earn: null,
    ...{ does: [], buys: [], pays: [], hands: [], call: "", offer: "none", job: null, story: null },
    ...{ time: "moments", where: "the door", met: [], remember: [], settled: [], numbers: [] },
    ...{ warmer: [], room: null, faces: [], noticed: [], threat: null, fight: null },
  };
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) => {
      const ask = askSchema.parse(data);
      asked.push(ask);
      const turn = turnSchema.parse({ ...quiet, ...turns.shift() });
      return answerGm(ask, "test-model", async () => ({ turn, servedModel: "served" }));
    },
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
const { liveTurn, loadLife, takeTheJob } = await import("../../lifeOps");
const { hauntPeople } = await import("../../lifeModel");
const { castHere } = await import("../../lifeContextOps");
const { callFriend, friendPage, warnedBy } = await import("../../friendOps");
const { feelingsOf, pendingFight, startLifeFight, settleLifeFight } = await import("../gmFightOps");
const { endStandoff } = await import("../standoffOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { FightKeeper } = await import("@/features/skirmish/fightOps");
const { postHookOffer } = await import("../../postHookOffer");
const { resume, savedFight } = await import("@/features/skirmish/fightState");

const FRIENDS = [
  'Teodora "Teo" Vasquez',
  "Nnamdi Cole",
  "Sasha Bright-Ito",
  "Wren Kovalenko",
  'Beniamino "Benny" Sarto',
  "Halima Osei",
];
const load = () => loadLife(CAMPAIGN_ID);
const say = async (words: string, turn: Partial<GmTurn> = {}) => {
  turns = [turn];
  await liveTurn(await load(), words);
  return asked.at(-1)!;
};
const row = () => db.npcs.find((n) => castMemberFrom(n)?.role === "friend")!;
const key = () => row().npc_id!;
const page = async () => friendPage(await load(), key())!;
const told = (ask: GmAsk) => ask.contacts.find((c) => c.id === key())?.trust;
const grew = () =>
  db.events.filter((e) => e.type === LEDGER_EVENTS.grewCloser).map((e) => readGrewCloser(e.data)!);
const steps = () => grew().filter((g) => "step" in g);

async function begin(friend: string) {
  const seed = seedWhere((s) => friendsOffered(s).includes(friend));
  db = freshDb({ day: 1, location: "g6" });
  db.character = madeCharacter({ seed, friend });
  ground = { scene: null, fight: null };
  await load();
  expect(row().name).toBe(friend);
}
/** Say you'll do something for them, and do it. */
async function keepWord(thing = "lamp") {
  await say(`Tell ${friendOf(row().name)!.calls} I'll fix the ${thing} today`, {
    remember: [{ who: key(), what: "promise", fact: `fix the ${thing}`, days: 0 }],
    met: [key()],
  });
  const open = (await say(`Fix the ${thing}`)).between!;
  await say("There, it's fixed", {
    settled: [{ id: open.find((m) => m.what.includes(thing))!.id, how: "kept" }],
  });
}
/** Two real things, on the first two days: their word, and the trouble that came on the second. */
async function trusted(friend: string) {
  await begin(friend);
  await keepWord();
  db.campaign.day = 2;
  await say("Look around");
  await say("What's going on with you?", { met: [key()] });
  expect((await page()).trusts, friend).toBe(true);
}

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => {
  vi.spyOn(Math, "random").mockImplementation(seededRng(2045));
  turns = [];
  asked = [];
});

describe("coming to trust the player", () => {
  it.each(FRIENDS)("%s does in two days, with no job and no fight", async (friend) => {
    await begin(friend);
    const start = await page();
    expect(start).toMatchObject({ trusts: false, been: [], offer: null });
    expect(start.hint).toBeTruthy();
    expect(told(await say("Evening", { met: [key()] }))).toBeUndefined();

    await keepWord();
    expect((await page()).been).toHaveLength(1);
    expect(steps()).toEqual([]);

    db.campaign.day = 2;
    await say("Look around");
    expect((await load()).situations.map((s) => s.key)).toContain(arcSituationKey(key()));
    expect((await page()).hint).toContain("Something is going on");
    await say("What's going on with you?", { met: [key()] });
    const now = await page();
    expect(now).toMatchObject({ trusts: true, hint: expect.any(String), now: null });
    expect(now.been).toHaveLength(2);
    expect(now.offer).not.toBeNull();
    expect(db.campaign.day).toBe(2);
    expect(db.events.some((e) => /mission_started|life_fight/.test(e.type))).toBe(false);
  });

  it("is written down once, however many tabs are open", async () => {
    await begin("Wren Kovalenko");
    row().disposition = 2;
    await noteVisit(CAMPAIGN_ID, 1, key(), "warmer");
    await noteVisit(CAMPAIGN_ID, 1, key(), "warmer");
    await Promise.all([load(), load(), load()]);
    await keepWord();
    await keepWord("sink");
    await Promise.all([load(), load(), load()]);
    expect(grew().map((g) => ("moment" in g ? g.moment : "step" in g ? g.step : "shown"))).toEqual([
      ...["evening", "word", "trust"],
    ]);
  });

  it("shows it once, in a scene they are in, and has the step whether they do or not", async () => {
    await trusted("Nnamdi Cole");
    // They are not in this one, so nothing is asked of it.
    const away = await say("Look out of the window", { scene: "Rain." });
    expect(told(away)).toMatchObject({ is: expect.any(String) });
    // On the phone they are.
    const call = { scene: "Nnamdi picks up.", call: key(), met: [key()] };
    await say("Call Nnamdi", call);
    const on = await say("How are you?", { ...call, scene: "A long quiet on the line." });
    expect(told(on)!.showIt).toBeTruthy();
    expect(grew().some((g) => "shown" in g)).toBe(false);
    await say("Still there?", { ...call, scene: "Nnamdi tells you where the spare key is." });
    expect(grew().filter((g) => "shown" in g)).toHaveLength(1);
    expect(told(await say("Thanks", call))!.showIt).toBeUndefined();
    expect((await page()).trusts).toBe(true);
  });

  it("shows it across a kitchen table as well, in a flat that is on no map", async () => {
    await trusted("Nnamdi Cole");
    const flat = { met: [key()], scene: "Nnamdi puts the kettle on." };
    const there = told(await say("How are you holding up?", flat))!;
    expect(there.showIt).toBeTruthy();
    expect(there.been.join(" ")).not.toMatch(/\byou\b/i);
    expect(grew().filter((g) => "shown" in g)).toHaveLength(1);
  });

  it("does not take a call for being there, nor somebody left behind", async () => {
    await trusted("Nnamdi Cole");
    await say("Call Nnamdi", { met: [key()], call: key(), scene: "It rings." });
    await say("Bye", { met: [key()], call: "", scene: "The line goes dead." });
    expect(told(await say("Look out of the window"))!.showIt).toBeUndefined();
  });

  it("shuts when things go bad between them, and opens again when they are put right", async () => {
    await trusted("Nnamdi Cole");
    db.vitals.hp_current -= 9;
    row().disposition = -1;
    expect((await page()).offer!.reason).toContain("Not while");
    expect((await page()).hint).toContain("bad between");
    expect(told(await say("Look around"))).toBeUndefined();
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    row().disposition = 0;
    expect((await page()).offer!.reason).toBeNull();
    expect(steps()).toHaveLength(1);
  });

  it("leaves a campaign from before as it was, and their friend still comes along", async () => {
    db = freshDb({ day: 40, location: "g6" });
    db.character = makeCharacter();
    ground = { scene: null, fight: null };
    const first = await load();
    const { eurobucks, hp_current } = first.vitals;
    expect(await page()).toMatchObject({ trusts: false, been: [] });
    expect(grew()).toEqual([]);
    // Whoever wants them dead has had a long time to think about it, and takes the first day.
    await say("Look around");
    db.campaign.day++;
    await say("Look around");
    await say(`What's going on with you, ${row().name.split(" ")[0]}?`, { met: [key()] });
    await keepWord();
    expect((await page()).trusts).toBe(true);
    const now = (await load()).vitals;
    expect([now.eurobucks, now.hp_current]).toEqual([eurobucks, hp_current]);
  });

  it("counts asking after them, whatever else is going on that week", async () => {
    await begin("Halima Osei");
    db.campaign.day = 2;
    await say("Look around");
    // Somebody else's business is louder.
    const other = { ...db.situations.find((s) => s.situation_key === arcSituationKey(key()))! };
    db.situations.push({
      ...other,
      ...{ id: "loud", situation_key: "moved_x", npc_key: "x", severity: 5, title: "Louder" },
    });
    expect((await load()).current?.key).toBe("moved_x");
    await say("Look around", { met: [key()] });
    expect((await page()).been).toEqual([]);
    await say("What's going on, Halima?", { met: [key()] });
    const last = db.events.filter((e) => e.type === "life_narration").at(-1)!;
    expect(last.data).toMatchObject({ situationKey: arcSituationKey(key()) });
    expect((await page()).been).toHaveLength(1);
  });

  it("is not a thing the dead do", async () => {
    await trusted("Nnamdi Cole");
    row().status = "dead";
    expect(friendPage(await load(), key())).toBeNull();
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
  });
});

const came = () => db.events.filter((e) => e.type === LEDGER_EVENTS.friendCame);
const swing = {
  ...{ because: "attacked", words: "punch the bouncer", wants: "beat", crowd: "few", others: [] },
  against: [
    {
      ...{ who: "the bouncer", kind: "fists", as: "street" },
      ...{ gender: "", color: "", hair: "", hair_color: "", by: "" },
    },
  ],
  ground: { at: "here", light: "lamps", walls: "brick", state: "worn", weather: "dry", things: [] },
} as unknown as GmTurn["fight"];

describe("what they do for the player", () => {
  it.each(["Nnamdi Cole", 'Beniamino "Benny" Sarto'])("%s sees to a wound", async (friend) => {
    await trusted(friend);
    expect((await page()).offer!.reason).toContain("nothing wrong with you");
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    expect(came()).toHaveLength(0);
    db.vitals.hp_current -= 12;
    const [hp, minute] = [db.vitals.hp_current, db.campaign.minute];
    const out = await callFriend(CAMPAIGN_ID, key());
    expect(out.ok).toBe(true);
    expect(db.vitals.hp_current).toBeGreaterThan(hp);
    expect(db.campaign.minute).toBe(minute + 60);
    // Asked again, from the other tab: once a week.
    const again = await callFriend(CAMPAIGN_ID, key());
    expect(again).toMatchObject({ ok: false, reason: expect.stringContaining("this week") });
    expect(came()).toHaveLength(1);
    db.campaign.day += 7;
    db.vitals.hp_current = hp;
    expect((await page()).offer!.reason).toBeNull();
  });

  it("is the same thing typed as pressed", async () => {
    await trusted("Nnamdi Cole");
    db.vitals.hp_current -= 12;
    const patch = { what: "patch_up", with: key(), much: 0 } as const;
    await say("Nnamdi, can you see to this?", { met: [key()], does: [patch] });
    expect(came()).toHaveLength(1);
    expect(readFriendCame(came()[0]!.data)).toMatchObject({ who: key(), what: "patch" });
    expect((await page()).offer!.reason).toContain("this week");
  });

  it.each(['Teodora "Teo" Vasquez', "Wren Kovalenko", "Halima Osei"])(
    "%s has nothing to look over without a job",
    async (friend) => {
      await trusted(friend);
      expect((await page()).offer!.reason).toBe("You're not on a job.");
      expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
      expect(came()).toHaveLength(0);
    },
  );

  it("Sasha comes when called, stands there, and it is a fight the two of them were in", async () => {
    await trusted("Sasha Bright-Ito");
    expect((await page()).offer!.reason).toContain("about to come to a fight");
    await say("punch the bouncer", { fight: swing });
    expect((await page()).offer!.reason).toBeNull();
    // How they feel does not come into it: they said they would.
    row().disposition = 0;
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    expect(came()).toHaveLength(1);
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const mine = Object.values(resume(live, savedFight(live)!).fighters).filter(
      (f) => f.side === "you",
    );
    expect(mine).toHaveLength(2);
    const saved = savedFight(live)!;
    const end = structuredClone(resume(live, saved));
    for (const f of Object.values(end.fighters)) if (f.side === "them") f.down = true;
    end.outcome = "won";
    await new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined).keep({
      state: end,
      events: [],
    });
    await settleLifeFight(CAMPAIGN_ID);
    const settled = db.events.find((e) => e.type === "life_fight_settled")!;
    expect(readLifeFightMarks(settled.data)?.beside).toEqual([key()]);
    expect((await page()).been.at(-1)!.says).toContain("stood in the same fight");
  });

  it.each(['Teodora "Teo" Vasquez', "Wren Kovalenko", "Halima Osei"])(
    "%s finds a way round something on the job they are on",
    async (friend) => {
      await trusted(friend);
      const mission = [...Array(200).keys()].map(generateJob).find(isOpenJob)!;
      await postHookOffer(CAMPAIGN_ID, "life", mission);
      await takeTheJob(await load());
      expect((await page()).offer!.reason).toBeNull();
      const out = await callFriend(CAMPAIGN_ID, key());
      expect(out.ok && out.summary).toContain("looked the job over");
      const [move] = db.events.filter((e) => e.type === "job_moved").slice(-1);
      expect((move!.data as { job: { learned: string[] } }).job.learned).toHaveLength(1);
      expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
      expect(came()).toHaveLength(1);
    },
  );

  it("is a call wasted when they talk their way out, and nobody has fought", async () => {
    await trusted("Sasha Bright-Ito");
    await say("punch the bouncer", { fight: swing });
    await callFriend(CAMPAIGN_ID, key());
    const facing = pendingFight((await load()).events)!;
    turns = [{}];
    await endStandoff(CAMPAIGN_ID, { fight: (facing as { id: string }).id, move: "leave" });
    const end = db.events.find((e) => e.type === "life_fight_settled")!;
    expect(readLifeFightMarks(end.data)?.quiet).toBe(true);
    await load();
    expect(grew().some((g) => "moment" in g && g.moment === "fight")).toBe(false);
  });
});

/** A fight with them beside the player, and how it came out for them. */
async function fought(how: "saved" | "floor" | "lost") {
  row().disposition = 1;
  await say("punch the bouncer", { fight: swing });
  expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
  await startLifeFight(CAMPAIGN_ID);
  const live = (await loadLiveEncounter())!;
  const saved = savedFight(live)!;
  const end = structuredClone(resume(live, saved));
  const them = Object.values(end.fighters).find((f) => f.side === "you" && f.id !== "you")!;
  const { id } = them;
  const [voice] = end.voices ?? [];
  const pair = end.pair?.id;
  for (const f of Object.values(end.fighters)) if (f.side === "them") f.down = true;
  if (how !== "saved") Object.assign(them, { down: true, hp: 0 });
  if (how === "floor") them.bleeding = 2;
  if (how === "lost") them.beyond = true;
  end.outcome = "won";
  const down = { type: "down", id, by: "them", beyond: false, bleeds: 3 } as const;
  await new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined).keep({
    state: end,
    events: [
      down,
      ...(how === "saved"
        ? [
            {
              type: "raise" as const,
              id: "you",
              targetId: id,
              at: end.fighters["you"]!.tile,
              hp: 9,
            },
          ]
        : how === "lost"
          ? [{ type: "lost" as const, id }]
          : []),
    ],
  });
  expect(voice?.id).toBe(id);
  asked = [];
  turns = [];
  await settleLifeFight(CAMPAIGN_ID);
  return { pair, id, knows: voice!.knows };
}
const nowOf = (ask: GmAsk) => ask.contacts.find((c) => c.id === key())?.now;

describe("going down beside the player", () => {
  it("is days in a bed once somebody got to them, and they can be found there and nowhere else", async () => {
    await trusted("Sasha Bright-Ito");
    const { knows, pair } = await fought("saved");
    expect(knows).toEqual(["word", "trouble"]);
    expect(pair).toBeUndefined();
    const { day } = db.campaign;
    const bed = laidUp(row(), day)!;
    expect(bed.until - day).toBe(3);
    // Coming back for somebody is worth something to them.
    expect(row().disposition).toBe(2);
    const at = await page();
    expect(at.now!.says).toContain(`until day ${bed.until}`);
    expect(at.offer!.reason).toContain("laid up");
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    expect(nowOf(await say("Look around"))).toContain("In a bed at");
    const bundle = await load();
    const [found] = hauntPeople(bundle.npcs, bundle.campaign).filter((p) => p.key === key());
    expect(found).toMatchObject({ haunts: [bed.at], laidUp: true });
    // At any hour, and before anybody else who happens to be in.
    for (const minute of [200, 700, 1300]) {
      db.campaign.location_key = bed.at;
      db.campaign.minute = minute;
      expect(castHere(await load())?.key).toBe(key());
    }
    db.campaign.day = bed.until;
    expect((await page()).now).toBeNull();
    expect(nowOf(await say("Look around"))).toBeUndefined();
  });

  it("is longer when nobody did, and they still live", async () => {
    await trusted("Sasha Bright-Ito");
    await fought("floor");
    expect(row().status).not.toBe("dead");
    expect(laidUp(row(), db.campaign.day)!.until - db.campaign.day).toBe(5);
    expect(row().disposition).toBe(1);
  });

  it("is the end of them once the count runs out, and the game goes on without them", async () => {
    await trusted("Sasha Bright-Ito");
    const [who, name] = [key(), row().name];
    await fought("lost");
    const dead = db.npcs.find((n) => n.npc_id === who)!;
    expect(dead.status).toBe("dead");
    expect(friendPage(await load(), who)).toBeNull();
    for (let day = 0; day < 12; day++) {
      db.campaign.day++;
      const ask = await say("Look around");
      expect(ask.contacts.some((c) => c.id === who)).toBe(false);
      const { situations, hook, wire, sheet, guests } = await load();
      expect(situations.filter((s) => s.status === "live" && s.key.includes(who))).toEqual([]);
      expect(hook ?? wire).toBeTruthy();
      expect(sheet).toBeInstanceOf(Array);
      expect(guests.here).toEqual([]);
    }
    expect((await load()).dead.some((d) => d.name === name)).toBe(true);
    // Nobody takes their place.
    expect(db.npcs.some((n) => n.status !== "dead" && castMemberFrom(n)?.role === "friend")).toBe(
      false,
    );
  });
});

describe("somebody who would bleed for the player", () => {
  const four = ["evening", "secret"] as const;
  async function close() {
    await trusted("Sasha Bright-Ito");
    for (const moment of four)
      await noteCloser(CAMPAIGN_ID, { who: key(), day: 2, moment }, row().name);
    await load();
  }
  it("gets there on four different things, shows that too, and has a move for two in a fight", async () => {
    await close();
    expect(steps().map((g) => "step" in g && g.step)).toEqual(["trust", "bleed"]);
    const flat = { met: [key()], scene: "Sasha puts the kettle on." };
    expect(told(await say("How are you holding up?", flat))!.showIt).toContain("bleed");
    expect(grew().at(-1)).toMatchObject({ shown: "bleed" });
    expect(told(await say("Thanks", flat))!.showIt).toBeUndefined();
    // The one thing left is theirs to ask, and the card says so.
    expect(await page()).toMatchObject({
      trusts: true,
      hint: expect.stringContaining("will need you"),
    });
    const { pair, id } = await fought("saved");
    expect(pair).toBe(id);
  });
});

describe("somebody the player ran into", () => {
  it("can come to trust them and goes no further, so a dead friend is not the end of it", async () => {
    await begin("Nnamdi Cole");
    db.npcs.push({
      ...row(),
      ...{ id: "met-1", npc_id: "ines", name: "Ines", disposition: 1 },
      data: { met: { is: "the welder", was: { who: "the welder", at: "g6" }, day: 1 } },
    });
    const ines = async () => friendPage(await load(), "ines");
    expect(await ines()).toMatchObject({ trusts: false, hint: expect.any(String) });
    for (const moment of ["word", "evening", "fight", "job"] as const)
      await noteCloser(CAMPAIGN_ID, { who: "ines", day: 1, moment }, "Ines");
    expect(await ines()).toMatchObject({ trusts: true, hint: null, step: "They trust you" });
    expect((await ines())!.offer).not.toBeNull();
    expect(steps()).toHaveLength(1);
  });
});

describe("turning on the player", () => {
  const status = (k: string) => db.situations.find((s) => s.situation_key === k)?.status;
  const warned = async () => (await load()).npcs.flatMap((n) => turningOf(n) ?? []);
  /** Promised, and the day went by. */
  async function letDown() {
    await trusted("Nnamdi Cole");
    await say("Tell Nnamdi I'll fix the sink", {
      remember: [{ who: key(), what: "promise", fact: "fix the sink", days: 1 }],
      met: [key()],
    });
    for (let i = 0; i < 8 && !causesFor(row(), (await load()).memories).length; i++) {
      db.campaign.day++;
      await say("Look around");
    }
    expect(causesFor(row(), (await load()).memories)).toHaveLength(1);
  }

  it("takes a broken word and feelings at the bottom, then a warning, then days", async () => {
    await letDown();
    row().disposition = -1;
    db.campaign.day++;
    await say("Look around");
    expect(await warned()).toEqual([]);
    row().disposition = -2;
    db.campaign.day++;
    await say("Look around");
    const [first] = await warned();
    expect(first).toMatchObject({ at: "warned", why: "word" });
    const [card] = warnedBy(await load());
    expect(card!.says).toContain("you didn't");
    expect(status(`turning_${key()}`)).toBe("live");
    expect(nowOf(await say("Look around"))).toContain("Close to turning");
    db.campaign.day += 3;
    await say("Look around");
    expect((await warned())[0]!.at).toBe("warned");
    db.campaign.day++;
    await say("Look around");
    expect((await warned())[0]!.at).toBe("turned");
    expect(row().disposition).toBe(-3);
    expect(status(`turning_${key()}`)).toBe("resolved");
    expect(status(`grudge_${key()}`)).toBe("live");
    expect(await page()).toMatchObject({ trusts: false, offer: null, now: { bad: true } });
    expect(feelingsOf(db.npcs, db.campaign.day)[key()]).toBeUndefined();
    expect(nowOf(await say("Look around"))).toContain("against them");
  });

  it("is over with when it is put right in time", async () => {
    await letDown();
    row().disposition = -3;
    db.campaign.day++;
    await say("Look around");
    row().disposition = -1;
    db.campaign.day++;
    await say("Look around");
    expect((await warned())[0]!.at).toBe("over");
    expect(status(`turning_${key()}`)).toBe("resolved");
    expect(warnedBy(await load())).toEqual([]);
    // Bad feelings after that are only bad feelings.
    row().disposition = -3;
    db.campaign.day += 9;
    await say("Look around");
    expect((await warned())[0]!.at).toBe("over");
  });

  it("does not come of feelings alone", async () => {
    await trusted("Nnamdi Cole");
    for (let i = 0; i < 12; i++) {
      row().disposition = -3;
      db.campaign.day++;
      await say("Look around");
    }
    expect(await warned()).toEqual([]);
  });
});
