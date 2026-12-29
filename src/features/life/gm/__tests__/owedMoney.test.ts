/** Money somebody came into the game owing: it is only ever settled by paying it. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { matterDay, nightPeople, openMatters, ORIGINS, nightFor, enemiesOffered } from "@/engine";
import { peopleRemember } from "@/features/campaign/people";
import { madeCharacter } from "@/features/campaign/__tests__/startingCharacter";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let turn: Partial<GmTurn> = {};
let shown: GmAsk["between"];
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
  const { askSchema, turnSchema } = await import("../schema");
  const blank = {
    ...{
      speaker: "",
      area: "",
      after: "a chat",
      scene: "They look at you.",
      roll: null,
      earn: null,
      go: null,
    },
    ...{ does: [], buys: [], pays: [], hands: [], call: "", offer: "none", job: null, story: null },
    ...{ time: "moments", where: "the door", met: [], remember: [], settled: [], numbers: [] },
    ...{ warmer: [], room: null, faces: [], noticed: [], threat: null, fight: null },
  };
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) => {
      const ask = askSchema.parse(data);
      shown = ask.between;
      return answerGm(ask, "test-model", async () => ({
        turn: turnSchema.parse({ ...blank, ...turn }),
        servedModel: "served",
      }));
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
const { liveTurn, loadLife } = await import("../../lifeOps");

const ENEMY = enemiesOffered(41)[1]!;
const FROM = ORIGINS.find((o) => nightFor(ENEMY.name, o.id).id === "clinic")!.id;
const DOC = nightPeople("clinic").owed;
const open = async () => {
  const bundle = await loadLife(CAMPAIGN_ID);
  return openMatters(peopleRemember(bundle), bundle.clock.day).filter((m) => m.owed);
};
const debt = async () => (await open())[0]!;
async function say(text: string, over: Partial<GmTurn>) {
  turn = over;
  await liveTurn(await loadLife(CAMPAIGN_ID), text);
}

beforeEach(async () => {
  db = freshDb({ location: DOC.at, day: 1 });
  const night = {
    id: "clinic",
    turns: [
      { pick: 0, won: true },
      { pick: 0, won: false },
      { pick: 0, won: null },
    ],
  };
  db.character = madeCharacter({ enemy: ENEMY.name, danger: ENEMY.danger, from: FROM, night });
  await loadLife(CAMPAIGN_ID);
  vi.spyOn(Math, "random").mockReturnValue(0);
});

describe("money owed", () => {
  it("is told to the GM with the figure on it", async () => {
    const { id } = await debt();
    await say("Hello again", {});
    expect(shown?.find((b) => b.id === id)).toMatchObject({ owed: 200, who: `met_imre_kask` });
  });
  it("is paid by saying so, with no figure, and they think better of you", async () => {
    const { id, who } = await debt();
    await say("I pay Imre back everything I owe", { pays: [{ to: who, amount: 200 }] });
    expect(db.vitals.eurobucks).toBe(300);
    expect(await open()).toEqual([]);
    expect(db.npcs.find((n) => n.npc_id === who)!.disposition).toBe(1);
    expect(JSON.stringify(db.events)).toContain(`"id":"${id}","how":"kept"`);
  });
  it("is not settled by the GM saying so, by being let off, or by half of it", async () => {
    const { id, who } = await debt();
    for (const how of ["kept", "broken", "let_go"] as const)
      await say("Can we forget about the money?", { settled: [{ id, how }] });
    await say("Here is 100eb", {
      pays: [{ to: who, amount: 100 }],
      settled: [{ id, how: "kept" }],
    });
    expect(await open()).toHaveLength(1);
    expect(db.vitals.eurobucks).toBe(400);
  });
  it("is never taken off somebody who did not say they were paying", async () => {
    const { who } = await debt();
    await say("Hello again", { pays: [{ to: who, amount: 200 }] });
    expect(db.vitals.eurobucks).toBe(500);
    expect(await open()).toHaveLength(1);
  });
  it("is not settled with money they have not got", async () => {
    const { who } = await debt();
    db.vitals.eurobucks = 50;
    await say("I pay Imre back", { pays: [{ to: who, amount: 200 }] });
    expect(db.vitals.eurobucks).toBe(50);
    expect(await open()).toHaveLength(1);
  });
  it("goes on being owed, a little colder each time its day goes by", async () => {
    const bundle = await loadLife(CAMPAIGN_ID);
    let people = peopleRemember(bundle);
    const { id, who } = await debt();
    const doc = { key: who, name: DOC.name, disposition: 0 };
    let colder = 0;
    let asked = 0;
    for (let day = 2; day <= 90; day += 1) {
      const out = matterDay({
        people: { ...people, memories: people.memories.filter((m) => m.id === id) },
        known: [doc],
        day,
        stirring: true,
        busy: false,
        rng: () => 0.5,
      });
      colder += out.warmer.length;
      if (out.turn) asked += 1;
      expect(out.changes.some((c) => c.how === "broken")).toBe(false);
      people = { ...people, changes: [...people.changes, ...out.changes] };
    }
    expect(openMatters(people, 90).some((m) => m.id === id)).toBe(true);
    expect(colder).toBeGreaterThan(5);
    expect(asked).toBeLessThan(15);
  });
});
