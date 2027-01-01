import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardTakenEventData } from "@/engine/ledger";
import type { CampaignEvent, CampaignNpc, Json } from "@/lib/backend";

const settleJob = vi.fn();
let liveEvents: CampaignEvent[] = [];
let npcs: CampaignNpc[] = [];
let cards: CampaignEvent[] = [];
let flags: Array<{ flag: string; value: Json }> = [];

vi.mock("@/lib/backend", () => ({
  getCampaign: vi.fn(async () => ({
    campaign: { id: "c", day: 10 },
    vitals: { hp_current: 22 },
    inventory: [],
    npcs,
    factions: [],
    flags,
    missions: [],
  })),
  // The adapter's exact read: from the newest mission_started to the end.
  listCurrentJobEvents: vi.fn(async () => {
    const at = liveEvents.map((e) => e.type).lastIndexOf("mission_started");
    return at === -1 ? [] : liveEvents.slice(at);
  }),
  listCampaignEventsOfTypes: vi.fn(async () => cards),
  listCampaignFlags: vi.fn(async () => []),
  updateCampaign: vi.fn(),
  upsertCampaignPlace: vi.fn(),
  appendCampaignEvent: vi.fn(),
  listClocks: vi.fn(async () => []),
  listCampaignFactions: vi.fn(async () => []),
  settleJob,
}));

const { SETTLEMENT_EVENT, alreadySettled, brokerKeyFor, settleAftermath } =
  await import("../aftermath");

const PLAYER = "Vela Ruiz";
let sequence = 0;
const ev = (type: string, data: Record<string, unknown> = {}): CampaignEvent =>
  ({ id: `event-${++sequence}`, seq: sequence, type, data }) as unknown as CampaignEvent;
const hit = (target: string) =>
  ev("attack", {
    attacker: PLAYER,
    target,
    hit: true,
    through_armor: 6,
    hp_before: 30,
    hp_after: 24,
    sp_before: 11,
    sp_after: 10,
    armor_location: "body",
  });

function input() {
  return {
    campaignId: "c",
    character: { lifepath: null },
    missionId: "mission-1",
    playerName: PLAYER,
    agreed: 1000,
    met: true,
    closing: { summary: null, payment: null, brokerStanding: 0 },
    factionId: null,
    completion: {
      summary: "Mission complete.",
      beatId: "beat-3",
      data: { missionId: "mission-1" },
    },
  };
}

beforeEach(() => {
  sequence = 0;
  liveEvents = [];
  npcs = [];
  cards = [];
  flags = [];
  settleJob.mockReset();
  settleJob.mockResolvedValue({ eventId: "settled-1", receipt: {}, alreadySettled: false });
});

describe("settlement identities", () => {
  it("reads the broker from the most recent job", () => {
    expect(
      brokerKeyFor([
        ev("mission_started", { brokerKey: "old" }),
        ev("mission_started", { brokerKey: "current" }),
      ]),
    ).toBe("current");
  });

  it("only treats the current job as settled", () => {
    expect(alreadySettled([ev("mission_started"), ev(SETTLEMENT_EVENT)])).toBe(true);
    expect(
      alreadySettled([ev("mission_started"), ev(SETTLEMENT_EVENT), ev("mission_started")]),
    ).toBe(false);
  });
});

describe("atomic settlement preparation", () => {
  it("sends one complete closeout to the backend", async () => {
    const start = ev("mission_started", { brokerKey: "wakako" });
    liveEvents = [
      start,
      hit("Vex"),
      ev("attack", {
        attacker: "Vex",
        target: PLAYER,
        hit: true,
        hp_before: 30,
        hp_after: 24,
        sp_before: 11,
        sp_after: 10,
        armor_location: "body",
      }),
    ];

    const report = await settleAftermath(input());

    expect(report?.approach).toBe("You made one attack. Someone else made one attack.");
    expect(report?.mechanical.hp).toEqual({ before: 30, after: 24, lost: 6 });
    expect(report?.mechanical.armor).toEqual([
      { location: "body", before: 11, after: 10, ablated: 1 },
    ]);
    expect(settleJob).toHaveBeenCalledOnce();
    expect(settleJob).toHaveBeenCalledWith(
      expect.objectContaining({
        campaign_id: "c",
        mission_id: "mission-1",
        job_event_id: start.id,
        payment: { agreed: 1000, paid: 1000 },
        roll: null,
        completion: {
          summary: "Mission complete.",
          beat_id: "beat-3",
          data: { missionId: "mission-1" },
        },
        // Whoever they fought was dealt with when the fight was (`gmFightOps.ts`).
        npcs: [],
        situations: [],
      }),
    );
  });

  it("sells what a Media found out for themselves, over and above what it paid", async () => {
    const step = (learned: string[]) =>
      ev("job_moved", { job: { missionId: "mission-1", day: 3, learned } });
    // What they set out knowing is not theirs to sell.
    liveEvents = [ev("mission_started", { brokerKey: "wakako" }), step(["way"]), step(["eyes"])];
    expect((await settleAftermath(input()))?.sold).toBeUndefined();
    cards = [ev("card_taken", cardTakenEventData({ rank: 7, took: "exclusive", left: "next" }))];
    const report = await settleAftermath(input());
    expect(report?.sold).toEqual({ things: 1, eb: 50 });
    expect(report?.payment.paid).toBe(1000);
    expect(settleJob).toHaveBeenLastCalledWith(
      expect.objectContaining({ payment: { agreed: 1050, paid: 1050 } }),
    );
  });

  it("keeps a quiet delivery on the actual fixer's line even without a change of standing", async () => {
    const { lastWorkTogether } = await import("../previously");
    liveEvents = [ev("mission_started", { brokerKey: "wakako", brokerName: "Wakako" })];
    npcs = [
      { id: "w", npc_id: "wakako", name: "Wakako", disposition: 1, status: "alive" } as CampaignNpc,
    ];
    const report = await settleAftermath({
      ...input(),
      item: "a red case",
      closing: { ...input().closing, retrieval: "delivered" },
    });
    const sent = settleJob.mock.calls[0]![0];
    expect(report?.people).toEqual([]);
    const saved = [ev("job_settled", JSON.parse(JSON.stringify(sent.receipt)))];
    expect(lastWorkTogether(saved, "wakako")).toBe("You delivered a red case as agreed.");
    expect(lastWorkTogether(saved, "trace")).toBeNull();
  });
  it("keeps real shared work in the recap, private words for later and old identities apart", async () => {
    liveEvents = [ev("mission_started")];
    npcs = [
      {
        id: "old",
        npc_id: "anna",
        name: "Ana Walsh",
        disposition: -1,
        status: "alive",
      } as CampaignNpc,
      { id: "gone", npc_id: "jack", name: "Jack", disposition: 0, status: "dead" } as CampaignNpc,
    ];
    const someone = {
      by: 1,
      at: "the studio",
      look: {},
      is: "You got her the last shot.",
      cost: "She had to cover for you.",
      call: "Can you sign the timesheet?",
    };
    const report = await settleAftermath({
      ...input(),
      closing: {
        ...input().closing,
        story: {
          id: "wrap",
          title: "Last shot",
          after: [],
          leaves: [],
          keeps: [
            { ...someone, id: "anna", name: "Anna Jones" },
            { ...someone, id: "jack", name: "Jack" },
            { ...someone, id: "fanta", name: "Fanta" },
          ],
        },
      },
    });
    const sent = settleJob.mock.calls[0]![0];
    expect(sent.npcs.map((p: { npc_key: string }) => p.npc_key)).toEqual(["fanta"]);
    expect(sent.summary).toContain(someone.cost);
    expect(sent.summary).not.toContain("Nothing the city noticed");
    expect(sent.summary).not.toContain(someone.call);
    expect(report?.frame?.thread?.text).toBe("You have Fanta’s number now. " + someone.is);
    expect(report?.jobAfter?.contacts).toEqual([
      { key: "fanta", name: "Fanta", fact: someone.is, cost: someone.cost, call: someone.call },
    ]);
  });
  it("stores the job's closing frame in the receipt it hands the transaction", async () => {
    liveEvents = [
      ev("mission_started", { brokerKey: "wakako" }),
      ev("attack", {
        attacker: PLAYER,
        target: "Vex",
        hit: true,
        damage: 15,
        weapon: "Sniper Rifle",
        through_armor: 9,
        hp_before: 30,
        hp_after: 21,
      }),
    ];

    const report = await settleAftermath(input());

    // The peak is the biggest hit landed.
    expect(report?.frame).toMatchObject({
      peak: { kind: "big_hit", headline: "Your Sniper Rifle did 15 to Vex." },
      thread: null,
    });
    // And it is in what is stored, through the same reader Aftermath and Life use.
    const sent = settleJob.mock.calls[0]![0] as { receipt: unknown };
    const { readClosingFrameEventData } = await import("@/engine");
    expect(readClosingFrameEventData(sent.receipt)).toEqual(report?.frame);
  });

  it("stamps the receipt with when and where, for the Screamsheet to read back", async () => {
    liveEvents = [ev("mission_started", { brokerKey: "wakako" }), hit("Vex")];
    await settleAftermath(input());
    const sent = settleJob.mock.calls[0]![0] as { receipt: unknown };
    const { readJobSettledMeta } = await import("@/engine");
    // The mission is not in the registry in this test, so it names no venue; the
    // day and the mission id are always there.
    expect(readJobSettledMeta(sent.receipt)).toEqual({
      day: 10,
      missionId: "mission-1",
      placeKey: null,
    });
  });

  it("stores no frame for a job with nothing to keep", async () => {
    liveEvents = [ev("mission_started")];
    const report = await settleAftermath(input());
    expect(report?.frame).toBeNull();
    const sent = settleJob.mock.calls[0]![0] as { receipt: unknown };
    const { readClosingFrameEventData } = await import("@/engine");
    expect(readClosingFrameEventData(sent.receipt)).toBeNull();
  });

  it("pays nothing for a job that was not done, and tells the broker what it told them", async () => {
    npcs = [{ id: "n", npc_id: "wakako", name: "Wakako", disposition: 1 } as CampaignNpc];
    liveEvents = [ev("mission_started", { brokerKey: "wakako" })];
    const report = await settleAftermath({
      ...input(),
      met: false,
      item: "the crate",
      closing: { summary: null, payment: null, brokerStanding: -1 },
    });
    expect(report?.payment).toMatchObject({ key: "forgone", paid: 0, withheld: 1000 });
    expect(report?.people).toEqual([{ key: "wakako", name: "Wakako", before: 1, after: 0 }]);
    expect(settleJob.mock.calls[0]![0]).toMatchObject({
      payment: { agreed: 1000, paid: 0 },
      npcs: [{ id: "n", npc_key: "wakako", disposition: 0 }],
    });
  });

  it("does no work when the current job is already settled", async () => {
    liveEvents = [ev("mission_started"), ev(SETTLEMENT_EVENT)];
    expect(await settleAftermath(input())).toBeNull();
    expect(settleJob).not.toHaveBeenCalled();
  });

  it("trusts the transaction's duplicate guard under a race", async () => {
    liveEvents = [ev("mission_started")];
    settleJob.mockResolvedValue({ eventId: "settled-1", receipt: {}, alreadySettled: true });
    expect(await settleAftermath(input())).toBeNull();
  });

  it("settles a job longer than any window, because it reads the job and not a slice of the ledger", async () => {
    liveEvents = [
      ev("mission_started", { brokerKey: "wakako" }),
      ...Array.from({ length: 5000 }, () => ev("narration")),
      hit("Vex"),
    ];
    const report = await settleAftermath(input());
    expect(report).not.toBeNull();
    expect(settleJob).toHaveBeenCalledTimes(1);
  });

  it("refuses to settle when no job ever started, rather than guessing one", async () => {
    liveEvents = [ev("narration")];
    await expect(settleAftermath(input())).rejects.toThrow("mission_started");
    expect(settleJob).not.toHaveBeenCalled();
  });
});
