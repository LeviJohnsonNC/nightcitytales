/**
 * The people somebody came into the game with go on being who they said they were: whoever
 * pays them rings with work, whoever hates them comes for them, and whoever has their back is
 * good at the one thing they were always good at. In memory, through the shipping code.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DANGERS,
  enemiesOffered,
  friendOf,
  friendsOffered,
  hasTheir,
  isTale,
  payerKey,
  payersOffered,
  readTaleId,
  seededRng,
  type FactionId,
} from "@/engine";
import people from "@/data/rules/your-people.json";
import type { CampaignEvent, Json } from "@/lib/backend";
import { madeCharacter, seedWhere } from "@/features/campaign/__tests__/startingCharacter";
import { castMemberInRole } from "@/features/campaign/castSeeding";
import { payerIn, theirCall, tiesFrom } from "../nextJob";
import { partnerNow } from "../lifeStory";
import { CAMPAIGN_ID, freshDb, type Db } from "./lifeTurnHarness";

let db: Db = freshDb();
vi.mock("@/lib/backend", async () => (await import("./lifeTurnHarness")).fakeBackend(() => db));
vi.mock("@/lib/backend/campaigns", async () =>
  (await import("./lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("@/lib/backend/life", async () =>
  (await import("./lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
const { loadLife } = await import("../lifeOps");
const { rollWireForward } = await import("../lifeBundleOps");
const { runWorldTick } = await import("@/features/campaign/worldTick");
const { settleAftermath } = await import("@/features/campaign/aftermath");
const { peopleRemember } = await import("@/features/campaign/people");
const { hookUpsert, offerTerms } = await import("../hookOffer");
const { getMission, missionOffer } = await import("@/engine");
const { upsertSituations } = await import("@/lib/backend");

const load = () => loadLife(CAMPAIGN_ID);
const row = (key: string) => db.npcs.find((n) => n.npc_id === key)!;
async function begin(said: Parameters<typeof madeCharacter>[0] = {}) {
  db = freshDb({ day: 1 });
  db.character = madeCharacter(said);
  return load();
}
/** What is on the wire is offered, turned down, and the next one is thought of. */
async function hearOne() {
  const bundle = await load();
  const mission = getMission(bundle.wireMissionId!);
  const wire = bundle.wire!;
  const { brokerName, brokerKey, brokerLine } = wire;
  const offer = { ...missionOffer(mission), brokerName, brokerKey, brokerLine };
  await upsertSituations(CAMPAIGN_ID, [
    hookUpsert(`hook_${db.situations.length}`, mission, offer, offerTerms(mission)),
  ]);
  await rollWireForward(CAMPAIGN_ID, bundle.work, mission);
  db.situations.at(-1)!.status = "resolved";
  return { by: wire.brokerName, line: wire.brokerLine, id: mission.id };
}

beforeEach(() => {
  vi.spyOn(Math, "random").mockImplementation(seededRng(7));
});

const EVERY_PAYER = [
  ...people.payers.map((p) => p.id),
  ...Object.keys(people.fixers.at).map((name) => `fixer:${name}`),
];
describe("whoever pays them", () => {
  it.each(EVERY_PAYER)(
    "%s rings with every second job, and has it in for who they said",
    async (id) => {
      const seed = seedWhere((s) => payersOffered(s, first(s, id)).some((p) => p.id === id));
      const fixer = first(seed, id);
      const payer = payersOffered(seed, fixer).find((p) => p.id === id)!;
      await begin({ seed, fixer, payer: id });
      const heard = [];
      for (let i = 0; i < 6; i += 1) heard.push(await hearOne());
      expect(heard.map((h) => h.by === payer.name)).toEqual([
        false,
        true,
        false,
        true,
        false,
        true,
      ]);
      expect(heard[0]!.by).toBe(castMemberInRole(db.npcs, "fixer")!.name);
      expect(heard[1]!.line).toBe(payer.is);
      const theirs = heard.filter((h) => h.by === payer.name && isTale(h.id));
      expect(theirs.length).toBeGreaterThan(0);
      // The later ones are about whatever they have not had for longest, which only so many are.
      if (payer.rival) expect(hasTheir(theirs[0]!.id, payer.rival)).toBe(true);
      for (const { id: job } of theirs) expect(hasTheir(job, payer.with), job).toBe(false);
      // They are never in a job of their own, nor in anybody else's.
      for (const { id: job } of heard) expect(readTaleId(job)?.tie?.key).not.toBe(payerKey(payer));
    },
  );

  it("stop ringing once they have had enough of the player, or are dead", async () => {
    await begin();
    await hearOne();
    const { key } = payerIn(db.npcs)!;
    expect(theirCall({ calls: ["x"], payer: payerIn(db.npcs) })).toBe(true);
    row(key).disposition = -1;
    expect(payerIn(db.npcs)).toBeNull();
    expect((await load()).wire!.brokerName).toBe(castMemberInRole(db.npcs, "fixer")!.name);
    row(key).disposition = 2;
    row(key).status = "dead";
    expect(payerIn(db.npcs)).toBeNull();
  });

  it("do not ring for somebody who has nobody, or was never asked", async () => {
    await begin({ payer: null });
    expect((await load()).work.payer).toBeNull();
    db = freshDb({ day: 1 });
    expect((await load()).work.payer).toBeNull();
  });

  const start = (key: string) =>
    db.events.push({
      ...({ id: `start-${db.events.length}`, seq: db.events.length + 1 } as CampaignEvent),
      ...{ type: "mission_started", summary: "", data: { brokerKey: key } as Json },
    });
  const settle = (met = true) =>
    settleAftermath({
      character: db.character,
      ...{ campaignId: CAMPAIGN_ID, missionId: "m", playerName: "V", agreed: 500, met },
      closing: { summary: null, payment: null, brokerStanding: met ? 1 : -1 },
      ...{ factionId: null, completion: { summary: "Done.", beatId: "b", data: {} } },
    } as Parameters<typeof settleAftermath>[0]);

  it("costs something with the first fixer, once, when it is a second one", async () => {
    const seed = 41;
    const picked = first(seed, "");
    const [second] = payersOffered(seed, picked);
    await begin({ seed, fixer: picked, payer: second!.id });
    const fixer = castMemberInRole(db.npcs, "fixer")!;
    const theirs = payerKey(second!);
    // A job that fell through is one nobody talks about.
    start(theirs);
    await settle(false);
    expect(row(fixer.key).disposition).toBe(fixer.disposition);
    for (let i = 0; i < 2; i += 1) {
      start(theirs);
      await settle();
      expect(row(fixer.key).disposition).toBe(fixer.disposition - 1);
    }
    const about = peopleRemember(await load()).memories.filter((m) => m.kind === "slight");
    expect(about).toMatchObject([
      { who: fixer.key, fact: `found out the player works for ${second!.name} too` },
    ]);
  });
  it("costs nothing with them when it is not", async () => {
    await begin();
    const fixer = castMemberInRole(db.npcs, "fixer")!;
    start(payerIn(db.npcs)!.key);
    await settle();
    expect(row(fixer.key).disposition).toBe(fixer.disposition);
  });
});

describe("whoever hates them", () => {
  /** Every night there is, with nobody ever stirring, until somebody does. */
  async function firstMove(enemy: string, danger: number, seed: number) {
    await begin({ seed, enemy, danger });
    const { key } = castMemberInRole(db.npcs, "enemy")!;
    // The lowest roll there is: nobody is up and about tonight.
    vi.spyOn(Math, "random").mockReturnValue(0);
    for (let day = 2; day <= 30; day += 1) {
      db.campaign.day = day;
      const { npcs, situations, memories, events, dead } = await load();
      const ran = await runWorldTick({
        ...{ campaignId: CAMPAIGN_ID, day, minute: 600, npcs, situations: situations as never },
        ...{ people: peopleRemember({ npcs, memories, events, dead }), eurobucks: 0 },
      });
      if (ran.personName === row(key).name && ran.move) return day;
    }
    return null;
  }
  it.each(DANGERS.map((d) => [d.level, d.opensWithin ?? null] as const))(
    "at danger %i, is sure to have moved within %s days",
    async (danger, within) => {
      for (const { name } of enemiesOffered(41)) {
        const day = await firstMove(name, danger, 41);
        if (within === null) expect(day).toBeNull();
        else expect(day! - 1).toBeLessThanOrEqual(within);
      }
    },
  );
  it("moves once and not every day after", async () => {
    const day = (await firstMove(enemiesOffered(41)[0]!.name, 3, 41))!;
    const { name } = castMemberInRole(db.npcs, "enemy")!;
    db.campaign.day = day + 1;
    const { npcs, memories, events, dead } = await load();
    const ran = await runWorldTick({
      ...{ campaignId: CAMPAIGN_ID, day: day + 1, minute: 600, npcs, situations: [] },
      ...{ people: peopleRemember({ npcs, memories, events, dead }), eurobucks: 0 },
    });
    // Somebody else's own trouble may have its day. Theirs does not come round again.
    expect(ran.personName).not.toBe(name);
  });
  it.each(DANGERS.map((d) => d.level))(
    "at danger %i, is in that many times the jobs",
    async (danger) => {
      await begin({ danger });
      const { key } = castMemberInRole(db.npcs, "enemy")!;
      const ties = tiesFrom(db.npcs);
      expect(ties.filter((t) => t.key === key)).toHaveLength(danger);
      expect(ties.some((t) => t.key === payerIn(db.npcs)!.key)).toBe(false);
    },
  );
});

describe("whoever has their back", () => {
  it.each(Object.entries(people.friends).map(([name, f]) => [name, f.goodAt]))(
    "%s comes along as a %s",
    async (friend, good) => {
      const seed = seedWhere((s) => friendsOffered(s).includes(friend));
      await begin({ seed, friend });
      const { key, name } = castMemberInRole(db.npcs, "friend")!;
      expect(name).toBe(friend);
      expect(friendOf(friend)!.goodAt).toBe(good);
      const story = { story: { people: [] }, moves: [{ crew: { id: key, name } }] } as never;
      expect(partnerNow({ story, npcs: db.npcs })?.as).toBe(good);
    },
  );
});

/** A fixer to have picked, that leaves somebody still to be dealt as the second one. */
function first(seed: number, wanted: string): string {
  const all = Object.keys(people.fixers.at);
  return all.find((f) => payersOffered(seed, f).some((p) => p.id === wanted)) ?? all[0]!;
}
