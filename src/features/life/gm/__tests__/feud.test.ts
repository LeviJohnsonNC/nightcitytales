/**
 * Whoever wants the player dead, from the first warning to the night it is settled, for all six
 * of them. Only the model is scripted and the database is a stand-in, so every row is one the
 * game wrote. Reads none of the night out loud.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  enemiesOffered,
  eventsHere,
  FEUD_FEELS,
  FEUD_NAMES,
  FEUD_NOTICE,
  readTheirId,
  seededRng,
  stepsHere,
  STORIES,
  storyNow,
  THEIR_NIGHTS,
  worthGoing,
} from "@/engine";
import { LEDGER_EVENTS, readStoryEnd } from "@/engine/ledger";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { noteCloser } from "@/features/campaign/closer";
import { feudPage, feudToday, feudWarning, whereTheyAre } from "@/features/campaign/feud";
import { laidUp } from "@/features/campaign/friendState";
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
const { appendCampaignEvent } = await import("@/lib/backend");
const { friendPage } = await import("../../friendOps");
const { chooseFate, fateDue, pendingFight, startLifeFight, settleLifeFight } =
  await import("../gmFightOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { FightKeeper } = await import("@/features/skirmish/fightOps");

const PAL = 'Beniamino "Benny" Sarto';
const [HERE, THERE] = ["g6", "a13"];
const load = () => loadLife(CAMPAIGN_ID);
const say = async (words: string, turn: Partial<GmTurn> = {}) => {
  turns = [turn];
  await liveTurn(await load(), words);
  return asked.at(-1)!;
};
const who = (role: string) => db.npcs.find((n) => castMemberFrom(n)?.role === role)!;
const foe = () => who("enemy");
const rows = (type: string) => db.events.filter((e) => e.type === type);
const now = async () => (await load()).feud!.now;
const step = async (key: string) => (await load()).closer.find((c) => c.key === key)?.step;

/** A day of the city, as `lifeOracleOps.ts` asks for one. */
const day = async (on = db.campaign.day, known = false) => {
  db.campaign.day = on;
  const { feud, npcs, closer, campaign } = await load();
  return feudToday({
    ...{
      campaignId: CAMPAIGN_ID,
      day: on,
      npcs,
      feud,
      closer,
      known,
      busy: campaign.phase === "job",
    },
    foundAt: () => [THERE],
  });
};
/** Days going by until there is a warning, and the day it is for. */
async function warned() {
  for (let i = 0; i < 30; i++, db.campaign.day++) {
    await day();
    const at = await now();
    if (at.at === "coming") return at.coming;
    expect(at.at).toBe("waiting");
  }
  throw new Error("nobody ever came");
}

/** A campaign with one of the six in it, and a friend who would be missed. */
async function begin(enemy: string, danger = 2) {
  const seed = seedWhere((s) => enemiesOffered(s).some((e) => e.name === enemy));
  db = freshDb({ day: 1, location: HERE });
  db.character = madeCharacter({ seed, enemy, friend: PAL, danger });
  ground = { scene: null, fight: null };
  for (const s of STORIES) offeredBefore(s.id);
  await load();
  expect(foe().name).toBe(enemy);
  for (const moment of ["word", "secret", "job"] as const)
    await noteCloser(CAMPAIGN_ID, { who: who("friend").npc_id!, day: 1, moment }, PAL);
  await load();
  who("friend").disposition = 2;
  for (const s of db.situations) if (s.category !== "hook") s.status = "resolved";
}
const offeredBefore = (id: string) =>
  void db.situations.push({
    ...({} as (typeof db.situations)[number]),
    id: `had_${db.situations.length}`,
    campaign_id: CAMPAIGN_ID,
    situation_key: `hook_had_${db.situations.length}`,
    category: "hook",
    title: "Before",
    status: "resolved",
    data: { missionId: id },
  });

type How = "won" | "lost" | "left";
/** The fight they are in, over, and what became of whoever wants them dead. */
async function end(how: How = "won", boss: "down" | "dead" | "away" = "down") {
  await startLifeFight(CAMPAIGN_ID);
  const live = (await loadLiveEncounter())!;
  const saved = savedFight(live)!;
  const over = structuredClone(resume(live, saved));
  for (const f of Object.values(over.fighters)) {
    if (f.side !== "them") continue;
    const them = live.data[f.id]?.key === foe().npc_id;
    if (how !== "won") continue;
    if (them && boss === "away") f.gone = true;
    else Object.assign(f, { down: true, hp: 0, ...(them && boss === "dead" && { beyond: true }) });
  }
  if (how === "lost") Object.assign(over.fighters["you"]!, { down: true, hp: 0 });
  over.outcome = how;
  await new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined).keep({
    state: over,
    events: [],
  });
  turns = [];
  return over;
}
const settle = () => settleLifeFight(CAMPAIGN_ID);

async function press(face: number) {
  const bundle = await load();
  const [pending] = pendingChecksFrom(bundle.events, bundle.character, "none", {
    ...{ vitals: bundle.vitals, inventory: [], cyberware: [], districtKey: null, reputation: 0 },
  });
  const roll = rollPendingCheck(
    { ...bundle, ready: bundle.home.ready, pending: pending!, luckSpend: 0 } as never,
    () => (face - 0.5) / 10,
  );
  turns = [];
  await commitLifeCheck(bundle, pending!, roll);
}

/** Everything they have to send, met and beaten, until there is nothing left but to talk. */
async function through(boss: "down" | "away" = "away") {
  for (let i = 0; i < 4; i++) {
    if ((await now()).at === "night") return;
    const coming = await warned();
    db.campaign.day = coming.on;
    db.campaign.location_key = coming.friend?.at ?? HERE;
    await say("I order a drink");
    await end("won", boss);
    if (fateDue(await load())) await chooseFate(CAMPAIGN_ID, false);
    await settle();
  }
  expect((await now()).at).toBe("night");
}
const wire = async () => readTheirId((await load()).wireMissionId);

/** What they wanted, done one way or another. */
async function theNight(n: number, wants: (id: string) => boolean, duel?: "spare" | "kill") {
  await say("I pick up", { offer: "made" });
  const offered = await load();
  expect(offered.hook!.offer.brokerKey).toBe(foe().npc_id);
  expect(offered.hook!.terms.basePayout).toBe(0);
  turns = [];
  await takeTheJob(offered);
  const rng = seededRng(n);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
  for (let taken = 0; taken < 260; taken++) {
    if (pendingFight(db.events)?.stage === "start") {
      await end("won", "down");
      const due = fateDue(await load());
      // It is the player's to say, and only of the one they came to see.
      expect(!!due).toBe(!!duel);
      if (due) await chooseFate(CAMPAIGN_ID, duel === "kill");
      await settle();
      continue;
    }
    const { story, moves } = (await load()).story!;
    const at = storyNow(story, moves, db.campaign.day);
    if (at.over) break;
    const spots = story.spots.filter((s) => worthGoing(story, at, s));
    if (!spots.length) {
      db.campaign.day += 1;
      continue;
    }
    const here = { placeKey: (db.campaign.location_key = pick(spots).placeKey) };
    if (eventsHere(story, at, here).next) {
      await say("I look around");
      continue;
    }
    const steps = stepsHere(story, at, here).filter(
      (s) => (!s.ends || wants(s.ends)) && (s.id !== "swing" || !!duel),
    );
    const swing = duel && steps.find((s) => s.id === "swing");
    const least = steps.filter((s) => !s.final && !s.ends);
    const from = swing ? [swing] : least.length ? least : steps;
    if (!from.length) continue;
    const step = pick(from);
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
  const { story, moves } = (await load()).story!;
  expect(storyNow(story, moves, db.campaign.day).over).toBeTruthy();
  await settleOpenJob(CAMPAIGN_ID);
  db.campaign.phase = "life";
  db.campaign.current_mission_id = null;
  return readStoryEnd(rows(LEDGER_EVENTS.jobSettled).at(-1)!.data)!;
}

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => {
  vi.spyOn(Math, "random").mockImplementation(seededRng(2045));
  turns = [];
  asked = [];
});

describe("being come for", () => {
  it("is said first, once, and is nowhere the player lives", async () => {
    await begin(FEUD_NAMES[0]!);
    const coming = await warned();
    expect(coming).toMatchObject({ n: 1, kind: "people", on: coming.day + FEUD_NOTICE });
    expect(feudWarning((await load()).feud, coming.day)!.says).toContain(String(coming.on));
    // Another look, another tab, another day: still the one.
    await Promise.all([day(), day()]);
    await day(coming.on);
    expect(rows(LEDGER_EVENTS.enemyComing)).toHaveLength(1);

    db.campaign.day = coming.on - 1;
    expect((await say("I order a drink")).coming).toBeFalsy();
    expect(pendingFight(db.events)).toBeNull();
    db.campaign.day = coming.on;
    const { character, campaign } = await load();
    const { homeOf } = await import("@/features/campaign/home");
    db.campaign.location_key = homeOf({ campaign, character }).at;
    expect((await say("I sit down")).coming).toBeFalsy();
    db.campaign.location_key = HERE;
    db.campaign.phase = "job";
    expect((await say("I sit down")).coming).toBeFalsy();
    db.campaign.phase = "life";

    const ask = await say("I order a drink");
    expect(ask.coming).toMatchObject({ n: 1, wants: "beat", beside: [] });
    expect(pendingFight(db.events)).toMatchObject({ stage: "start", fight: { feud: 1 } });
    await end();
    await settle();
    await settle();
    const { feud } = await load();
    expect(feud!.meetings).toHaveLength(1);
    expect(feud!.meetings[0]).toMatchObject({ n: 1, how: "won", foe: "absent" });
    // Nobody who was sent is anybody the player has to remember by name.
    expect((await now()).at).toBe("waiting");
    expect((await say("I look at the door")).coming).toBeFalsy();
  });

  it("is ready for the player the first time, once everybody knows how they work", async () => {
    for (const known of [false, true]) {
      await begin(FEUD_NAMES[0]!);
      for (const n of [1, 2])
        await appendCampaignEvent({
          campaign_id: CAMPAIGN_ID,
          type: LEDGER_EVENTS.lifeFightSettled,
          summary: "Talked out of it.",
          data: {
            ...{ encounterId: `quiet_${n}`, report: "Nobody was hurt.", day: 1 },
            marks: { at: HERE, quiet: true },
          },
        });
      let coming = null;
      for (let i = 0; i < 30 && !coming; i++, db.campaign.day++) {
        await day(db.campaign.day, known);
        const at = await now();
        if (at.at === "coming") coming = at.coming;
      }
      expect(coming).toMatchObject({ n: 1 });
      expect(coming!.habit).toBe(known ? "words" : undefined);
    }
  });

  it("goes for whoever is closest, where they said, and only on the day", async () => {
    await begin(FEUD_NAMES[1]!);
    const first = await warned();
    db.campaign.day = first.on;
    await say("I order a drink");
    await end();
    await settle();
    const coming = await warned();
    const pal = who("friend").npc_id!;
    expect(coming).toMatchObject({ n: 2, kind: "friend", friend: { key: pal, at: THERE } });
    db.campaign.day = coming.on;
    const { feud } = await load();
    const people = [{ key: pal, name: PAL, role: "friend", haunts: [HERE] } as never];
    expect(whereTheyAre(people, feud, coming.on)[0]!.haunts).toEqual([THERE]);
    expect(whereTheyAre(people, feud, coming.day)[0]!.haunts).toEqual([HERE]);
    expect((await say("I wait")).coming).toBeFalsy();
    db.campaign.location_key = THERE;
    const ask = await say("I sit down beside them");
    expect(ask.coming!.beside[0]).toMatchObject({ id: pal });
    const state = await end("left");
    expect(Object.values(state.fighters).filter((f) => f.side === "you")).toHaveLength(2);
    await settle();
    // Walking out on them is what puts them in a bed.
    expect(laidUp(who("friend"), db.campaign.day)).toBeTruthy();
    expect((await load()).feud!.meetings.at(-1)).toMatchObject({ n: 2, how: "left" });
  });

  it.each([true, false])("is worse for somebody nobody rang: rang %s", async (rang) => {
    await begin(FEUD_NAMES[2]!);
    db.campaign.day = (await warned()).on;
    await say("I order a drink");
    await end();
    await settle();
    const coming = await warned();
    const pal = who("friend");
    if (rang) pal.data = { ...(pal.data as object), lastSeenDay: coming.day } as never;
    await Promise.all([day(coming.on + 1), day(coming.on + 1)]);
    expect(rows(LEDGER_EVENTS.enemyCame)).toHaveLength(1);
    const bed = laidUp(who("friend"), db.campaign.day)!;
    expect(who("friend").status).not.toBe("dead");
    expect((await load()).feud!.meetings.at(-1)).toMatchObject({ how: "missed", friend: PAL });
    const until = bed.until - coming.on;
    // Told in time, it is half as bad.
    expect(until).toBeLessThanOrEqual(rang ? 4 : 14);
    expect(until).toBeGreaterThanOrEqual(rang ? 1 : 4);
  });

  it("costs nobody anything for days on which the player never played", async () => {
    await begin(FEUD_NAMES[3]!);
    await warned();
    // A month away is still the same day in the city.
    expect(rows(LEDGER_EVENTS.enemyCame)).toHaveLength(0);
    expect(who("friend").status).not.toBe("dead");
  });
});

describe("them on the floor", () => {
  async function down(enemy: string, boss: "down" | "away" = "down") {
    await begin(enemy, 1);
    db.campaign.day = (await warned()).on;
    await say("I order a drink");
    await end();
    await settle();
    const coming = await warned();
    expect(coming.kind).toBe("self");
    db.campaign.day = coming.on;
    expect((await say("I order a drink")).coming!.wants).toBe("kill");
    await end("won", boss);
  }
  it.each([true, false])(
    "waits for the player to say, and does it once: killed %s",
    async (kill) => {
      await down(FEUD_NAMES[4]!);
      const due = fateDue(await load());
      expect(due!.name).toBe(FEUD_NAMES[4]);
      // Nothing goes on until they have.
      await settle();
      expect(pendingFight(db.events)!.stage).toBe("settle");
      await chooseFate(CAMPAIGN_ID, kill);
      await chooseFate(CAMPAIGN_ID, !kill);
      expect(rows(LEDGER_EVENTS.enemyFate)).toHaveLength(1);
      expect(fateDue(await load())).toBeNull();
      const at = await now();
      if (kill) {
        expect(foe().status).toBe("dead");
        expect(at).toEqual({ at: "over", how: "dead" });
        db.campaign.day += 40;
        expect(await day()).toBeNull();
        expect(await wire()).toBeNull();
      } else {
        expect(laidUp(foe(), db.campaign.day)).toBeTruthy();
        expect(at.at).toBe("night");
        expect(feudPage((await load()).feud, db.campaign.day)!.open).toBe(true);
      }
    },
  );

  it("is not a thing when they got away, who are still coming", async () => {
    await down(FEUD_NAMES[5]!, "away");
    expect(fateDue(await load())).toBeNull();
    await settle();
    expect((await load()).feud!.meetings.at(-1)).toMatchObject({ kind: "self", foe: "away" });
    expect(laidUp(foe(), db.campaign.day)).toBeFalsy();
  });
});

describe.each(FEUD_NAMES.map((f, n) => [f, n] as const))("%s", (name, n) => {
  it("asks to see the player, and can come round to them", async () => {
    await begin(name);
    await through();
    const at = await now();
    if (at.at !== "night") throw new Error(at.at);
    db.campaign.day = Math.max(db.campaign.day, at.from - 1);
    if (db.campaign.day < at.from) expect(await wire()).toBeNull();
    db.campaign.day = at.from;
    expect(await wire()).toMatchObject({ night: 1, friend: { key: foe().npc_id } });
    const ended = await theNight(n + 1, (id) => id === "side");
    expect(ended).toMatchObject({ id: "side", there: true });
    expect(await now()).toEqual({ at: "over", how: "side" });
    expect(foe().disposition).toBe(FEUD_FEELS.side);
    // Somebody who would bleed for them, which is as far as it goes, and there is no second.
    expect(await step(foe().npc_id!)).toBe("bleed");
    const page = friendPage(await load(), foe().npc_id!)!;
    expect(page.offer).toBeTruthy();
    expect(page.hint).toBeNull();
    db.campaign.day += THEIR_NIGHTS.second + 30;
    expect(await day()).toBeNull();
    expect((await wire())?.friend.key).not.toBe(foe().npc_id);
  });

  it("can be finished there, or left alone, or told no", async () => {
    await begin(name, 1);
    await through("down");
    db.campaign.day += 40;
    const other = n % 2 ? ("kill" as const) : ("spare" as const);
    const ended = await theNight(n + 20, () => false, other);
    expect(ended.id).toBe(other === "kill" ? "dead" : "beaten");
    expect(await now()).toEqual({ at: "over", how: other === "kill" ? "dead" : "beaten" });
    if (other === "spare") expect(foe().disposition).toBe(FEUD_FEELS.beaten);
    expect(await step(foe().npc_id!)).toBeUndefined();
  });

  it("comes one last time for a no, and then it is done", async () => {
    await begin(name, 1);
    await through("away");
    db.campaign.day += 5;
    await say("I pick up", { offer: "made" });
    expect((await now()).at).toBe("night");
    await declineHook(await load(), "Not a chance.");
    const coming = await warned();
    expect(coming).toMatchObject({ kind: "self", last: true });
    db.campaign.day = coming.on;
    await say("I order a drink");
    await end("left");
    await settle();
    expect(await now()).toEqual({ at: "over", how: "gone" });
    db.campaign.day += 60;
    expect(await day()).toBeNull();
    expect(await wire()).toBeNull();
    expect(rows(LEDGER_EVENTS.enemyComing)).toHaveLength(3);
  });
});
