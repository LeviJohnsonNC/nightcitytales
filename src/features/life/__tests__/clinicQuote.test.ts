import { describe, expect, it, vi } from "vitest";
import { looseId } from "@/engine/catalog";
import { prepareRipperdocInstall } from "@/features/campaign/cyberware";
import { keyOf } from "@/features/campaign/people";
import { campaignImplants, catalogImplants } from "@/features/campaign/implants";
import { bookedPart } from "@/features/cyberware/pin";
import type { CampaignInventoryItem } from "@/lib/backend";
import { loadLife } from "../lifeOps";
import { practiceOf, quoteCyberware } from "../useRipperdoc";
import { CAMPAIGN_ID, freshDb, type Db } from "./lifeTurnHarness";

let db: Db;
vi.mock("@/lib/backend", async () => {
  const { fakeBackend } = await import("./lifeTurnHarness");
  return fakeBackend(() => db);
});
vi.mock("@/lib/backend/life", () => import("@/lib/backend"));
vi.mock("@/lib/backend/campaigns", () => import("@/lib/backend"));
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));

async function visit() {
  db = freshDb({ day: 63, eurobucks: 3840 });
  db.campaign.bills_paid_through_day = 63;
  db.campaign.minute = 1200;
  const b = await loadLife(CAMPAIGN_ID);
  const doc = b.npcs.find((n) => (n.data as { role?: string }).role === "ripperdoc")!;
  const practice = practiceOf(b);
  b.campaign.location_key = practice[0]!;
  return { b, doc, practice };
}
describe("a price before anyone goes under", () => {
  it("matches the appointment, an invitation, an owned part and the hook passed by the actual operation", async () => {
    const { b, doc, practice } = await visit();
    const itemId = "neural_link";
    const rng = vi.fn(() => 0.5);
    for (const disposition of [-1, 0, 1])
      for (const waiting of [false, true])
        for (const owned of [false, true]) {
          doc.disposition = disposition;
          b.chairWaits = waiting ? keyOf(doc) : null;
          b.phase = "hook";
          b.inventory = owned
            ? [{ id: "part", item_id: looseId(itemId), quantity: 1 } as CampaignInventoryItem]
            : [];
          rng.mockClear();
          const quote = quoteCyberware(b, itemId);
          expect(rng).not.toHaveBeenCalled();
          expect(quote).toMatchObject({ available: true, waiting, brought: owned });
          const prepared = prepareRipperdocInstall({
            ...b,
            itemId,
            waiting,
            practice,
            ripperdoc: doc,
            hookSituationKey: "current",
            rng,
          });
          const { plan } = prepared.outcome;
          expect(plan).toMatchObject({
            passesHook: true,
            cost: quote.cost,
            appointmentDays: quote.appointmentDays,
            procedureMinutes: quote.procedureMinutes,
            recoveryDays: quote.recoveryDays,
            clockAfter: quote.clockAfter,
          });
          expect(prepared.used).toEqual(owned ? { id: "part", left: 0 } : null);
          expect(rng).toHaveBeenCalled();
        }
    expect(db.vitals.eurobucks).toBe(3840);
    expect(db.events.some((e) => e.type === "cyberware_installed")).toBe(false);
  });
  it("never approves a missing part, a refusal, a closed job phase, an unaffordable visit or an off-site operation", async () => {
    const { b, doc } = await visit();
    doc.disposition = 1;
    const check = () => quoteCyberware(b, "neural_link");
    expect(check().available).toBe(true);
    expect(quoteCyberware(b, "virtuality").available).toBe(false);
    expect(quoteCyberware(b, "pain_editor").available).toBe(false);
    expect(quoteCyberware({ ...b, phase: "job" }, "neural_link").available).toBe(false);
    doc.disposition = -3;
    b.chairWaits = keyOf(doc);
    expect(check()).toMatchObject({ appointmentDays: null, available: false, clockAfter: null });
    doc.disposition = 1;
    b.vitals.eurobucks = 0;
    expect(check().available).toBe(false);
    b.campaign.location_key = null;
    b.vitals.eurobucks = 500;
    expect(check().available).toBe(false);
    expect(quoteCyberware({ ...b, npcs: [] }, "neural_link").available).toBe(false);
  });
  it("recognizes legacy labels without inventing an attachment between two possible eyes", async () => {
    const original = [
      { id: "mount", item_id: "Neural Link" },
      { id: "speed", item_id: "Sandevistan" },
      { id: "right", item_id: "Cybereye" },
      { id: "left", item_id: "cybereye" },
      { id: "scope", item_id: "Targeting Scope" },
      { id: "other", item_id: "unmapped package" },
    ];
    const previous = structuredClone(original);
    const rows = campaignImplants(original);
    expect(rows.find((i) => i.id === "speed")).toMatchObject({
      itemId: "sandevistan",
      foundationId: "mount",
    });
    expect(rows.find((i) => i.id === "scope")?.foundationId).toBeNull();
    expect(catalogImplants(original).unmatched).toEqual(["unmapped package"]);
    const { b, doc } = await visit();
    b.cyberware = original.map((part) => ({
      ...part,
      foundational_for: null,
    })) as typeof b.cyberware;
    doc.disposition = 1;
    expect(quoteCyberware(b, "chipware_socket")).toMatchObject({ available: true, cost: 500 });
    expect(quoteCyberware(b, "kerenzikov").reason).toMatch(/only one speedware/i);
    const prepared = prepareRipperdocInstall({
      ...b,
      ripperdoc: doc,
      hookSituationKey: null,
      itemId: "chipware_socket",
      rng: () => 0.5,
    });
    expect(prepared.payload.implants[0]?.foundational_for).toBe("mount");
    expect(original).toEqual(previous);
  });
  it("retains the chosen mount across a campaign copy and drops stale identities", () => {
    const pin = { itemId: "targeting_scope", foundationId: "left" };
    const rows = [
      { id: "a", source_character_cyberware_id: "right" },
      { id: "b", source_character_cyberware_id: "left" },
    ];
    expect(bookedPart(pin, rows)).toEqual({ ...pin, foundationId: "b" });
    expect(bookedPart({ ...pin, foundationId: "b" }, rows)).toEqual({ ...pin, foundationId: "b" });
    expect(bookedPart(pin, [])).toEqual({ itemId: pin.itemId });
  });
});
