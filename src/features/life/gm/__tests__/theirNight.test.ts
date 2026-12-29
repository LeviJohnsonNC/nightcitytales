/**
 * The nights that are about the player's friend, played from being asked to what stays, for
 * every friend there is. Reads none of it out loud. Only the model is scripted and the database
 * is a stand-in, so every row is one the game wrote.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  eventsHere,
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
import { noteCloser, taughtBy } from "@/features/campaign/closer";
import { madeCharacter, seedWhere } from "@/features/campaign/__tests__/startingCharacter";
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
const { commitLifeCheck, liveTurn, loadLife, declineHook, settleOpenJob, takeTheJob } =
  await import("../../lifeOps");
const { friendPage } = await import("../../friendOps");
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
const load = () => loadLife(CAMPAIGN_ID);
const say = async (words: string, turn: Partial<GmTurn> = {}) => {
  turns = [turn];
  await liveTurn(await load(), words);
  return asked.at(-1)!;
};
const row = () => db.npcs.find((n) => castMemberFrom(n)?.role === "friend")!;
const key = () => row().npc_id!;
const page = async () => friendPage(await load(), key())!;
const grew = () =>
  db.events.filter((e) => e.type === LEDGER_EVENTS.grewCloser).map((e) => readGrewCloser(e.data)!);
const wire = async () => readTheirId((await load()).wireMissionId);
/** Every other way a job can come to be settled is somebody else's test. */
const DAY = 5;

/** The friend and the player, four things in, on a quiet day. */
async function close(friend: string) {
  const seed = seedWhere((s) => friendsOffered(s).includes(friend));
  db = freshDb({ day: DAY, location: "g6" });
  db.character = madeCharacter({ seed, friend });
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
        await say("I try it", {
          roll: {
            ...{ skill: "persuasion", against: step.with ?? "", dv: 9, win: "Yes.", lose: "No." },
            ...{ cash: "none", bet: 0, item: "", past: [], learns: false, step: step.id },
          } as never,
        });
        if (!pendingFight(db.events)) await press(9);
      } else await say("I go ahead", { story: { did: [step.id], quits: false } });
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
    expect(taughtBy(jobs as never)).toMatchObject({ as: one.about.friend.good });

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

describe("going down on their own night", () => {
  it.each(["down", "dead"] as const)(
    "%s in the first fight there is, it can be finished",
    async (how) => {
      for (let n = 1; n < 12; n++) {
        await close(FRIENDS[n % 6]!);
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
    expect(taughtBy(jobs as never)).toEqual({ as: "wirehead", from: "Teo" });
    const given = givenFrom({
      ...{ campaign: db.campaign, character: db.character, npcs: db.npcs, flags: [] },
      ...{ events: jobs, memories: [], sheet: [], reputation: 0, truths: 0, places: 0 },
    } as never);
    expect(given.map((g) => g.good)).toContain("t_theirs");
    await say("punch the bouncer", {
      fight: {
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
      } as never,
    });
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    expect(resume(live, savedFight(live)!).learned).toEqual({ as: "wirehead", from: "Teo" });
  });
});
