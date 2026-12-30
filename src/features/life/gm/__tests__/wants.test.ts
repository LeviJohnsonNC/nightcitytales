/**
 * What somebody said they want, in the campaign they said it for: every rung of all six, for
 * every Role, reached by playing. Only the model is scripted and the database is a stand-in.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildingsFor,
  DISTRICTS,
  enemiesOffered,
  FACTIONS,
  isPlayersWord,
  openMatters,
  seededRng,
  truthsAt,
  WANTS,
  wantInWords,
  type FactionId,
  type WantId,
} from "@/engine";
import { LEDGER_EVENTS, readWantReachedEventData } from "@/engine/ledger";
import { WANTED } from "@/engine/homeRoom";
import { madeCharacter, seedWhere } from "@/features/campaign/__tests__/startingCharacter";
import { campaignHome } from "@/features/campaign/home";
import { peopleIn } from "@/features/campaign/people";
import { pickDoor } from "@/features/campaign/wants";
import { ROLE_IDS } from "@/features/creator/roleCards";
import { PACKET_BUDGET } from "@/features/narration/packetBudget";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import type { CampaignEvent, Json } from "@/lib/backend";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, makeCharacter, type Db } from "../../__tests__/lifeTurnHarness";
import { aboutEnemy, enemyKeyOf } from "../../wantOps";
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
    ...{
      speaker: "",
      area: "",
      after: "a look",
      scene: "Nothing stirs.",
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
vi.mock("@/features/campaign/worldTick", async (original) => ({
  ...(await original<object>()),
  runWorldTick: vi.fn(async () => {}),
}));
const { commitLifeCheck, liveTurn, loadLife } = await import("../../lifeOps");
const { settleAftermath } = await import("@/features/campaign/aftermath");
const { commitMove } = await import("@/features/campaign/moving");
const { chooseFate, settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { FightKeeper } = await import("@/features/skirmish/fightOps");
const { resume, savedFight } = await import("@/features/skirmish/fightState");

const load = () => loadLife(CAMPAIGN_ID);
const want = async () => (await load()).want!;
const say = async (words: string, turn: Partial<GmTurn> = {}) => {
  turns = [turn];
  await liveTurn(await load(), words);
};
const rows = () => db.events.filter((e) => e.type === LEDGER_EVENTS.wantReached);
const file = (type: string, data: object) =>
  db.events.push({
    ...{ id: `x-${db.events.length}`, seq: 1e4 + db.events.length, campaign_id: CAMPAIGN_ID },
    ...{ type, summary: "", beat_id: null, roll: null, created_at: "", data },
  } as unknown as CampaignEvent);
async function begin(id: string | null, role = "solo", said: object = {}) {
  db = freshDb({ day: 2, location: "g6" });
  const made = id ? madeCharacter({ want: id, ...said }) : makeCharacter();
  db.character = { ...made, character: { ...made.character, role } };
  ground = { scene: null, fight: null };
  await load();
}
const enemy = () => db.npcs.find((n) => n.npc_id === enemyKeyOf(db.npcs))!;

/** What a job that got about leaves behind: `noticed` is who saw it and what they heard. */
const loud = (agreed: number, noticed: string[], story?: object) => {
  const findings = noticed.map((observation) => ({ observation, count: 1 }));
  file("job_settled", { findings, payment: { agreed }, story });
};
async function press(face: number) {
  const b = await load();
  const { campaign, character, vitals, inventory } = b;
  const have = { vitals, inventory, cyberware: [], districtKey: null, reputation: 0 };
  const pending = pendingChecksFrom(b.events, character, "none", have)[0]!;
  const dice = [(face - 0.5) / 10, 0.95];
  const who = { campaign, character, vitals, inventory, cyberware: [], pending };
  await commitLifeCheck(
    b,
    pending,
    rollPendingCheck(who, () => dice.shift() ?? 0.45),
  );
}
const ASK = {
  ...{ skill: "streetwise", against: "", dv: 13, win: "somebody talks", lose: "nobody does" },
  ...{ cash: "none", bet: 0, item: "", past: [], learns: false, step: "" },
} as unknown as GmTurn["roll"];
const dealsSong = (seed: number) => enemiesOffered(seed).some((e) => e.name === "Song Ha-eun");
let jobs = 0;
/** A job finished well, for whoever, against whoever. */
async function job(factionId: FactionId | null = null, met = true) {
  file("mission_started", { brokerKey: "", job: (jobs += 1) });
  const end = await settleAftermath({
    ...{ campaignId: CAMPAIGN_ID, character: db.character, missionId: `m${jobs}` },
    ...{ playerName: "V", agreed: 500, met, factionId },
    closing: { summary: null, payment: null, brokerStanding: 0 },
    completion: { summary: "Done.", beatId: null, data: {} as Json },
  });
  db.campaign.phase = "life";
  return end!;
}
async function move(housingId: string, owned: boolean) {
  db.vitals.eurobucks = 200_000;
  const { campaign, character, vitals } = await load();
  const now = campaignHome(campaign, character);
  const { key: placeKey } = buildingsFor(housingId)[0]!;
  const id = `move-${db.events.length}`;
  await commitMove(
    { campaign, character, vitals },
    { ...now, housingId, placeKey, ...(owned && { owned }) },
    id,
  );
}
const hidden = (d: (typeof DISTRICTS)[number]) =>
  d.locations.flatMap((p) => truthsAt(p.key).map((t) => t.key));
const word = (id: string) => ({
  ...{ id, who: "gio", name: "Gio Katz", at: "g6", day: 1, kind: "promise" },
  fact: `bring back the ${id}`,
});
const KEPT = ["van", "radio", "ladder"];

/** How each rung is come by, one after another. */
const UP: Record<WantId, (() => unknown)[]> = {
  name: [
    () => loud(500, ["seen", "loud"]),
    () => loud(4000, ["seen", "loud"]),
    () => {
      loud(4000, ["seen", "named", "loud"]);
      loud(4000, ["seen", "named", "loud"]);
    },
  ],
  door: [
    () => move("two_bedroom", false),
    () => move("studio_apartment", true),
    () => move("two_bedroom", true),
  ],
  blood: [
    async () => {
      await say(`Ask around about ${enemy().name}`, { roll: ASK });
      await press(9);
    },
    () => say("Look them in the eye", { met: [enemy().npc_id!] }),
    () => (enemy().disposition = 1),
  ],
  inside: [2, 3, 3].map((times, i) => async () => {
    if (!i) await pickDoor(CAMPAIGN_ID, "arasaka" as FactionId);
    for (let n = 0; n < times; n += 1) await job();
  }),
  truth: [
    () => (db.truths = hidden(DISTRICTS[0]!).slice(0, 1)),
    () => (db.truths = hidden(DISTRICTS[0]!)),
    () => (db.truths = DISTRICTS.slice(0, 4).flatMap(hidden)),
  ],
  nobody: [
    () => (db.npcs.find((n) => n.npc_id !== enemy().npc_id)!.disposition = 3),
    () => loud(500, ["clean"], { id: "x", title: "X", after: [], home: true }),
    async () => {
      // What they came into the game owing, and three things they said since.
      const { memories } = await load();
      const owed = openMatters(peopleIn(memories), 2).filter((m) => isPlayersWord(m.kind));
      const changes = [...owed.map((m) => m.id), ...KEPT].map((id) => ({
        id,
        how: "kept",
        day: 2,
      }));
      const people = { memories: KEPT.map(word), changes, warmer: [] };
      file(LEDGER_EVENTS.peopleRemember, { people });
    },
  ],
};

vi.setConfig({ testTimeout: 60_000 });
beforeEach(() => {
  vi.spyOn(Math, "random").mockImplementation(seededRng(2045));
  turns = [];
  asked = [];
});

describe("what they said they want", () => {
  it.each(WANTS.map((w) => w.id))(
    "%s has three rungs, and every Role can climb them",
    async (id) => {
      for (const role of ROLE_IDS) {
        await begin(id, role);
        expect(await want(), role).toMatchObject({ id, at: 0, heard: null });
        for (const [i, climb] of UP[id as WantId].entries()) {
          const { rungs, next } = await want();
          expect(next?.text, `${role} ${i}`).toBeTruthy();
          expect(next!.text).not.toMatch(/[{}]|undefined|null/);
          expect(rungs[next!.rung]!.done).toBe(false);
          await climb();
          const now = await want();
          expect([role, i, now.at]).toEqual([role, i, i + 1]);
          expect(rows()).toHaveLength(i + 1);
        }
        const end = await load();
        expect(end.want!.next).toBeNull();
        // Everything it leaves: a headline, something for the wall, and what people have heard.
        expect(end.sheet.filter((s) => s.kind === "want")).toHaveLength(1);
        const home = end.homeRoom!.room;
        const wanted = [...home.boxes, ...home.items]
          .map((it) => it.good)
          .filter((g) => /^w_/.test(g));
        expect(wanted).toEqual([`w_${id}`]);
        expect(wantInWords(end.want!)).toContain(end.want!.heard);
      }
    },
  );

  it("is written down once, however often it is looked at and by however many tabs", async () => {
    await begin("name");
    loud(500, ["seen", "loud"]);
    await Promise.all([load(), load(), load()]);
    await load();
    expect(rows().map((r) => readWantReachedEventData(r.data))).toEqual([
      {
        want: "name",
        rung: 0,
        day: 2,
        says: "The noodle counter knows your order now, and so does the rest of the block.",
      },
    ]);
  });

  it("is nothing at all for somebody who was never asked", async () => {
    await begin(null);
    loud(4000, ["seen", "named", "loud"]);
    const life = await load();
    expect([life.want, life.insideWith, rows()]).toEqual([null, null, []]);
    await say("Look around.");
    expect(asked.at(-1)!.you.wants).toBeUndefined();
  });

  it("stays theirs when whoever it was cools off, or the home is given up", async () => {
    await begin("nobody");
    UP.nobody[0]!();
    const { landed } = await want();
    for (const n of db.npcs) n.disposition = -2;
    expect(await want()).toMatchObject({
      at: 1,
      landed: [landed[0], expect.anything(), expect.anything()],
    });
  });

  it("counts the higher rung for the lower ones", async () => {
    await begin("door");
    await move("two_bedroom", true);
    const { at, next } = await want();
    expect([at, next, rows().length]).toEqual([3, null, 3]);
    expect(rows().filter((r) => readWantReachedEventData(r.data)!.all)).toHaveLength(1);
  });

  it("is told to the Game Master, and fits", async () => {
    for (const { id } of WANTS) {
      await begin(id);
      for (const climb of [() => {}, ...UP[id as WantId]]) {
        await climb();
        const { want: now, insideWith } = await load();
        const words = wantInWords(now!, insideWith);
        expect(words.length, words).toBeLessThanOrEqual(PACKET_BUDGET.want);
        await say("Look around.");
        expect(asked.at(-1)!.you.wants).toBe(words);
      }
    }
  });
});

describe("a door that locks", () => {
  it("counts from the home they were handed, for an Exec", async () => {
    await begin("door", "exec");
    await move("cargo_container", false);
    expect((await want()).at).toBe(0);
    await move("studio_apartment", false);
    expect((await want()).at).toBe(1);
  });
});

describe("the inside", () => {
  it("asks whose door it is, and nothing is noticed until they say", async () => {
    await begin("inside");
    expect((await want()).pick).toBe(true);
    await job();
    expect(db.factions.filter((f) => f.standing > 0 && f.faction_id === "arasaka")).toEqual([]);
    await pickDoor(CAMPAIGN_ID, "arasaka" as FactionId);
    expect(await want()).toMatchObject({ pick: false, next: { bar: { at: 0, of: 2 } } });
  });
  it("is no reward for work against them, work done badly, or anybody else's want", async () => {
    const standing = () => db.factions.find((f) => f.faction_id === "arasaka")?.standing ?? 0;
    await begin("inside");
    await pickDoor(CAMPAIGN_ID, "arasaka" as FactionId);
    await job("arasaka" as FactionId);
    expect(standing()).toBeLessThanOrEqual(0);
    const before = standing();
    await job(null, false);
    expect(standing()).toBe(before);
    const { pressure } = await job();
    expect(standing()).toBe(before + 1);
    expect(pressure).toContainEqual(expect.objectContaining({ kind: "standing", key: "arasaka" }));
    await begin("name");
    await pickDoor(CAMPAIGN_ID, "arasaka" as FactionId);
    await job();
    expect(standing()).toBe(0);
  });
  it("can be any of them", async () => {
    for (const { id } of FACTIONS) {
      await begin("inside");
      await pickDoor(CAMPAIGN_ID, id);
      // Some of them start out thinking less of whoever came from where they came from.
      const from = db.factions.find((f) => f.faction_id === id)?.standing ?? 0;
      for (let n = from; n < 8; n += 1) await job();
      expect([id, (await want()).at]).toEqual([id, 3]);
    }
  });
});

describe("blood", () => {
  const find = async (words: string, face = 9, over: object = {}) => {
    await begin("blood");
    const [first] = enemy().name.split(" ");
    await say(words.replace("NAME", first!), { roll: { ...ASK!, ...over } });
    await press(face);
    return want();
  };
  it("is found by asking, winning, and being told where they go", async () => {
    const now = await find("Ask the bartender if NAME ever comes in here");
    expect(now.at).toBe(1);
    const learnt = asked.at(-1)!.rolled!.also!.join(" ");
    expect(learnt).toContain(`Where ${enemy().name} goes`);
    expect(now.next!.text).toContain(enemy().name);
    // Where the card sends them is where they really are.
    if (now.next!.placeKey) expect(learnt).toContain("will be at");
  });
  it("is not found by losing, or by asking about something else", async () => {
    expect((await find("Ask about NAME", 2)).at).toBe(0);
    expect((await find("Ask about the weather")).at).toBe(0);
    expect(aboutEnemy({ npcs: [] }, "my enemy")).toBe(false);
    for (const [words, about] of [
      ["Ask the band to play a song", false],
      ["Ask after Song Ha-eun", true],
      ["has ha-eun been in", true],
      ["where does my enemy sleep", true],
    ] as const) {
      await begin("blood", "solo", { enemy: "Song Ha-eun", seed: seedWhere(dealsSong) });
      expect([words, aboutEnemy(db, words)]).toEqual([words, about]);
    }
    expect((await find("Lift a wallet", 9, { win: "you have it" })).at).toBe(0);
  });
  it("is them, when they are where the card says they will be", async () => {
    let went = 0;
    for (let seed = 1; seed < 12; seed += 1) {
      await begin("blood", "solo", { seed });
      db.campaign.id = `camp-${seed}`;
      await say(`Ask about ${enemy().name}`, { roll: ASK });
      await press(9);
      const { next } = await want();
      if (!next?.placeKey) continue;
      const day = /tonight|this |right now/.test(next.text)
        ? 2
        : Number(/day (\d+)/.exec(next.text)?.[1] ?? 3);
      const hour = { night: 23, evening: 19, afternoon: 14, morning: 8 };
      const part = /(night|evening|afternoon|morning)/.exec(next.text)?.[1] as keyof typeof hour;
      const then = /right now/.test(next.text) ? {} : { day, minute: hour[part] * 60 };
      Object.assign(db.campaign, { ...then, location_key: next.placeKey });
      await say("Look around.");
      const there = asked
        .at(-1)!
        .contacts.filter((p) => p.hereTonight)
        .map((p) => p.id);
      expect(there, next.text).toEqual([enemy().npc_id]);
      went += 1;
    }
    expect(went).toBeGreaterThan(5);
  });
  it("is not facing them to have them on the phone", async () => {
    await begin("blood");
    await say("Call them", { met: [enemy().npc_id!], call: enemy().npc_id! });
    expect((await want()).at).toBe(0);
  });
  it("ends in a fight with them, and not in one with somebody else, or one they ran from", async () => {
    const plain = { as: "street", gender: "", color: "", hair: "", hair_color: "", by: "" };
    const fight = async (who: string, how: object, kill?: boolean) => {
      await begin("blood");
      const them = who || enemy().name;
      const out = { at: "here", light: "lamps", walls: "brick", state: "worn" };
      const swing = {
        ...{ because: "attacked", words: `punch ${them}`, wants: "beat", crowd: "empty" },
        against: [{ ...plain, who: them, kind: "fists" }],
        ...{ others: [], ground: { ...out, weather: "dry", things: [] } },
      } as unknown as GmTurn["fight"];
      await say(`punch ${them}`, { fight: swing });
      await startLifeFight(CAMPAIGN_ID);
      const live = (await loadLiveEncounter())!;
      const saved = savedFight(live)!;
      const keeper = new FightKeeper(CAMPAIGN_ID, 3, live, saved, undefined, async () => undefined);
      const state = structuredClone(resume(live, saved));
      for (const f of Object.values(state.fighters))
        if (f.side === "them") Object.assign(f, { down: true, ...how });
      state.outcome = "won";
      await keeper.keep({ state, events: [] });
      await settleLifeFight(CAMPAIGN_ID);
      // On the floor and breathing, they are the player's to say about.
      if (kill !== undefined) await chooseFate(CAMPAIGN_ID, kill);
      return (await want()).at;
    };
    expect(await fight("the bouncer", {})).toBe(0);
    expect(await fight("", { gone: true })).toBe(2);
    expect(await fight("", { gaveUp: true })).toBe(3);
    expect(await fight("", {}, true)).toBe(3);
    expect(await fight("", {}, false)).toBe(3);
    expect(WANTED.map((g) => g.id)).toContain("w_blood");
  });
});
