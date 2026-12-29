/** Exercising the ordinary saved campaign and its actual counters. Only
 * persistence and the voice after an already-settled roll are stand-ins. */
import { describe, expect, it, vi } from "vitest";
import {
  ROLE_OPENING_IDS,
  advanceClock,
  buildingsFor,
  housingChoices,
  readLifeIncome,
  slotFor,
  startingState,
  travelMinutes,
} from "@/engine";
import { buy, squareUp } from "@/engine/homeRoom";
import { travelTo } from "@/features/atlas/travel";
import { homeOf } from "@/features/campaign/home";
import { saveHome } from "@/features/campaign/homeRoom";
import { purchase } from "@/features/campaign/shopping";
import { commitRipperdocInstall, prepareRipperdocInstall } from "@/features/campaign/cyberware";
import { goalStateFrom, pinnedProgress } from "@/features/status/goalsModel";
import { receiptsBetween, snapshotOf } from "@/features/status/receipts";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import type {
  addInventoryItem,
  InstallCyberwarePayload,
  CampaignInventoryItem,
} from "@/lib/backend";
import { CAMPAIGN_ID as id, freshDb, type Db } from "./lifeTurnHarness";
import { liveTurn, loadLife, setPinnedGoals, commitLifeCheck, type LifeBundle } from "../lifeOps";
import { takeLocalTurn } from "../lifeIncomeOps";
import { availableCard, shiftCommand, shiftSearchCard, workCard } from "../localWork";
import { cardInput, mergeOptions } from "../lifeOptions";

let db: Db;
vi.mock("@/lib/backend", async () => {
  const { fakeBackend } = await import("./lifeTurnHarness");
  return {
    ...fakeBackend(() => db),
    addInventoryItem: async (_id: string, item: Parameters<typeof addInventoryItem>[1]) => {
      const row = {
        id: "armor",
        kind: item.kind,
        item_id: item.itemId,
        quantity: item.quantity,
        equipped: false,
        slot: slotFor(item.kind, item.itemId),
      } as CampaignInventoryItem;
      db.inventory.push(row);
      return row;
    },
    setInventoryEquipped: async (key: string, worn: boolean) => {
      db.inventory.find((i) => i.id === key)!.equipped = worn;
    },
    installCyberware: async (p: InstallCyberwarePayload) => {
      const r = p.receipt as Record<string, number>;
      expect(p.expected.eurobucks).toBe(db.vitals.eurobucks);
      db.vitals.eurobucks -= r["cost"]!;
      db.vitals.humanity_current = r["humanity_after"]!;
      db.campaign.day = r["day_after"]!;
      db.campaign.minute = r["minute_after"]!;
      db.cyberware = p.implants.map(({ humanity_loss, ...i }) => ({
        ...i,
        installed_day: db.campaign.day,
        campaign_id: p.campaign_id,
        created_at: new Date(0).toISOString(),
        humanity_loss_rolled: humanity_loss,
        installed_by_npc_id: p.ripperdoc_id,
        request_id: p.request_id,
        source_character_cyberware_id: null,
      }));
      return r;
    },
  };
});
vi.mock("@/lib/backend/life", () => import("@/lib/backend"));
vi.mock("@/lib/backend/campaigns", () => import("@/lib/backend"));
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
vi.mock("../gm/gmTurn.server", () => ({
  gmLifeTurnFn: async () => ({
    scene: "They pay you at the door.",
    after: "",
    costs: [],
    does: [],
    noticed: [],
    people: { remember: [], warmer: [], settled: [], numbers: [] },
    notes: { where: "the door" },
    met: [],
    faces: [],
    hands: [],
    call: "",
    check: null,
  }),
}));

const walk = async (to: string) => {
  const { campaign, clock } = await loadLife(id);
  await travelTo({ campaign, clock, to, mode: "foot" });
};
const snap = (b: LifeBundle) =>
  snapshotOf({
    clock: b.clock,
    vitals: b.vitals,
    npcs: b.npcs,
    pressure: b.pressure,
    goals: pinnedProgress(b.pinnedGoals, goalStateFrom(b)),
  });

async function earn() {
  await takeLocalTurn(await loadLife(id), "encore", {
    payer: "house",
    needs: "none",
    contact: "",
    skill: "acting",
    fits: true,
  });
  const b = await loadLife(id);
  const pending = pendingChecksFrom(b.events, b.character)[0]!;
  const roll = rollPendingCheck({ ...b, pending }, () => 0.85);
  await commitLifeCheck(b, pending, roll);
  return loadLife(id);
}

describe("what an empty wallet can do", () => {
  it.each(ROLE_OPENING_IDS)("%s can walk to a real shift from each housing type", async (role) => {
    for (const housing of housingChoices(role)) {
      const home = buildingsFor(housing.id)[0]!;
      db = freshDb({ location: home.key, eurobucks: 0 });
      db.campaign.housing_id = housing.id;
      db.campaign.home_place_key = home.key;
      db.character.character.role = role;
      const b = await loadLife(id);
      const card = workCard(b)!;
      expect(card.local?.kind, housing.id).toBe("shift");
      const minutes = travelMinutes(home.key, card.local!.at, "foot");
      await liveTurn(b, cardInput(card), {
        local: card.local,
        minutes: card.timeMinutes,
        oracle: {},
      });
      const back = await loadLife(id);
      expect(back.clock).toEqual(advanceClock(b.clock, minutes + 240));
      expect(back.vitals.eurobucks).toBe(50);
    }
  });

  it("preserves the search next to the direct shift and quotes the walk once", async () => {
    db = freshDb({ location: "p4", eurobucks: 0 });
    db.campaign.minute = 600;
    const b = await loadLife(id);
    const shift = workCard(b)!;
    const at = shift.local!.at;
    const walk = travelMinutes("p4", at, "foot");
    const [search] = availableCard(
      b,
      shiftSearchCard(
        {
          ...shift,
          label: "Look for a shift",
          timeMinutes: 60,
        },
        at,
      ),
    );
    expect(mergeOptions([shift], [search!], [shift.label.split(" at ")[1]!])).toHaveLength(2);
    expect(search!.timeMinutes).toBe(60 + walk);
    await liveTurn(b, cardInput(search!), {
      local: search!.local,
      requestId: "search",
      oracle: {},
    });
    expect(db.campaign.minute).toBe(660 + walk);
    expect(db.vitals.eurobucks).toBe(0);
    await liveTurn(await loadLife(id), cardInput(search!), {
      local: search!.local,
      requestId: "search",
      oracle: {},
    });
    expect(db.campaign.minute).toBe(660 + walk);
    await liveTurn(await loadLife(id), "I'll take the shift.", { oracle: {} });
    expect(db.campaign.minute).toBe(900 + walk);
    expect(db.vitals.eurobucks).toBe(50);
  });

  it("never rewinds another tab to take a stale remote shift", async () => {
    db = freshDb({ location: "p4", eurobucks: 0 });
    const b = await loadLife(id);
    const card = workCard(b)!;
    db.campaign.minute += 30;
    await expect(liveTurn(b, cardInput(card), { local: card.local, oracle: {} })).rejects.toThrow(
      /before you left/,
    );
    expect(db.campaign.location_key).toBe("p4");
    expect(db.campaign.minute).toBe(b.clock.minute + 30);
    expect(db.vitals.eurobucks).toBe(0);
  });

  it("only takes a shift on an explicit choice of workplace", () => {
    expect(shiftCommand("I'll walk to the Tool Crib and take the shift")).toEqual({
      kind: "shift",
      at: "u8",
    });
    expect(shiftCommand("Take the shift at Yang's Wheels.")).toEqual({ kind: "shift", at: "u3" });
    for (const input of [
      "I don't take a shift",
      "I might take the shift",
      "What if I take a shift?",
      "I ask if I can work a shift",
      "Take a shift at an imaginary factory",
      "Do you work a shift here?",
    ])
      expect(shiftCommand(input), input).toBeNull();
  });

  it("skips a barred or closed workplace", async () => {
    db = freshDb({ location: "u8", eurobucks: 0 });
    const b = await loadLife(id);
    const next = workCard({ ...b, barredToday: ["u8"] })!;
    expect(next.local?.at).not.toBe("u8");
    const closed = { ...startingState("u8"), flags: ["shut"] };
    expect(workCard({ ...b, places: { u8: closed } })?.local?.at).toBe(next.local?.at);
    expect(workCard({ ...b, income: null })).toBeNull();
  });

  it("earns 100eb, refuses the distant seller, then buys and wears a real Armorjack", async () => {
    db = freshDb({ location: "g6", eurobucks: 0 });
    await earn();
    const vest = {
      campaignId: id,
      vendorId: "armorer@a13",
      kind: "armor" as const,
      itemId: "light_armorjack",
      quantity: 1,
    };
    expect(await purchase(vest)).toMatchObject({ ok: false, stockKey: "not_here" });
    expect(db.vitals.eurobucks).toBe(100);
    await walk("a13");
    expect(await purchase(vest)).toMatchObject({ ok: true, spent: 100 });
    const back = await loadLife(id);
    expect(back.vitals.eurobucks).toBe(0);
    expect(back.inventory).toContainEqual(
      expect.objectContaining({ item_id: "light_armorjack", equipped: true }),
    );
  });

  it("earns 100eb, places a two-seat sofa and reloads the room and its wallet", async () => {
    db = freshDb({ location: "g6", eurobucks: 0 });
    await earn();
    await walk(homeOf(db).at);
    const { room, rev, at } = (await loadLife(id)).homeRoom!;
    const next = buy(room, squareUp(room, { good: "sofa", x: 4, y: 2.5, turn: 0 }));
    if (!next.ok) throw new Error(next.reason);
    expect(next.home.eurobucks).toBe(0);
    await saveHome(id, {
      room: next.home,
      spent: room.eurobucks - next.home.eurobucks,
      rev,
      by: "local",
      at,
    });
    const back = await loadLife(id);
    expect(back.vitals.eurobucks).toBe(0);
    expect(back.homeRoom!.room.items).toEqual(next.home.items);
    expect(back.homeRoom!.room.items.some((item) => item.good === "sofa")).toBe(true);
  });

  it("brings a pinned Neural Link into reach and pays the ripperdoc once", async () => {
    db = freshDb({ location: "g6", eurobucks: 420 });
    await setPinnedGoals(await loadLife(id), [{ kind: "chrome", itemId: "neural_link", owned: 0 }]);
    const before = snap(await loadLife(id));
    const paid = await earn();
    expect(receiptsBetween(before, snap(paid)).map((r) => r.text)).toContain(
      "Within reach: Neural Link",
    );
    await walk("u7");
    const b = await loadLife(id);
    const doc = b.npcs.find((n) => (n.data as { role?: string }).role === "ripperdoc")!;
    const request = {
      ...b,
      ripperdoc: { ...doc, disposition: 0 },
      practice: ["u7"],
      itemId: "neural_link",
      hookSituationKey: null,
      rng: () => 0.5,
    };
    expect(() =>
      prepareRipperdocInstall({ ...request, ripperdoc: { ...doc, disposition: -3 } }),
    ).toThrow();
    expect(db.vitals.eurobucks).toBe(520);
    const prepared = prepareRipperdocInstall(request);
    const { plan } = await commitRipperdocInstall(prepared);
    const back = await loadLife(id);
    expect(back.vitals.eurobucks).toBe(20);
    expect(back.clock).toEqual(plan.clockAfter);
    expect(back.vitals.humanity_current).toBe(60 - plan.humanity.humanityLost);
    expect(back.vitals.humanity_current).toBeLessThan(60);
    expect(back.cyberware.map((c) => c.item_id)).toContain("neural_link");
    expect(pinnedProgress(back.pinnedGoals, goalStateFrom(back))[0]?.status).toBe("done");
    expect(back.events.filter((e) => readLifeIncome(e.data))).toHaveLength(1);
  });
});
