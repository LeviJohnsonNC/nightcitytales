/**
 * One Life turn, end to end, over an in-memory campaign.
 *
 * `liveTurn` is the whole of a Life turn: the oracles, the packet, the model,
 * the engine applying what came back, and the writes in their order. The model
 * is scripted (`lifeTurnFn` runs the server's own normalizer over a wire reply)
 * and the backend adapter is a store in this file's hands; everything between
 * is the shipping code, including the Downtime operations, travel and the
 * place state. Only the world tick and the oracles' dice are pinned, so a turn
 * reads the same every run.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  A_NIGHT_AT_THE_OPERA,
  getMission,
  AGENT_CALL_ENDED,
  agentCallEventData,
  DEFAULT_START,
  LEDGER_EVENTS,
  MAX_ACTION_MINUTES,
  generateCast,
  generateJob,
  JOB_TIERS,
  missionFitsTier,
  getArc,
  arcFor,
  freshArcState,
  readArcState,
  readShopBrowsedEventData,
  shopsAt,
} from "@/engine";
import type { CampaignInventoryItem, CampaignNpc, Json } from "@/lib/backend";
import type { SceneItem } from "@/lib/backend/chatInventory";
import { downtimeView } from "@/features/downtime/downtimeModel";
import { DV_BANDS, pendingCheckFrom } from "@/features/play/checkPrompt";
import { consultWire } from "@/features/campaign/oracles";
import { NEXT_JOB_SEED_FLAG } from "../hookOffer";
import { currentAgentCall } from "../lifeAgentCall";
import { currentLifeRoll, lifeRollOutcome } from "../lifeCheckView";
import { rollPendingCheck } from "@/features/play/rollCheck";
import { postHookOffer } from "../postHookOffer";
import { CAMPAIGN_ID, fakeBackend, freshDb, reply, type Db } from "./lifeTurnHarness";
import { travelTo } from "@/features/atlas/travel";
import { commitmentsStatus } from "@/features/status/statusModel";
import { haggleOn } from "@/engine/ledger";
import { reviewPitch } from "@/engine/pitchReview";
import { atArrival } from "../lifeArrival";
import { runWorldTick, WORLD_TICK_FLAG } from "@/features/campaign/worldTick";
import type { CastRole } from "@/engine/cast";

// How a turn is applied, whoever wrote it. The GM's own turns are gm/__tests__.
vi.mock("../gm/gmTurnOps", async (original) => ({
  ...(await original<object>()),
  gmTakes: () => false,
}));

let db: Db = freshDb();
let sceneItems: SceneItem[] = [];
const inventoryCommits = vi.hoisted(() => vi.fn());
vi.mock("@/lib/backend/chatInventory", () => ({
  listSceneItems: async (_campaignId: string, locationKey: string) =>
    sceneItems.filter((item) => item.location_key === locationKey),
  putSceneItems: async (offers: SceneItem[]) => {
    for (const offer of offers)
      sceneItems.push({ ...offer, id: `scene-item-${sceneItems.length}` });
  },
  commitChatInventory: inventoryCommits,
}));

vi.mock("@/lib/backend", async () => {
  const { fakeBackend: make } = await import("./lifeTurnHarness");
  return make(() => db);
});

// travel.ts imports the adapter's modules directly rather than its index.
vi.mock("@/lib/backend/campaigns", async () => {
  const { fakeBackend: make } = await import("./lifeTurnHarness");
  return make(() => db);
});
vi.mock("@/lib/backend/life", async () => {
  const { fakeBackend: make } = await import("./lifeTurnHarness");
  return make(() => db);
});

vi.mock("../lifeTurn.server", async () => {
  const { normalizeLifeResponse } = await import("../lifeResponse");
  return {
    lifeTurnFn: async ({ data }: { data: { userPrompt: string } }) => {
      db.prompts.push(data.userPrompt);
      const wire = db.replies.shift();
      if (!wire) throw new Error("The model was asked for a turn the test did not script.");
      db.duringCall?.();
      delete db.duringCall;
      return {
        ...normalizeLifeResponse(wire, { onWarn: () => {} }),
        provenance: {
          narrator: "life",
          promptVersion: "test",
          model: "test-model",
          servedModel: "test-model",
        },
      };
    },
  };
});

// The night's own dice. Pinned so a turn cannot have a job ring in or a
// stranger walk up by chance.
vi.mock("@/features/campaign/oracles", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  askOracle: vi.fn(async () => {}),
  answerPendingQuestion: vi.fn(async () => null),
  consultWire: vi.fn(async () => ({ offered: false })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
vi.mock("@/features/campaign/worldTick", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  runWorldTick: vi.fn(async () => {}),
}));

const { liveTurn, loadLife } = await import("../lifeOps");
const { recordShopSeen } = await import("@/features/campaign/shopping");
const { CAST_SEED_FLAG, lifepathTiesFrom } = await import("@/features/campaign/castSeeding");

/** The campaign's six, seeded the way `ensureCast` would, from a fixed seed. */
function seedCast(target: Db, seed = 4242): void {
  const cast = generateCast({ seed, ties: lifepathTiesFrom(target.character) });
  for (const member of cast) {
    target.npcs.push({
      id: `npc-${member.key}`,
      campaign_id: CAMPAIGN_ID,
      npc_id: member.key,
      name: member.name,
      disposition: member.disposition,
      status: "alive",
      location: null,
      notes: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
      data: {
        role: member.role,
        standing: member.standing,
        tie: member.tie,
        dossier: member.dossier,
        known: [],
        lastSeenDay: 0,
      } as unknown as Json,
    } as unknown as CampaignNpc);
  }
  target.flags.push({
    id: "flag-cast",
    campaign_id: CAMPAIGN_ID,
    flag: CAST_SEED_FLAG,
    value: seed as unknown as Json,
  });
}

function setup(over: Parameters<typeof freshDb>[0] = {}): void {
  db = freshDb(over);
  seedCast(db);
}

const ofType = (type: string) => db.events.filter((e) => e.type === type);
const types = () => db.events.map((e) => e.type);
const clockOf = () => ({ day: db.campaign.day, minute: db.campaign.minute });

beforeEach(() => {
  setup();
  sceneItems = [];
  inventoryCommits.mockReset();
});

it("accepts the printed fee from a save that stored a credit in place of the speaker", async () => {
  const { acceptHook } = await import("../lifeHookOps");
  const mission = getMission(A_NIGHT_AT_THE_OPERA.id);
  await postHookOffer(CAMPAIGN_ID, "life", mission);
  const row = db.situations.find((s) => s.category === "hook")!;
  Object.assign(row.data as object, {
    brokerKey: "credit",
    brokerName: mission.patron,
    brokerLine: mission.source,
  });
  const before = await loadLife(CAMPAIGN_ID);
  expect(before.hook?.offer.brokerName).toBe(mission.offer!.brokerName);
  await acceptHook(before);
  expect(ofType("mission_started")[0]?.data).toMatchObject({
    brokerKey: mission.offer!.brokerKey,
    brokerName: mission.offer!.brokerName,
    payout: mission.reward!.eurobucksPerHead,
  });
});

it("moves a timed retrieval back to Life when rest crosses midnight", async () => {
  setup({ day: 58, eurobucks: 995 });
  Object.assign(db.vitals, { hp_current: 18, wound_state: "serious" });
  await postHookOffer(CAMPAIGN_ID, "life", generateJob(144), 59);

  const before = await loadLife(CAMPAIGN_ID);
  expect(before.hook).toMatchObject({ dueDay: 59, terms: { payout: 600 } });
  db.replies.push(reply({ proposedActions: [{ kind: "rest", hours: 12 }] }));
  await liveTurn(before, "I stay home and rest for twelve hours.");
  expect(db.prompts[0]).toContain("midnight at the start of day 59");

  const after = await loadLife(CAMPAIGN_ID);
  expect(after.clock).toEqual({ day: 59, minute: 360 });
  expect(after.vitals).toMatchObject({ hp_current: 24, eurobucks: 995 });
  expect(after.phase).toBe("life");
  expect(after.hook).toBeNull();
  expect(after.events.filter((event) => event.type === "hook_expired")).toHaveLength(1);
  expect((await loadLife(CAMPAIGN_ID)).hook).toBeNull();
  expect(ofType("hook_expired")).toHaveLength(1);
  expect(ofType("mission_started")).toHaveLength(0);
});

describe("a plain narration turn", () => {
  it("keeps the saved offer terms and decision when a narration finishes", async () => {
    const backend = fakeBackend(() => db);
    const situation = {
      situationKey: "lucy-offer",
      category: "hook",
      title: "Find Lucy",
      severity: 5,
    };
    await backend.upsertSituation(CAMPAIGN_ID, {
      ...situation,
      data: { missionId: "night-at-the-opera", payout: 2500 },
    });
    const bundle = await loadLife(CAMPAIGN_ID);
    expect(bundle.current?.key).toBe(situation.situationKey);
    await backend.upsertSituation(CAMPAIGN_ID, {
      ...situation,
      data: { missionId: "night-at-the-opera", payout: 3150, asked: ["pay"] },
      status: "expired",
    });
    db.replies.push(reply());
    await liveTurn(bundle, "", { resolved: "The player passed on the offer." });
    expect(db.situations.find((row) => row.situation_key === situation.situationKey)).toMatchObject(
      {
        status: "expired",
        data: { payout: 3150, asked: ["pay"] },
        last_shown_day: bundle.clock.day,
      },
    );
  });

  it("puts the protected source's call in Life for the first time a week later", async () => {
    db.situations.push({
      id: "evidence-call",
      campaign_id: CAMPAIGN_ID,
      situation_key: "evidence_call_job",
      category: "people",
      title: "Nell left a number",
      summary: "Call me.",
      npc_key: "nell",
      status: "live",
      severity: 4,
      due_day: null,
      last_shown_day: null,
      data: { availableFromDay: 17 },
      created_at: "",
      updated_at: "",
    });
    db.campaign.day = 16;
    expect(
      (await loadLife(CAMPAIGN_ID)).situations.some((s) => s.key === "evidence_call_job"),
    ).toBe(false);
    db.campaign.day = 17;
    for (let reload = 0; reload < 2; reload++) {
      const { situations } = await loadLife(CAMPAIGN_ID);
      expect(situations.filter((s) => s.key === "evidence_call_job")).toHaveLength(1);
    }
  });

  it("writes what the player said, then the narration, and charges the engine's clamp of the time", async () => {
    // The model claims a whole day went by on a look round the market.
    db.replies.push(reply({ timeSpent: 5000 }));
    const bundle = await loadLife(CAMPAIGN_ID);
    const before = clockOf();

    await liveTurn(bundle, "I look around the stalls.");

    expect(types().indexOf("player_input")).toBeGreaterThanOrEqual(0);
    expect(types().indexOf("player_input")).toBeLessThan(types().indexOf("life_narration"));
    expect(ofType("player_input")[0]!.summary).toBe("I look around the stalls.");
    const narration = ofType("life_narration")[0]!;
    expect(narration.summary).toBe("They look around.");
    // Where and when it was written: what makes the next turn the same scene.
    expect(narration.data).toMatchObject({ at: "o3", day: before.day });
    // Provenance rides on the narration row.
    expect(JSON.stringify(narration.data)).toContain("test-model");

    const spent = (clockOf().day - before.day) * 24 * 60 + clockOf().minute - before.minute;
    expect(spent).toBe(MAX_ACTION_MINUTES);
    expect(spent).toBeLessThan(5000);
  });

  it("charges what the engine already decided the turn costs over what the model says", async () => {
    db.replies.push(reply({ timeSpent: 200 }));
    const bundle = await loadLife(CAMPAIGN_ID);
    const before = clockOf();

    await liveTurn(bundle, "I grab a coffee.", { minutes: 15 });

    expect(clockOf()).toEqual({ day: before.day, minute: before.minute + 15 });
  });

  // Without `minutes: 0`: the turn itself refuses to spend time on an options
  // turn, rather than relying on the screen to pass zero.
  it("an options turn writes a life_options row and moves neither clock nor money", async () => {
    db.replies.push(
      reply({
        timeSpent: 120,
        proposedActions: [{ kind: "spend", amount: 50, reason: "noodles" }],
        actions: [{ label: "Eat", description: "Noodles", timeMinutes: 20, knownCost: 10 }],
      }),
    );
    const bundle = await loadLife(CAMPAIGN_ID);
    const before = clockOf();

    await liveTurn(bundle, "", { options: true });

    expect(ofType("life_options")).toHaveLength(1);
    expect(ofType("life_narration")).toHaveLength(0);
    expect(ofType("player_input")).toHaveLength(0);
    expect(ofType("life_action")).toHaveLength(0);
    expect(clockOf()).toEqual(before);
    expect(db.vitals.eurobucks).toBe(500);
  });

  it("ignores a disposition change for a person the campaign does not have", async () => {
    const real = db.npcs[0]!;
    db.replies.push(
      reply({
        deltas: [
          { kind: "npc_disposition", npcKey: "made_up_stranger", delta: 2 },
          { kind: "npc_disposition", npcKey: real.npc_id, delta: 9 },
        ],
      }),
    );
    const before = db.npcs.map((n) => n.disposition);
    const bundle = await loadLife(CAMPAIGN_ID);

    await liveTurn(bundle, "I nod at them.");

    expect(db.npcs).toHaveLength(6);
    expect(db.npcs.some((n) => n.npc_id === "made_up_stranger")).toBe(false);
    // The real one moved, and only as far as the column's -3..3 allows.
    expect(db.npcs[0]!.disposition).toBe(3);
    expect(db.npcs.slice(1).map((n) => n.disposition)).toEqual(before.slice(1));
  });
});

describe("spending", () => {
  it("debits what the character pays for", async () => {
    db.replies.push(
      reply({ proposedActions: [{ kind: "spend", amount: 30, reason: "a bowl of noodles" }] }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I buy noodles.");

    expect(db.vitals.eurobucks).toBe(470);
    expect(ofType("life_action")[0]).toMatchObject({ data: { amount: 30 } });
    expect(ofType("action_refused")).toHaveLength(0);
  });

  it("refuses a spend the character cannot afford and never goes negative", async () => {
    setup({ eurobucks: 20 });
    db.replies.push(reply({ proposedActions: [{ kind: "spend", amount: 400, reason: "a gun" }] }));
    await liveTurn(await loadLife(CAMPAIGN_ID), "I buy the pistol.");

    expect(db.vitals.eurobucks).toBe(20);
    expect(ofType("action_refused")).toHaveLength(1);
    expect(ofType("action_refused")[0]!.data).toMatchObject({ code: "resource_unavailable" });
    expect(ofType("life_action")).toHaveLength(0);
  });

  it("refuses an option card's printed price the character cannot meet", async () => {
    setup({ eurobucks: 5 });
    db.replies.push(reply());
    await liveTurn(await loadLife(CAMPAIGN_ID), "Eat", {
      spend: { amount: 10, reason: "noodles" },
    });

    expect(db.vitals.eurobucks).toBe(5);
    expect(ofType("action_refused")).toHaveLength(1);
  });

  // The capability snapshot is built once, from the balance the turn started
  // with. Each spend is now judged against what is left, so a second one the
  // first made unaffordable is refused rather than quietly cut down to the
  // balance ("Paid 20eb" for a 50eb hat).
  it("refuses a second spend that the first one left unaffordable", async () => {
    setup({ eurobucks: 100 });
    db.replies.push(
      reply({
        proposedActions: [
          { kind: "spend", amount: 80, reason: "a jacket" },
          { kind: "spend", amount: 50, reason: "a hat" },
        ],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I buy a jacket and a hat.");

    expect(db.vitals.eurobucks).toBe(20);
    expect(ofType("action_refused")).toHaveLength(1);
    expect(ofType("life_action").map((e) => (e.data as { amount: number }).amount)).toEqual([80]);
  });
});

describe("spend, then pay the bills, in one turn", () => {
  /** Day 61 with nothing paid: one month owed past the free first one. */
  function billsTotal(): number {
    const view = downtimeView({
      campaign: db.campaign,
      vitals: db.vitals,
      character: db.character,
      inventory: [],
      restDays: 0,
    });
    return view.bills.total;
  }

  it("prices the bills against what is left after the spend", async () => {
    setup({ day: 61, eurobucks: 5000 });
    const total = billsTotal();
    expect(total).toBeGreaterThan(0);
    db.replies.push(
      reply({
        proposedActions: [{ kind: "spend", amount: 100, reason: "a round" }, { kind: "pay_bills" }],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I buy a round, then pay the rent.");

    expect(db.vitals.eurobucks).toBe(5000 - 100 - total);
    expect(ofType("downtime_bills")).toHaveLength(1);
    expect(db.campaign.bills_paid_through_day).toBe(60);
    expect(ofType("action_refused")).toHaveLength(0);
  });

  it("refuses a bill the spend has left them unable to pay, and keeps the spend", async () => {
    setup({ day: 61 });
    const total = billsTotal();
    // Enough for the bills alone, not for the bills after the spend.
    const start = total + 50;
    db.vitals.eurobucks = start;
    db.replies.push(
      reply({
        proposedActions: [{ kind: "spend", amount: 100, reason: "a round" }, { kind: "pay_bills" }],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I buy a round, then pay the rent.");

    expect(db.vitals.eurobucks).toBe(start - 100);
    expect(ofType("downtime_bills")).toHaveLength(0);
    const refused = ofType("action_refused");
    expect(refused).toHaveLength(1);
    expect(refused[0]!.summary).toContain(`${total}eb`);
    expect(refused[0]!.summary).toContain(`${start - 100}eb`);
    expect(db.campaign.bills_paid_through_day).toBe(0);
  });
});

describe("browsing", () => {
  it("opens the seller where the character stands, and charges no time for looking", async () => {
    const vendor = shopsAt("o3")[0]!;
    db.replies.push(reply({ timeSpent: 60, proposedActions: [{ kind: "browse" }] }));
    const before = clockOf();
    await liveTurn(await loadLife(CAMPAIGN_ID), "What have you got?");

    const browsed = ofType(LEDGER_EVENTS.shopBrowsed);
    expect(browsed).toHaveLength(1);
    expect(readShopBrowsedEventData(browsed[0]!.data)).toMatchObject({
      vendorId: vendor.id,
      day: before.day,
    });
    expect(ofType("travelled")).toHaveLength(0);
    expect(clockOf()).toEqual(before);
  });

  it("goes to a seller named elsewhere first, then opens it once, on arrival", async () => {
    setup({ location: "d3" });
    db.replies.push(
      reply({ proposedActions: [{ kind: "browse", seller: "Ganymede" }] }),
      // The arrival, narrated as a continuation of the same words. It proposes
      // the browse again; the Counter must not be opened twice.
      reply({ resolution: "They arrive.", proposedActions: [{ kind: "browse" }] }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "Show me what Ganymede has.");

    expect(db.campaign.location_key).toBe("o3");
    const travelled = ofType("travelled");
    expect(travelled).toHaveLength(1);
    const browsed = ofType(LEDGER_EVENTS.shopBrowsed);
    expect(browsed).toHaveLength(1);
    expect(types().indexOf("travelled")).toBeLessThan(types().indexOf(LEDGER_EVENTS.shopBrowsed));
    expect(readShopBrowsedEventData(browsed[0]!.data)?.vendorId).toMatch(/@o3$/);
    // Two model calls: the turn, and the arrival.
    expect(db.prompts).toHaveLength(2);
    // Being there is the beginning of knowing it.
    expect(db.places.find((p) => p.place_key === "o3")?.visits).toBe(1);
  });
});

describe("a turn about somebody's own story", () => {
  it("keeps lastSeenDay and the arc's progress on the person's row", async () => {
    const npc = db.npcs.find((n) => (n.data as { role: string }).role === "friend") ?? db.npcs[0]!;
    const key = npc.npc_id!;
    const arc = arcFor((npc.data as { role: never }).role, `${CAMPAIGN_ID}:${key}`)!;
    expect(arc).toBeTruthy();
    const state = { ...freshArcState(arc), stage: 1, lastDay: 2 };
    npc.data = { ...(npc.data as object), arc: state } as unknown as Json;
    db.situations.push({
      id: "sit-arc",
      campaign_id: CAMPAIGN_ID,
      situation_key: `arc_${key}`,
      category: "person",
      title: `${npc.name} needs a word`,
      summary: "They have been calling.",
      npc_key: key,
      status: "live",
      severity: 5,
      due_day: null,
      last_shown_day: null,
      data: { arcId: arc.id, stage: 1 } as unknown as Json,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    } as never);

    const bundle = await loadLife(CAMPAIGN_ID);
    const current = bundle.situations.find((s) => s.key === `arc_${key}`)!;
    expect(current).toBeTruthy();
    db.replies.push(reply());
    await liveTurn({ ...bundle, current }, `I call ${npc.name} back.`);

    const row = db.npcs.find((n) => n.npc_id === key)!;
    const data = row.data as { lastSeenDay?: number; arc?: unknown };
    expect(data.lastSeenDay).toBe(bundle.clock.day);
    const saved = readArcState(data.arc)!;
    expect(saved.id).toBe(getArc(arc.id)!.id);
    expect(saved.stage).toBe(1);
    expect(saved.involved).toBe(true);
    // The dossier survived both writes.
    expect((row.data as { dossier?: unknown }).dossier).toBeTruthy();
    expect(db.situations.find((s) => s.situation_key === `arc_${key}`)?.status).toBe("resolved");
  });

  it("does not count opening the moment as dealing with them", async () => {
    const npc = db.npcs[0]!;
    db.situations.push({
      id: "sit-p",
      campaign_id: CAMPAIGN_ID,
      situation_key: `arc_${npc.npc_id}`,
      category: "person",
      title: "A call",
      summary: null,
      npc_key: npc.npc_id,
      status: "live",
      severity: 5,
      due_day: null,
      last_shown_day: null,
      data: {},
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    } as never);
    const bundle = await loadLife(CAMPAIGN_ID);
    const current = bundle.situations.find((s) => s.key === `arc_${npc.npc_id}`)!;
    db.replies.push(reply());
    await liveTurn({ ...bundle, current }, "");

    expect((db.npcs[0]!.data as { lastSeenDay: number }).lastSeenDay).toBe(0);
    expect(db.npcWrites).toHaveLength(0);
  });
});

describe("a check the model proposes", () => {
  it("becomes a check card at a published DV, whatever number the model chose", async () => {
    // Snapped twice on purpose: once by the normalizer, once again where the
    // card is written. Both must land on the ladder.
    db.replies.push(
      reply({
        proposedActions: [
          { kind: "skill_check", skillId: "perception", dv: 14, intent: "Spot the tail" },
        ],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "Is anyone following me?");

    const prompts = ofType("check_prompt");
    expect(prompts).toHaveLength(1);
    const data = prompts[0]!.data as { skillId: string; dv: number; intent: string };
    expect(data.skillId).toBe("perception");
    expect(DV_BANDS.map((b) => b.dv)).toContain(data.dv);
    expect(data.dv).not.toBe(14);
    expect(prompts[0]!.summary).toContain(`DV ${data.dv}`);
    expect(data.intent).toBe("Spot the tail");
    // Nothing was rolled: the card waits for the player.
    expect(ofType(LEDGER_EVENTS.skillCheck)).toHaveLength(0);
  });

  it("drops a check on a Skill that does not exist", async () => {
    db.replies.push(
      reply({ proposedActions: [{ kind: "skill_check", skillId: "telekinesis", dv: 15 }] }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I move the cup with my mind.");

    expect(ofType("check_prompt")).toHaveLength(0);
  });
});

describe("something that lands while the model is thinking", () => {
  it("is kept: the turn adds to the live clock and balance, not to its snapshot", async () => {
    setup({ eurobucks: 1000 });
    const bundle = await loadLife(CAMPAIGN_ID);
    const start = clockOf();
    // A purchase at the Counter mid-call: 100eb and half an hour.
    db.duringCall = () => {
      db.vitals.eurobucks -= 100;
      db.campaign.minute += 30;
    };
    db.replies.push(
      reply({ timeSpent: 20, proposedActions: [{ kind: "spend", amount: 50, reason: "a drink" }] }),
    );
    await liveTurn(bundle, "I buy a drink.");

    expect(db.vitals.eurobucks).toBe(1000 - 100 - 50);
    expect(clockOf()).toEqual({ day: start.day, minute: start.minute + 30 + 20 });
  });

  it("decides what the character can afford from what they hold now", async () => {
    setup({ eurobucks: 100 });
    const bundle = await loadLife(CAMPAIGN_ID);
    db.duringCall = () => {
      db.vitals.eurobucks = 30;
    };
    db.replies.push(reply({ proposedActions: [{ kind: "spend", amount: 50, reason: "a drink" }] }));
    await liveTurn(bundle, "I buy a drink.");

    expect(db.vitals.eurobucks).toBe(30);
    expect(ofType("action_refused")).toHaveLength(1);
  });
});

describe("a Facedown", () => {
  it("is stared back with a known person's own numbers, whatever the model says", async () => {
    const npc = db.npcs[0]!;
    const stare = (cool: number, rep: number) =>
      reply({
        proposedActions: [
          {
            kind: "facedown",
            npcKey: npc.npc_id,
            npcName: npc.name,
            opposingCool: cool,
            opposingReputation: rep,
            intent: "Make them blink first",
          },
        ],
      });
    const opposition = () =>
      (ofType("check_prompt").at(-1)!.data as { opposition: Record<string, unknown> }).opposition;

    db.replies.push(stare(8, 6));
    await liveTurn(await loadLife(CAMPAIGN_ID), `I stare ${npc.name} down.`);
    expect(opposition()).toMatchObject({ statValue: 8, skillLevel: 6 });
    // The first stare-down wrote them down, alongside everything else on the row.
    const row = db.npcs.find((n) => n.npc_id === npc.npc_id)!;
    expect((row.data as { opposition?: unknown }).opposition).toMatchObject({
      stats: { cool: 8 },
      reputation: 6,
    });
    expect((row.data as { dossier?: unknown }).dossier).toBeTruthy();

    // Tonight the model calls them a nobody. They are not.
    db.replies.push(stare(2, 0));
    await liveTurn(await loadLife(CAMPAIGN_ID), `I stare ${npc.name} down again.`);
    expect(opposition()).toMatchObject({ statValue: 8, skillLevel: 6, remembered: true });
  });

  it("files no row for a stranger the model named", async () => {
    const before = db.npcs.length;
    db.replies.push(
      reply({
        proposedActions: [
          { kind: "facedown", npcKey: "bouncer", npcName: "A bouncer", opposingCool: 6 },
        ],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I stare the bouncer down.");
    expect(db.npcs).toHaveLength(before);
    expect(ofType("check_prompt")).toHaveLength(1);
  });
});

describe("the body's own clock", () => {
  it("a night's sleep moves the clock by the hours slept, not the model's minutes, and opens a day", async () => {
    db.replies.push(reply({ timeSpent: 30, proposedActions: [{ kind: "rest", hours: 8 }] }));
    const before = clockOf();
    await liveTurn(await loadLife(CAMPAIGN_ID), "I go home and sleep.");

    const after = clockOf();
    expect((after.day - before.day) * 24 * 60 + after.minute - before.minute).toBe(8 * 60);
    expect(ofType("day_began")).toHaveLength(1);
    expect(ofType("day_began")[0]!.summary).toBe(`Day ${before.day + 1}`);
  });

  it("a trip to nowhere is refused, stays put, and is narrated as a fixed result", async () => {
    db.replies.push(
      reply({ proposedActions: [{ kind: "travel", destination: "the lost city of Atlantis" }] }),
      reply({
        resolution: "They do not go.",
        proposedActions: [{ kind: "spend", amount: 100, reason: "should never apply" }],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "Take me to Atlantis.");

    expect(db.campaign.location_key).toBe("o3");
    expect(ofType("travelled")).toHaveLength(0);
    expect(ofType("action_refused")).toHaveLength(1);
    // The follow-up was asked for and wrote prose only.
    expect(db.prompts).toHaveLength(2);
    expect(ofType("life_narration")).toHaveLength(2);
    expect(db.vitals.eurobucks).toBe(500);
  });

  it.each([
    { spoken: "Cargo Container", at: DEFAULT_START },
    { spoken: "my rented cargo container", at: "x3", birth: "x3" },
    { spoken: "my studio apartment", at: "j2", birth: "x3", moved: true },
    { spoken: "home", at: "j2", birth: "x3", moved: true },
  ])("travels to $at when the player asks for $spoken", async ({ spoken, at, birth, moved }) => {
    db.character.finance!.home_place_key = birth ?? null;
    if (moved) {
      db.campaign.home_place_key = at;
      db.campaign.housing_id = "studio_apartment";
    }
    db.replies.push(
      reply({ proposedActions: [{ kind: "travel", destination: spoken, timeSpent: 400 }] }),
      reply({ resolution: "You arrive home." }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), `I head back to ${spoken}.`);
    expect((await loadLife(CAMPAIGN_ID)).campaign.location_key).toBe(at);
    expect(ofType("travelled")).toHaveLength(1);
    expect(ofType("action_refused")).toHaveLength(0);
  });
});

describe("reloading in Life", () => {
  const looseRounds = { kind: "use_item", item: "Basic Ammunition", quantity: 3 };

  it.each([
    { label: "a reload action", proposed: [{ kind: "reload", weapon: "Very Heavy Pistol" }] },
    { label: "a misparsed ammo use", proposed: [looseRounds] },
    { label: "a reload with duplicate ammo use", proposed: [looseRounds, { kind: "reload" }] },
  ])("loads once for $label, including on a fresh read", async ({ proposed }) => {
    const shared = { campaign_id: CAMPAIGN_ID, current_sp: null, notes: null, condition: "ok" };
    db.inventory.push(
      {
        ...shared,
        id: "pistol",
        item_id: "very_heavy_pistol",
        kind: "weapon",
        slot: "weapon",
        equipped: true,
        quantity: 1,
        ammo_loaded: 5,
      },
      {
        ...shared,
        id: "ammo",
        item_id: "basic_ammo",
        kind: "ammunition",
        slot: "ammunition",
        equipped: false,
        quantity: 24,
        ammo_loaded: null,
      },
    );
    db.replies.push(reply({ proposedActions: proposed }));
    await liveTurn(await loadLife(CAMPAIGN_ID), "I reload my Very Heavy Pistol.");

    const after = await loadLife(CAMPAIGN_ID);
    expect(after.inventory).toMatchObject([
      { id: "pistol", ammo_loaded: 8 },
      { id: "ammo", quantity: 21 },
    ]);
    expect(ofType("reload")).toHaveLength(1);
    expect(ofType("life_action")).toHaveLength(0);

    db.replies.push(reply({ proposedActions: [{ kind: "reload" }] }));
    await liveTurn(after, "Reload.");
    expect(db.inventory[1]?.quantity).toBe(21);
    expect(ofType("reload")).toHaveLength(1);
    expect(ofType("action_refused")).toHaveLength(1);
  });
});

/** Two jobs with a story behind them, which is when a quick one is due (`nextJob.ts`). */
const quickNext = () =>
  ["00000001", "00000002"].forEach((seed) =>
    db.situations.push({
      situation_key: `was_${seed}`,
      category: "hook",
      status: "resolved",
      title: "",
      data: { missionId: `tale-nights-${seed}-0` },
    } as unknown as (typeof db.situations)[number]),
  );

describe("what the model cannot do", () => {
  it("cannot put a job on the table on a night the wire said was quiet", async () => {
    db.replies.push(reply({ proposedActions: [{ kind: "hook_offer" }] }));
    await liveTurn(await loadLife(CAMPAIGN_ID), "Any work going?");

    expect(ofType("hook_offered")).toHaveLength(0);
    expect(ofType("action_refused")[0]?.data).toMatchObject({ code: "no_work" });
    expect(db.campaign.phase).toBe("life");
  });

  it.each([0, 1])(
    "posts quick job %i with the same fixer and terms the narrator saw",
    async (nth) => {
      const seed = Array.from({ length: 200 }, (_, i) => i).filter(
        (i) => !generateJob(i).retired && missionFitsTier(generateJob(i), JOB_TIERS[0]!),
      )[nth]!;
      const mission = generateJob(seed);
      const backend = fakeBackend(() => db);
      quickNext();
      await backend.setCampaignFlag(CAMPAIGN_ID, NEXT_JOB_SEED_FLAG, seed);
      vi.mocked(consultWire).mockResolvedValueOnce({ offered: true, key: "offer", rolled: false });
      db.replies.push(reply({ proposedActions: [{ kind: "hook_offer" }] }));
      const bundle = await loadLife(CAMPAIGN_ID);
      const wire = bundle.wire!;
      expect(bundle.phase).toBe("life");
      expect(bundle.hook).toBeNull();
      expect(wire.brokerKey).not.toBe(mission.offer?.brokerKey);
      await liveTurn(bundle, "I call my fixer and ask what work is available.");

      expect(db.prompts[0]).toContain(wire.brokerName);
      expect(db.prompts[0]).toContain(wire.placeName);
      expect(db.prompts[0]).toContain(wire.ask);
      expect(ofType("hook_offered")).toHaveLength(1);
      const { hook, phase } = await loadLife(CAMPAIGN_ID);
      expect(phase).toBe("hook");
      expect(hook?.missionId).toBe(mission.id);
      expect(hook?.offer).toMatchObject({
        brokerKey: wire.brokerKey,
        brokerName: wire.brokerName,
        placeName: wire.placeName,
        ask: wire.ask,
      });
      expect(hook?.terms.payout).toBe(wire.payout);
    },
  );

  it("a fixed-result follow-up applies nothing the model attached to it", async () => {
    db.replies.push(
      reply({
        timeSpent: 300,
        proposedActions: [{ kind: "spend", amount: 100, reason: "x" }],
        deltas: [{ kind: "set_flag", flag: "model_flag" }],
      }),
    );
    const before = clockOf();
    await liveTurn(await loadLife(CAMPAIGN_ID), "", {
      fixedResult: true,
      minutes: 0,
      resolved: "It is done.",
    });

    expect(ofType("life_narration")).toHaveLength(1);
    expect(db.vitals.eurobucks).toBe(500);
    expect(db.flags.some((f) => f.flag === "model_flag")).toBe(false);
    expect(clockOf()).toEqual(before);
  });
});

describe("a Life roll that reaches the ledger", () => {
  async function landedCheck() {
    setup();
    const { loadLife, commitLifeCheck } = await import("../lifeOps");
    await fakeBackend(() => db).appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "check_prompt",
      summary: "Check the casing",
      data: { intent: "Check the casing", skillId: "perception", dv: 13 },
    });
    const bundle = await loadLife(CAMPAIGN_ID);
    const pending = pendingCheckFrom(bundle.events, bundle.character)!;
    const roll = rollPendingCheck({ ...bundle, pending, luckSpend: 1 });
    return { save: () => commitLifeCheck(bundle, pending, roll), pending, roll };
  }

  it("records the original roll and one Luck even when narration fails and the request repeats", async () => {
    const { save, pending, roll } = await landedCheck();
    await expect(save()).rejects.toThrow("did not script");
    await save();
    expect(db.vitals.luck_current).toBe(4);
    expect(ofType("skill_check")).toHaveLength(1);
    expect(db.prompts).toHaveLength(1);
    expect(pendingCheckFrom(db.events, db.character)).toBeNull();
    expect(currentLifeRoll(db.events)).toMatchObject({ promptId: pending.eventId, roll });
  });

  it("restores the latest roll with its actual follow-up and retires it for the next action", async () => {
    const { save, pending } = await landedCheck();
    db.replies.push(reply({ resolution: "The casing slides off." }));
    await save();
    const saved = currentLifeRoll(db.events)!;
    expect(saved.promptId).toBe(pending.eventId);
    expect(saved.intent).toBe("Check the casing");
    for (const type of [
      "check_prompt",
      "hook_offered",
      "check_retracted",
      "net_action",
      "life_net_action",
    ])
      expect(currentLifeRoll([...db.events, { ...saved.event, type }])).toBeNull();
    expect(lifeRollOutcome(saved, db.events)?.summary).toBe("The casing slides off.");
    await fakeBackend(() => db).appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: "player_input",
      summary: "Put it back.",
    });
    expect(currentLifeRoll(db.events)).toBeNull();
  });
});

it("keeps the Agent call on the ledger through a reply and hangs up without spending a turn", async () => {
  setup({ location: "p4" });
  db.npcs.push({
    npc_id: "yuri",
    name: "Yuri Pastrana",
    status: "alive",
    disposition: 0,
    data: {},
  } as CampaignNpc);
  const { endAgentCall, loadLife, liveTurn } = await import("../lifeOps");
  db.replies.push(
    reply({
      situation: { title: "A Line to Yuri", description: "Yuri answers over the hum of traffic." },
      agentCall: { state: "connected", contact: "yuri", direction: "outgoing" },
      timeSpent: 0,
    }),
  );
  await liveTurn(await loadLife(CAMPAIGN_ID), "I call Yuri.");
  expect(currentAgentCall(db.events)).toMatchObject({ contactKey: "yuri", direction: "outgoing" });
  expect(db.campaign.location_key).toBe("p4");
  db.replies.push(reply({ timeSpent: 0 }));
  await liveTurn(await loadLife(CAMPAIGN_ID), "Who else knows?");
  expect(db.prompts.at(-1)).toContain("Yuri Pastrana [yuri] is connected on an outgoing call");
  expect(currentAgentCall(db.events)?.name).toBe("Yuri Pastrana");
  const before = [db.prompts.length, db.campaign.minute, db.vitals.eurobucks];
  await endAgentCall(CAMPAIGN_ID, "yuri");
  await endAgentCall(CAMPAIGN_ID, "yuri");
  expect(currentAgentCall(db.events)).toBeNull();
  expect(ofType(AGENT_CALL_ENDED)).toHaveLength(1);
  expect([db.prompts.length, db.campaign.minute, db.vitals.eurobucks]).toEqual(before);
});

it("leaves a line closed when a reply comes back after another tab hangs up", async () => {
  setup();
  const backend = fakeBackend(() => db);
  const { loadLife, liveTurn } = await import("../lifeOps");
  await backend.appendCampaignEvent({
    campaign_id: CAMPAIGN_ID,
    type: "life_narration",
    summary: "Yuri answers.",
    data: agentCallEventData({
      contactKey: "yuri",
      name: "Yuri Pastrana",
      role: "Fixer",
      direction: "outgoing",
    }),
  });
  db.replies.push(reply({ timeSpent: 0 }));
  db.duringCall = () => {
    void backend.appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      type: AGENT_CALL_ENDED,
      summary: "Call ended.",
    });
  };
  await liveTurn(await loadLife(CAMPAIGN_ID), "Who else knows?");
  expect(currentAgentCall(db.events)).toBeNull();
});

describe("typed inventory transfers", () => {
  const copper = { item: "Heavy-gauge copper", quantity: 3, source: "workbench" };
  const takeCopper = { kind: "take_item", item: "copper", quantity: 3 };

  it("tracks a prop seen in narration, picks it up before travelling, and reloads the kit", async () => {
    const backend = fakeBackend(() => db);
    inventoryCommits.mockImplementation(async (payload) => {
      const source = sceneItems.find((item) => item.id === payload.scene_item_id);
      if (!source || source.quantity < payload.quantity) {
        return { ok: false, summary: "That quantity is no longer available." };
      }
      source.quantity -= payload.quantity;
      db.inventory.push({
        id: "held-copper",
        campaign_id: CAMPAIGN_ID,
        kind: "gear",
        item_id: source.item_id,
        quantity: payload.quantity,
        equipped: false,
        slot: "gear",
        current_sp: null,
        ammo_loaded: null,
        notes: null,
        condition: "ok",
      } satisfies CampaignInventoryItem);
      await backend.appendCampaignEvent({
        campaign_id: CAMPAIGN_ID,
        type: "inventory_changed",
        summary: "+3 × Heavy-gauge copper",
        data: payload,
      });
      return { ok: true };
    });
    setup({ location: "d3" });
    db.replies.push(
      reply({
        resolution: "Three loops of heavy-gauge copper sit on the workbench.",
        sceneItems: [copper],
      }),
      reply({
        resolution: "Your hand reaches for the copper.",
        proposedActions: [takeCopper, { kind: "travel", destination: "Ganymede Street Market" }],
      }),
      reply({ resolution: "You reach the market.", proposedActions: [takeCopper] }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "Look over the workbench.");
    await liveTurn(
      await loadLife(CAMPAIGN_ID),
      "Pocket the three copper loops and walk to Ganymede.",
    );
    expect(db.prompts[1]).toContain("3 × Heavy-gauge copper · workbench");
    expect(types().indexOf("inventory_changed")).toBeLessThan(types().indexOf("travelled"));
    expect(inventoryCommits).toHaveBeenCalledTimes(1);
    expect(db.campaign.location_key).toBe("o3");
    expect((await loadLife(CAMPAIGN_ID)).inventory).toEqual([
      expect.objectContaining({ item_id: "Heavy-gauge copper", quantity: 3 }),
    ]);
  });

  it("does not let a claimed item create its own source on the pickup turn", async () => {
    inventoryCommits.mockResolvedValue({
      ok: false,
      summary: "That quantity is no longer available.",
    });
    db.replies.push(
      reply({
        resolution: "You reach for the heavy-gauge copper on the workbench.",
        sceneItems: [copper],
        proposedActions: [takeCopper],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "I take the three coils on that workbench.");
    expect(sceneItems).toEqual([]);
    expect(db.inventory).toEqual([]);
    expect(ofType("action_refused").at(-1)?.summary).toContain("no longer available");
  });

  it("removes only the explicitly named quantity from the carried stack", async () => {
    db.inventory.push({
      id: "carried-tape",
      campaign_id: CAMPAIGN_ID,
      kind: "gear",
      item_id: "duct_tape",
      quantity: 5,
      equipped: false,
      slot: "gear",
      current_sp: null,
      ammo_loaded: null,
      notes: null,
      condition: "ok",
    });
    inventoryCommits.mockImplementation(async (payload) => {
      const item = db.inventory.find((row) => row.id === payload.inventory_item_id);
      if (!item) throw new Error("Expected a carried item.");
      item.quantity -= payload.quantity;
      return { ok: true };
    });
    db.replies.push(
      reply({
        proposedActions: [{ kind: "give_item", item: "Duct Tape", quantity: 2, recipient: "Mika" }],
      }),
    );
    await liveTurn(await loadLife(CAMPAIGN_ID), "Hand Mika two rolls of duct tape.");
    expect(inventoryCommits).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "give",
        inventory_item_id: "carried-tape",
        quantity: 2,
        destination: "Mika",
      }),
    );
    expect((await loadLife(CAMPAIGN_ID)).inventory[0]?.quantity).toBe(3);
  });

  it.each([true, false])(
    "gates a newly discovered item on the check outcome (%s)",
    async (success) => {
      const { commitLifeCheck } = await import("../lifeOps");
      db.replies.push(
        reply({
          resolution: "The alternator casing resists your tools.",
          proposedActions: [
            { kind: "skill_check", skillId: "basic_tech", dv: 13, intent: "Strip the copper" },
            takeCopper,
          ],
        }),
        reply({
          resolution: "You see heavy-gauge copper on the workbench.",
          proposedActions: [takeCopper],
          sceneItems: [copper],
        }),
      );
      inventoryCommits.mockResolvedValue({ ok: true });
      await liveTurn(await loadLife(CAMPAIGN_ID), "Strip the alternator and pocket the copper.");
      expect(inventoryCommits).not.toHaveBeenCalled();
      const bundle = await loadLife(CAMPAIGN_ID);
      const pending = pendingCheckFrom(bundle.events, bundle.character)!;
      const roll = rollPendingCheck({ ...bundle, pending });
      if (roll.kind !== "dv") throw new Error("Expected a Basic Tech check.");
      await commitLifeCheck(bundle, pending, { ...roll, result: { ...roll.result, success } });
      if (success) {
        expect(inventoryCommits).toHaveBeenCalledWith(
          expect.objectContaining({
            mode: "take",
            quantity: 3,
            scene_item_id: "scene-item-0",
          }),
        );
      } else {
        expect(sceneItems).toEqual([]);
        expect(inventoryCommits).not.toHaveBeenCalled();
      }
    },
  );

  it("leaves the kit and scene untouched on an options turn", async () => {
    db.replies.push(reply({ proposedActions: [takeCopper], sceneItems: [copper] }));
    await liveTurn(await loadLife(CAMPAIGN_ID), "", { options: true });
    expect(sceneItems).toEqual([]);
    expect(inventoryCommits).not.toHaveBeenCalled();
  });
});

// A controlled example, not the published save. The cast and an overdue
// story make a move possible. The same roll cannot move anyone when
// today's update already ran. The old arrival check is a positive control.
for (const original of [true, false])
  describe.each([true, false])(
    (original ? "former last-row guard" : "current arrival guard") + ", day already run %s",
    (spent) => {
      it.each(["arrival", "shelf", "cancel", "restore then cancel"])(
        "reload after %s",
        async (path) => {
          db = freshDb({ day: 58, eurobucks: 995 });
          seedCast(db, 1);
          for (const npc of db.npcs) {
            const role = (npc.data as { role: CastRole }).role;
            const arc = arcFor(role, CAMPAIGN_ID + ":" + npc.npc_id)!;
            const lastDay = npc.npc_id === "mirela_ionescu" ? 1 : 57;
            // Whoever wants them dead is past that, or the day would be theirs.
            if (role === "enemy") npc.disposition = 3;
            npc.data = {
              ...(npc.data as object),
              arc: { ...freshArcState(arc), lastDay },
            } as unknown as Json;
          }
          const backend = fakeBackend(() => db);
          await backend.setCampaignFlag(CAMPAIGN_ID, WORLD_TICK_FLAG, spent ? 58 : 57);
          Object.assign(db.vitals, { hp_current: 18, wound_state: "serious" });
          await postHookOffer(CAMPAIGN_ID, "life", generateJob(144), 59);
          await travelTo({ campaign: db.campaign, clock: clockOf(), to: "c2", minutes: 9 });
          const arrived = await loadLife(CAMPAIGN_ID);
          const vendor = shopsAt("c2")[0]!;
          const status = (b: typeof arrived) => ({
            clock: b.clock,
            cash: b.vitals.eurobucks,
            hp: b.vitals.hp_current,
            offer: b.hook?.terms.payout,
            stock: b.inventory,
            commitments: commitmentsStatus({
              day: b.clock.day,
              situations: b.situations,
              clocks: b.pressure.map((p) => p.clock).filter((c) => !c.hidden),
            }).commitments.map((c) => c.key),
            bargain: haggleOn(b.events, vendor.id, b.clock.day),
          });
          const before = status(arrived);
          expect(before.bargain).toBeNull();
          expect(before.offer).toBe(600);
          expect(before.commitments).toHaveLength(2);
          if (path !== "arrival")
            await recordShopSeen({
              campaignId: CAMPAIGN_ID,
              vendor,
              day: before.clock.day,
              places: arrived.places,
              flags: [],
            });
          if (path === "cancel" || path === "restore then cancel") {
            const pitch = {
              target: "seller",
              speaker: "player",
              purpose: "discount",
              approach: "flaws",
            } as const;
            const first = reviewPitch("Point out wear", { ...pitch, conditions: [] })!;
            const history = [first];
            if (path === "restore then cancel") {
              history.push(
                reviewPitch(
                  "Only in private",
                  {
                    ...pitch,
                    conditions: [{ operation: "add", rule: "private", quote: "in private" }],
                  },
                  first.draft,
                )!,
              );
              expect(history.pop()?.reason).toMatch(/overhear/);
            }
            expect(history.pop()?.reason).toBeNull();
          }
          const loaded = await loadLife(CAMPAIGN_ID);
          const looked = path !== "arrival";
          const expected = ["hook_offered", "travelled", ...(looked ? ["shop_seen"] : [])];
          expect(types()).toEqual(expected);
          expect(status(loaded)).toEqual(before);
          expect(pendingCheckFrom(loaded.events, loaded.character)).toBeNull();
          const skip = original
            ? loaded.events.at(-1)?.type === "travelled"
            : atArrival(loaded.events);
          if (!skip) {
            const actual = await vi.importActual<typeof import("@/features/campaign/worldTick")>(
              "@/features/campaign/worldTick",
            );
            vi.mocked(runWorldTick).mockImplementationOnce(async (input) => {
              const die = vi.spyOn(Math, "random").mockReturnValue(0.85);
              try {
                return await actual.runWorldTick(input);
              } finally {
                die.mockRestore();
              }
            });
            db.replies.push(reply({ timeSpent: 0 }));
            await liveTurn(loaded, "", { minutes: 0 });
          }
          const after = await loadLife(CAMPAIGN_ID);
          const requested = original && looked;
          const moved = requested && !spent;
          expect(db.prompts).toHaveLength(requested ? 1 : 0);
          if (process.env["REPORT_ARRIVAL"])
            console.log({
              original,
              spent,
              path,
              rows: types(),
              before: before.commitments,
              after: status(after).commitments,
            });
          expect(types()).toEqual([
            ...expected,
            ...(moved ? ["oracle_roll", "world_moved"] : []),
            ...(requested ? ["life_narration"] : []),
          ]);
          const commitments = [...before.commitments];
          if (moved) {
            expect(ofType("world_moved")[0]?.summary).toContain("Sasha");
            commitments.push("situation:arc_sasha_bright_ito");
          }
          expect(status(after)).toEqual({
            ...before,
            commitments: expect.arrayContaining(commitments),
          });
          expect(status(after).commitments).toHaveLength(commitments.length);
          expect(db.flags.find((f) => f.flag === WORLD_TICK_FLAG)?.value).toBe(
            spent || requested ? 58 : 57,
          );
        },
      );
    },
  );
