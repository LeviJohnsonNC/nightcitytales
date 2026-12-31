/**
 * The nights that are about somebody the player knows, played from being asked to what stays,
 * for all thirty of them. Reads none of it out loud. Only the model is scripted and the database
 * is a stand-in, so every row is one the game wrote.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  eventsHere,
  factionClock,
  nightDocs,
  nightFixers,
  nightFlames,
  nightLandlords,
  type CastRole,
  calledBy,
  readTheirId,
  seededRng,
  STORIES,
  stepsHere,
  storyNow,
  storyOf,
  THEIR_NIGHTS,
  theirId,
  worthGoing,
} from "@/engine";
import { friendsOffered } from "@/engine";
import { LEDGER_EVENTS, readGrewCloser, readStoryEnd } from "@/engine/ledger";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { leftBy, noteCloser } from "@/features/campaign/closer";
import { madeCharacter, seedWhere } from "@/features/campaign/__tests__/startingCharacter";
import { homeTurf } from "@/features/campaign/you";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { resume, savedFight } from "@/features/skirmish/fightState";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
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
  consultWire: vi.fn(async () => ({ offered: true })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
vi.mock("@/features/campaign/worldTick", async (original) => ({
  ...(await original<object>()),
  runWorldTick: vi.fn(async () => {}),
}));
const { commitLifeCheck, liveTurn, loadLife, declineHook, settleOpenJob, takeTheJob, goToTheJob } =
  await import("../../lifeOps");
const { callFriend, friendPage } = await import("../../friendOps");
const { prepareRipperdocInstall } = await import("@/features/campaign/cyberware");
const { keepChair } = await import("@/features/campaign/injury");
const { placesOf, ripperdocPractice } = await import("../../lifeModel");
const { storyCard } = await import("../../lifeStory");
const { pendingFight, startLifeFight, settleLifeFight } = await import("../gmFightOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { FightKeeper } = await import("@/features/skirmish/fightOps");
const { givenFrom } = await import("@/features/campaign/homeGiven");

const FRIENDS = [
  'Teodora "Teo" Vasquez',
  "Nnamdi Cole",
  "Sasha Bright-Ito",
  "Wren Kovalenko",
  'Beniamino "Benny" Sarto',
  "Halima Osei",
];
const BY_ROLE = [
  ["fixer", nightFixers],
  ["ripperdoc", nightDocs],
  ["landlord", nightLandlords],
  ["old_flame", nightFlames],
] as const;
const load = () => loadLife(CAMPAIGN_ID);
const say = async (words: string, turn: Partial<GmTurn> = {}) => {
  turns = [turn];
  await liveTurn(await load(), words);
  return asked.at(-1)!;
};
/** Which of the player's people it is about. */
let role: CastRole = "friend";
const row = () => db.npcs.find((n) => castMemberFrom(n)?.role === role)!;
const key = () => row().npc_id!;
const page = async () => friendPage(await load(), key())!;
const grew = () =>
  db.events.filter((e) => e.type === LEDGER_EVENTS.grewCloser).map((e) => readGrewCloser(e.data)!);
const wire = async () => readTheirId((await load()).wireMissionId);
/** Every other way a job can come to be settled is somebody else's test. */
const DAY = 5;

/** One of them and the player, four things in, on a quiet day. */
async function close(friend: string) {
  role = BY_ROLE.find(([, names]) => names.includes(friend))?.[0] ?? "friend";
  const seed = role === "friend" ? seedWhere((s) => friendsOffered(s).includes(friend)) : 41;
  db = freshDb({ day: DAY, location: "g6" });
  db.character = madeCharacter({ seed, [role]: friend });
  ground = { scene: null, fight: null };
  // The big jobs have all been and gone.
  for (const s of STORIES) offeredBefore(s.id);
  await load();
  expect(row().name).toBe(friend);
  for (const moment of ["word", "secret", "job", "fight", "evening"] as const)
    await noteCloser(CAMPAIGN_ID, { who: key(), day: DAY - 1, moment }, friend);
  await load();
  row().disposition = 2;
  // Whatever is going on with them of the ordinary sort is over.
  for (const s of db.situations) if (s.category !== "hook") s.status = "resolved";
}
const offeredBefore = (id: string, on?: number) =>
  void db.situations.push({
    ...({} as (typeof db.situations)[number]),
    id: `had_${db.situations.length}`,
    campaign_id: CAMPAIGN_ID,
    situation_key: `hook_had_${db.situations.length}`,
    category: "hook",
    title: "Before",
    status: "resolved",
    data: { missionId: id, ...(on !== undefined && { offeredOn: on }) },
  });

async function press(face: number) {
  const bundle = await load();
  const [pending] = pendingChecksFrom(bundle.events, bundle.character, "none", {
    ...{ vitals: bundle.vitals, inventory: [], cyberware: [], districtKey: null, reputation: 0 },
  });
  let first = true;
  const roll = rollPendingCheck(
    { ...bundle, ready: bundle.home.ready, pending: pending!, luckSpend: 0 } as never,
    () => {
      const shows = first ? face : 5;
      first = false;
      return (shows - 0.5) / 10;
    },
  );
  turns = [];
  await commitLifeCheck(bundle, pending!, roll);
}
/** The fight they are in, over, with the friend on their feet, on the floor or dead. */
async function end(friend: "up" | "down" | "dead") {
  const live = (await loadLiveEncounter())!;
  const saved = savedFight(live)!;
  const over = structuredClone(resume(live, saved));
  const them = Object.values(over.fighters).find((f) => live.data[f.id]?.key === key());
  for (const f of Object.values(over.fighters)) if (f.side === "them") f.down = true;
  if (them && friend !== "up")
    Object.assign(them, {
      down: true,
      hp: 0,
      ...(friend === "dead" ? { beyond: true } : { bleeding: 2 }),
    });
  over.outcome = "won";
  const fell = { type: "down", id: them?.id ?? "", by: "them", beyond: false, bleeds: 3 } as const;
  await new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined).keep({
    state: over,
    events:
      them && friend !== "up"
        ? [fell, ...(friend === "dead" ? [{ type: "lost" as const, id: them.id }] : [])]
        : [],
  });
  turns = [];
  await settleLifeFight(CAMPAIGN_ID);
}

/** Be asked, say yes, and do whatever comes to hand until it is over. */
async function theNight(
  n: number,
  { first = "up", wants }: { first?: "up" | "down" | "dead"; wants?: (id: string) => boolean } = {},
) {
  const ask = await say("I pick up", { offer: "made" });
  const offered = await load();
  const about = readTheirId(offered.hook!.missionId)!;
  expect(about.friend.key).toBe(key());
  expect(offered.hook!.offer.brokerKey).toBe(key());
  expect(offered.hook!.terms.basePayout).toBe(0);
  expect(ask).toBeTruthy();
  turns = [];
  await takeTheJob(offered);
  const waiting = storyCard(await load())!;
  if (waiting.meetingAt) {
    expect(waiting.partner).toBeNull();
    expect(waiting.places.some((p) => p.placeKey === waiting.meetingAt)).toBe(true);
    expect(asked.at(-1)!.story?.people.find((p) => p.id === key())?.where).toBe("phone");
    expect(asked.at(-1)!.story?.partner).toBeUndefined();
    await goToTheJob({ campaign: db.campaign, clock: (await load()).clock, to: waiting.meetingAt });
    expect(storyCard(await load())?.partner?.id).toBe(key());
  }
  const rng = seededRng(n);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
  let [fights, taken] = [0, 0];
  for (; taken < 260; taken++) {
    if (pendingFight(db.events)?.stage === "start") {
      await startLifeFight(CAMPAIGN_ID);
      const live = (await loadLiveEncounter())!;
      const mine = Object.values(resume(live, savedFight(live)!).fighters).filter(
        (f) => f.side === "you" && live.data[f.id]?.key === key(),
      );
      // They are in it beside the player, once, for as long as they can stand.
      expect(mine.length, `fight ${fights}`).toBe(fights && first !== "up" ? 0 : 1);
      await end(fights++ ? "up" : first);
      continue;
    }
    const { story: run } = await load();
    const { story, moves } = run!;
    const now = storyNow(story, moves, db.campaign.day);
    if (now.over) break;
    const spots = story.spots.filter((s) => worthGoing(story, now, s));
    if (!spots.length) {
      db.campaign.day += 1;
      continue;
    }
    const spot = pick(spots);
    const here = { placeKey: (db.campaign.location_key = spot.placeKey) };
    if (eventsHere(story, now, here).next) await say("I look around");
    else {
      const all = stepsHere(story, now, here);
      const steps = all.filter((s) => !s.ends || !wants || wants(s.ends));
      const least = steps.filter((s) => !s.final && !s.ends);
      const from = least.length && rng() > 0.12 ? least : steps;
      if (!from.length) {
        if (!steps.length && rng() < 0.2) db.campaign.day += 1;
        continue;
      }
      const step = pick(from);
      db.vitals.eurobucks = 5000;
      if (step.roll) {
        await say(`I ${step.what}`, {
          roll: {
            ...{ skill: "persuasion", against: step.with ?? "", dv: 9, win: "Yes.", lose: "No." },
            ...{ cash: "none", bet: 0, item: "", past: [], learns: false, step: step.id },
          } as never,
        });
        if (!pendingFight(db.events)) await press(9);
      } else
        await say(step.costs ? `I pay ${step.costs}eb to ${step.what}` : `I ${step.what}`, {
          story: { did: [step.id], quits: false },
        });
    }
    const people = asked.at(-1)!.story?.people?.map((p: { id: string }) => p.id) ?? [];
    expect(people.length, "nobody is told twice").toBe(new Set(people).size);
  }
  const card = storyCard(await load())!;
  expect(card.over, `${taken} turns`).toBeTruthy();
  // Who brought them is not on the list of people they have met.
  expect(card.people.map((p) => p.id)).not.toContain(key());
  const cash = (db.vitals.eurobucks = 100);
  const felt = row().disposition;
  await settleOpenJob(CAMPAIGN_ID);
  const settled = db.events.filter((e) => e.type === LEDGER_EVENTS.jobSettled).at(-1)!;
  // Somebody who was there for them was not there for money.
  if (readStoryEnd(settled.data)!.there) expect(db.vitals.eurobucks).toBe(cash);
  db.campaign.phase = "life";
  db.campaign.current_mission_id = null;
  return { about, fights, felt, end: readStoryEnd(settled.data)!, settled };
}

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => {
  vi.spyOn(Math, "random").mockImplementation(seededRng(2045));
  turns = [];
  asked = [];
});

describe("being asked along", () => {
  it("keeps a remote caller out of the party until the agreed meeting, even across reloads", async () => {
    await close("Wren Kovalenko");
    db.campaign.day = DAY + THEIR_NIGHTS.first;
    await say("I pick up", { offer: "made" });
    const offered = await load();
    const destination = offered.hook!.offer.placeKey!;
    const from = destination === "g6" ? "g5" : "g6";
    db.campaign.location_key = from;
    await takeTheJob(await load());
    const later = await load();
    expect(storyCard(later)).toMatchObject({ partner: null, meetingAt: destination });
    const { jobMix } = await import("@/features/dev/jobMix");
    expect(jobMix(later.events).personal).toMatchObject({ offered: 1, accepted: 1, settled: 0 });
    expect(asked.at(-1)!.story?.people.find((p) => p.id === key())?.where).toBe("phone");
    await goToTheJob({ campaign: db.campaign, clock: later.clock, to: destination });
    expect(storyCard(await load())!.partner?.id).toBe(key());
    await goToTheJob({ campaign: db.campaign, clock: (await load()).clock, to: from });
    expect(storyCard(await load())!.partner?.id).toBe(key());
    // A pre-update save already has the person with them.
    const opening = db.events.find((e) => e.type === "story_moved")!;
    const data = (
      opening.data as { story: { meetAt?: string; crew?: { id: string; name: string } } }
    ).story;
    delete data.meetAt;
    data.crew = { id: key(), name: row().name };
    db.events = db.events.filter((e) => e.type !== "travelled");
    expect(storyCard(await load())!.partner?.id).toBe(key());
  });

  it("comes some days after they would bleed for each other, and only from them", async () => {
    await close("Wren Kovalenko");
    expect((await page()).step).toBe("They'd bleed for you");
    expect(await wire()).toBeNull();
    // The one thing left to point at, and it is not the player's to bring about.
    expect((await page()).hint).toBeTruthy();
    db.campaign.day = DAY + THEIR_NIGHTS.first;
    expect(await wire()).toMatchObject({ night: 1, friend: { key: key() } });
    // The same one however often anybody looks.
    expect((await load()).wireMissionId).toBe((await load()).wireMissionId);
  });

  it("waits for a quarrel, a bed or trouble to be over, and never comes from the dead", async () => {
    await close("Halima Osei");
    db.campaign.day = DAY + THEIR_NIGHTS.first;
    const him = row();
    him.disposition = -1;
    expect(await wire()).toBeNull();
    him.disposition = 2;
    const data = him.data as Record<string, unknown>;
    him.data = { ...data, laidUp: { at: "g2", until: DAY + 9 } } as never;
    const inBed = await wire();
    him.data = data as never;
    expect(inBed).toBeNull();
    expect(await wire()).toBeTruthy();
    him.status = "dead";
    expect(await wire()).toBeNull();
  });

  it("is asked once, costs something to turn down, and the other comes days later", async () => {
    await close("Sasha Bright-Ito");
    const on = (db.campaign.day = DAY + THEIR_NIGHTS.first);
    await say("I pick up", { offer: "made" });
    const [was, bundle] = [row().disposition, await load()];
    expect(readTheirId(bundle.hook!.missionId)).toMatchObject({ night: 1 });
    await declineHook(bundle, "Not tonight.");
    expect(row().disposition).toBe(was + THEIR_NIGHTS.passed);
    row().disposition = 1;
    expect(await wire()).toBeNull();
    db.campaign.day = on + THEIR_NIGHTS.second - 1;
    expect(await wire()).toBeNull();
    db.campaign.day = on + THEIR_NIGHTS.second;
    expect(await wire()).toMatchObject({ night: 2, before: null });
    offeredBefore((await load()).wireMissionId!, db.campaign.day);
    db.campaign.day += 60;
    expect(await wire()).toBeNull();
    expect((await page()).hint).toBeNull();
  });

  it("goes with them if they die before it is answered", async () => {
    await close("Nnamdi Cole");
    db.campaign.day = DAY + THEIR_NIGHTS.first;
    await say("I pick up", { offer: "made" });
    expect((await load()).hook).toBeTruthy();
    row().status = "dead";
    const after = await load();
    expect(after.hook).toBeNull();
    expect(after.campaign.phase).toBe("life");
  });
});

/** Every ending that is only right with the player still standing beside them. */
const thereAt = (id: string) =>
  storyOf(id)!
    .endings.filter((e) => e.there)
    .map((e) => e.id);

describe.each(FRIENDS.map((f, n) => [f, n] as const))("%s", (friend, n) => {
  it("has a night, and another, and what comes of them stays", async () => {
    await close(friend);
    db.campaign.day = DAY + THEIR_NIGHTS.first;
    const good = thereAt((await load()).wireMissionId!);
    const one = await theNight(n + 1, { wants: (id) => good.includes(id) });
    expect(good).toContain(one.end.id);
    expect(one.end.there).toBe(true);
    const now = await page();
    expect(now.step).toBe("Family");
    expect(grew().filter((g) => "step" in g && g.step === "family")).toHaveLength(1);
    expect(now.been.at(-1)!.day).toBe(db.campaign.day);
    const jobs = db.events.filter((e) => e.type === LEDGER_EVENTS.jobSettled);
    expect(leftBy(jobs as never)).toMatchObject({
      ...{ learned: { as: one.about.friend.good }, kick: null },
    });

    db.campaign.day += THEIR_NIGHTS.second;
    row().disposition = Math.max(1, row().disposition);
    for (const s of db.situations) if (s.category !== "hook") s.status = "resolved";
    row().data = { ...(row().data as object), laidUp: null } as never;
    expect(await wire()).toMatchObject({ night: 2, before: one.end.id });
    const two = await theNight(n + 40);
    expect(two.about.night).toBe(2);
    // Nothing after that, and nobody is any closer than family.
    db.campaign.day += 40;
    expect(await wire()).toBeNull();
    expect(
      grew()
        .filter((g) => "step" in g)
        .map((g) => "step" in g && g.step),
    ).toEqual(["bleed", "family"]);
  });
});

describe.each(BY_ROLE.flatMap(([, names]) => names).map((f, n) => [f, n] as const))(
  "%s",
  (who, n) => {
    it("has a night of their own, and what comes of it stays", async () => {
      await close(who);
      db.campaign.day = DAY + THEIR_NIGHTS.first;
      const id = (await load()).wireMissionId!;
      const good = thereAt(id);
      if (role === "ripperdoc" || role === "landlord") {
        // It begins in the rooms they really work out of, and not where somebody wrote them down.
        const home = storyOf(id)!.spots.find((s) => s.id === "home")!.placeKey;
        const { npcs, campaign, character, places } = await load();
        const [at] = placesOf(role, npcs, campaign, homeTurf(character), places);
        expect(readTheirId(id)!.at).toBe(at);
        expect(home).toBe(at);
      }
      const { end, about } = await theNight(n + 1, { wants: (e) => good.includes(e) });
      expect([about.night, end.there]).toEqual([1, true]);
      const now = await page();
      expect(now.step).toBe("Family");
      expect(now.stays).toBeTruthy();
      const jobs = db.events.filter((e) => e.type === LEDGER_EVENTS.jobSettled);
      const from = { from: calledBy(who) };
      expect(leftBy(jobs as never)).toEqual({
        learned: null,
        kick: role === "ripperdoc" ? from : null,
        fetched: role === "landlord" ? from : null,
        steady: role === "old_flame" ? from : null,
      });
      const given = givenFrom({
        ...{ campaign: db.campaign, character: db.character, npcs: db.npcs, flags: [] },
        ...{ events: jobs, memories: [], sheet: [], reputation: 0, truths: 0, places: 0 },
      } as never);
      expect(given.map((g) => g.good)).toContain(
        { fixer: "t_fixers", ripperdoc: "t_docs", landlord: "t_landlords", old_flame: "t_flames" }[
          role as "fixer"
        ],
      );
      // One is all there is.
      db.campaign.day += 60;
      row().disposition = 2;
      for (const s of db.situations) if (s.category !== "hook") s.status = "resolved";
      expect(await wire()).toBeNull();
    });
  },
);

const punch = {
  ...{
    because: "attacked",
    words: "punch the bouncer",
    wants: "beat",
    crowd: "few",
    others: [],
  },
  against: [
    {
      ...{ who: "the bouncer", kind: "fists", as: "street" },
      ...{ gender: "", color: "", hair: "", hair_color: "", by: "" },
    },
  ],
  ground: {
    ...{ at: "here", light: "lamps", walls: "brick", state: "worn", weather: "dry" },
    things: [],
  },
} as never;

/** The two of them were there for each other, and it is on the books. */
async function family(who: string) {
  await close(who);
  const id = theirId({
    ...{ night: 1, seed: 7, tier: 1 },
    friend: { key: key(), name: who, good: "wirehead" },
  });
  db.events.push({
    ...({} as (typeof db.events)[number]),
    ...{ id: "settled", seq: 9000, campaign_id: CAMPAIGN_ID, type: LEDGER_EVENTS.jobSettled },
    summary: "",
    data: {
      ...{ payment: { agreed: 0 }, findings: [], day: DAY, missionId: id, placeKey: "a13" },
      story: { id: "x", title: "X", name: "X", there: true, after: ["So."], headline: "" },
    },
  });
  await load();
  expect((await page()).step).toBe("Family");
}

describe("what somebody does for who they are", () => {
  const angry = (id: "arasaka" | "maelstrom") => factionClock(id).key;
  const clock = (key: string, filled: number, factionId?: string) =>
    void db.clocks.push({
      ...({} as (typeof db.clocks)[number]),
      ...{ id: key, campaign_id: CAMPAIGN_ID, clock_key: key, label: key, filled, segments: 6 },
      ...{ hidden: false, data: factionId ? { factionId } : {} },
    });
  const filled = () => Object.fromEntries(db.clocks.map((c) => [c.clock_key, c.filled]));

  it("a fixer takes the heat out of whoever is nearest, once a week, and never the police", async () => {
    await close(nightFixers[0]!);
    clock("heat", 5);
    expect((await page()).offer).toMatchObject({ what: "call", reason: expect.any(String) });
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    clock(angry("arasaka"), 4, "arasaka");
    clock(angry("maelstrom"), 1, "maelstrom");
    const before = filled();
    expect((await page()).offer!.reason).toBeNull();
    const minute = db.campaign.minute;
    const out = await callFriend(CAMPAIGN_ID, key());
    expect(out.ok).toBe(true);
    const after = filled();
    const moved = Object.keys(after).filter((k) => after[k] !== before[k]);
    expect(moved).toEqual([angry("arasaka")]);
    expect(after[angry("arasaka")]).toBe(2);
    expect(db.campaign.minute).toBe(minute + 10);
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({
      ok: false,
      reason: expect.stringContaining("this week"),
    });
    db.campaign.day += 7;
    await callFriend(CAMPAIGN_ID, key());
    db.campaign.day += 7;
    await callFriend(CAMPAIGN_ID, key());
    expect(Math.min(...Object.values(filled()))).toBe(0);
  });

  it("a ripperdoc puts right what a fight did, in the chair and for nothing", async () => {
    await close(nightDocs[0]!);
    db.flags.push({
      ...({} as (typeof db.flags)[number]),
      ...{ campaign_id: CAMPAIGN_ID, flag: "lasting_injury", value: { part: "arm", day: 2 } },
    });
    const { npcs, campaign, character, places } = await load();
    const [at] = ripperdocPractice(npcs, campaign, homeTurf(character), places);
    db.campaign.location_key = at === "g6" ? "a1" : "g6";
    expect((await page()).offer!.reason).toContain("It takes the chair");
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    db.campaign.location_key = at!;
    const cash = db.vitals.eurobucks;
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    const now = await load();
    expect([now.injury, now.chairWaits]).toEqual([null, null]);
    expect(db.vitals.eurobucks).toBe(cash);
    expect(db.events.some((e) => e.type === LEDGER_EVENTS.injuryMended)).toBe(true);
  });

  it("or waits for them, once, with nothing to put right", async () => {
    await close(nightDocs[1]!);
    const [day, minute] = [db.campaign.day, db.campaign.minute];
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    expect([db.campaign.day, db.campaign.minute]).toEqual([day, minute]);
    expect((await load()).chairWaits).toBe(key());
    db.campaign.day += 7;
    // It keeps, and is not a second one.
    expect((await page()).offer!.reason).toContain("already waiting");
    const fitted = (waiting: boolean) =>
      prepareRipperdocInstall({
        ...{ campaign: db.campaign, vitals: { ...db.vitals, eurobucks: 5000 }, cyberware: [] },
        ...{ ripperdoc: row(), phase: "life", hookSituationKey: null, itemId: "cyberarm" },
        ...{ waiting, rng: seededRng(4) },
      });
    expect(fitted(false).outcome.plan.clockAfter.day).toBeGreaterThan(db.campaign.day);
    const { outcome, waited } = fitted(true);
    expect(outcome.plan.clockAfter.day).toBe(db.campaign.day);
    expect(waited).toBe(CAMPAIGN_ID);
    await keepChair(CAMPAIGN_ID, null);
    expect((await load()).chairWaits).toBeNull();
  });

  it("a fixer who is family has asked around before any job but their own", async () => {
    const aboutIt = () => db.events.filter((e) => (e.data as { ahead?: string } | null)?.ahead);
    for (const cold of [false, true]) {
      await family(nightFixers[1]!);
      // Whatever comes next, that is somebody else's.
      db.campaign.day = DAY + 1;
      if (cold) row().disposition = -1;
      await say("I pick up", { offer: "made" });
      const offered = await load();
      expect(readTheirId(offered.hook!.missionId)).toBeNull();
      turns = [];
      await takeTheJob(offered);
      expect(aboutIt()).toHaveLength(cold ? 0 : 1);
      const told = db.events.flatMap((e) => {
        const d = e.data as { story?: { hinted?: string[] }; job?: { learned?: string[] } } | null;
        return [...(d?.story?.hinted ?? []), ...(d?.job?.learned ?? [])];
      });
      expect(told).toHaveLength(cold ? 0 : 1);
    }
    await close(nightFixers[1]!);
    db.campaign.day = DAY + THEIR_NIGHTS.first;
    await say("I pick up", { offer: "made" });
    turns = [];
    await takeTheJob(await load());
    expect(aboutIt()).toHaveLength(0);
  });

  it("a ripperdoc who is family is in the fight with them, whoever else is", async () => {
    await family(nightDocs[2]!);
    await say("punch the bouncer", { fight: punch });
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const saved = savedFight(live)!;
    expect(resume(live, saved).kick).toEqual({ from: calledBy(row().name) });
    expect(resume(live, saved).learned).toBeUndefined();
  });
});

const grudge = (n: number, over: Partial<(typeof db.situations)[number]> = {}) =>
  void db.situations.push({
    ...({} as (typeof db.situations)[number]),
    ...{ id: `g${n}`, campaign_id: CAMPAIGN_ID, situation_key: `grudge_someone${n}` },
    ...{ category: "threat", title: "They want a word", summary: "", status: "live" },
    ...{ due_day: DAY + n, npc_key: null, data: {} },
    ...over,
  });

describe("what the landlord and the old flame do", () => {
  it("a landlord says that they're out, to whoever is nearest, and once about each", async () => {
    await close(nightLandlords[0]!);
    expect((await page()).offer).toMatchObject({ what: "cover", reason: expect.any(String) });
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    expect(db.events.some((e) => e.type === LEDGER_EVENTS.friendCame)).toBe(false);
    grudge(3);
    grudge(1);
    grudge(0, { npc_key: key() });
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    const due = (n: number) =>
      db.situations.filter((s) => s.situation_key === `grudge_someone${n}`).map((s) => s.due_day);
    // The nearest one, and nothing that is between the player and them.
    expect([due(0), due(1), due(3)]).toEqual([[DAY], [DAY + 8], [DAY + 3]]);
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    db.campaign.day += 7;
    // That one has been put off already, so it is the other one's turn.
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    expect([due(1), due(3)]).toEqual([[DAY + 8], [DAY + 14]]);
    db.campaign.day += 7;
    expect((await page()).offer!.reason).toMatch(/already put off/);
  });

  it("puts off a day the player gave their word for, when nobody is coming", async () => {
    await close(nightLandlords[1]!);
    const friend = db.npcs.find((n) => castMemberFrom(n)?.role === "friend")!;
    await say("I'll bring it back in two days", {
      remember: [{ who: friend.npc_id!, what: "promise", fact: "bring the drill back", days: 2 }],
      met: [friend.npc_id!],
    });
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    db.campaign.day = DAY + 4;
    await say("Look around");
    const { peopleRemember } = await import("@/features/campaign/people");
    const { openMatters } = await import("@/engine");
    const open = openMatters(peopleRemember(await load()), db.campaign.day);
    expect(open.find((m) => m.fact.includes("drill"))).toMatchObject({ due: DAY + 9 });
  });

  it("an old flame gives back some of what chrome took, once a week and never more than all", async () => {
    await close(nightFlames[0]!);
    Object.assign(db.vitals, { humanity_max: 60, humanity_current: 60 });
    expect((await page()).offer!.reason).toBe("There's nothing of you missing.");
    db.vitals.humanity_current = 50;
    const minute = db.campaign.minute + db.campaign.day * 1440;
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: true });
    expect(db.vitals.humanity_current).toBe(54);
    expect(db.campaign.minute + db.campaign.day * 1440).toBe(minute + 240);
    expect(await callFriend(CAMPAIGN_ID, key())).toMatchObject({ ok: false });
    db.campaign.day += 8;
    db.vitals.humanity_current = 58;
    await callFriend(CAMPAIGN_ID, key());
    expect(db.vitals.humanity_current).toBe(60);
  });

  it("a landlord who is family comes and gets them when they go down, and nobody robs them", async () => {
    await family(nightLandlords[2]!);
    const { homeOf } = await import("@/features/campaign/home");
    const { at } = homeOf(await load());
    db.campaign.location_key = at === "g6" ? "a1" : "g6";
    const cash = (db.vitals.eurobucks = 400);
    await say("punch the bouncer", { fight: { ...(punch as object), wants: "rob" } as never });
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const saved = savedFight(live)!;
    const over = structuredClone(resume(live, saved));
    over.outcome = "lost";
    for (const f of Object.values(over.fighters))
      if (f.side === "you") Object.assign(f, { hp: 0, down: true });
    await new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined).keep({
      state: over,
      events: [],
    });
    turns = [];
    await settleLifeFight(CAMPAIGN_ID);
    expect(db.campaign.location_key).toBe(at);
    expect(db.vitals.eurobucks).toBe(cash);
  });

  it("an old flame who is family makes the chrome take less, and it says so", async () => {
    await family(nightFlames[2]!);
    const doc = db.npcs.find((n) => castMemberFrom(n)?.role === "ripperdoc")!;
    const { from } = (await load()).left.steady!;
    const fitted = (steady?: string) =>
      prepareRipperdocInstall({
        ...{ campaign: db.campaign, vitals: { ...db.vitals, eurobucks: 5000 }, cyberware: [] },
        ...{ ripperdoc: doc, phase: "life", hookSituationKey: null, itemId: "cyberarm" },
        ...{ steady, rng: seededRng(4) },
      }).outcome.plan.humanity.humanityCurrent;
    expect(from).toBe(calledBy(row().name));
    expect(fitted(from)).toBeGreaterThanOrEqual(fitted());
  });
});

describe("two people's nights", () => {
  it("are never one on top of the other", async () => {
    await close("Wren Kovalenko");
    const keyIn = (r: CastRole) =>
      db.npcs.find((n) => castMemberFrom(n)?.role === r && n.status !== "dead")!;
    expect(nightFixers).toContain(keyIn("fixer").name);
    const their = keyIn("fixer");
    for (const moment of ["word", "secret", "job", "fight", "evening"] as const)
      await noteCloser(CAMPAIGN_ID, { who: their.npc_id!, day: DAY - 1, moment }, their.name);
    await load();
    their.disposition = 2;
    for (const s of db.situations) if (s.category !== "hook") s.status = "resolved";
    const on = (db.campaign.day = DAY + THEIR_NIGHTS.first);
    const first = (await wire())!;
    offeredBefore((await load()).wireMissionId!, on);
    for (let day = on; day < on + THEIR_NIGHTS.apart; day++) {
      db.campaign.day = day;
      expect(await wire(), `day ${day}`).toBeNull();
    }
    db.campaign.day = on + THEIR_NIGHTS.apart;
    const next = (await wire())!;
    expect(next.friend.key).not.toBe(first.friend.key);
    expect([key(), their.npc_id]).toContain(next.friend.key);
  });
});

describe("going down on their own night", () => {
  it.each(["down", "dead"] as const)(
    "%s in the first fight there is, it can be finished",
    async (how) => {
      for (let n = 1; n < 12; n++) {
        await close([...FRIENDS, ...BY_ROLE.flatMap(([, x]) => x)][(n * 7) % 30]!);
        const [who, name] = [key(), row().name];
        db.campaign.day = DAY + THEIR_NIGHTS.first;
        const { fights, end } = await theNight(n, { first: how });
        if (!fights) continue;
        const them = db.npcs.find((x) => x.npc_id === who)!;
        expect(them.name).toBe(name);
        expect(them.status === "dead").toBe(how === "dead");
        expect(end.after.length).toBeGreaterThan(0);
        return;
      }
      throw new Error("nobody ever fought");
    },
  );

  it("leaves what they showed the player, whatever became of them", async () => {
    await close('Teodora "Teo" Vasquez');
    const id = theirId({
      ...{ night: 1, seed: 7, tier: 1 },
      friend: { key: key(), name: row().name, good: "wirehead" },
    });
    db.events.push({
      ...({} as (typeof db.events)[number]),
      ...{ id: "settled", seq: 9000, campaign_id: CAMPAIGN_ID, type: LEDGER_EVENTS.jobSettled },
      summary: "",
      data: {
        ...{ payment: { agreed: 0 }, findings: [], day: DAY, missionId: id, placeKey: "a13" },
        story: {
          id: "alone",
          title: "X",
          name: "Alone",
          there: true,
          after: ["Gone."],
          headline: "",
        },
      },
    });
    row().status = "dead";
    const jobs = db.events.filter((e) => e.type === LEDGER_EVENTS.jobSettled);
    expect(leftBy(jobs as never)).toEqual({
      ...{ learned: { as: "wirehead", from: "Teo" }, kick: null },
      ...{ fetched: null, steady: null },
    });
    const given = givenFrom({
      ...{ campaign: db.campaign, character: db.character, npcs: db.npcs, flags: [] },
      ...{ events: jobs, memories: [], sheet: [], reputation: 0, truths: 0, places: 0 },
    } as never);
    expect(given.map((g) => g.good)).toContain("t_theirs");
    await say("punch the bouncer", { fight: punch });
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    expect(resume(live, savedFight(live)!).learned).toEqual({ as: "wirehead", from: "Teo" });
  });
});
