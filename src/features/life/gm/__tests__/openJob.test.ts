/**
 * One job, from the yes to the money, at the same table as everything else.
 *
 * Only the model is scripted. Taking the job, what the GM is told and when, reading its
 * answers, the dice, the guards, the ending and the settlement are the shipping code over
 * an in-memory campaign.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { perform } from "@/engine/netrun/turn";
import {
  ALARM,
  DEFAULT_START,
  pickupFight,
  generateJob,
  isOpenJob,
  missionFitsTier,
  JOB_TIERS,
  isTale,
  JOB_DAYS,
  missionOffer,
  jobFile,
  jobIdForSeed,
  type CardId,
  type Mission,
} from "@/engine";
import { decideJob } from "../../lifeJobOps";
import { retractJobCheck } from "../../jobAction";
import { retryJobReply } from "../../lifeTurnOps";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { cardTakenEventData } from "@/engine/ledger";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, equipNetrunner, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import { NEXT_JOB_SEED_FLAG, offerThrough } from "../../hookOffer";
import { sceneBeforeTrip } from "../../lifeArrival";
import { isOpenRun, jobCard, jobInWords, onTheJob } from "../../lifeJob";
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

const {
  commitLifeCheck,
  getReadyAtHome,
  goToTheJob,
  liveTurn,
  loadLife,
  settleOpenJob,
  takeTheJob,
} = await import("../../lifeOps");
const { pendingFight, settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { commitStandoffRoll, endStandoff, standoffCheck } = await import("../standoffOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { saveLiveEncounter } = await import("@/features/campaign/encounterState");
const { loadClimbing } = await import("@/features/campaign/climbing");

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
const doing = (over: Partial<NonNullable<GmTurn["job"]>> = {}) => ({
  job: { past: [], heard: false, thing: "none" as const, fixed: false, quits: false, ...over },
});
const trying = (over: Partial<NonNullable<GmTurn["roll"]>> = {}) => ({
  roll: {
    skill: "stealth",
    against: "",
    dv: 9,
    win: "You are past it.",
    lose: "Somebody looks up.",
    cash: "none" as const,
    bet: 0,
    item: "",
    past: [],
    learns: false,
    step: "",
    ...over,
  },
});

/** One whose wrinkle is this, the same one every run. */
const jobWith = (wrinkle: string): { mission: Mission; seed: number } => {
  for (let seed = 1; ; seed++) {
    const mission = generateJob(seed);
    if (
      isOpenJob(mission) &&
      missionFitsTier(mission, JOB_TIERS[0]!) &&
      jobFile(mission)!.wrinkle.id === wrinkle
    )
      return { mission, seed };
  }
};
const { mission, seed } = jobWith("buyer");
const file = jobFile(mission)!;
const [guard] = file.guards;

const say = async (text: string, ...replies: GmTurn[]) => {
  turns.push(...replies);
  await liveTurn(await loadLife(CAMPAIGN_ID), text);
};
const job = () => packets.at(-1)!["job"] as Record<string, unknown> | undefined;
const card = async () => jobCard(await loadLife(CAMPAIGN_ID));
const moves = () => db.events.filter((e) => e.type === "job_moved").map((e) => e.data);
const goTo = (key: string) => void (db.campaign.location_key = key);

/** Press Roll on what is waiting, with every die showing this face. */
async function press(face: number, luck = 0) {
  const bundle = await loadLife(CAMPAIGN_ID);
  const [pending] = pendingChecksFrom(bundle.events, bundle.character, "none", {
    vitals: bundle.vitals,
    inventory: [],
    cyberware: [],
    districtKey: null,
    reputation: 0,
  });
  vi.spyOn(Math, "random").mockReturnValue((face - 0.5) / 10);
  const roll = rollPendingCheck({
    ...bundle,
    ready: bundle.home.ready,
    pending: pending!,
    luckSpend: luck,
  } as never);
  vi.mocked(Math.random).mockRestore();
  await commitLifeCheck(bundle, pending!, roll);
  return pending!;
}

it("typing jack in at a retrieval reader starts the same saved link as the card", async () => {
  const { netReader, netWriter } = await import("../../netReader");
  equipNetrunner(db);
  db.flags.push({ id: "f", campaign_id: CAMPAIGN_ID, flag: NEXT_JOB_SEED_FLAG, value: 51 });
  await say("I call my fixer and ask what's going", said({ offer: "made" }));
  turns.push(said());
  await takeTheJob(await loadLife(CAMPAIGN_ID));
  const calls = packets.length;
  goTo("b9");
  expect(await liveTurn(await loadLife(CAMPAIGN_ID), "jack in")).toMatchObject({
    notice: expect.stringContaining("Out of range"),
  });
  goTo("c3");
  await say("jack in");
  expect(packets).toHaveLength(calls);
  const bundle = await loadLife(CAMPAIGN_ID);
  const run = netReader(bundle)!.run;
  expect(run.floor).toBe("vault");
  expect(db.events.filter((e) => e.type === "net_action")).toHaveLength(1);
  expect(db.events.filter((e) => e.type === "life_net_action")).toHaveLength(0);
  await netWriter(bundle)(run, perform(run, "out"), crypto.randomUUID());
  expect(await liveTurn(await loadLife(CAMPAIGN_ID), "jack in")).toMatchObject({
    notice: expect.stringContaining("one connection has been used"),
  });
  expect(db.events.filter((e) => e.type === "net_action")).toHaveLength(2);
});

/** On the job, wherever they were when the call came. */
async function onIt() {
  db.flags.push({ id: "f", campaign_id: CAMPAIGN_ID, flag: NEXT_JOB_SEED_FLAG, value: seed });
  await say("I call my fixer and ask what's going", said({ offer: "made" }));
  turns.push(said({ scene: "“Three days,” says the voice on the line." }));
  await takeTheJob(await loadLife(CAMPAIGN_ID));
}

const readied = (id: string) =>
  void db.flags.push({
    id: "r",
    campaign_id: CAMPAIGN_ID,
    flag: "home_ready",
    value: { id, on: null },
  });
const flagged = () => db.flags.find((f) => f.flag === "home_ready")!.value;
describe("what they got ready at home", () => {
  it("keeps a shower through an unrelated roll and spends it on the first Persuasion check", async () => {
    Object.assign(db.campaign, {
      housing_id: "studio_apartment",
      home_place_key: "p4",
      location_key: "p4",
    });
    const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    const item = room.items.find((it) => it.good === "shower")!.id;
    await getReadyAtHome(CAMPAIGN_ID, { item, use: "shower", id: "clean", replaces: null });
    await onIt();
    goTo(file.placeKey);
    const check = async (skill: string) => {
      await say("I try to get through", said(trying({ skill, past: ["way"], dv: 13 })));
      turns.push(said({ scene: "Past." }));
      await press(2);
      return db.events.filter((e) => e.type === "skill_check").at(-1)!.roll;
    };
    const bonus = { modifiers: expect.arrayContaining([{ label: "Scrubbed up", value: 2 }]) };
    expect(await check("stealth")).not.toMatchObject(bonus);
    expect(flagged()).toEqual({ id: "clean", on: null });
    expect(await check("persuasion")).toMatchObject(bonus);
    expect(flagged()).toEqual({ id: "clean", on: db.campaign.current_mission_id });
    expect(await check("persuasion")).not.toMatchObject(bonus);
  });
  it("is a way round one thing for somebody who read up, and is then used", async () => {
    readied("read");
    await onIt();
    const [part] = (moves()[0] as { job: { learned: string[] } }).job.learned;
    expect(part).toBeTruthy();
    expect(flagged()).toEqual({ id: "read", on: db.campaign.current_mission_id });
    expect(JSON.stringify(await card())).toContain(file.parts[part as never]["knack"]);
  });
  it("is on the first roll it is any help with, and on no other", async () => {
    readied("coffee");
    await onIt();
    goTo(file.placeKey);
    const rolled = async () => {
      await say("I slip past them", said(trying({ past: ["way"], dv: 13 })));
      turns.push(said({ scene: "Past." }));
      await press(2);
      const last = db.events.filter((e) => e.type === "skill_check").at(-1)!;
      return JSON.stringify(last).includes("Real coffee");
    };
    expect(await rolled()).toBe(true);
    expect(flagged()).toEqual({ id: "coffee", on: db.campaign.current_mission_id });
    expect(await rolled()).toBe(false);
  });
});

beforeEach(() => {
  db = freshDb({ location: DEFAULT_START, day: 5 });
  turns = [];
  packets = [];
  ground = { scene: null, fight: null };
});

/** One they picked as they got better. */
const holding = (took: CardId) =>
  void db.events.push({
    ...{ id: `card-${took}`, campaign_id: CAMPAIGN_ID, summary: took, beat_id: null },
    ...{
      seq: 0,
      type: "card_taken",
      data: cardTakenEventData({ rank: 5, took, left: "next" }),
      created_at: "",
    },
  } as never);

describe("a card they hold", () => {
  it("has them on the job knowing one thing about it, and says how", async () => {
    holding("made_calls");
    await onIt();
    expect(moves()[0]).toMatchObject({ job: { learned: ["eyes"] } });
    expect(db.events.map((e) => e.summary)).toContainEqual(
      `You made some calls first. ${file.parts.eyes.knack}`,
    );
  });

  it("is one more thing, on top of what they read up on", async () => {
    holding("made_calls");
    readied("read");
    await onIt();
    expect(moves()[0]).toMatchObject({ job: { learned: ["eyes", "way"] } });
  });
});

describe("a tape that was wiped", () => {
  it("is the first thing to go wrong, noticed by nobody and tried again, and only that one", async () => {
    holding("wipe_the_tape");
    await onIt();
    goTo(file.placeKey);
    const slip = async () => {
      await say("I try the side door", said(trying({ past: ["way"], dv: 29 })));
      turns.push(said({ scene: "The handle does not move." }));
      await press(1);
    };
    await slip();
    expect(job()).toMatchObject({ mood: ALARM.moods[0] });
    expect(moves().at(-1)).toMatchObject({ job: { wiped: true } });
    expect(db.events.filter((e) => e.type === "skill_check").at(-1)?.data).toMatchObject({
      wiped: true,
    });
    expect(db.events.map((e) => e.summary)).toContainEqual(
      expect.stringContaining("wiped the tape"),
    );
    await slip();
    expect(job()).toMatchObject({ mood: ALARM.moods[1] });
    expect(moves().filter((m) => JSON.stringify(m).includes("wiped"))).toHaveLength(1);
  });
});

describe("taking it", () => {
  it("stays in Life, starts the clock and has the broker say what it is", async () => {
    await onIt();
    expect(db.campaign).toMatchObject({ phase: "job", current_mission_id: jobIdForSeed(seed) });
    expect(isOpenRun({ campaign: db.campaign, missions: db.missions })).toBe(true);
    expect(moves()).toEqual([{ job: { missionId: mission.id, day: 5 } }]);
    const bundle = await loadLife(CAMPAIGN_ID);
    expect(bundle.wire).toBeNull();
    expect(packets.at(-1)).toMatchObject({
      happened: expect.stringContaining(bundle.job!.broker.name),
      job: { after: file.item, broker: bundle.job!.broker.name, by: expect.stringContaining("9") },
    });
    // Nothing they could not know yet is on the wire, or on the card.
    const told = JSON.stringify([packets.at(-1), await card()]);
    for (const secret of [file.wrinkle.says, ...Object.values(file.parts).map((p) => p.what)])
      expect(told).not.toContain(secret);
    expect(await card()).toMatchObject({
      pays: bundle.job!.payout,
      go: { placeKey: file.placeKey },
      inTheWay: [],
      over: null,
    });
  });

  it("is offered by somebody they know, by name, from start to finish", async () => {
    await say("I call my fixer and ask what's going", said({ offer: "made" }));
    const { hook } = await loadLife(CAMPAIGN_ID);
    const { brokerName, pitch, placeName } = hook!.offer;
    expect(hook!.mission.title).toContain(placeName!.replace(/^The /, ""));
    expect(pitch).toContain(`${JOB_DAYS} days`);
    const content = missionOffer(hook!.mission);
    expect(brokerName).not.toBe(content.brokerName);
    expect(pitch).not.toContain(content.brokerName);
    const other = { ...content, pitch: `${content.brokerName} has work.` };
    expect(offerThrough(other, { key: "a", name: "Ada", standing: "" }).pitch).toBe(
      "Ada has work.",
    );
  });

  it("is theirs even when the GM cannot be reached, and by saying so out loud", async () => {
    db.flags.push({ id: "f", campaign_id: CAMPAIGN_ID, flag: NEXT_JOB_SEED_FLAG, value: seed });
    await say("I call my fixer and ask what's going", said({ offer: "made" }));
    const before = structuredClone(db);
    turns = [new Error("down"), new Error("down")];
    await takeTheJob(await loadLife(CAMPAIGN_ID));
    expect((await card())?.over).toBeNull();

    db = before;
    await say("Yeah, I'm in", said({ offer: "yes" }));
    expect(db.campaign.phase).toBe("job");
    expect((await card())?.title).toBe(mission.title);
  });

  it("puts one on the wire until one has been offered, and then a longer one, for good", async () => {
    expect(isOpenJob((await loadLife(CAMPAIGN_ID)).wire && generateJob(seedOnTheWire()))).toBe(
      true,
    );
    await say("I call my fixer and ask what's going", said({ offer: "made" }));
    const next = seedOnTheWire();
    expect(isTale(String(next))).toBe(true);
    await loadLife(CAMPAIGN_ID);
    expect(seedOnTheWire()).toBe(next);
  });
});
const seedOnTheWire = () => db.flags.find((f) => f.flag === NEXT_JOB_SEED_FLAG)!.value as number;

describe("getting to it", () => {
  beforeEach(onIt);

  it("tells them about unavailable local income without taking a turn", async () => {
    const { jobIncomeLimit } = await import("../../localWork");
    for (const input of [
      "I bet 50 eb on black",
      "I wager 200eb",
      "I'll take a shift here.",
      "I ask for paid work",
    ]) {
      const before = [db.events.length, db.campaign.minute, db.vitals.eurobucks, packets.length];
      await expect(liveTurn(await loadLife(CAMPAIGN_ID), input)).rejects.toThrow(/job/);
      expect([db.events.length, db.campaign.minute, db.vitals.eurobucks, packets.length]).toEqual(
        before,
      );
    }
    for (const s of [
      "I ask what shift the guard works.",
      "I bet he knows.",
      "I put 100 eb on the counter as a bribe.",
      "I take the shift as cover",
      "I work a shift for free.",
      "I pretend to be on the night shift.",
    ])
      expect(jobIncomeLimit(s), s).toBeNull();
  });

  it.each([
    "How long would a cab to the Afterlife take?",
    "What happens if I go to the Afterlife?",
    "I check the route to the Afterlife on my Agent.",
    "I ask the driver for directions to the Afterlife.",
    "I don't go to the Afterlife.",
    "Everyone says I should go to the Afterlife.",
    "I'm staying here for now.",
    "Take a cab to the Afterlife?",
    "I check my map without leaving.",
    "The driver says, “Go to the Afterlife.”",
  ])(
    "keeps time and position when the GM mistakes a question or refusal for a trip · %s",
    async (words) => {
      const start = await loadLife(CAMPAIGN_ID);
      const first = db.events.length;
      const go = { to: "Afterlife", kind: "", heading: "", blocks: 0, how: "cab" as const };
      await say(words, said({ go, scene: "You get in the cab." }), said());
      expect(db.campaign.location_key).toBe(start.campaign.location_key);
      expect(db.campaign.minute).toBe(start.clock.minute);
      expect(
        db.events
          .slice(first)
          .some((e) => e.type === "travelled" || e.summary?.includes("get in the cab")),
      ).toBe(false);
    },
  );

  it("takes one typed trip from the saved departure scene, including after midnight", async () => {
    db.campaign.minute = 1439;
    const before = await loadLife(CAMPAIGN_ID);
    const first = db.events.length;
    const go = { to: "Afterlife", kind: "", heading: "", blocks: 0, how: "cab" as const };
    const command = "I take a cab to the Afterlife.";
    const requestId = "take-a-cab";
    turns = [said({ go }), said({ scene: "A cab door slams behind you." })];
    await liveTurn(before, command, { requestId });
    const added = db.events.slice(first);
    expect(added.filter((e) => e.type === "player_input")).toHaveLength(1);
    expect(added.filter((e) => e.type === "travelled")).toMatchObject([
      {
        data: {
          from: before.campaign.location_key,
          to: db.campaign.location_key,
          jobTrip: requestId,
        },
      },
    ]);
    expect(db.campaign.location_key).not.toBe(before.campaign.location_key);
    expect(db.campaign.day).toBe(before.clock.day + 1);
    expect(added.filter((e) => e.type === "day_began")).toHaveLength(1);
    expect(
      added
        .filter((e) => e.type === "life_narration")
        .map((e) => (e.data as { jobRequest: string }).jobRequest),
    ).toEqual([requestId, requestId + ":arrival"]);
    const after = structuredClone(db.events);
    await liveTurn(await loadLife(CAMPAIGN_ID), command, { requestId });
    expect(db.events).toEqual(after);
  });

  it("is a scene when they go by the button, and still a trip when nobody can write one", async () => {
    const go = async () =>
      goToTheJob({
        ...(await loadLife(CAMPAIGN_ID)),
        to: file.placeKey,
      });
    turns = [said({ scene: "A light is on where it should not be." })];
    await go();
    expect(db.campaign.location_key).toBe(file.placeKey);
    expect(packets.at(-1)).toMatchObject({
      arrived: expect.stringContaining("only just got there"),
      job: { here: true },
    });
    const arrived = (await card())!;
    expect(arrived.inTheWay.map((o) => o.part)).toEqual(["way"]);
    expect(job()).toMatchObject({ inTheWay: [{ id: "way" }], more: true });
    expect(JSON.stringify(job())).not.toContain(file.parts.hold.what);
    // What was said across town is not read above it.
    const at = db.events.at(-1)!;
    expect(at).toMatchObject({ type: "life_narration", summary: expect.stringContaining("light") });
    expect(sceneBeforeTrip(db.events, at.seq)).toBeNull();

    goTo("g6");
    turns = [new Error("down"), new Error("down")];
    await go();
    expect(db.campaign.location_key).toBe(file.placeKey);
  });

  it("tells whoever suggests what to do next what the card says, and no more", async () => {
    goTo(file.placeKey);
    const lines = jobInWords(await loadLife(CAMPAIGN_ID)).join(" ");
    expect(lines).toContain(file.parts.way.what);
    for (const { knack } of Object.values(file.parts)) expect(lines).not.toContain(knack);
    expect(lines).not.toContain(file.wrinkle.says);
  });

  it("records a first look separately from the method of getting past it", async () => {
    goTo(file.placeKey);
    await say("I have a look around", said());
    expect(job()).toMatchObject({
      here: true,
      keptIn: file.room,
      mood: ALARM.moods[0],
      inTheWay: ["way", "eyes"].map((id) => ({ id })),
      more: true,
    });
    expect(JSON.stringify(job())).not.toContain(file.parts.way.knack);
    expect(job()).not.toHaveProperty("guards");
    const people = packets.at(-1)!["people"] as { id: string; looks?: string }[];
    for (const g of file.guards)
      expect(people.find((p) => p.id === g.id)?.looks).toMatch(/woman|man|person/);
    expect((packets.at(-1)!["place"] as { rooms?: unknown[] }).rooms?.length).toBeGreaterThan(0);
    expect((await card())!.inTheWay.map((o) => o.part)).toEqual(["way", "eyes"]);
    expect(moves().at(-1)).toMatchObject({ job: { saw: ["eyes"] } });
    expect(JSON.stringify(job())).not.toContain(file.parts.hold.what);
  });

  it("remembers a visit without a roll at home, after sleep, after a long absence, and on return", async () => {
    const visit = async (to: string) => {
      turns = [said()];
      await goToTheJob({
        ...(await loadLife(CAMPAIGN_ID)),
        to,
      });
    };
    const home = db.campaign.location_key ?? "g6";
    await visit(file.placeKey);
    await visit(home);
    expect(await card()).toMatchObject({
      lastSeen: true,
      inTheWay: [{ part: "way", knack: null }],
      mood: null,
    });
    await visit(file.placeKey);
    await say("I watch the guards", said());
    await visit(home);
    db.campaign.day++;
    for (let i = 0; i < 420; i++)
      db.events.push({
        ...db.events.at(-1)!,
        seq: db.events.at(-1)!.seq + 1,
        id: "after-visit-" + i,
        type: "life_action",
        data: {},
        summary: "Home.",
      });
    const loaded = await loadLife(CAMPAIGN_ID);
    expect(jobInWords(loaded).join(" ")).toContain("Last seen");
    expect(jobInWords(loaded).join(" ")).not.toContain(file.parts.hold.what);
    await say("I go through my notes", said());
    expect(job()).toMatchObject({ lastSeen: true, inTheWay: [{ id: "way" }, { id: "eyes" }] });
    expect(job()).not.toHaveProperty("guards");
    expect(job()).not.toHaveProperty("mood");
    await visit(file.placeKey);
    expect(await card()).toMatchObject({
      lastSeen: false,
      inTheWay: [{ part: "way" }, { part: "eyes" }],
    });
  });

  it("keeps the chosen subject through a prompt reload and never substitutes a second clue", async () => {
    goTo(file.placeKey);
    for (let i = 0; i < 2; i++) {
      await say(
        "I watch the guards to learn their shifts",
        said(trying({ skill: "perception", learns: true, past: ["way"] })),
      );
      expect(db.events.filter((e) => e.type === "check_prompt").at(-1)?.data).toMatchObject({
        at_stake: { focus: "eyes" },
      });
      turns = [said()];
      await press(10);
    }
    const learned = (await card())!.inTheWay.filter((o) => o.knack);
    expect(learned).toEqual([
      { part: "eyes", what: file.parts.eyes.what, knack: file.parts.eyes.knack },
    ]);
    expect((await card())!.inTheWay[0]?.part).toBe("way");
  });

  it("ignores a false sighting and an unrelated search even on a miss", async () => {
    holding("wipe_the_tape");
    const start = moves().length;
    await say("I buy a coffee.", said(doing({ heard: true })));
    goTo(file.placeKey);
    await say(
      "I look for my sunglasses.",
      said(
        trying({ skill: "perception", dv: 17, item: "sunglasses", learns: true, past: ["way"] }),
      ),
    );
    turns = [said()];
    const check = await press(1);
    expect(check.dv).toBe(17);
    expect(packets.at(-1)).toMatchObject({ rolled: { worked: false } });
    expect(moves()).toHaveLength(start);
    expect((await card())!.mood).toBe(ALARM.moods[0]);
    await say("I try the side door", said(trying({ past: ["way"] })));
    turns = [said()];
    await press(1);
    expect(moves().at(-1)).toMatchObject({ job: { wiped: true } });
  });

  it("rolls against what is in the way, at the game's own number", async () => {
    goTo(file.placeKey);
    await say("I slip in past the desk", said(trying({ past: ["way"], dv: 9 })));
    turns = [said({ scene: "In." })];
    const { dv } = await press(10, 2);
    expect(dv).toBe(file.parts.way.dv);
    expect(db.vitals.luck_current).toBe(3);
    expect(job()).toMatchObject({ inTheWay: [{ id: "eyes" }, { id: "hold" }] });

    // One good idea gets it out of what holds it, and somebody is still watching.
    const grab = (past: ("eyes" | "hold")[]) => said(trying({ item: file.item, past }));
    await say("I pull it loose", grab(["hold"]));
    turns = [said()];
    await press(10);
    const { rolled } = packets.at(-1) as { rolled: { kept?: string; also: string[] } };
    expect(rolled).toMatchObject({ kept: file.the, also: [expect.stringContaining("Still in")] });
    await say("I wait for them to look away, and walk out with it", grab(["eyes"]));
    turns = [said()];
    await press(10);
    expect(packets.at(-1)).toMatchObject({ rolled: { worked: true, got: file.the } });
    expect(job()).toMatchObject({ inHand: true, worth: file.worth.buyer });
  });

  it("is noticed when a roll goes wrong there, and forgotten by the next night", async () => {
    goTo(file.placeKey);
    for (const n of [1, 2]) {
      await say("I try the side door", said(trying({ past: ["way"] })));
      turns = [said()];
      await press(2);
      expect(packets.at(-1)).toMatchObject({ rolled: { worked: false, also: [ALARM.moods[n]] } });
    }
    await say("I wait", said());
    // Whoever is out looking has given all the warning there is going to be.
    expect(packets.at(-1)).toMatchObject({ warned: [{ who: guard!.name }] });
    db.campaign.day += 1;
    await say("I come back", said());
    expect(job()).toMatchObject({ mood: ALARM.moods[1] });
  });

  it("finds out the easy way by asking or by looking, and then needs no dice for it", async () => {
    await say("Anybody here know that place?", said(doing({ heard: true })));
    expect(moves().at(-1)).toMatchObject({ job: { learned: ["eyes"] } });
    expect((await card())!.inTheWay).toEqual([
      { part: "eyes", what: file.parts.eyes.what, knack: file.parts.eyes.knack },
    ]);

    goTo(file.placeKey);
    await say("I case the back", said(trying({ skill: "perception", learns: true })));
    turns = [said()];
    await press(10);
    expect(packets.at(-1)).toMatchObject({ rolled: { also: [file.parts.way.knack] } });

    // Something nobody has found the way by stays shut, whatever the GM says.
    await say(
      "I do it the way she said",
      said(doing({ past: ["way", "eyes", "hold"], thing: "taken" })),
    );
    expect(job()).toMatchObject({ inTheWay: [{ easyWay: file.parts.way.knack }, {}, {}] });
    expect(moves().at(-1)).toMatchObject({ job: { past: ["way", "eyes"] } });
    expect((await card())!.goal).toContain("Bring");
  });

  it("does nothing on the GM's word from across the city, or with nothing typed", async () => {
    const before = moves().length;
    await say("I think about it", said(doing({ past: ["way"], thing: "taken", quits: true })));
    goTo(file.placeKey);
    await say("", said(doing({ thing: "taken" })));
    expect(moves()).toHaveLength(before);
  });
});

describe("the people keeping it", () => {
  const swing = (who: string, kind: "fists" | "pistol" = "pistol") => {
    const plain = {
      as: "street",
      gender: "",
      color: "",
      hair: "",
      hair_color: "",
      by: "",
    } as const;
    return {
      because: "attacked" as const,
      words: "I hit",
      wants: "beat" as const,
      crowd: "empty" as const,
      against: [{ ...plain, who, kind }],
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
  };
  async function end(status: "friendlies_won" | "friendlies_lost", down: "them" | "player") {
    const live = (await loadLiveEncounter())!;
    for (const c of Object.values(live.state.combatants))
      if (c.isPlayer === (down === "player")) Object.assign(c, { hp: 0, defeated: true });
    await saveLiveEncounter({ ...live, state: { ...live.state, status } });
    turns = [said()];
    await settleLifeFight(CAMPAIGN_ID);
  }
  beforeEach(async () => {
    await onIt();
    goTo(file.placeKey);
  });

  it.each([
    ["by id", guard!.id],
    ["in passing", "the one by the door"],
  ])("all come, with what they carry, when one is hit (%s)", async (_how, who) => {
    await say("I hit her", said({ fight: swing(who) }));
    const fight = pendingFight(db.events);
    expect(fight).toMatchObject({
      stage: "start",
      fight: { against: file.guards.map(({ id, kind }) => ({ id, kind })) },
    });
    const { now } = onTheJob(await loadLife(CAMPAIGN_ID))!;
    const objective = pickupFight(file, now, file.placeKey, file.guards);
    expect(objective.stakes).toContain("still need to pick up");
    expect(objective.atRisk).toBe(false);
    await startLifeFight(CAMPAIGN_ID);
    await end("friendlies_won", "them");
    expect(packets.at(-1)!["happened"]).toContain("is still where it was");
    expect(job()).toMatchObject({ inTheWay: [{ id: "hold" }] });
    expect(packets.at(-1)!["people"]).not.toContainEqual(
      expect.objectContaining({ id: guard!.id }),
    );
  });

  it("leaves a stranger's fight a stranger's fight", async () => {
    await say("I hit him", said({ fight: swing("the man with the tray", "fists") }));
    expect(pendingFight(db.events)).toMatchObject({
      fight: { against: [{ name: "The man with the tray" }] },
    });
  });

  /** The dice, as the screen would throw them. Theirs come up the other way round. */
  async function trySomething(move: "talk" | "run" | "stare", dice: number) {
    const bundle = await loadLife(CAMPAIGN_ID);
    const facing = pendingFight(bundle.events);
    if (facing?.stage !== "start") throw new Error("nothing to get out of");
    const pending = standoffCheck(bundle, facing, move)!;
    const { campaign, character, vitals, inventory, cyberware } = bundle;
    let theirs = false;
    const roll = rollPendingCheck(
      { campaign, character, vitals, inventory, cyberware, pending, luckSpend: 0 },
      () => {
        const mine = !theirs;
        theirs = true;
        return mine ? dice : 1 - dice;
      },
    );
    await commitStandoffRoll(CAMPAIGN_ID, {
      fight: facing.id,
      n: facing.standoff.tries.length,
      move,
      pending,
      roll,
    });
  }

  it("let it go when they are talked round, with no alarm, and are out of the way", async () => {
    await say("I hit her", said({ fight: swing(guard!.id) }));
    turns = [said()];
    // Good enough to send all of them home, however many there are.
    db.character.skills = db.character.skills.map((s) => ({ ...s, level: 10 }));
    db.character.stats!.emp = 10;
    db.character.stats!.cool = 10;
    await trySomething("talk", 0.85);
    expect(db.events.some((e) => e.type === "life_fight_settled")).toBe(true);
    const { job: bundled } = await loadLife(CAMPAIGN_ID);
    const moves = db.events.filter((e) => e.type === "job_moved");
    expect(moves.at(-1)!.data).not.toHaveProperty("job.alarm");
    expect(bundled).toBeTruthy();
    expect(job()).toMatchObject({ inTheWay: [{ id: "hold" }] });
  });

  it("notice somebody who backs down and walks out", async () => {
    await say("I hit her", said({ fight: swing(guard!.id) }));
    const { id } = pendingFight(db.events) as { id: string };
    turns = [said()];
    await endStandoff(CAMPAIGN_ID, { fight: id, move: "leave" });
    expect(db.events.filter((e) => e.type === "job_moved").at(-1)!.data).toHaveProperty(
      "job.alarm",
    );
    expect(packets.at(-1)!["happened"]).toContain("is still where it was");
  });

  async function carrying() {
    for (const past of [["way", "eyes"], ["hold"]] as const) {
      await say(
        "I go for it",
        said(trying({ past: [...past], item: past[0] === "hold" ? file.item : "" })),
      );
      turns = [said()];
      await press(10);
    }
    expect((await card())!.goal).toContain("You have");
    await say("I hit her", said({ fight: swing(guard!.id) }));
  }
  it("keeps the item in hand when the player gets out with it", async () => {
    await carrying();
    db.character.stats!.dex = 10;
    db.character.stats!.ref = 10;
    db.character.skills = db.character.skills.map((s) => ({ ...s, level: 10 }));
    turns = [said()];
    await trySomething("run", 0.95);
    expect(packets.at(-1)!["happened"]).toContain("still has");
    expect((await card())!.goal).toContain("You have");
    const receipt = db.events.filter((e) => e.type === "life_fight_settled");
    expect(receipt).toHaveLength(1);
    expect(db.events.some((e) => e.type === "encounter_started")).toBe(false);
  });

  it("resumes from the receipt if a paid exit saves but its response is lost", async () => {
    await say("I hit her", said({ fight: swing(guard!.id) }));
    const { id } = pendingFight(db.events) as { id: string };
    db.vitals.eurobucks = 1500;
    const storage = await import("@/lib/backend");
    const save = storage.saveJobAction;
    const request = vi.spyOn(storage, "saveJobAction").mockImplementationOnce(async (p) => {
      expect(p.kind).toBe("fight");
      await save(p);
      throw new Error("connection lost");
    });
    try {
      await expect(endStandoff(CAMPAIGN_ID, { fight: id, move: "pay" })).rejects.toThrow(
        "connection lost",
      );
    } finally {
      request.mockRestore();
    }
    const balance = db.vitals.eurobucks;
    expect(balance).toBeLessThan(1500);
    expect(pendingFight((await loadLife(CAMPAIGN_ID)).events)?.stage).toBe("tell");
    const before = db.events.filter((e) => e.type === "job_moved").length;
    turns = [said()];
    await endStandoff(CAMPAIGN_ID, { fight: id, move: "pay" });
    await settleLifeFight(CAMPAIGN_ID);
    expect(db.events.filter((e) => e.type === "life_fight_settled")).toHaveLength(1);
    expect(db.events.filter((e) => e.type === "job_moved")).toHaveLength(before);
    expect(db.vitals.eurobucks).toBe(balance);
  });
  it("take it back from somebody they put down", async () => {
    await carrying();
    const { now } = onTheJob(await loadLife(CAMPAIGN_ID))!;
    const objective = pickupFight(file, now, file.placeKey, file.guards);
    expect(objective.stakes).toContain("they take it back");
    expect(objective.atRisk).toBe(true);
    await startLifeFight(CAMPAIGN_ID);
    await end("friendlies_lost", "player");
    expect(packets.at(-1)!["happened"]).toContain(`They took ${file.the} back`);
    expect((await card())!.goal).toContain("Bring");
  });
});

/** What the game says the job was worth, once it is over. */
const worth = async () => (await loadClimbing(CAMPAIGN_ID)).last!.lines.map((l) => l.says);

describe("how it ends", () => {
  const cash = () => db.vitals.eurobucks;
  async function gotIt() {
    await onIt();
    goTo(file.placeKey);
    for (const past of [["way", "eyes"], ["hold"]] as const) {
      await say(
        "I go for it",
        said(trying({ past: [...past], item: past[0] === "hold" ? file.item : "" })),
      );
      turns = [said()];
      await press(10);
    }
  }
  const receipt = () =>
    db.events.find((e) => e.type === "job_settled")!.data as {
      findings: { observation: string }[];
      people: { before: number; after: number }[];
    };

  it("refuses a remote handoff, then lets an explicit meeting settle only once", async () => {
    await gotIt();
    const meeting = (await card())!.meeting!;
    await expect(decideJob(await loadLife(CAMPAIGN_ID), "deliver")).rejects.toThrow("meeting");
    expect((await card())!.over).toBeNull();
    goTo(meeting.placeKey);
    const here = await loadLife(CAMPAIGN_ID);
    await decideJob(here, "deliver");
    await decideJob(here, "deliver");
    expect((await card())!.over).toBe("delivered");
    expect(moves().filter((m) => JSON.stringify(m).includes("delivered"))).toHaveLength(1);
  });

  it("leaves an offer open while they do something unrelated", async () => {
    await gotIt();
    const before = cash();
    await say(
      "I call my friend to get dinner",
      said({ ...doing({ fixed: true }), pays: [{ amount: 5, to: "friend" }] }),
    );
    expect(cash()).toBe(before);
    expect(moves()).not.toContainEqual(
      expect.objectContaining({ job: expect.objectContaining({ settled: true }) }),
    );
    await say("I refuse the buyer’s offer", said(doing({ fixed: true })));
    expect(moves().at(-1)).toMatchObject({ job: { settled: true } });
  });

  it("allows a confirmed withdrawal without needing the model", async () => {
    await onIt();
    const bundle = await loadLife(CAMPAIGN_ID);
    await decideJob(bundle, "leave");
    expect((await card())!.over).toBe("quit");
  });

  it("answers a question at the meeting without handing over or selling the item", async () => {
    await gotIt();
    const { meeting, broker } = (await card())!;
    goTo(meeting!.placeKey);
    const before = cash();
    const minute = db.campaign.minute;
    await say(
      "I ask where I hand it over.",
      said({ ...doing({ thing: "handed_over" }), time: "a while" }),
    );
    const line = db.events.filter((e) => e.type === "life_narration").at(-1)?.summary;
    expect(line).toContain(meeting!.name);
    expect(line).toContain(broker);
    expect((await card())!.over).toBeNull();
    await say("I ask how I sell it.", said({ ...doing({ thing: "sold" }), time: "a while" }));
    expect((await card())!.over).toBeNull();
    expect(cash()).toBe(before);
    expect(db.campaign.minute).toBe(minute);
    await say("I hand it over", said(doing({ thing: "handed_over" })));
    expect((await card())!.over).toBe("delivered");
  });

  it("requires a real transfer of this item to the right recipient, at the agreed meeting", async () => {
    await gotIt();
    const meeting = (await card())!.meeting!;
    const before = cash();
    expect(meeting.placeKey).not.toBe(file.placeKey);
    goTo(meeting.placeKey === "o3" ? "p4" : "o3");
    await say("I hand it over", said(doing({ thing: "handed_over" })));
    expect((await card())?.over).toBeNull();
    goTo(meeting.placeKey);
    for (const [thing, words] of [
      ["sold", "How much if I sold it?"],
      ["sold", "I do not sell it."],
      ["sold", "I sell my gun."],
      ["sold", "I sell it for 900000 eb."],
      ["sold", "I sell it for a grand."],
      ["sold", "I sell it for a favor."],
      ["sold", "She asks me to drive over and sell it."],
      ["handed_over", "I hand it to her for a moment."],
      ["gone", "I hand it over to get it back."],
      ["sold", "She said “sell it”."],
      ["gone", "I won't destroy it"],
      ["gone", "I break the window"],
      ["gone", "I throw my jacket over it."],
      ["sold", "I sell my sidearm to pay for it."],
      ["handed_over", "I hand it to her for a minute."],
      ["handed_over", "I give it to a stranger."],
      ["handed_over", "Should I hand it over?"],
    ] as const) {
      await say(words, said(doing({ thing })));
      expect((await card())?.over, words).toBeNull();
      expect(cash()).toBe(before);
    }
    await say("I hand it over", said(doing({ thing: "handed_over" })));
    expect((await card())?.over).toBe("delivered");
  });

  it("pays what was agreed once it is handed over, and once only", async () => {
    await gotIt();
    // Not to a face at the site, whatever the GM says.
    await say("Here you go", said(doing({ thing: "handed_over" })));
    expect((await card())!.over).toBeNull();
    goTo((await card())!.meeting!.placeKey);
    await say("I hand it over", said(doing({ thing: "handed_over" })));
    const { over, pays } = (await card())!;
    expect(over).toBe("delivered");
    // Until they press it, it is an ordinary evening with no job in it.
    await say("I order a beer", said());
    expect(job()).toBeUndefined();

    const before = cash();
    await settleOpenJob(CAMPAIGN_ID);
    expect(cash()).toBe(before + pays);
    expect(db.campaign.phase).toBe("aftermath");
    expect(receipt().findings).toMatchObject([{ observation: "clean" }]);
    expect(receipt()).toMatchObject({
      brokerName: expect.any(String),
      outcome: expect.stringContaining(file.item),
      account: { transfer: pays, spent: 0, sale: 0, change: pays, other: 0 },
    });
    expect(await worth()).toEqual(["You saw the job through", "Nobody ever knew you were there"]);
    await settleOpenJob(CAMPAIGN_ID);
    expect(cash()).toBe(before + pays);
  });

  it("charges for nothing twice when it went loud", async () => {
    await gotIt();
    await say("I kick the door on the way out", said(trying({ skill: "stealth" })));
    turns = [said()];
    await press(2);
    goTo((await card())!.meeting!.placeKey);
    await say("I hand it over", said(doing({ thing: "handed_over" })));
    const clocks = structuredClone(db.clocks);
    await settleOpenJob(CAMPAIGN_ID);
    expect(receipt().findings.map((f) => f.observation)).toEqual(["seen"]);
    expect(await worth()).toEqual(["You saw the job through"]);
    expect(db.clocks).toEqual(clocks);
  });

  it("can be sold to somebody else, at the game's price and the broker's cost", async () => {
    await gotIt();
    goTo("o3");
    const before = cash();
    await say("Fine, I'll sell it to them", said(doing({ thing: "sold" })));
    expect(cash()).toBe(before + file.worth.buyer);
    expect((await card())!.over).toBe("sold");
    await settleOpenJob(CAMPAIGN_ID);
    expect(cash()).toBe(before + file.worth.buyer);
    expect(receipt()).toMatchObject({
      account: {
        sale: file.worth.buyer,
        transfer: 0,
        spent: 0,
        change: file.worth.buyer,
        other: 0,
      },
    });
    const [broker] = receipt().people;
    expect(broker!.after).toBe(broker!.before - 2);
  });

  it("ends when they plainly drop it, or when the days run out", async () => {
    await onIt();
    await say("I walk away. I'll try a different entrance.", said(doing({ quits: true })));
    expect((await card())!.over).toBeNull();
    await say("Tell her I'm thinking about it", said(doing({ quits: true })));
    expect((await card())!.over).toBeNull();
    const before = structuredClone(db);
    await say("Tell her I'm out. I quit.", said(doing({ quits: true })));
    expect((await card())!.over).toBe("quit");

    db = before;
    db.campaign.day += JOB_DAYS;
    expect(await card()).toMatchObject({ over: null, by: "Pick up by tonight" });
    db.campaign.day += 1;
    expect((await card())!.over).toBe("late");
    const had = cash();
    await settleOpenJob(CAMPAIGN_ID);
    expect(cash()).toBe(had);
    expect(db.campaign.phase).toBe("aftermath");
    expect(await worth()).toEqual(["You left the job unfinished"]);
  });
});

describe("one check, one decision", () => {
  it("retracts only the unresolved prompt and keeps what was already spent", async () => {
    readied("coffee");
    await onIt();
    goTo(file.placeKey);
    await say("I slip past them", said(trying({ past: ["way"] })));
    const bundle = await loadLife(CAMPAIGN_ID);
    const prompt = pendingChecksFrom(bundle.events, bundle.character)[0]!;
    const before = structuredClone([db.vitals, db.campaign, flagged(), moves()]);
    expect(await retractJobCheck(bundle, prompt.eventId)).toBeGreaterThan(0);
    expect(await retractJobCheck(bundle, prompt.eventId)).toBe(0);
    const roll = rollPendingCheck({
      ...bundle,
      pending: prompt,
      ready: bundle.home.ready,
      luckSpend: 2,
    });
    await commitLifeCheck(bundle, prompt, roll);
    expect([db.vitals, db.campaign, flagged(), moves()]).toEqual(before);
    expect(pendingChecksFrom(db.events, bundle.character)).toHaveLength(0);
    expect(db.events.filter((e) => e.type === "check_retracted")).toHaveLength(1);
    expect(db.events.filter((e) => e.type === "skill_check")).toHaveLength(0);
  });

  it("restores an interrupted reply after a reload with no second die, Luck or move", async () => {
    readied("coffee");
    await onIt();
    goTo(file.placeKey);
    await say("I slip past them", said(trying({ past: ["way"] })));
    const bundle = await loadLife(CAMPAIGN_ID);
    const prompt = pendingChecksFrom(bundle.events, bundle.character)[0]!;
    turns = [new Error("gone"), new Error("gone")];
    await expect(press(10, 2)).rejects.toThrow();
    expect(flagged()).toMatchObject({ on: mission.id });
    expect(db.vitals.luck_current).toBe(3);
    expect(moves().at(-1)).toMatchObject({ job: { past: ["way"] } });
    const before = structuredClone([db.vitals, db.campaign, moves()]);
    expect(await retractJobCheck(bundle, prompt.eventId)).toBe(0);
    turns = [said({ scene: "The guards look away.", ...doing({ past: ["eyes"] }) })];
    await retryJobReply(CAMPAIGN_ID, prompt.eventId);
    await retryJobReply(CAMPAIGN_ID, prompt.eventId);
    expect(db.events.filter((e) => e.type === "skill_check")).toHaveLength(1);
    expect(db.events.filter((e) => e.summary === "The guards look away.")).toHaveLength(1);
    expect([db.vitals, db.campaign, moves()]).toEqual(before);
  });
});
