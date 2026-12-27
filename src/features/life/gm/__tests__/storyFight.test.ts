/**
 * The fights in a big job that are about something, and whoever the player brought to them.
 *
 * Only the model is scripted, as in `story.test.ts`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFightGoal, seededRng } from "@/engine";
import { REAPING_THE_REAPER as story } from "@/engine/stories/reapingTheReaper";
import { act, type Skirmish, type SkirmishAction } from "@/engine/skirmish";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import { storyCard } from "../../lifeStory";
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
vi.mock("@/lib/backend", () => backend());
vi.mock("@/lib/backend/campaigns", () => backend());
vi.mock("@/lib/backend/life", () => backend());
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
// This one, whatever else they would have had to do first.
vi.mock("@/engine", async (original) => ({
  ...(await original<object>()),
  nextStory: (_: unknown, seen: string[]) => (seen.includes(story.id) ? null : story),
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

const { liveTurn, loadLife, takeTheJob } = await import("../../lifeOps");
const { bringAlong, planFor } = await import("../../lifeStoryOps");
const { pendingFight, settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { loadLiveEncounter } = await import("@/features/campaign/encounterState");
const { FightKeeper } = await import("@/features/skirmish/fightOps");
const { resume, savedFight } = await import("@/features/skirmish/fightState");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "the job",
  scene: "Rain ticks on the glass.",
  roll: null,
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
const say = async (text: string, ...replies: GmTurn[]) => {
  turns.push(...replies);
  await liveTurn(await loadLife(CAMPAIGN_ID), text);
};
const moves = () =>
  db.events
    .filter((e) => e.type === "story_moved")
    .map((e) => (e.data as { story: Record<string, unknown> }).story);
const card = async () => storyCard(await loadLife(CAMPAIGN_ID))!;
const already = (...did: string[]) =>
  void db.events.push({
    ...structuredClone(db.events.find((e) => e.type === "story_moved")!),
    id: `already-${did[0]}`,
    seq: Math.max(...db.events.map((e) => e.seq)) + 1,
    data: { story: { missionId: story.id, day: db.campaign.day, did } },
  });
const at = (spot: string) =>
  void (db.campaign.location_key = story.spots.find((s) => s.id === spot)!.placeKey);
const friend = (key: string, name: string, disposition: number) =>
  db.npcs.push({
    id: `row-${key}`,
    campaign_id: CAMPAIGN_ID,
    npc_id: key,
    name,
    disposition,
    status: "active",
    notes: null,
    data: { met: { role: "medtech", at: "g6", day: 1 } },
  } as unknown as (typeof db.npcs)[number]);

async function load() {
  const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
  const saved = savedFight(live)!;
  const keeper = new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined);
  return { live, keeper, state: resume(live, saved) };
}
type Fight = Awaited<ReturnType<typeof load>>;
const called = (s: Skirmish, name: string) =>
  Object.values(s.fighters).find((f) => f.name === name)!;
async function turn(fight: Fight, action: SkirmishAction) {
  const { state, events } = act(fight.state, action, () => 0.5);
  fight.state = state;
  await fight.keeper.keep({ state, events });
}
/** Written down as it is, the way a turn that did this would have been. */
async function put(fight: Fight, over: (s: Skirmish) => void) {
  const state = structuredClone(fight.state);
  over(state);
  fight.state = state;
  await fight.keeper.keep({ state, events: [] });
}
async function settled() {
  turns = [said()];
  await settleLifeFight(CAMPAIGN_ID);
  return moves().at(-1)!;
}
/** What the Game Master was last told had happened. */
const words = () => JSON.stringify(packets.at(-1));

vi.setConfig({ testTimeout: 30_000 });
beforeEach(async () => {
  const dice = seededRng(2045);
  vi.spyOn(Math, "random").mockImplementation(dice);
  db = freshDb({ location: "e3", day: 5 });
  turns = [];
  packets = [];
  ground = { scene: null, fight: null };
  await say("I call my fixer and ask what's going", said({ offer: "made" }));
  turns.push(said());
  await takeTheJob(await loadLife(CAMPAIGN_ID));
});

/** Into the arcade, where it starts by itself. */
async function arcade() {
  already("major.meet");
  at("arcade");
  await say("I duck under the tape", said());
  expect(pendingFight(db.events)).toMatchObject({ stage: "start", fight: { story: "feed" } });
  await startLifeFight(CAMPAIGN_ID);
  return load();
}

describe("a fight that is about something", () => {
  it("says what before it starts, and is that fight on the board", async () => {
    const fight = await arcade();
    const bundle = await loadLife(CAMPAIGN_ID);
    expect(planFor(bundle.story, "feed", bundle.clock.day)?.goal?.says).toMatch(/box/);
    const { goal, waves, fighters } = fight.state;
    expect(goal).toMatchObject({ kind: "work", now: "on", rounds: 5 });
    expect(goal?.work).toMatchObject({ need: 4, breaks: true });
    expect(waves?.map((w) => w.round)).toEqual([3]);
    // They fight as what the story says they are, not as what they are holding.
    expect(called(fight.state, "The pier guard").role).toBe("marionette");
    expect(Object.values(fighters).filter((f) => f.role === "puppet")).toHaveLength(2);
    // And it is the same fight after a refresh.
    await turn(fight, { kind: "end" });
    expect((await load()).state).toEqual(JSON.parse(JSON.stringify(fight.state)));
  });

  it("comes back to the story as it came out, once", async () => {
    const fight = await arcade();
    await put(fight, (s) => {
      s.goal!.now = "met";
      s.goal!.work!.broken = true;
      s.outcome = "won";
    });
    expect(await settled()).toMatchObject({
      fight: { id: "feed", ending: "won", goal: { now: "met", broke: true } },
    });
    expect(words()).toContain("went to pieces");
    expect(db.events.filter((e) => readFightGoal(e.data))).toHaveLength(1);
  });

  it("does not say it was done when it was not", async () => {
    const fight = await arcade();
    await put(fight, (s) => {
      s.fighters["you"]!.hp = 0;
      s.fighters["you"]!.down = true;
      s.outcome = "lost";
    });
    expect(await settled()).toMatchObject({
      fight: { id: "feed", ending: "lost", goal: { now: "missed" } },
    });
    expect(words()).toContain("finished counting");
    expect(words()).not.toContain("middle of a word");
  });

  it("knows a box that was broken from somebody who was beaten", async () => {
    already("major.meet", "coda.meet");
    db.campaign.day = 8;
    at("club");
    await say("I push through to the front", said());
    if (!pendingFight(db.events)) await say("I go up to the booth", said());
    expect(pendingFight(db.events)).toMatchObject({ fight: { story: "show" } });
    await startLifeFight(CAMPAIGN_ID);
    const fight = await load();
    const coda = called(fight.state, "Coda");
    expect(coda).toMatchObject({ role: "conductor", boss: { box: 3 } });
    // Nobody went to Patchz, and nobody took the boxes down.
    expect(fight.state.waves).toHaveLength(2);
    await put(fight, (s) => {
      s.fighters[coda.id]!.boss!.box = 0;
      s.goal!.now = "met";
      s.outcome = "won";
    });
    expect(await settled()).toMatchObject({ fight: { goal: { now: "met", broke: true } } });
    expect((await card()).over).toBeTruthy();
  });

  it("fits on the ground it is fought on, whichever it is", async () => {
    for (const [spot, fight, kind, ...did] of [
      ["units", "kit", "catch", "major.meet"],
      ["post", "mast", "hold", "major.meet", "sal.meet", "mast.up"],
      ["club", "cornered", "boss", "major.meet", "coda.meet", "coda.cornered"],
    ] as const) {
      const before = db.events.length;
      already(...did);
      at(spot);
      await say("I go on in", said());
      expect(pendingFight(db.events), fight).toMatchObject({ fight: { story: fight } });
      await startLifeFight(CAMPAIGN_ID);
      const { state } = await load();
      expect(state.goal, fight).toMatchObject({ kind, now: "on" });
      // As if it had never been, for the next.
      db.events.length = before;
      ground = { scene: null, fight: null };
    }
  });

  it("does not hand the player somebody they are there to look after", async () => {
    already("major.meet", "renzer.rings", "renzer.hear");
    at("rice");
    await say("I ask what he means by a copy", said());
    const facing = pendingFight(db.events) as { fight: { mate?: string; beside?: unknown[] } };
    expect(facing.fight).toMatchObject({ story: "lunch", beside: [{ id: "renzer" }] });
    expect(facing.fight.mate).toBeUndefined();
    await startLifeFight(CAMPAIGN_ID);
    const { state } = await load();
    const renzer = called(state, "Dan Renzer");
    expect(state.mate).toBeUndefined();
    expect(state.goal).toMatchObject({ kind: "out", guard: renzer.id });
    expect(renzer.role).toBe("minded");
  });
});

describe("bringing somebody along", () => {
  it("asks only who likes them enough, for nothing or for a share of it", async () => {
    // Nobody else they know, for once.
    for (const n of db.npcs) n.disposition = 0;
    friend("ada", "Ada Quill", 3);
    friend("bo", "Bo Larkin", 1);
    friend("cy", "Cy Marsh", 0);
    expect((await card()).couldAsk?.map((o) => [o.id, o.asks])).toEqual([
      ["ada", 0],
      ["bo", 150],
    ]);
    const had = db.vitals.eurobucks;
    await bringAlong(CAMPAIGN_ID, "cy");
    expect((await card()).partner).toBeFalsy();
    await bringAlong(CAMPAIGN_ID, "bo");
    expect((await card()).partner).toMatchObject({ id: "bo" });
    expect(db.vitals.eurobucks).toBe(had - 150);
    // One at a time.
    await bringAlong(CAMPAIGN_ID, "ada");
    expect((await card()).partner).toMatchObject({ id: "bo" });
  });

  it("puts them beside the player, doing as they say, and carries them home if they go down", async () => {
    for (const n of db.npcs) n.disposition = 0;
    friend("ada", "Ada Quill", 3);
    await bringAlong(CAMPAIGN_ID, "ada");
    const fight = await arcade();
    const ada = called(fight.state, "Ada Quill");
    expect(fight.state.mate?.id).toBe(ada.id);
    expect(["trigger", "bruiser", "wirehead"]).toContain(ada.role);
    await put(fight, (s) => {
      Object.assign(s.fighters[ada.id]!, { hp: 0, down: true });
      s.goal!.now = "met";
      s.outcome = "won";
    });
    expect(await settled()).toMatchObject({ crew: { id: "ada", gone: true } });
    expect((await card()).partner).toBeFalsy();
    expect((await card()).couldAsk ?? []).toEqual([]);
  });
});
