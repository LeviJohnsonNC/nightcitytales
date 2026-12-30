/** The moment before a fight in Life, over an in-memory campaign: every way out of it, what
 * each costs and leaves behind, and how the fight begins when none of them works. The model
 * is scripted; everything between is the shipping code. */
import { cardTakenEventData } from "@/engine/ledger";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  centreOf,
  generateJob,
  jobFile,
  OPEN_BEAT,
  lifeFightExit,
  stepsIn,
  type CardId,
} from "@/engine";
import { SKIRMISH } from "@/engine/skirmish";
import { readLifeFightMarks } from "@/engine/ledger";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import type { IdeaAsk, IdeaReply } from "../ideaSchema";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let turns: GmTurn[] = [];
let packets: Record<string, unknown>[] = [];
let ground: Ground = { scene: null, fight: null };
let asked: IdeaAsk | null = null;
let idea: IdeaReply;

vi.mock("@/lib/backend", async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend/campaigns", async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend/life", async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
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
        return { turn, servedModel: "served" };
      }),
  };
});
vi.mock("../ideaTurn.server", async () => {
  const { readIdea } = await import("../idea.server");
  const { ideaAskSchema, ideaReplySchema } = await import("../ideaSchema");
  return {
    readIdeaFn: async ({ data }: { data: IdeaAsk }) => {
      asked = ideaAskSchema.parse(data);
      return readIdea(asked, ideaReplySchema.parse(idea));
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

const { liveTurn, loadLife } = await import("../../lifeOps");
const { feelingsOf, pendingFight, startLifeFight } = await import("../gmFightOps");
const { commitStandoffRoll, endStandoff, readStandoffIdea, standoffCheck, standoffOwn } =
  await import("../standoffOps");
const { rollPendingCheck, previewPendingCheck } = await import("@/features/play/rollCheck");
const { pendingChecksFrom } = await import("@/features/play/checkPrompt");
const { moveWords } = await import("../../standoffWords");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { resume, savedFight } = await import("@/features/skirmish/fightState");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "a quiet drink",
  scene: "Gio slides a glass across the bar.",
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
type Swing = NonNullable<GmTurn["fight"]>;
const PLAIN = { as: "street", gender: "", color: "", hair: "", hair_color: "", by: "" } as const;
const swing = (over: Partial<Swing> = {}): Swing => ({
  because: "attacked",
  words: "punch the bouncer",
  wants: "beat",
  crowd: "few",
  against: [
    { ...PLAIN, who: "the bouncer", kind: "fists" },
    { ...PLAIN, who: "the second bouncer", kind: "pistol" },
  ],
  others: [
    { ...PLAIN, who: "gio" },
    { ...PLAIN, who: "the man at the rail" },
  ],
  ground: { at: "here", light: "lamps", walls: "brick", state: "worn", weather: "dry", things: [] },
  ...over,
});

const HIGH = () => 0.85;
const LOW = () => 0.15;
type Move = Parameters<typeof standoffCheck>[2];

/** The scene stops on the first blow. */
async function stop(over: Partial<Swing> = {}, words = "punch the bouncer") {
  if (over.wants === "kill" || over.because === "defied") {
    turns = [said({ threat: { who: "the bouncer", over: "coming one step closer" } })];
    await liveTurn(await loadLife(CAMPAIGN_ID), "What's behind the staff door?");
  }
  turns = [said({ fight: swing(over) })];
  await liveTurn(await loadLife(CAMPAIGN_ID), words);
  return facing();
}
async function facing() {
  const bundle = await loadLife(CAMPAIGN_ID);
  const now = pendingFight(bundle.events);
  if (!now || !("standoff" in now)) throw new Error(`no standoff: ${now?.stage}`);
  return { bundle, now };
}
/** Press it, roll it and save it, the way the screen does. */
async function roll(move: Move, dice: () => number, idea?: Parameters<typeof standoffCheck>[3]) {
  const { bundle, now } = await facing();
  const own = standoffOwn(bundle, now).find((o) => o.move === move);
  const pending = standoffCheck(bundle, now, move, idea, own)!;
  const { campaign, character, vitals, inventory, cyberware } = bundle;
  const input = { campaign, character, vitals, inventory, cyberware, pending, luckSpend: 0 };
  const chance = previewPendingCheck(input)!;
  // Theirs is the other way round, so that a good roll wins and a bad one loses.
  let theirs = false;
  const rolled = rollPendingCheck(input, () => {
    const mine = !theirs;
    theirs = true;
    return mine ? dice() : 1 - dice();
  });
  const args = {
    fight: now.id,
    n: now.standoff.tries.length,
    move,
    pending,
    roll: rolled,
    ...(idea && { idea }),
    ...(own && { own }),
  };
  await commitStandoffRoll(CAMPAIGN_ID, args);
  return { pending, rolled, chance, args };
}
const end = async (move: "pay" | "surrender" | "leave" | "undo") => {
  const { now } = await facing();
  await endStandoff(CAMPAIGN_ID, { fight: now.id, move });
};
const settled = () => {
  const rows = db.events.filter((e) => e.type === "life_fight_settled");
  expect(rows).toHaveLength(1);
  return { row: rows[0]!, marks: readLifeFightMarks(rows[0]!.data)! };
};
const told = () => String((packets.at(-1) as { happened?: unknown }).happened);

beforeEach(() => {
  db = freshDb({ location: "g2", eurobucks: 200 });
  db.npcs = [];
  ground = { scene: null, fight: null };
  turns = [];
  packets = [];
  asked = null;
});

describe("getting out of a fight on a roll", () => {
  it("settles it, tells it once, and leaves them standing where they were", async () => {
    await stop({ because: "attacked" });
    const minute = db.campaign.minute;
    turns = [said({ scene: "The bouncer looks at the floor." })];
    const { chance, args } = await roll("stare", HIGH);
    expect(chance.percent).toBeGreaterThan(0);
    const { row, marks } = settled();
    expect(row.summary).toContain("Stared down");
    expect(marks).toMatchObject({ quiet: true, stayed: true, killed: 0, loud: false });
    expect(told()).toContain("stared");
    expect(told()).toContain("there was none");
    expect(turns).toHaveLength(0);
    expect(pendingFight(db.events)).toBeNull();
    expect(db.campaign.minute).not.toBe(minute);
    expect(ground.fight).toBeNull();
    // Sent twice, as a flaky connection will: nothing more happens.
    await commitStandoffRoll(CAMPAIGN_ID, args);
    settled();
    // And ordinary play carries on, with no roll left over from it.
    const after = await loadLife(CAMPAIGN_ID);
    expect(pendingChecksFrom(after.events, after.character, "none" as never, after)).toEqual([]);
  });

  it("runs out of patience, and then they go first on the board", async () => {
    await stop();
    await roll("stare", LOW);
    let { now } = await facing();
    expect(now.standoff).toMatchObject({ patience: 2, left: 1, edge: null });
    await expect(roll("talk", LOW)).resolves.toBeTruthy();
    ({ now } = await facing());
    expect(now.standoff.edge).toBe("late");
    await expect(end("leave")).rejects.toThrow("too late");
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    expect(resume(live, savedFight(live)!).actions).toBe(0);
  });

  it("hears somebody who picked One more word out for longer", async () => {
    db.events.push({
      ...{ id: "card", campaign_id: CAMPAIGN_ID, summary: "", beat_id: null, seq: 0 },
      ...{
        type: "card_taken",
        data: cardTakenEventData({ rank: 6, took: "one_more_word", left: "next" }),
      },
      created_at: "",
    } as never);
    await stop();
    await roll("stare", LOW);
    let { now } = await facing();
    expect(now.standoff).toMatchObject({ patience: 3, left: 2, edge: null });
    await roll("talk", LOW);
    ({ now } = await facing());
    expect(now.standoff).toMatchObject({ left: 1, edge: null });
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    // What they hold goes into the fight with them, and is kept with it.
    expect(resume(live, savedFight(live)!).cards).toEqual(["one_more_word"]);
  });

  const holding = (took: CardId) =>
    db.events.push({
      ...{ id: `card-${took}`, campaign_id: CAMPAIGN_ID, summary: "", beat_id: null, seq: 0 },
      ...{ type: "card_taken", data: cardTakenEventData({ rank: 5, took, left: "next" }) },
      created_at: "",
    } as never);
  it("is on the company once a job, and never off one", async () => {
    holding("expenses");
    await stop();
    expect((await facing()).now.fight.expenses).toBeUndefined();

    // The first seed whose job is one played in Life.
    const mission = Array.from({ length: 3000 }, (_, seed) => generateJob(seed + 1)).find((m) =>
      jobFile(m),
    )!;
    const onJob = () => {
      db.campaign.phase = "job";
      db.campaign.current_mission_id = mission.id;
      db.missions = [
        {
          ...{ mission_id: db.campaign.current_mission_id, status: "active" },
          ...{ current_beat_id: OPEN_BEAT, completed_beats: [] },
        } as never,
      ];
      db.events.push({
        ...{ id: `start-${db.events.length}`, campaign_id: CAMPAIGN_ID, summary: "" },
        ...{ beat_id: null, seq: db.events.length + 1, type: "mission_started" },
        ...{
          data: { missionId: db.campaign.current_mission_id, brokerKey: "wakako", payout: 500 },
        },
        created_at: "",
      } as never);
    };
    db = freshDb({ location: "g2", eurobucks: 0 });
    ground = { scene: null, fight: null };
    holding("expenses");
    onJob();
    await stop();
    const { bundle, now } = await facing();
    expect(now.fight.expenses).toBe(true);
    expect(moveWords("pay", { ...now, job: bundle.job }, 0, "")).toMatchObject({
      can: true,
      says: expect.stringContaining("the company pays"),
    });
    turns = [said({ scene: "They count it." })];
    await end("pay");
    expect(db.vitals.eurobucks).toBe(0);
    expect(told()).toContain("on expenses");
    await stop();
    expect((await facing()).now.fight.expenses).toBeUndefined();
  });

  it("has anybody they know on the side of a Rockerboy, liked much or not", async () => {
    for (const has of [false, true]) {
      db = freshDb({ location: "g2", eurobucks: 200 });
      ground = { scene: null, fight: null };
      const [gio] = db.npcs;
      db.npcs = [{ ...gio!, npc_id: "gio", name: "Gio", disposition: 0, status: "alive" }];
      if (has) holding("with_the_band");
      await stop();
      const { bundle, now } = await facing();
      const friend = stepsIn(now.fight, feelingsOf(bundle.npcs, bundle.clock.day));
      expect(friend?.id ?? null).toBe(has ? "gio" : null);
    }
  });

  it("loses one of them to a Solo who counts them off, whether it worked or not", async () => {
    for (const has of [false, true]) {
      db = freshDb({ location: "g2", eurobucks: 200 });
      ground = { scene: null, fight: null };
      Object.assign(db.character.character, { role: "solo" });
      if (has)
        db.events.push({
          ...{
            id: "card-count_them_off",
            campaign_id: CAMPAIGN_ID,
            summary: "",
            beat_id: null,
            seq: 0,
          },
          ...{
            type: "card_taken",
            data: cardTakenEventData({ rank: 5, took: "count_them_off", left: "next" }),
          },
          created_at: "",
        } as never);
      await stop();
      await roll("role", LOW);
      const { now } = await facing();
      expect(now.standoff.against).toHaveLength(has ? 1 : 2);
      expect(now.standoff.gone).toHaveLength(has ? 1 : 0);
    }
  });

  it("hits first, and has a move more to do it with", async () => {
    await stop();
    await roll("strike", HIGH);
    expect((await facing()).now.standoff.edge).toBe("first");
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    expect(resume(live, savedFight(live)!).actions).toBe(SKIRMISH.actions + 1);
  });

  it("is caught nearer the door when a run for it fails", async () => {
    await stop();
    const plain = await (async () => {
      const [keep, scene] = [structuredClone(db), ground.scene];
      await startLifeFight(CAMPAIGN_ID);
      const live = (await loadLiveEncounter())!;
      const { arena, fighters } = resume(live, savedFight(live)!);
      db = keep;
      ground = { scene, fight: null };
      ground.scene = null;
      return lifeFightExit(arena, centreOf(fighters["you"]!.tile)).metres;
    })();
    await roll("run", LOW);
    expect((await facing()).now.standoff.edge).toBe("door");
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const { arena, fighters, actions } = resume(live, savedFight(live)!);
    expect(actions).toBe(SKIRMISH.actions);
    expect(lifeFightExit(arena, centreOf(fighters["you"]!.tile)).metres).toBeLessThanOrEqual(plain);
  });
});

describe("ways out that take no roll", () => {
  it("backs down, and is not welcome back until tomorrow", async () => {
    await stop();
    turns = [said({ scene: "Rain. The door shuts behind you." })];
    await end("leave");
    const { marks } = settled();
    expect(marks.stayed).toBeUndefined();
    expect(marks.barred).toBe("The bouncer");
    // Going straight back in is something they were warned about.
    turns = [said({ fight: swing({ because: "defied" }) })];
    await liveTurn(await loadLife(CAMPAIGN_ID), "I walk back in and sit at the bar");
    expect(JSON.stringify(packets.at(-1)!["warned"])).toContain("before tomorrow");
    expect(pendingFight(db.events)?.stage).toBe("start");
  });

  it("takes a thought back, free, as often as they like", async () => {
    for (let i = 0; i < 2; i++) {
      await stop();
      const before = structuredClone([db.campaign.minute, db.vitals]);
      turns = [said({ scene: "Your hand stays where it is." })];
      await end("undo");
      expect([db.campaign.minute, db.vitals]).toEqual(before);
      expect(told()).toContain("None of it happened");
      expect(pendingFight(db.events)).toBeNull();
    }
    const marks = db.events.flatMap((e) =>
      e.type === "life_fight_settled" ? [readLifeFightMarks(e.data)!] : [],
    );
    expect(marks.map((m) => [m.undone, m.remember.length, m.warmer.length])).toEqual([
      [true, 0, 0],
      [true, 0, 0],
    ]);
  });

  it("does not take back a fight somebody else started", async () => {
    await stop({ because: "defied" });
    await expect(end("undo")).rejects.toThrow("too late");
    await end("leave").catch(() => undefined);
    expect(settled().marks.barred).toBeTruthy();
  });

  it("does not blame an earlier roll for how it ended", async () => {
    const resolved = () =>
      db.events.flatMap((e) =>
        e.type === "life_narration"
          ? [(e.data as { resolvedCheckId?: string }).resolvedCheckId ?? null]
          : [],
      );
    await stop();
    await roll("stare", LOW);
    turns = [said({ scene: "He counts it." })];
    await end("pay");
    expect(resolved().at(-1)).toBeNull();
    await stop();
    turns = [said({ scene: "He looks at the floor." })];
    await roll("stare", HIGH);
    expect(resolved().at(-1)).toBeTruthy();
  });

  it("pays them off, once, and only with money that is there", async () => {
    await stop();
    turns = [said({ scene: "He counts it." })];
    await end("pay");
    expect(db.vitals.eurobucks).toBe(200 - 80);
    expect(settled().row.summary).toContain("80eb");
    db.vitals.eurobucks = 10;
    await stop();
    await expect(end("pay")).rejects.toThrow("You have 10eb");
  });

  it("goes quietly, and comes out at a police station poorer and later", async () => {
    await stop({
      wants: "arrest",
      against: [{ ...PLAIN, who: "the patrol officer", kind: "cop" }],
    });
    turns = [said({ scene: "The cuffs are cold." })];
    await end("surrender");
    expect(db.vitals.eurobucks).toBe(100);
    expect(db.campaign.location_key).not.toBe("g2");
    expect(told()).toContain("5 hours");
    expect(settled().marks.quiet).toBe(true);
  });

  it("never lets somebody walk away from a killer for nothing", async () => {
    await stop({ wants: "kill", because: "defied" });
    for (const move of ["leave", "pay", "surrender", "undo"] as const)
      await expect(end(move)).rejects.toThrow("too late");
    const { now } = await facing();
    await expect(
      endStandoff(CAMPAIGN_ID, {
        fight: now.id,
        move: "idea",
        idea: { said: "please", win: "They stop.", end: "they_go" },
      }),
    ).rejects.toThrow();
  });
});

describe("something they thought of themselves", () => {
  const sing: IdeaReply = {
    is: "try",
    skill: "play_instrument",
    resisted: true,
    fit: "good",
    win: "Halfway through the chorus he is mouthing the words.",
    lose: "Nobody knows this one.",
    end: "they_let_it_go",
    says: "",
  };
  it("is read, rolled against them, and told in the words they used", async () => {
    const { now } = await stop();
    idea = sing;
    const read = await readStandoffIdea(CAMPAIGN_ID, now.id, " I start singing ");
    if (read.is !== "roll") throw new Error(read.is);
    expect(asked!.scene).toContain("Gio slides a glass");
    expect(asked!.facing.map((f) => f.name)).toEqual(["The bouncer", "The second bouncer"]);
    expect(asked!.open).toContain("leave");
    turns = [said({ scene: "The room joins in." })];
    const { pending } = await roll("idea", HIGH, read.idea);
    expect(pending.skillId).toBe("play_instrument");
    expect(pending.opposition?.npcName).toBe("The bouncer");
    expect(told()).toContain("“I start singing”");
    expect(told()).toContain("mouthing the words");
    expect(settled().marks.remember[0]!.fact).toContain("found another way out");
  });
  it("shows what losing looks like, and lets them try something else", async () => {
    await stop();
    await roll("idea", LOW, {
      ...sing,
      said: "I start singing",
      skillId: "play_instrument",
      fit: "long",
      end: "they_go",
    });
    const { now } = await facing();
    expect(now.stage).toBe("start");
    expect(now.standoff.tries[0]).toMatchObject({ won: false, idea: { lose: sing.lose } });
  });
  it("simply works when it would, and is a usual way out when that is all it is", async () => {
    const { now } = await stop();
    const read = async (over: Partial<IdeaReply>) => {
      idea = { ...sing, ...over };
      return readStandoffIdea(CAMPAIGN_ID, now.id, "Here is your coat back");
    };
    expect(await read({ is: "leave" })).toEqual({ is: "move", move: "leave" });
    expect(await read({ is: "attack" })).toEqual({ is: "move", move: "strike" });
    expect(await read({ is: "surrender" })).toMatchObject({ is: "said" });
    expect(await read({ is: "nothing", says: "You have no grenade." })).toEqual({
      is: "said",
      says: "You have no grenade.",
    });
    expect(db.events.some((e) => e.type === "check_prompt")).toBe(false);
    const works = await read({ is: "works" });
    if (works.is !== "works") throw new Error(works.is);
    turns = [said({ scene: "He takes the coat." })];
    await endStandoff(CAMPAIGN_ID, { fight: now.id, move: "idea", idea: works.idea });
    expect(told()).toContain("Here is your coat back");
  });
  it("is always a roll against a killer, if a good one", async () => {
    const { now } = await stop({ wants: "kill", because: "defied" });
    idea = { ...sing, is: "works", fit: "long", resisted: false };
    const read = await readStandoffIdea(CAMPAIGN_ID, now.id, "I say who sent me");
    expect(read).toMatchObject({ is: "roll", idea: { fit: "good", resisted: true } });
  });
});

describe("what only they could do", () => {
  const gear = (table: "inventory" | "cyberware", ...items: [string, string][]) =>
    items.forEach(([kind, item_id], i) =>
      (db[table] ??= [] as never).push({
        id: `${table}-${i}`,
        campaign_id: CAMPAIGN_ID,
        kind,
        item_id,
        quantity: 1,
        equipped: false,
        notes: null,
        slot: null,
      } as never),
    );
  const friend = (disposition: number) =>
    db.npcs.push({
      id: "row-gio",
      campaign_id: CAMPAIGN_ID,
      npc_id: "gio",
      name: "Gio Katz",
      status: "alive",
      notes: null,
      disposition,
      data: {},
    } as unknown as Db["npcs"][number]);
  const role = (id: string) => (db.character.character.role = id as never);

  it("counts what is on show, in the chance and in the roll alike", async () => {
    gear("cyberware", ["cyberware", "wolvers"]);
    gear("inventory", ["weapon", "shotgun"]);
    await stop();
    const { pending, chance, rolled } = await roll("stare", LOW);
    expect(pending.edges).toEqual([
      { label: "Wolvers", value: 2 },
      { label: "Shotgun", value: 1 },
    ]);
    if (rolled.kind !== "opposed") throw new Error(rolled.kind);
    expect(rolled.result.actor.modifier).toBe(chance.base);
    expect(chance.base).toBe(pending.base + 3);
  });

  it("puts an officer beside them once the badge has been called in", async () => {
    role("lawman");
    await stop();
    const { bundle, now } = await facing();
    expect(standoffOwn(bundle, now).map((o) => o.move)).toContain("role");
    await roll("role", LOW);
    await roll("talk", LOW);
    expect((await facing()).now.standoff.edge).toBe("late");
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const officer = Object.values(live.state.combatants).find((c) => /officer/.test(c.name))!;
    expect(officer.side).toBe("friendly");
    expect(resume(live, savedFight(live)!).fighters[officer.id]!.side).toBe("you");
  });

  it("jams what they had, and that is what they fight with", async () => {
    role("tech");
    const pistol = { ...PLAIN, who: "the bouncer", kind: "pistol" } as const;
    await stop({ against: [pistol] });
    await roll("role", LOW);
    const { now } = await facing();
    expect(now.standoff.against[0]!.kind).toBe("fists");
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const him = Object.values(live.state.combatants).find((c) => c.side === "hostile")!;
    const f = resume(live, savedFight(live)!).fighters[him.id]!;
    expect(f.guns[f.gun] ?? "").not.toMatch(/pistol/i);
  });

  it("lets a friend talk them round, and nobody who is not one", async () => {
    friend(1);
    await stop();
    let { bundle, now } = await facing();
    expect(standoffOwn(bundle, now).some((o) => o.move === "friend")).toBe(false);
    db.npcs[0]!.disposition = 2;
    ({ bundle, now } = await facing());
    expect(standoffOwn(bundle, now).find((o) => o.move === "friend")!.name).toBe(
      "Let Gio Katz talk to them",
    );
    turns = [said({ scene: "Gio puts a hand on the bouncer." })];
    const { pending } = await roll("friend", HIGH);
    expect(pending.edges).toEqual([{ label: "Gio Katz", value: 2 }]);
    const { marks } = settled();
    expect(marks.remember.find((r) => r.who === "gio")!.fact).toContain("out of a fight");
    expect(told()).toContain("let Gio Katz step in");
  });

  it("uses what is really standing there, and it is not there afterwards", async () => {
    db.campaign.location_key = "a1";
    await stop();
    const { bundle, now } = await facing();
    const own = standoffOwn(bundle, now).find((o) => o.move === "room");
    if (!own?.thing) throw new Error("nothing to use there");
    await roll("room", LOW);
    expect((await facing()).now.standoff.wrecked).toEqual([own.thing]);
    await roll("strike", LOW);
    await startLifeFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter())!;
    const { arena } = resume(live, savedFight(live)!);
    expect(arena.cover!.some((c) => c.id === own.thing!.piece)).toBe(false);
  });

  it("tells whoever reads an idea what chrome they have and what is in reach", async () => {
    gear("cyberware", ["cyberware", "wolvers"]);
    const { now } = await stop();
    idea = {
      is: "nothing",
      skill: "acting",
      resisted: true,
      fit: "fair",
      win: "",
      lose: "",
      end: "they_go",
      says: "No.",
    };
    await readStandoffIdea(CAMPAIGN_ID, now.id, "I pop my wolvers");
    expect(asked!.carrying[0]).toBe("Wolvers (implant)");
    expect(asked!.place).toMatch(/Right there: the /);
  });
});
