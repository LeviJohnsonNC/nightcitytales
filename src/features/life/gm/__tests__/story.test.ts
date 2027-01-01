/**
 * One of the big jobs, played from the call to the wrap-up.
 *
 * Only the model is scripted. The offer, what the GM is told and when, what its answers are
 * allowed to do, the dice, the fights, the ending and the settlement are the shipping code
 * over an in-memory campaign.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_START, STORIES, type Story } from "@/engine";
import { FLAVOR_SUBJECTS } from "@/features/cast/flavorArt";
import { STAYING_VIGILANT as story } from "@/engine/stories/stayingVigilant";
import { cardTakenEventData, readGmNotes, readFinishedWith, readStoryEnd } from "@/engine/ledger";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import { isOpenRun } from "../../lifeJob";
import { storyCard, storyInWords } from "../../lifeStory";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let turns: (GmTurn | Error)[] = [];
let packets: Record<string, unknown>[] = [];
let ground: Ground = { scene: null, fight: null };

const backend = vi.hoisted(() => async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
// One that is not the first there is, so that it is this one that comes up.
vi.mock("@/engine", async (original) => ({
  ...(await original<object>()),
  nextStory: ({ jobs }: { jobs: number }, seen: string[]) =>
    seen.includes(story.id) || jobs < story.from.jobs ? null : story,
}));
vi.mock("@/lib/backend", () => backend());
vi.mock("@/lib/backend/campaigns", () => backend());
vi.mock("@/lib/backend/life", () => backend());
vi.mock("@/lib/backend/chatInventory", () => ({
  listSceneItems: async () => [],
  putSceneItems: vi.fn(async () => {}),
}));
vi.mock("../../lifeTurn.server", () => ({ lifeTurnFn: vi.fn() }));
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema } = await import("../schema");
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) =>
      answerGm(askSchema.parse(data), "test-model", async (packet) => {
        packets.push(packet as Record<string, unknown>);
        const turn = turns.shift();
        if (!turn) throw new Error("The GM was asked for a turn the test did not script.");
        if (turn instanceof Error) throw turn;
        return { turn, servedModel: "served" };
      }),
  };
});
vi.mock("@/features/campaign/oracles", async (original) => ({
  ...(await original<object>()),
  askOracle: vi.fn(async () => {}),
  answerPendingQuestion: vi.fn(async () => null),
  consultWire: vi.fn(async () => ({ offered: true })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
vi.mock("@/features/campaign/worldTick", async (original) => ({
  ...(await original<object>()),
  runWorldTick: vi.fn(async () => {}),
}));

const { commitLifeCheck, liveTurn, loadLife, settleOpenJob, takeTheJob, pushHook } =
  await import("../../lifeOps");
const { pendingFight, settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { bringAlong } = await import("../../lifeStoryOps");
const { endStandoff } = await import("../standoffOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { saveLiveEncounter } = await import("@/features/campaign/encounterState");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "the job",
  scene: "Rain ticks on the glass.",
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
  where: "the front",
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
const doing = (...did: string[]) => said({ story: { did, quits: false } });
const trying = (step: string, over: Partial<NonNullable<GmTurn["roll"]>> = {}) =>
  said({
    roll: {
      skill: "persuasion",
      against: "",
      dv: 9,
      win: "It comes out.",
      lose: "It does not.",
      cash: "none",
      bet: 0,
      item: "",
      past: [],
      learns: false,
      step,
      ...over,
    },
  });

type Told = {
  goal: string;
  happens?: string;
  goingOn?: string[];
  simply?: { id: string }[];
  rolls?: { id: string; against?: string }[];
  phone?: { id: string }[];
  notAgainToday?: string[];
  knows?: string[];
};
const told = () => packets.at(-1)!["story"] as Told;
const here = () => (packets.at(-1)!["people"] as { id: string; shows?: string }[]) ?? [];
const say = async (text: string, ...replies: GmTurn[]) => {
  turns.push(...replies);
  await liveTurn(await loadLife(CAMPAIGN_ID), text);
};
const at = (spot: string) =>
  void (db.campaign.location_key = story.spots.find((s) => s.id === spot)!.placeKey);
const moves = () =>
  db.events
    .filter((e) => e.type === "story_moved")
    .map((e) => (e.data as { story: Record<string, unknown> }).story);
const card = async () => storyCard(await loadLife(CAMPAIGN_ID))!;
/** Put the story where a test starts from, without playing up to it. */
const already = (...did: string[]) =>
  void db.events.push({
    ...structuredClone(db.events.find((e) => e.type === "story_moved")!),
    id: `already-${did[0]}`,
    seq: Math.max(...db.events.map((e) => e.seq)) + 1,
    data: { story: { missionId: story.id, day: db.campaign.day, did } },
  });

/** Press Roll on what is waiting, with this on their own die and a 5 on any other. */
async function press(face: number) {
  let first = true;
  const bundle = await loadLife(CAMPAIGN_ID);
  const [pending] = pendingChecksFrom(bundle.events, bundle.character, "none", {
    vitals: bundle.vitals,
    inventory: [],
    cyberware: [],
    districtKey: null,
    reputation: 0,
  });
  const roll = rollPendingCheck(
    { ...bundle, ready: bundle.home.ready, pending: pending!, luckSpend: 0 } as never,
    () => {
      const shows = first ? face : 5;
      first = false;
      return (shows - 0.5) / 10;
    },
  );
  turns.push(said());
  await commitLifeCheck(bundle, pending!, roll);
  return pending!;
}

const veteran = () =>
  void db.flags.push({
    id: "t",
    campaign_id: CAMPAIGN_ID,
    flag: "campaign_tally",
    value: { jobsFinished: 2 },
  });
async function onIt() {
  veteran();
  await say("I call my fixer and ask what's going", said({ offer: "made" }));
  turns.push(said());
  await takeTheJob(await loadLife(CAMPAIGN_ID));
}
async function end(status: "friendlies_won" | "friendlies_lost") {
  const live = (await loadLiveEncounter())!;
  const beaten = status === "friendlies_won" ? "hostile" : "friendly";
  for (const c of Object.values(live.state.combatants))
    if (c.side === beaten) Object.assign(c, { hp: 0, defeated: true });
  await saveLiveEncounter({ ...live, state: { ...live.state, status } });
  turns = [said()];
  await settleLifeFight(CAMPAIGN_ID);
}

beforeEach(() => {
  db = freshDb({ location: DEFAULT_START, day: 5 });
  turns = [];
  packets = [];
  ground = { scene: null, fight: null };
});

describe("being offered it", () => {
  it("waits for somebody who has done a job or two, and is offered once", async () => {
    expect((await loadLife(CAMPAIGN_ID)).wireMissionId).not.toBe(story.id);
    veteran();
    expect((await loadLife(CAMPAIGN_ID)).wireMissionId).toBe(story.id);
    await say("I call my fixer and ask what's going", said({ offer: "made" }));
    const { hook, wireMissionId } = await loadLife(CAMPAIGN_ID);
    expect(hook!.mission.title).toBe(story.title);
    expect(hook!.offer.pitch).toContain("Trace Santiago");
    expect(wireMissionId).not.toBe(story.id);
  });

  it("keeps the result of a push in the file and in the brief, even on a long older save", async () => {
    veteran();
    await say("I call my fixer and ask what's going", said({ offer: "made" }));
    const original = await loadLife(CAMPAIGN_ID);
    await pushHook(original, "risk");
    await expect(takeTheJob(original)).rejects.toThrow("question");
    await press(10);
    await expect(takeTheJob(original)).rejects.toThrow("offer changed");
    const quoted = await loadLife(CAMPAIGN_ID);
    expect(quoted.hook?.terms.learned).toContain("risk");
    turns.push(said());
    await takeTheJob(quoted);
    const info = quoted.hook!.offer.opposition;
    expect((await card()).terms.join(" ")).toContain(info);
    expect(told().knows?.join(" ")).toContain(info);
    await expect(takeTheJob(quoted)).rejects.toThrow("no longer available");
    const start = db.events.find((e) => e.type === "mission_started")!;
    delete (start.data as { learned?: string[] }).learned;
    for (let i = 0; i < 410; i++)
      db.events.push({
        ...start,
        id: "trip" + i,
        seq: db.events.at(-1)!.seq + 1,
        type: "travelled",
        data: { from: "a2", to: "g6" },
      });
    db.campaign.day += 1;
    expect((await card()).terms.join(" ")).toContain(info);
    expect(db.events.filter((e) => e.type === "mission_started")).toHaveLength(1);
  });
  it("stays in Life and gives nothing away that they could not know", async () => {
    await onIt();
    expect(isOpenRun({ campaign: db.campaign, missions: db.missions })).toBe(true);
    const bundle = await loadLife(CAMPAIGN_ID);
    expect(bundle.job).toBeNull();
    expect(moves()).toEqual([{ missionId: story.id, day: 5 }]);
    const shown = JSON.stringify([packets.at(-1), await card(), storyInWords(bundle)]);
    for (const { says } of story.steps) expect(shown).not.toContain(says);
    for (const { is } of story.events) expect(shown).not.toContain(is);
    expect((await card()).places.map((p) => p.placeKey)).toEqual(["b1"]);
  });
});

describe("playing it", () => {
  const saved = () =>
    db.events.filter((e) => e.type === "check_prompt").at(-1)?.data as {
      at_stake: { step?: string; item: string };
      dv?: number;
    };

  beforeEach(onIt);

  it("tells them something for asking, opens what that leads to, and only then", async () => {
    at("afterlife");
    await say("I pull up a chair by the cot", doing("trace.meet", "nat.hear"));
    expect(here().map((p) => p.id)).toEqual(expect.arrayContaining(["trace", "odds"]));
    expect(told().simply!.map((s) => s.id)).toContain("trace.meet");
    // Only what was possible from here, whatever the GM said happened.
    expect(moves().at(-1)).toMatchObject({ did: ["trace.meet"] });
    const { places, knows } = await card();
    expect(places.length).toBeGreaterThan(2);
    expect(knows[0]).toContain("Three crews");
  });

  it("keeps a named local speaker, excluding distant people and mere tags", async () => {
    const last = () =>
      readGmNotes(db.events.filter((event) => event.type === "life_narration").at(-1)?.data)?.view
        ?.speaker;
    at("afterlife");
    const speaker = said({ speaker: "trace", scene: "Trace Santiago says, “Pull up a chair.”" });
    await say("I say hello to Trace.", speaker);
    expect(last()).toEqual({ id: "trace", kind: "story" });
    await say("I turn around.", said({ speaker: "trace", scene: "Someone calls, “Hey!”" }));
    expect(last()).toBeUndefined();
    at("camp");
    await say("I call Trace.", speaker);
    expect(last()).toBeUndefined();
  });

  it("needs an explicit move even if the scene repeats every word", async () => {
    at("afterlife");
    const { says } = story.steps.find((s) => s.id === "trace.meet")!;
    await say("So what happened?", said({ scene: says }));
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual([]);
    await say("Does anybody know?", said({ scene: "Nobody can confirm this. " + says }));
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual([]);
    await say("I ask what happened", doing("trace.meet"));
    expect(moves().at(-1)).toMatchObject({ did: ["trace.meet"] });
  });

  it("does nothing on the GM's word from across the city, or with nothing typed", async () => {
    const before = moves().length;
    at("camp");
    await say("I think it over", doing("trace.meet"));
    at("afterlife");
    await say("", doing("trace.meet"));
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual([]);
    expect(before).toBe(1);
  });

  it("rolls what the story says it is against, and says what it got them", async () => {
    already("trace.meet");
    at("container");
    await say("I sit with her and ask what she saw", trying("ume.saw", { dv: 29 }));
    const pending = await press(10);
    expect(pending.opposition).toMatchObject({ npcName: "Ume" });
    expect(moves().at(-1)).toMatchObject({ did: ["ume.saw"] });
    expect(JSON.stringify(packets.at(-1))).toContain("yellow helmet");
  });

  it("counts what the roll led to telling them, and never what would end it", async () => {
    at("afterlife");
    const { says } = story.steps.find((s) => s.id === "trace.meet")!;
    await say("I look the room over", trying("any", { skill: "perception" }));
    turns = [said({ scene: says, story: { did: ["trace.meet"], quits: false } })];
    await press(1);
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual(["trace.meet"]);
  });

  it("costs something to fail, and shuts that door for the day and no longer", async () => {
    already("trace.meet");
    at("container");
    await say("I sit with her and ask what she saw", trying("ume.saw"));
    await press(1);
    expect(moves().at(-1)).toMatchObject({ missed: ["ume.saw"] });
    expect((await card()).noticed).toBe("some");
    await say("I ask her again", said());
    expect(told().notAgainToday).toContain("get Ume to say what she saw");
    expect(told().rolls?.map((r) => r.id)).not.toContain("ume.saw");
    db.campaign.day += 1;
    await say("I ask her again", said());
    expect(told().rolls!.map((r) => r.id)).toContain("ume.saw");
  });

  it("takes the first failure back for somebody who wiped the tape", async () => {
    already("trace.meet");
    db.events.push({
      ...{ id: "card-wipe_the_tape", campaign_id: CAMPAIGN_ID, summary: "", beat_id: null, seq: 0 },
      ...{
        type: "card_taken",
        data: cardTakenEventData({ rank: 5, took: "wipe_the_tape", left: "next" }),
      },
      created_at: "",
    } as never);
    at("container");
    await say("I sit with her and ask what she saw", trying("ume.saw"));
    await press(1);
    expect(moves().at(-1)).toMatchObject({ wiped: true });
    expect(moves().flatMap((m) => m["missed"] ?? [])).toEqual([]);
    await say("I ask her again", said());
    expect(told().rolls!.map((r) => r.id)).toContain("ume.saw");
    await say("I ask her once more", trying("ume.saw"));
    await press(1);
    expect(moves().at(-1)).toMatchObject({ missed: ["ume.saw"] });
  });

  it("keeps an ordinary search and a request for a tool about the player’s own intent", async () => {
    already("trace.meet");
    at("container");
    await say(
      "I ask to borrow her screwdriver",
      trying("", { against: "ume", item: "screwdriver" }),
    );
    expect(saved().at_stake.item).toBe("screwdriver");
    expect(saved().at_stake.step).toBeUndefined();
    await press(1);
    at("garage");
    await say(
      "I search for my sunglasses",
      trying("any", { skill: "perception", dv: 9, item: "sunglasses" }),
    );
    expect(saved()).toMatchObject({ dv: 9, at_stake: { item: "sunglasses" } });
    expect(saved().at_stake.step).toBeUndefined();
    await press(1);
    expect(moves().flatMap((m) => m["missed"] ?? [])).toEqual([]);
  });

  it("does not turn an unrelated search into an investigation without an item tag", async () => {
    already("trace.meet");
    at("garage");
    await say("I look for a spare tire", trying("any", { skill: "perception", dv: 9 }));
    expect(saved().dv).toBe(9);
    expect(saved().at_stake).not.toHaveProperty("step");
    await press(10);
    expect(moves().flatMap((m) => m["hinted"] ?? [])).toEqual([]);
  });

  it("keeps a focused improvised inquiry on that topic even after reload", async () => {
    already("trace.meet");
    at("garage");
    const look = async () => {
      await say("I check Bishop’s recent calls", trying("any", { skill: "perception" }));
      expect(saved().at_stake).toMatchObject({ step: "any", lead: "garage.book" });
      await loadLife(CAMPAIGN_ID);
      await press(10);
    };
    await look();
    await look();
    expect(moves().flatMap((m) => m["hinted"] ?? [])).toEqual(["garage.book"]);
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual(["trace.meet"]);
  });

  it("ignores a free discovery tagged onto a failed check", async () => {
    at("afterlife");
    await say("I look around", trying("any", { skill: "perception" }));
    turns = [doing("trace.meet")];
    await press(1);
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual([]);
  });

  it("gives a good idea nobody wrote down something to go on", async () => {
    already("trace.meet");
    at("garage");
    await say(
      "I check the drone footage from the shop across the road",
      trying("any", { skill: "perception" }),
    );
    await press(10);
    const last = moves().at(-1)!;
    expect(last["did"]).toBeUndefined();
    expect(last["hinted"]).toHaveLength(1);
  });

  it("puts anybody they have met on the card, and nobody else", async () => {
    at("afterlife");
    await say("Who's asking?", said({ scene: "Odds looks up from the chalk." }));
    expect((await card()).people.map((p) => p.id)).toEqual(["odds"]);
  });
});

const push = {
  because: "defied" as const,
  words: "I walk past",
  wants: "rob" as const,
  crowd: "few" as const,
  against: [
    {
      who: "wick",
      kind: "fists" as const,
      as: "street" as const,
      gender: "" as const,
      color: "" as const,
      hair: "" as const,
      hair_color: "" as const,
      by: "",
    },
  ],
  others: [],
  ground: {
    at: "here" as const,
    light: "lamps" as const,
    walls: "brick" as const,
    state: "worn" as const,
    weather: "dry" as const,
    things: [],
  },
};

describe("somebody in the way", () => {
  beforeEach(async () => {
    await onIt();
    already("trace.meet", "garage.ash");
  });

  it("draws a line first, and swings only at somebody who crosses it", async () => {
    at("tents");
    await say("I walk down to the tents", doing("tents.trust"));
    expect(told().happens).toContain("Two Scavvers");
    expect(moves().at(-1)).toMatchObject({ seen: ["toll"] });
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual(["trace.meet", "garage.ash"]);
    // Nothing else goes on here until that is answered.
    await say("Who are you two?", doing("tents.trust"));
    expect(told().simply?.map((s) => s.id)).toEqual(["toll.paid"]);
    expect(moves().flatMap((m) => m["did"] ?? [])).toEqual(["trace.meet", "garage.ash"]);
    const before = db.vitals.eurobucks;
    for (const words of [
      "How much do I pay?",
      "I won't pay",
      "I pay 5eb",
      "I pay 90eb",
      "I buy a drink.",
      "I buy a drink for 50eb.",
      "I pay 50eb for a drink.",
      "I give him 50eb for a drink.",
      "I spend 50eb on lunch.",
      "I pay the rent.",
      "I pay Eddie 50eb",
      "I give 50eb to Trace",
      "I pay 50eb and 200eb",
    ]) {
      await say(words, doing("toll.paid"));
      expect(db.vitals.eurobucks).toBe(before);
      expect(moves().flatMap((m) => m["did"] ?? [])).not.toContain("toll.paid");
    }
    await say("I pay 50eb", { ...doing("toll.paid"), pays: [{ amount: 50, to: "Eddie" }] });
    expect(db.vitals.eurobucks).toBe(before);
    await say("Fine, here's your fifty", {
      ...doing("toll.paid"),
      pays: [{ amount: 50, to: "wick" }],
    });
    expect(db.vitals.eurobucks).toBe(before - 50);
    await say("I ask what needs doing", said());
    expect(told().simply!.map((s) => s.id)).toContain("tents.trust");
  });

  async function crossed() {
    at("tents");
    await say("I walk down to the tents", said());
    await say("I walk past them", said({ fight: push }));
  }

  it("brings both of them, with what the story says they carry, and is over when it is won", async () => {
    await crossed();
    expect(pendingFight(db.events)).toMatchObject({
      stage: "start",
      fight: {
        story: "toll",
        against: [
          { id: "wick", kind: "pistol" },
          { id: "hook", kind: "blade" },
        ],
      },
    });
    await startLifeFight(CAMPAIGN_ID);
    await end("friendlies_won");
    expect(moves().at(-1)).toMatchObject({ fight: { id: "toll", ending: "won" } });
    await say("I ask what needs doing", said());
    expect(here().map((p) => p.id)).toEqual(expect.not.arrayContaining(["wick", "hook"]));
    expect(told().goingOn).toBeUndefined();
  });

  it("can be walked away from, and is still there on the way back", async () => {
    await crossed();
    const { id } = pendingFight(db.events) as { id: string };
    turns = [said()];
    await endStandoff(CAMPAIGN_ID, { fight: id, move: "leave" });
    expect(pendingFight(db.events)).toBeNull();
    await say("I look at the two of them", said());
    expect(here().map((p) => p.id)).toEqual(expect.arrayContaining(["wick", "hook"]));
  });

  it("is a fight at once when they came to kill, with whoever is with the player beside them", async () => {
    already("nat.found", "nat.hear", "nat.with");
    at("camp");
    await say("We head for the gate", said());
    const facing = pendingFight(db.events);
    expect(facing).toMatchObject({
      fight: { story: "road", wants: "kill", beside: [{ id: "nat", name: "Nat" }] },
    });
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const sides = Object.values(live.state.combatants).map((c) => c.side);
    expect(sides.filter((s) => s === "friendly")).toHaveLength(2);
    expect(sides.filter((s) => s === "hostile")).toHaveLength(4);
    await end("friendlies_lost");
    // Losing this one is losing it.
    expect((await card()).over).toMatchObject({ title: "Case closed" });
  });
});

describe("how it ends", () => {
  beforeEach(async () => {
    await onIt();
    already("trace.meet");
  });
  const receipt = () => db.events.find((e) => e.type === "job_settled")!.data;

  it("keeps the original deadline and broker terms after a long job", async () => {
    const before = await card();
    const run = (await loadLife(CAMPAIGN_ID)).story!;
    for (let i = 0; i < 405; i++) already("trace.meet");
    const loaded = await loadLife(CAMPAIGN_ID);
    expect(loaded.story?.moves).toHaveLength(run.moves.length + 405);
    expect(loaded.story?.broker).toEqual(run.broker);
    expect(await card()).toMatchObject({ by: before.by, pays: before.pays });
  });
  it.each(["finished", "withdrawn"])(
    "resumes a saved %s ending after a settlement failure",
    async (kind) => {
      if (kind === "finished") {
        already("mag.warn", "nat.found", "nat.hear", "two", "ume.saw", "bay.lockers", "bull.talks");
        already("trace.truth", "trace.owns", "nat.with", "road", "road.over");
        at("camp");
        await say("I walk her in through the gate", doing("camp.air"));
      } else await say("I quit.", said({ story: { did: [], quits: true } }));
      const before = db.vitals.eurobucks;
      const agreed = (await card()).pays;
      const save = vi
        .spyOn(await import("@/lib/backend"), "settleJob")
        .mockRejectedValueOnce(new Error("offline"));
      try {
        await expect(settleOpenJob(CAMPAIGN_ID)).rejects.toThrow("offline");
        expect(db.vitals.eurobucks).toBe(before);
        expect((await loadLife(CAMPAIGN_ID)).story?.runtime.status).toBe("completed");
        await settleOpenJob(CAMPAIGN_ID);
        await settleOpenJob(CAMPAIGN_ID);
        expect(db.campaign.phase).toBe("aftermath");
        expect(db.events.filter((e) => e.type === "job_settled")).toHaveLength(1);
        expect(db.vitals.eurobucks).toBe(before + (kind === "finished" ? agreed * 2 : 0));
      } finally {
        save.mockRestore();
      }
    },
  );

  it("pays, keeps who they won over and says what became of everybody, once", async () => {
    already("mag.warn", "nat.found", "nat.hear", "two", "ume.saw", "bay.lockers", "bull.talks");
    already("trace.truth", "trace.owns", "nat.with", "road", "road.over");
    at("camp");
    await say("I walk her in through the gate", doing("camp.air"));
    expect((await card()).over).toMatchObject({ title: "On the air" });
    // Until they press it, it is an ordinary evening with no job in it.
    await say("I look at the dam", said());
    expect(told()).toBeUndefined();

    const before = db.vitals.eurobucks;
    const agreed = (await card()).pays;
    await settleOpenJob(CAMPAIGN_ID);
    expect(db.vitals.eurobucks).toBe(before + agreed * 2);
    expect(db.campaign.phase).toBe("aftermath");
    const end = readStoryEnd(receipt())!;
    expect(end.title).toBe("On the air");
    expect(end.after.join(" ")).toContain("Trace said his part first");
    expect(end.news?.headline).toBeTruthy();
    const names = db.npcs.map((n) => n.name);
    for (const name of ["Trace Santiago", "Nat", "Bullhorn", "Birdie Pell"])
      expect(names).toContain(name);
    expect(db.situations.some((s) => s.title.includes("Lowball"))).toBe(true);
    await settleOpenJob(CAMPAIGN_ID);
    expect(db.vitals.eurobucks).toBe(before + agreed * 2);
  });

  it("says whether everybody came home, which takes somebody to bring", async () => {
    already("mag.warn", "nat.found", "nat.hear", "two", "ume.saw", "bay.lockers", "bull.talks");
    already("trace.truth", "trace.owns", "nat.with", "road", "road.over");
    const mate = {
      ...db.npcs[0]!,
      id: "row-ada",
      npc_id: "ada",
      name: "Ada Quill",
      disposition: 3,
    };
    db.npcs.push({ ...mate, data: { met: { role: "medtech", at: "g6", day: 1 } } } as typeof mate);
    const start = structuredClone(db);
    const end = async (friend: boolean, dead?: string) => {
      db = structuredClone(start);
      if (friend) await bringAlong(CAMPAIGN_ID, "ada");
      if (dead) {
        already("x");
        const { data } = db.events.at(-1)! as unknown as { data: { story: object } };
        data.story = { ...data.story, did: [], dead: [dead] };
      }
      at("camp");
      await say("I walk her in through the gate", doing("camp.air"));
      await settleOpenJob(CAMPAIGN_ID);
      expect(readFinishedWith(receipt())).toEqual(friend ? ["ada"] : []);
      return readStoryEnd(receipt())!.home;
    };
    expect(await end(true)).toBe(true);
    expect(await end(false)).toBeUndefined();
    // Somebody who never came at them is somebody who did not come home.
    expect(await end(true, "ume")).toBeUndefined();
  });

  it("can be sold out for a flat price, and pays nothing when the days run out", async () => {
    already("low.name", "low.offer", "nat.found");
    const start = structuredClone(db);
    at("ledger");
    await say("She's in the ticket hall. Pay me.", doing("nat.sold"));
    const before = db.vitals.eurobucks;
    await settleOpenJob(CAMPAIGN_ID);
    expect(db.vitals.eurobucks).toBe(before + 2000);

    db = start;
    db.campaign.day += story.days.most;
    expect(await card()).toMatchObject({ over: null, by: "Tonight is the last night" });
    db.campaign.day += 1;
    expect((await card()).over).toMatchObject({ title: "Case closed" });
    const had = db.vitals.eurobucks;
    await settleOpenJob(CAMPAIGN_ID);
    expect(db.vitals.eurobucks).toBe(had);
  });

  it("is dropped only when they plainly drop it", async () => {
    await say(
      "I back out. I'll come back in a few minutes.",
      said({ story: { did: [], quits: true } }),
    );
    expect((await card()).over).toBeNull();
    await say("I'm thinking about it", said({ story: { did: [], quits: true } }));
    expect((await card()).over).toBeNull();
    await say("I ask what changes when I quit.", said({ story: { did: [], quits: true } }));
    expect((await card()).over).toBeNull();
    await say("Tell him I'm out. I quit.", said({ story: { did: [], quits: true } }));
    expect((await card()).over).toBeTruthy();
  });

  it("is something people have heard about afterwards", async () => {
    already("low.name", "low.offer", "nat.found");
    at("ledger");
    await say("She's in the ticket hall. Pay me.", doing("nat.sold"));
    await settleOpenJob(CAMPAIGN_ID);
    db.campaign.phase = "life";
    db.campaign.current_mission_id = null;
    await say("I order a beer", said());
    expect(JSON.stringify(packets.at(-1)!["record"])).toContain("Two thousand");
  });
});

it("gives nobody in a story an id the game already uses for somebody", () => {
  const taken = new Set<string>(FLAVOR_SUBJECTS);
  for (const s of STORIES as readonly Story[])
    for (const { id } of s.people) expect(taken.has(id), id).toBe(false);
});

describe("A Night at the Opera from the opening", () => {
  const stage = async () => {
    db = freshDb({ location: "u2", day: 1, eurobucks: 700 });
    db.character.character.role = "media";
    db.character.roleAbility!.ability_id = "credibility";
    const { chooseOpening, loadOpeningBundle } = await import("@/features/opening/openingOps");
    await chooseOpening(await loadOpeningBundle(CAMPAIGN_ID), "take_work", {
      title: "Incoming",
      paragraphs: ["Someone rings.", "The Agent lights up."],
      replies: {
        see_someone: "Still up?",
        just_living: "You settle in.",
        role_action: "Anybody there?",
      },
    });
    const hook = (await loadLife(CAMPAIGN_ID)).hook!;
    expect(hook.mission.title).toBe("A Night at the Opera");
    turns = [said()];
    await takeTheJob(await loadLife(CAMPAIGN_ID), true);
    expect(turns).toHaveLength(0);
    expect((await card()).ways).toEqual([]);
    await say("I ask Mr. Harrow what he wants.", doing("harrow.meet"));
    expect(moves().at(-1)).toMatchObject({ did: ["harrow.meet"] });
  };
  const campus = async () => {
    await say("I walk the lunch line and ask what the seven had in common.", trying("campus.ask"));
    const privateMethod = "I leave a private tip line";
    expect(JSON.stringify(packets.at(-1))).not.toContain(privateMethod);
    await press(1);
    expect(moves().at(-1)).toMatchObject({ missed: ["campus.ask"] });
    const [way] = (await card()).ways;
    expect(way).toMatchObject({ via: "press", skill: "conversation" });
    return way!;
  };
  const visit = async (to: string) => {
    const bundle = await loadLife(CAMPAIGN_ID);
    const destination = bundle.story!.story.spots.find((s) => s.id === to)!;
    const { goToTheJob } = await import("../../lifeOps");
    turns = [said()];
    await goToTheJob({ ...bundle, to: destination.placeKey });
    expect(turns).toHaveLength(0);
    expect((await loadLife(CAMPAIGN_ID)).campaign.location_key).toBe(destination.placeKey);
  };
  it("saves a one-time incident with the arrival and does not replay it after backing down", async () => {
    await stage();
    await visit("hall");
    expect(pendingFight(db.events)).toMatchObject({ stage: "start", fight: { story: "opera" } });
    expect(moves().at(-1)).toMatchObject({ seen: ["opera"] });
    const { id } = pendingFight(db.events) as { id: string };
    turns = [said()];
    await endStandoff(CAMPAIGN_ID, { fight: id, move: "leave" });
    await say("I look at what they left behind.", doing("hall.paper"));
    expect(pendingFight(db.events)).toBeNull();
    expect(
      moves()
        .flatMap((m) => m["seen"] ?? [])
        .filter((i) => i === "opera"),
    ).toHaveLength(1);
    expect(moves().at(-1)).toMatchObject({ did: ["hall.paper"] });
    await visit("campus");
    await visit("hall");
    expect(pendingFight(db.events)).toBeNull();
  }, 30000);
  it("recognises older fight receipts without granting facts from a missing scene", async () => {
    await stage();
    const bundle = await loadLife(CAMPAIGN_ID);
    const run = bundle.story!;
    const { planStoryArrival } = await import("../../lifeStoryOps");
    const { storyForGm } = await import("../../lifeStory");
    // No other event, even from this story, can be saved by travelling here.
    expect(planStoryArrival(bundle, "opera")).toBeUndefined();
    const at = run.story.spots.find((s) => s.id === "hall")!;
    bundle.campaign.location_key = at.placeKey;
    expect(planStoryArrival(bundle, "office")).toBeUndefined();
    expect(planStoryArrival(bundle, "opera")?.move?.type).toBe("story_moved");
    const ask = () =>
      storyForGm({ ...bundle, quiet: false, warned: [], cash: bundle.vitals.eurobucks })?.told;
    expect(ask()?.happens?.id).toBe("opera");
    run.moves.push({
      missionId: run.story.id,
      day: bundle.clock.day,
      fight: { id: "opera", ending: "left" },
    });
    expect(ask()?.happens?.id).not.toBe("opera");
    expect(ask()?.simply.map((s) => s.id)).toContain("hall.paper");
    expect(planStoryArrival(bundle, "opera")).toBeUndefined();
  });

  it("takes a different approach, leaves, returns, survives a fight and reaches Life with the receipt", async () => {
    await stage();
    const way = await campus();
    await visit("cubes");
    expect((await card()).ways).toEqual([]);
    await visit("campus");
    expect(JSON.stringify(packets.at(-1))).toContain("your picture");
    expect((await card()).ways).toEqual([way]);
    await say(way.words, said());
    expect(await press(10)).toMatchObject({ skillId: "conversation", dv: 13 });
    expect(moves().at(-1)).toMatchObject({ did: ["campus.ask"], via: "press" });
    expect((await card()).ways).toEqual([]);
    await say("I go into the office", doing("office.go"));
    await say("I look around", said());
    expect(pendingFight(db.events)).toMatchObject({ stage: "start", fight: { story: "office" } });
    await startLifeFight(CAMPAIGN_ID);
    await end("friendlies_won");
    expect(moves().at(-1)).toMatchObject({ fight: { id: "office", ending: "won" } });
    await say("I pick the lock on the fridge", trying("office.jars", { skill: "pick_lock" }));
    await press(10);
    expect(moves().at(-1)).toMatchObject({ did: ["office.jars"] });
    await visit("steps");
    await say("I watch the boarded doors", trying("carts.watch", { skill: "perception" }));
    await press(10);
    await visit("chapel");
    await say("I head inside", said());
    await say("I slip past her", trying("watch.past", { skill: "stealth" }));
    await press(10);
    await say("I look around the room", doing("chapel.see"));
    await say("I introduce myself to Lucy", doing("lucy.meet"));
    await say("I wait", said());
    await say("I read the notes to him", trying("huntver.notes", { skill: "education" }));
    await press(10);
    await say(
      "I get all seven to an ordinary hospital and leave them there.",
      doing("end.hospital"),
    );
    expect((await card()).over).toBeTruthy();
    await settleOpenJob(CAMPAIGN_ID);
    expect(db.campaign.phase).toBe("aftermath");
    const { loadPlay } = await import("@/features/play/playBundleOps");
    const { returnToLife } = await import("@/features/play/playSettleOps");
    await returnToLife(await loadPlay(CAMPAIGN_ID));
    const back = await loadLife(CAMPAIGN_ID);
    expect(back.campaign.phase).toBe("life");
    expect(back.story).toBeNull();
    expect(db.events.filter((e) => e.type === "job_settled")).toHaveLength(1);
  }, 30000);

  it.each(["a fight", "an attack", "a promise"])(
    "keeps the submitted method when the narrator adds %s",
    async (mistake) => {
      await stage();
      const way = await campus();
      const { putSceneItems } = await import("@/lib/backend/chatInventory");
      vi.mocked(putSceneItems).mockClear();
      const first = db.events.length;
      const before = db.vitals.eurobucks;
      await say(
        way.words,
        said({
          fight:
            mistake === "a fight"
              ? push
              : mistake === "an attack"
                ? { ...push, because: "attacked", words: way.words }
                : null,
          scene: "They made you promise to pay for the car.",
          remember: [{ who: "harrow", what: "promise", fact: "Pay for the car.", days: 1 }],
          hands: [{ who: "harrow", way: "got", item: "car keys" }],
          pays: [{ to: "harrow", amount: 5 }],
        }),
      );
      const saved = db.events.slice(first);
      expect(saved.filter((r) => r.type === "check_prompt").map((r) => r.data)).toMatchObject([
        {
          dv: 13,
          at_stake: {
            step: "campus.ask",
            via: way.via,
            win: "You find out what the seven missing people have in common.",
            lose: way.risk,
          },
        },
      ]);
      expect(putSceneItems).not.toHaveBeenCalled();
      expect(JSON.stringify(saved)).not.toMatch(/pay for the car|car keys/i);
      expect(db.vitals.eurobucks).toBe(before);
      expect(pendingFight(db.events)).toBeFalsy();
      expect(await press(10)).toMatchObject({ skillId: "conversation", dv: 13 });
      expect(moves().at(-1)).toMatchObject({ did: ["campus.ask"], via: way.via });
    },
  );

  it("persists the changed method, does not reopen a third time and resets the following day", async () => {
    await stage();
    const way = await campus();
    await say("I try the same thing again", trying("campus.ask"));
    expect(db.events.at(-1)?.type).not.toBe("check_prompt");
    await say(way.words, trying("campus.ask"));
    const offer = db.events.filter((e) => e.type === "check_prompt").at(-1)!;
    expect(offer.data).toMatchObject({ at_stake: { via: "press", lose: way.risk } });
    await press(1);
    expect(moves().at(-1)).toMatchObject({ via: "press", missed: ["campus.ask"] });
    expect((await card()).ways).toEqual([]);
    db.campaign.day++;
    await say("I look around", said());
    expect(told().rolls?.some((r) => r.id === "campus.ask")).toBe(true);
  });

  it("spends prepared research exactly once and saves its different cost", async () => {
    await stage();
    db.flags.push({
      id: "r",
      campaign_id: CAMPAIGN_ID,
      flag: "home_ready",
      value: { id: "role", on: null },
    });
    await campus();
    const way = (await card()).ways.find((w) => w.via === "research")!;
    expect(way.skill).toBe("library_search");
    await say(way.words, said());
    const check = await press(1);
    expect(check.skillId).toBe("library_search");
    expect(db.flags.find((f) => f.flag === "home_ready")?.value).toMatchObject({
      on: db.campaign.current_mission_id,
    });
    expect(moves().at(-1)).toMatchObject({
      via: "research",
      missed: ["campus.ask"],
      did: ["campus.ask"],
      sets: ["campus.receipt"],
    });
    expect((await card()).ways).toHaveLength(0);
  });

  it("doesn't call the same method a second chance", async () => {
    await stage();
    await say("I leave a private tip line", trying("campus.ask"));
    await press(1);
    expect(moves().at(-1)).toMatchObject({ via: "press", missed: ["campus.ask"] });
    expect((await card()).ways).toHaveLength(0);
  });

  it("keeps broken gear in the bag without offering it to the player or narrator as a working tool", async () => {
    await stage();
    const { buildContext } = await import("../../lifeContextOps");
    db.inventory.push({
      id: "scanner",
      campaign_id: CAMPAIGN_ID,
      item_id: "techscanner",
      kind: "gear",
      quantity: 1,
      condition: "broken",
      equipped: false,
      slot: "gear",
      ammo_loaded: null,
      current_sp: null,
      notes: null,
    });
    const available = async () => {
      const bundle = await loadLife(CAMPAIGN_ID);
      const hints = buildContext(bundle, { options: true }).capabilities?.join(" ");
      await say("I look at the label on my bag.", said());
      const asked = (packets.at(-1)!["you"] as { carrying: string[] }).carrying.join(" ");
      return { hints, asked };
    };
    const before = await available();
    expect(before.hints).not.toMatch(/tech ?scanner/i);
    expect(before.asked).not.toMatch(/tech ?scanner/i);
    db.inventory.find((i) => i.id === "scanner")!.condition = "good";
    const after = await available();
    expect(after.hints).toMatch(/tech ?scanner/i);
    expect(after.asked).toMatch(/tech ?scanner/i);
  });

  it("validates the particular tool, implant or partner at resolution", async () => {
    await stage();
    const b = await loadLife(CAMPAIGN_ID);
    const { planStoryRoll } = await import("../../lifeStoryOps");
    const story = b.story!;
    const move = { missionId: story.story.id, day: b.clock.day };
    story.moves.push(
      {
        ...move,
        did: ["campus.ask", "office.go"],
        seen: ["office"],
        fight: { id: "office", ending: "won" },
      },
      { ...move, missed: ["office.jars"] },
    );
    const ways = () => storyCard(b)!.ways.map((w) => w.via);
    const failed = (via: string) => planStoryRoll(b, { step: "office.jars", via }, false);
    expect(ways()).toEqual([]);
    b.inventory.push({ item_id: "lock_picking_set", quantity: 1, equipped: false } as never);
    expect(ways()).toEqual(["picks"]);
    b.inventory.at(-1)!.condition = "broken";
    expect(ways()).toEqual([]);
    expect(() => failed("picks")).toThrow("no longer available");
    b.inventory.at(-1)!.condition = "good";
    expect(ways()).toEqual(["picks"]);
    b.inventory.at(-1)!.quantity = 0;
    expect(() => failed("picks")).toThrow("no longer available");
    b.cyberware.push({ item_id: "tool_hand" } as never);
    expect(ways()).toEqual(["tool"]);
    const tech = {
      ...b.npcs[0]!,
      npc_id: "tech",
      name: "Eve",
      data: { goodAt: "wirehead" },
      disposition: 4,
    };
    b.npcs.push(tech);
    story.moves.push({ ...move, crew: { id: "tech", name: "Eve" } });
    expect(ways()).toEqual(["partner", "tool"]);
    expect(failed("partner")?.story?.moves.at(-1)).toMatchObject({
      via: "partner",
      did: ["office.jars"],
      sets: ["office.print"],
    });
    story.moves.push({ ...move, crew: { id: "tech", name: "Eve", gone: true } });
    expect(ways()).toEqual(["tool"]);
    expect(() => failed("partner")).toThrow("no longer available");
    b.campaign.location_key = "u2";
    expect(ways()).toEqual([]);
    expect(() => failed("tool")).toThrow("no longer available");
  });

  it("uses the cost and discovery together when a risky search succeeds at a cost", async () => {
    await stage();
    await visit("cubes");
    await say("I turn the cube inside out", trying("cube.card", { skill: "perception" }));
    await press(1);
    expect(moves().at(-1)).toMatchObject({
      missed: ["cube.card"],
      did: ["cube.card"],
      sets: ["cube.seen"],
    });
    const after = await loadLife(CAMPAIGN_ID);
    expect(storyCard(after)?.knows).toContain(
      after.story!.story.steps.find((s) => s.id === "cube.card")!.note,
    );
    expect(JSON.stringify(packets.at(-1))).toContain("security camera");
  });
});

// One route per remaining written job. Script the narrator’s tags and
// the outcome of any battle, never a story move or an inventory receipt.
// All visits, roll previews, saves and closeouts take the normal turn path.
const nights: {
  mission: string;
  miss: string;
  via: string;
  ending: string;
  pay: number;
  contact: string;
  visits: Record<string, string[]>;
}[] = [
  {
    mission: "story-staying-vigilant",
    miss: "low.name",
    via: "neighbors",
    ending: "filed",
    pay: 1000,
    contact: "trace",
    visits: {
      afterlife: ["low.name", "trace.meet", "low.offer"],
      bay: ["bay.lockers", "low.trick", "trace.file"],
    },
  },
  {
    mission: "story-popcorn-flavored-kibble",
    miss: "set.light",
    via: "record",
    ending: "wrap",
    pay: 1000,
    contact: "fanta",
    visits: {
      set: ["fanta.meet", "set.light", "lazar.costumes", "swept", "roll.swept", "end.wrap"],
    },
  },
  {
    mission: "story-reaping-the-reaper",
    miss: "club.floor",
    via: "reconstruct",
    ending: "broken",
    pay: 1500,
    contact: "sal",
    visits: {
      hope: ["major.meet"],
      club: ["club.floor", "coda.meet", "club.booth", "coda.face"],
      post: ["sal.meet", "box.smash"],
    },
  },
  {
    mission: "story-stitch-to-wear",
    miss: "box.search",
    via: "reconstruct",
    ending: "fitted",
    pay: 1200,
    contact: "mynah",
    visits: {
      shop: ["shears.meet", "shears.count", "shears.docket"],
      canteen: ["fixie.meet", "fixie.marks"],
      roofs: ["tully.leaves"],
      rose: ["box.search", "end.fitted"],
    },
  },
  {
    mission: "story-agents-of-desire",
    miss: "lune.tape",
    via: "network",
    ending: "back",
    pay: 2250,
    contact: "kodai",
    visits: {
      lune: ["kodai.meet", "lune.tape", "ai.hears", "ai.warm"],
      farm: ["kevin.meet", "farm.see", "kevin.gives", "end.back"],
    },
  },
  {
    mission: "story-drummer-and-the-whale",
    miss: "log.reads",
    via: "reconstruct",
    ending: "over",
    pay: 1800,
    contact: "drummer",
    visits: {
      rusty: ["sailors.talks", "drummer.meet"],
      cube: ["log.reads", "drummer.told", "drummer.habit"],
      wall: ["beach.pod", "nettie.tells"],
      rose: ["perp.line", "rose.call", "end.over"],
    },
  },
  {
    mission: "story-bathed-in-red",
    miss: "teeth.learn",
    via: "network",
    ending: "dave",
    pay: 700,
    contact: "dave",
    visits: {
      club: ["anya.meet", "haggard.tells", "law.talks", "zero.shows"],
      home: ["chores.queue", "teeth.learn"],
      suite: ["lilah.meet", "lilah.lil"],
      dock: ["end.dave"],
    },
  },
  {
    mission: "story-one-red-night",
    miss: "tip.traces",
    via: "network",
    ending: "names",
    pay: 3000,
    contact: "raegan",
    visits: {
      flat: ["michael.meet"],
      sushi: ["kin.act", "raegan.calms", "tip.traces", "raegan.tells"],
      plaza: ["show.start", "helmets.follow"],
      chapel: ["ab.tells", "end.names"],
    },
  },
];

describe.each(nights)(
  "the morning after $mission",
  ({ mission, miss, via, ending, pay, contact, visits }) => {
    it("keeps a setback and a different approach from the offer through return to Life", async () => {
      const { getMission } = await import("@/engine");
      const { eventsHere, storyNow } = await import("@/engine/stories/storyNow");
      const { postHookOffer } = await import("../../postHookOffer");
      const { goToTheJob } = await import("../../lifeOps");
      const { readJobAfter } = await import("@/engine/jobAfter");
      const { peopleRemember } = await import("@/features/campaign/people");
      const { loadPlay } = await import("@/features/play/playBundleOps");
      const { returnToLife } = await import("@/features/play/playSettleOps");
      const script = STORIES.find((s) => s.id === mission)!;
      db = freshDb({ location: "u2", day: 1, eurobucks: 700 });
      db.character.character.role = "netrunner";
      db.character.roleAbility!.ability_id = "interface";
      for (const skill of [
        "deduction",
        "conversation",
        "photography_film",
        "electronics_security_tech",
      ]) {
        db.character.skills.push({
          id: "skill-" + skill,
          character_id: db.character.character.id,
          skill_id: skill,
          level: 6,
          specialization: null,
        });
      }
      db.character.skills.find((s) => s.skill_id === "persuasion")!.level = 6;
      db.inventory.push({
        campaign_id: CAMPAIGN_ID,
        id: "camera",
        item_id: "agent",
        kind: "gear",
        equipped: true,
        quantity: 1,
        condition: "good",
        ammo_loaded: null,
        current_sp: null,
        notes: null,
        slot: null,
      });
      await loadLife(CAMPAIGN_ID);
      await postHookOffer(CAMPAIGN_ID, "life", getMission(mission));
      turns = [said()];
      await takeTheJob(await loadLife(CAMPAIGN_ID));
      const resume = async () => {
        for (let i = 0; i < 8; i++) {
          if (pendingFight(db.events)) {
            await startLifeFight(CAMPAIGN_ID);
            await end("friendlies_won");
            continue;
          }
          const b = await loadLife(CAMPAIGN_ID);
          const now = storyNow(script, b.story!.moves, b.clock.day);
          if (now.over || !eventsHere(script, now, { placeKey: b.campaign.location_key! }).next)
            return;
          await say("I see what’s happening.", said());
        }
        throw Error("Could not return to the investigation.");
      };
      for (const [stop, steps] of Object.entries(visits)) {
        const b = await loadLife(CAMPAIGN_ID);
        const to = script.spots.find((s) => s.id === stop)!.placeKey;
        if (to !== b.campaign.location_key) {
          expect(
            storyCard(b)!.places.some((p) => p.placeKey === to),
            stop,
          ).toBe(true);
          turns = [said()];
          await goToTheJob({ ...b, to });
        }
        for (const id of steps) {
          await resume();
          const step = script.steps.find((t) => t.id === id)!;
          const words = "I " + step.what + ".";
          if (step.roll) {
            await say(
              words,
              trying(id, { skill: "dv" in step.roll ? "perception" : "persuasion" }),
            );
            expect(
              db.events.filter((e) => e.type === "check_prompt").at(-1)?.data,
              id,
            ).toMatchObject({ at_stake: { step: id, lose: step.miss!.risk } });
            await press(id === miss ? 1 : 10);
            if (id === miss) {
              expect(moves().at(-1), id).toMatchObject({ missed: [id] });
              db = structuredClone(db);
              const way = (await card()).ways.find((w) => w.via === via);
              expect(way, id).toBeDefined();
              await say(way!.words, said());
              expect(db.events.filter((e) => e.type === "check_prompt").at(-1)?.data).toMatchObject(
                { at_stake: { step: id, via, win: step.aim, lose: way!.risk } },
              );
              expect(await press(10)).toMatchObject({ skillId: way!.skill });
              expect(moves().at(-1), id).toMatchObject({ via });
              expect((await card()).ways).toEqual([]);
            }
          } else await say(words, doing(id));
          expect(
            moves().some((m) => (m["did"] as string[] | undefined)?.includes(id)),
            id + " " + JSON.stringify(moves().at(-1)),
          ).toBe(true);
        }
      }
      expect((await card()).over?.title).toBe(script.endings.find((e) => e.id === ending)!.title);
      const before = db.vitals.eurobucks;
      await settleOpenJob(CAMPAIGN_ID);
      await settleOpenJob(CAMPAIGN_ID);
      const paid = db.events.filter((e) => e.type === "job_settled");
      expect(paid).toHaveLength(1);
      const remembered = readJobAfter(paid[0]!.data);
      const caller = remembered?.contacts.find((p) => p.key === contact);
      expect(caller?.call, JSON.stringify(remembered)).toBeTruthy();
      expect(db.vitals.eurobucks).toBe(before + pay);
      db = structuredClone(db);
      await returnToLife(await loadPlay(CAMPAIGN_ID));
      const back = await loadLife(CAMPAIGN_ID);
      expect(back.campaign.phase).toBe("life");
      expect(back.story).toBeNull();
      expect(peopleRemember(back).work).toContainEqual(
        expect.objectContaining({ who: contact, call: caller!.call }),
      );
      expect(db.vitals.eurobucks).toBe(before + pay);
    }, 30000);
  },
);
