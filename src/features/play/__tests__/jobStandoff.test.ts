/** The moment before a fight on an ordinary job, over an in-memory campaign: it is held, not
 * started; every way out of it leaves the job to be done; and the one nobody avoided starts on
 * the job's own map. The Game Master is scripted; everything between is the shipping code. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { centreOf, generateJob, lifeFightExit, payOff } from "@/engine";
import { SKIRMISH } from "@/engine/skirmish";
import { readLifeFightMarks } from "@/engine/ledger";
import type { Ground } from "@/features/life/__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";

let db: Db = freshDb();
let ground: Ground = { scene: null, fight: null };
let answers: Record<string, unknown>[] = [];
let prompts: string[] = [];

const backend = async () => {
  const { withFights } = await import("@/features/life/__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
};
vi.mock("@/lib/backend", async (original) => ({
  ...(await original<object>()),
  ...(await backend()),
}));
vi.mock("@/lib/backend/campaigns", async (original) => ({
  ...(await original<object>()),
  ...(await backend()),
}));
vi.mock("@/lib/backend/life", async (original) => ({
  ...(await original<object>()),
  ...(await backend()),
}));
vi.mock("@/lib/backend/chatInventory", async (original) => ({
  ...(await original<object>()),
  listSceneItems: async () => [],
}));
vi.mock("@/features/gm/gmTurn.server", () => ({
  gmTurnFn: async ({ data }: { data: { userPrompt: string } }) => {
    prompts.push(data.userPrompt);
    const next = answers.shift();
    if (!next) throw new Error("The GM was asked for a turn the test did not script.");
    return {
      proposedActions: [],
      stateDeltas: [],
      observations: [],
      suggestedActions: [{ label: "Look round", skill: null }],
      question: null,
      endsWithDecision: true,
      ...next,
    };
  },
}));

const { loadPlay, narrate } = await import("../playOps");
const { pendingJobFight } = await import("../jobFightRows");
const { commitJobStandoffRoll, endJobStandoff, jobView, settleJobStandoff, startJobFight } =
  await import("../jobStandoffOps");
const { standoffCheck, standoffOwn } = await import("@/features/life/gm/standoffOps");
const { pendingFight } = await import("@/features/life/gm/gmFightOps");
const { rollPendingCheck } = await import("../rollCheck");
const { takeExit } = await import("../playSceneOps");
const { loadLiveEncounter } = await import("@/features/campaign/encounterState");
const { resume, savedFight } = await import("@/features/skirmish/fightState");

const JOB = "job-0000000d";
const street = (name: string, key = name.toLowerCase()) => ({
  key,
  name,
  profile: "street_thug",
});
const fight = (over: Record<string, unknown> = {}) => ({
  kind: "start_encounter",
  name: "Two on the door",
  goal: "repel",
  arena: "alley",
  enemies: [street("Dice"), street("Marrow")],
  ...over,
});
const swings = (over = {}, narration = "Dice comes off the wall. Marrow is behind them.") => ({
  narration,
  proposedActions: [fight(over)],
});

/** What the player sees, after saying something that goes for somebody. */
async function stop(over = {}, words = "I go for the one on the left") {
  answers = [swings(over)];
  await narrate(await loadPlay(CAMPAIGN_ID), words);
  return facing();
}
async function facing() {
  const bundle = await loadPlay(CAMPAIGN_ID);
  const now = pendingJobFight(bundle.events);
  if (now?.stage !== "start") throw new Error("Nothing is waiting.");
  return { bundle, now };
}
async function roll(move: Parameters<typeof standoffCheck>[2], die: number) {
  const { bundle, now } = await facing();
  const view = jobView(bundle);
  const own = standoffOwn(view, now).find((o) => o.move === move);
  const pending = standoffCheck(view, now, move, undefined, own)!;
  const { campaign, character, vitals, inventory, cyberware } = bundle;
  const input = { campaign, character, vitals, inventory, cyberware, pending, luckSpend: 0 };
  // Theirs is the other way round, so that a good roll wins and a bad one loses.
  let theirs = false;
  const rolled = rollPendingCheck(input, () => {
    const mine = !theirs;
    theirs = true;
    return mine ? die : 1 - die;
  });
  const n = now.standoff.tries.length;
  const args = { fight: now.id, n, move, pending, roll: rolled, ...(own && { own }) };
  await commitJobStandoffRoll(CAMPAIGN_ID, args);
  return args;
}
const [HIGH, LOW] = [0.85, 0.15];
const end = async (move: "pay" | "surrender" | "leave" | "undo") => {
  const { now } = await facing();
  await endJobStandoff(CAMPAIGN_ID, { fight: now.id, move });
};
const settled = () => db.events.filter((e) => e.type === "life_fight_settled");
const marks = () => readLifeFightMarks(settled().at(-1)!.data)!;
const after = (narration = "The street goes on.") => (answers = [{ narration }]);

function onJob(mission: string, beat: string) {
  Object.assign(db.campaign, { phase: "job", current_mission_id: mission });
  db.missions = [
    {
      campaign_id: CAMPAIGN_ID,
      mission_id: mission,
      current_beat_id: beat,
      completed_beats: [],
      branch_choices: {},
      objectives: [],
      status: "active",
      updated_at: "then",
    } as unknown as Db["missions"][number],
  ];
  db.events.push({
    id: "start",
    seq: 0,
    type: "mission_started",
    beat_id: null,
    data: { missionId: mission, payout: 800 },
  } as unknown as Db["events"][number]);
}

beforeEach(() => {
  db = freshDb({ location: "g6", eurobucks: 900 });
  ground = { scene: null, fight: null };
  answers = [];
  prompts = [];
  onJob(JOB, "climax");
});

describe("a job's fight waits for the player", () => {
  it("is held with everybody still up and nobody on the board", async () => {
    const { now, bundle } = await stop();
    expect(ground).toEqual({ scene: null, fight: null });
    expect(now.fight).toMatchObject({ typed: true, wants: "beat" });
    expect(now.standoff).toMatchObject({ patience: 2, left: 2, edge: null });
    expect(now.fight.against.map((a) => a.name)).toEqual(["Dice", "Marrow"]);
    // Nothing else is offered, and nothing else is taken, until it is dealt with.
    const said = db.events.at(-1)!;
    expect((said.data as { suggestedActions: unknown[] }).suggestedActions).toEqual([]);
    await expect(narrate(bundle, "I walk past")).rejects.toThrow("first");
    await expect(takeExit(bundle, bundle.availableExits[0]!)).rejects.toThrow("first");
    // It is a job's, and Life never takes it for one of its own.
    expect(pendingFight(db.events)).toBeNull();
  });

  it("offers no taking back of a fight the player's words did not start", async () => {
    await stop({}, "I knock and wait");
    await expect(end("undo")).rejects.toThrow("too late");
  });

  it("starts on the job's own map, and only once", async () => {
    await stop();
    await startJobFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    expect(live.layout?.arena.label).toBeTruthy();
    const there = Object.values(live.state.combatants).filter((c) => c.side === "hostile");
    expect(there.map((c) => c.name).sort()).toEqual(["Dice", "Marrow"]);
    expect(pendingJobFight(db.events)).toBeNull();
    const rows = db.events.length;
    await startJobFight(CAMPAIGN_ID);
    expect(db.events).toHaveLength(rows);
  });
});

describe("getting out of it on a roll", () => {
  it("settles it, tells it once, and nobody is in the way of the job any more", async () => {
    await stop();
    after("Dice finds somewhere else to look.");
    const args = await roll("stare", HIGH);
    expect(marks()).toMatchObject({ quiet: true, stayed: true });
    expect(prompts.at(-1)).toContain("stared");
    expect(pendingJobFight(db.events)).toBeNull();
    await commitJobStandoffRoll(CAMPAIGN_ID, args);
    expect(settled()).toHaveLength(1);
    // The next turn is told, and cannot bring them back on its own.
    answers = [swings()];
    await narrate(await loadPlay(CAMPAIGN_ID), "I open the door");
    expect(prompts.at(-1)).toContain("ALREADY DEALT WITH");
    expect(prompts.at(-1)).not.toMatch(/OPPOSITION FORCE/);
    expect(pendingJobFight(db.events)).toBeNull();
    // The way on is open.
    const bundle = await loadPlay(CAMPAIGN_ID);
    answers = [{ narration: "Done." }];
    await takeExit(bundle, bundle.availableExits[0]!);
    expect(db.missions[0]!.current_beat_id).not.toBe("climax");
  });

  it("has a move only this player could make", async () => {
    const { bundle, now } = await stop();
    expect(standoffOwn(jobView(bundle), now).map((o) => o.move)).toContain("role");
    after();
    await roll("role", HIGH);
    expect(settled()).toHaveLength(1);
  });

  it("lets the player go after somebody they had seen off", async () => {
    await stop();
    after();
    await roll("stare", HIGH);
    const { now } = await stop({}, "I run after them and attack");
    expect(now.fight.against).toHaveLength(2);
  });

  it.each([
    ["stare", "late", 0],
    ["strike", "first", SKIRMISH.actions + 1],
  ] as const)("%s can change who moves first", async (move, edge, actions) => {
    await stop();
    await roll(move, move === "strike" ? HIGH : LOW);
    if (move === "stare") await roll("talk", LOW);
    expect((await facing()).now.standoff.edge).toBe(edge);
    await startJobFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    expect(resume(live, savedFight(live)!).actions).toBe(actions);
  });

  it("is caught by the way out when a run for it fails", async () => {
    await stop();
    await roll("run", LOW);
    expect((await facing()).now.standoff.edge).toBe("door");
    await startJobFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    const { arena, fighters } = resume(live, savedFight(live)!);
    expect(lifeFightExit(arena, centreOf(fighters["you"]!.tile)).metres).toBeLessThan(6);
  });
});

describe("ways out that take no roll", () => {
  it("backs off, and they are still there and have less patience", async () => {
    await stop();
    after();
    await end("leave");
    expect(marks().barred).toBeUndefined();
    expect(marks().stayed).toBeUndefined();
    expect(prompts.at(-1)).toContain("still to be done");
    const { now } = await stop({}, "I try the door again");
    expect(now.standoff.patience).toBe(1);
  });

  it("takes a thought back, and leaves nothing behind", async () => {
    await stop();
    const before = structuredClone([db.campaign.minute, db.vitals]);
    answers = [{ narration: "Your hand stays where it is." }];
    await end("undo");
    expect([db.campaign.minute, db.vitals]).toEqual(before);
    expect((await stop()).now.standoff.patience).toBe(2);
  });

  it("pays them off", async () => {
    const { now } = await stop();
    const { ask } = payOff(now.fight, now.standoff.against, 900)!;
    after();
    await end("pay");
    expect(db.vitals.eurobucks).toBe(900 - ask);
    expect(marks().stayed).toBe(true);
  });

  it("finishes what a dropped connection left half done", async () => {
    await stop();
    answers = [];
    await expect(end("leave")).rejects.toThrow("did not script");
    expect(settled()).toHaveLength(1);
    expect(pendingJobFight(db.events)?.stage).toBe("tell");
    after();
    await settleJobStandoff(CAMPAIGN_ID);
    expect(settled()).toHaveLength(1);
    expect(pendingJobFight(db.events)).toBeNull();
  });

  it("lets nobody walk away from somebody who means to kill, but still takes a thought back", async () => {
    await stop({ goal: "kill" });
    await expect(end("leave")).rejects.toThrow("late");
    after();
    await end("undo");
    expect(marks().undone).toBe(true);
  });

  it("goes with whoever has a cell to put them in, and nobody else", async () => {
    const guard = { key: "g", name: "Corporate Security 1", profile: "corp_security" };
    const { now } = await stop({ goal: "capture", enemies: [guard] });
    expect(now.fight).toMatchObject({
      wants: "arrest",
      against: [{ name: "The first security guard" }],
    });
    after();
    const cash = db.vitals.eurobucks;
    await end("surrender");
    expect(db.vitals.eurobucks).toBeLessThan(cash);
    expect(marks().stayed).toBeUndefined();
    expect((await stop({ goal: "capture" })).now.fight.wants).toBe("beat");
  });
});

describe("the people an investigation puts in the way", () => {
  const mission = generateJob(37587);
  beforeEach(() => {
    db.missions = [];
    db.events = [];
    onJob(mission.id, "climax");
    Object.assign(db.campaign, { location_key: mission.offer?.placeKey ?? "g6" });
  });

  it("are the job's own, named to their faces, and stand where the job put them", async () => {
    answers = [swings({}, "The second ganger is already reaching across the desk.")];
    await narrate(await loadPlay(CAMPAIGN_ID), "I engage the cleanup crew in combat.");
    const { now } = await facing();
    expect(now.fight.against.map((a) => a.name)).toEqual(["The first ganger", "The second ganger"]);
    expect(JSON.stringify(db.events)).not.toContain("reaching across");
    await startJobFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    const hostile = Object.values(live.state.combatants).filter((c) => c.side === "hostile");
    expect(hostile).toHaveLength(2);
    expect(live.layout!.arena.environment).toBeTruthy();
  });

  it.each(["late", "first"] as const)("goes %s on the older board too", async (edge) => {
    await stop();
    if (edge === "first") await roll("strike", HIGH);
    else {
      await roll("stare", LOW);
      if (!(await facing()).now.standoff.edge) await roll("talk", LOW);
    }
    expect((await facing()).now.standoff.edge).toBe(edge);
    await startJobFight(CAMPAIGN_ID);
    const live = (await loadLiveEncounter(CAMPAIGN_ID))!;
    const you = Object.values(live.state.combatants).find((c) => c.isPlayer)!;
    if (edge === "first") expect(live.state.order[live.state.activeIndex]).toBe(you.id);
    const sides = live.state.order.map((id) => live.state.combatants[id]!);
    const theirs = sides.flatMap((c, i) => (c.side === "hostile" ? [i] : []));
    const mine = live.state.order.indexOf(you.id);
    expect(mine).toBe(edge === "first" ? 0 : Math.max(mine, ...theirs));
  });
});
