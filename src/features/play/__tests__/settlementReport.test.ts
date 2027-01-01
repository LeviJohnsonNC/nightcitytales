import { describe, expect, it } from "vitest";
import type { CampaignEvent } from "@/lib/backend";
import {
  SETTLEMENT_EVENT,
  settlementFrom,
  settlementWoundText,
  wasShorted,
} from "../settlementReport";
import { OBSERVATION_MEANINGS } from "@/engine";

const ev = (type: string, data: unknown = {}): CampaignEvent =>
  ({ type, data }) as unknown as CampaignEvent;

const settled = (data: Record<string, unknown>) => ev(SETTLEMENT_EVENT, data);

const FULL = {
  findings: [
    { observation: "killed", count: 2, because: "2 died" },
    { observation: "loud", count: 1, because: "7 shots exchanged" },
  ],
  payment: { key: "short", agreed: 1000, paid: 600 },
  mechanical: {
    hp: { before: 40, after: 31, lost: 9 },
    armor: [{ location: "body", before: 11, after: 9, ablated: 2 }],
    ammunition: [
      { inventoryId: "weapon-1", weapon: "Very Heavy Pistol", before: 8, after: 5, spent: 3 },
    ],
    criticalInjuries: 1,
  },
  pressure: [{ kind: "clock", key: "heat", label: "Heat", before: 1, after: 3 }],
  people: [{ key: "vex", name: "Vex", before: null, after: -3 }],
};

describe("settlementFrom", () => {
  it("keeps agreement, transfer and separate posts with the right job", () => {
    const account = { transfer: 1200, sale: 0, spent: 300, change: 900, other: 0 };
    const paid = settled({
      ...FULL,
      account,
      brokerName: "Lee",
      brokerKey: "l",
      outcome: "Done.",
      payment: { key: "forgone", paid: 1200, agreed: 600, text: "Another party paid." },
    });
    expect(settlementFrom([paid])).toMatchObject({
      broker: "Lee",
      brokerKey: "l",
      outcome: "Done.",
      account,
      payment: { key: "paid", paid: 1200, agreed: 600, text: "Another party paid." },
    });
    expect(settlementFrom([paid, ev("mission_started")])).toBeNull();
  });
  it("reads personal credit after refresh without attributing scene totals on old receipts", () => {
    expect(settlementFrom([settled(FULL)])?.approach).toBeNull();
    const approach = "You made no attacks.";
    expect(settlementFrom([settled({ ...FULL, approach })])?.approach).toBe(approach);
  });
  it("knows a job that came to a fight in Life from one the city slept through", () => {
    const fight = ev("life_fight_settled");
    const start = ev("mission_started");
    expect(settlementFrom([start, fight, settled({})])?.fought).toBe(true);
    // The one before it was another night's business.
    expect(settlementFrom([fight, start, settled({})])?.fought).toBe(false);
  });
  it("says nothing for a campaign that has not finished a job", () => {
    expect(settlementFrom([])).toBeNull();
    expect(settlementFrom([ev("gm_narration")])).toBeNull();
  });

  it("reads the findings and the money", () => {
    const view = settlementFrom([settled(FULL)])!;
    expect(view.lines.map((l) => l.observation)).toEqual(["killed", "loud"]);
    expect(view.lines[0]).toMatchObject({ count: 2, because: "2 died" });
    expect(view.payment).toEqual({ key: "short", agreed: 1000, paid: 600 });
    expect(view.mechanical.hp).toEqual({ before: 40, after: 31, lost: 9 });
    expect(view.mechanical.armor[0]).toMatchObject({ location: "body", ablated: 2 });
    expect(view.mechanical.ammunition[0]).toMatchObject({ weapon: "Very Heavy Pistol", spent: 3 });
    expect(view.pressure[0]).toMatchObject({ label: "Heat", before: 1, after: 3 });
    expect(view.people[0]).toMatchObject({ name: "Vex", before: null, after: -3 });
  });

  it("renders the wound finding and log correctly on older settlement receipts", () => {
    const event = settled({
      ...FULL,
      findings: [
        { observation: "wounded", count: 1, because: "1 put in hospital" },
        ...FULL.findings,
      ],
    });
    const view = settlementFrom([event])!;
    expect(view.lines[0]).toMatchObject({
      count: 1,
      because: "1 wounded",
      meaning: "the character wounded someone",
    });
    expect(view.payment).toEqual(FULL.payment);
    expect(settlementWoundText("500eb paid in full. 1 put in hospital · 7 shots exchanged")).toBe(
      "500eb paid in full. 1 wounded · 7 shots exchanged",
    );
  });

  it("explains the vocabulary rather than assuming the player knows it", () => {
    const view = settlementFrom([settled(FULL)])!;
    expect(view.lines[0]!.meaning).toBe(OBSERVATION_MEANINGS.killed);
  });

  it("shows the most recent job, not the first", () => {
    const older = settled({ ...FULL, payment: { key: "paid", agreed: 5, paid: 5 } });
    const newer = settled(FULL);
    expect(settlementFrom([older, newer])!.payment).toEqual(FULL.payment);
  });

  it("drops a finding whose word the clock vocabulary does not know", () => {
    const view = settlementFrom([
      settled({ findings: [{ observation: "vibes", count: 1, because: "bad ones" }] }),
    ])!;
    expect(view.lines).toEqual([]);
  });

  it("survives a row written with nothing useful in it", () => {
    for (const data of [null, "nonsense", { findings: "not an array" }, {}]) {
      const view = settlementFrom([settled(data as Record<string, unknown>)]);
      expect(view).not.toBeNull();
      expect(view!.lines).toEqual([]);
    }
  });

  it("treats a missing count as one rather than zero", () => {
    const view = settlementFrom([settled({ findings: [{ observation: "loud" }] })])!;
    expect(view.lines[0]!.count).toBe(1);
  });

  it("shows actual proceeds on older alternate payments and ignores fights after delivery", () => {
    const delivery = ev("job_moved", { job: { missionId: "quick", day: 3, ended: "delivered" } });
    const receipt = settled({
      payment: { key: "forgone", agreed: 900, paid: 900, text: "Paid elsewhere." },
    });
    const shown = settlementFrom([
      ev("mission_started"),
      delivery,
      ev("life_fight_settled"),
      receipt,
    ]);
    expect(shown).toMatchObject({
      fought: false,
      payment: { key: "paid", paid: 900, text: "Paid elsewhere." },
    });
  });
  it("reports no payment when the row carries none", () => {
    expect(settlementFrom([settled({ findings: [] })])!.payment).toBeNull();
  });
});

describe("wasShorted", () => {
  it("is true when the money did not all arrive", () => {
    expect(wasShorted(settlementFrom([settled(FULL)])!)).toBe(true);
  });

  it("is false when it did", () => {
    const paid = settled({ ...FULL, payment: { key: "paid", agreed: 1000, paid: 1000 } });
    expect(wasShorted(settlementFrom([paid])!)).toBe(false);
  });

  it("is false when there was no payment to be short of", () => {
    expect(wasShorted(settlementFrom([settled({})])!)).toBe(false);
  });
});
