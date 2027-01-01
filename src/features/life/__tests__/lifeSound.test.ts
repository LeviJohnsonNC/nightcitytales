import { describe, expect, it } from "vitest";
import {
  AGENT_CALL_ENDED,
  cashFoundEventData,
  agentCallEventData,
  gmNotesEventData,
  purchaseEventData,
  soldEventData,
  type AgentCall,
} from "@/engine";
import type { CampaignEvent, Json } from "@/lib/backend";
import { lifeCues, lifeSpace } from "../sound/lifeSound";

function row(seq: number, type: string, data: unknown = {}): CampaignEvent {
  return {
    seq,
    id: String(seq),
    campaign_id: "campaign",
    created_at: "",
    beat_id: null,
    roll: null,
    type,
    summary: "",
    data: data as Json,
  };
}
const where = (at: string, name: string, seq = 1) =>
  row(seq, "life_narration", { at, ...gmNotesEventData({ where: name, view: { at } }) });
const trip = (mode: string, seq = 2) =>
  row(seq, "travelled", { from: "p4", to: "g6", minutes: 12, mode });
const call: AgentCall = { contactKey: "fixer", direction: "incoming", name: "Yuri", role: "Fixer" };
const initial = {
  events: [row(1, "life_narration")],
  waiting: false,
  call: null,
  held: false,
  location: "g6",
  cash: 50,
};

describe("Life acoustics", () => {
  it("keeps a single club through the curtain, a speaker close-up and a street view from inside", () => {
    const floor = where("g6", "Dance floor");
    const alcove = where("g6", "Velvet alcove", 2);
    expect(lifeSpace([floor], "g6", false, 660)).toEqual({ bed: "atlantis", muffled: false });
    expect(
      lifeSpace([floor, alcove, where("g6", "window overlooking the street", 3)], "g6", false, 660),
    ).toEqual({ bed: "atlantis", muffled: true });
    expect(
      lifeSpace(
        [floor, alcove, where("g6", "on the street outside Club Atlantis", 3)],
        "g6",
        false,
        1320,
      ).bed,
    ).toBe("street-night");
    expect(lifeSpace([where("t10", "Padded booth")], "t10", false, 660)).toEqual({
      bed: "xanadu",
      muffled: true,
    });
  });

  it("moves from the bodega to the front stoop to the sheltered courtyard, tracking the game hour", () => {
    const events = [where("t9", "Burning Bright Bodega")];
    expect(lifeSpace(events, "t9", false, 660).bed).toBe("bodega");
    events.push(where("t9", "Front stoop", 2));
    expect(lifeSpace(events, "t9", false, 660)).toEqual({ bed: "street-day", muffled: false });
    events.push(where("t9", "Palms courtyard", 3));
    expect(lifeSpace(events, "t9", false, 1320)).toEqual({ bed: "street-night", muffled: true });
    expect(lifeSpace([...events, trip("by cab", 4)], "p4", true, 660).bed).toBe("home");
  });
});

describe("Life receipt sounds", () => {
  it("starts only on new entries and never announces a rejected action or a free purchase", () => {
    const read = lifeCues();
    read(initial, 0);
    const bill = (seq: number, cost: number) =>
      row(
        seq,
        "purchase",
        purchaseEventData({
          vendorId: "store",
          kind: "gear",
          itemId: "rope",
          quantity: 1,
          cost,
          saved: 0,
          stockKey: "store",
        }),
      );
    expect(read({ ...initial, events: [bill(2, 0)] }, 1000)).toBeUndefined();
    expect(
      read({ ...initial, events: [row(3, "action_refused", { amount: 12 })] }, 2000),
    ).toBeUndefined();
    expect(read({ ...initial, events: [bill(4, 12), bill(5, 20)] }, 3000)).toBe("debit");
    expect(
      read(
        { ...initial, events: [row(6, "life_action", cashFoundEventData({ amount: 10, day: 1 }))] },
        4500,
      ),
    ).toBe("credit");
  });

  it("keeps options, quick answers and unknown modes silent, and consumes receipts during a roll", () => {
    const read = lifeCues();
    read({ ...initial, waiting: true }, 0);
    expect(read({ ...initial, events: [row(2, "life_options")] }, 6600)).toBeUndefined();
    expect(
      read({ ...initial, events: [row(3, "skill_check"), trip("by cab", 4)] }, 6900),
    ).toBeUndefined();
    expect(read({ ...initial, events: [trip("on foot", 5)] }, 7200)).toBeUndefined();
    expect(read({ ...initial, events: [trip("on foot", 6)] }, 9999)).toBe("foot");
  });

  it("skips history on entry and resume, ignores rerenders and older pages, and only plays a paid receipt once", () => {
    const read = lifeCues();
    const buy = row(
      2,
      "purchase",
      purchaseEventData({
        vendorId: "store",
        kind: "gear",
        itemId: "rope",
        quantity: 1,
        cost: 20,
        saved: 0,
        stockKey: "store",
      }),
    );
    const first = { ...initial, events: [...initial.events, buy] };
    const sale = row(
      3,
      "sold",
      soldEventData({ vendorId: "store", kind: "gear", itemId: "rope", quantity: 1, paid: 5 }),
    );
    expect(read(first, 0)).toBeUndefined();
    expect(read({ ...first, events: [...first.events, sale] }, 1000)).toBe("credit");
    expect(read(first, 2200)).toBeUndefined();
    expect(read({ ...first, events: [...first.events, sale] }, 2400)).toBeUndefined();
    read(null, 3200);
    expect(read({ ...first, events: [...first.events, sale] }, 4000)).toBeUndefined();
  });
  it("gives an Agent line a start and end, and keeps a conversation quiet", () => {
    const read = lifeCues();
    read(initial, 0);
    const connected = {
      ...initial,
      call,
      events: [row(2, "life_narration", agentCallEventData(call))],
    };
    expect(read(connected, 1000)).toBe("incoming");
    expect(
      read({ ...connected, events: [row(3, "life_narration", agentCallEventData(call))] }, 2500),
    ).toBeUndefined();
    expect(read({ ...initial, events: [row(4, AGENT_CALL_ENDED)] }, 4800)).toBe("hangup");
    expect(
      read(
        {
          ...initial,
          call: { ...call, direction: "outgoing" },
          events: [row(5, "life_narration")],
        },
        6100,
      ),
    ).toBe("connect");
  });
  it("uses the matching arrival sound only for a paid or walked journey", () => {
    for (const [mode, cue] of [
      ["on foot", "foot"],
      ["by cab", "cab"],
      ["in your truck", undefined],
    ] as const) {
      const read = lifeCues();
      read(initial, 0);
      expect(read({ ...initial, events: [trip(mode)] }, 1600)).toBe(cue);
    }
    const read = lifeCues();
    read(initial, 0);
    expect(
      read(
        { ...initial, events: [row(2, "travelled", { from: "g6", to: "g6", minutes: 0 })] },
        1600,
      ),
    ).toBeUndefined();
  });
  it("coalesces mixed transactions and handles balances, transfers and repairs from typed evidence", () => {
    const read = lifeCues();
    read(initial, 0);
    const bill = row(2, "downtime_bills", { total: 200 });
    expect(read({ ...initial, events: [bill, row(3, "life_narration")] }, 2000)).toBe("debit");
    expect(read({ ...initial, events: [row(4, "downtime_repair", { restoredSp: 2 })] }, 3500)).toBe(
      "repair",
    );
    expect(
      read(
        { ...initial, events: [row(5, "inventory_changed", { mode: "give", quantity: 1 })] },
        4900,
      ),
    ).toBe("handoff");
    expect(read({ ...initial, events: [row(6, "life_action", { repaid: 20 })] }, 6000)).toBe(
      "credit",
    );
    expect(
      read({ ...initial, cash: 30, events: [row(7, "life_action", { amount: 20 })] }, 7500),
    ).toBe("debit");
    expect(
      read({ ...initial, events: [row(8, "action_refused", { amount: 20 })] }, 8900),
    ).toBeUndefined();
  });
  it("reserves a slow reply for a new passage, with receipts and dice taking precedence", () => {
    const read = lifeCues();
    read(initial, 0);
    read({ ...initial, waiting: true }, 100);
    expect(read({ ...initial, events: [row(2, "life_narration")] }, 3500)).toBeUndefined();
    read({ ...initial, events: [row(2, "life_narration")], waiting: true }, 4000);
    expect(read({ ...initial, events: [row(3, "life_narration")] }, 8200)).toBe("reply");
    read({ ...initial, events: [row(3, "life_narration")], waiting: true }, 9200);
    expect(read({ ...initial, events: [trip("by cab", 4), row(5, "life_narration")] }, 14000)).toBe(
      "cab",
    );
    expect(
      read({ ...initial, events: [row(6, "downtime_bills", { total: 100 })], held: true }, 15500),
    ).toBeUndefined();
    expect(
      read({ ...initial, events: [row(6, "downtime_bills", { total: 100 })] }, 17000),
    ).toBeUndefined();
  });
});

it("plays one job receipt only after a real transfer, even across reloads", () => {
  const read = lifeCues();
  const seen = initial.events;
  const transfer = (seq: number, ended: string) =>
    row(seq, "job_moved", { job: { day: 2, missionId: "quick", ended } });
  read(initial, 0);

  const events = [
    ...seen,
    row(2, "mission_started"),
    row(3, "job_moved", { job: { day: 2, missionId: "quick" } }),
  ];
  expect(read({ ...initial, events }, 1000)).toBeUndefined();
  const got = [...events, transfer(4, "delivered")];
  expect(read({ ...initial, events: got }, 2000)).toBe("handoff");
  expect(read({ ...initial, events: got }, 3000)).toBeUndefined();
  read(null, 4000);
  expect(read({ ...initial, events: got }, 5000)).toBeUndefined();
  expect(
    read({ ...initial, events: [...got, row(5, "life_action", { jobCash: -50 })], cash: 0 }, 6000),
  ).toBe("debit");
});
