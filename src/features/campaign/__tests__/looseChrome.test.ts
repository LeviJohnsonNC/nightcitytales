/** Chrome taken off somebody else: carried like anything, and fitted without buying it twice. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  catalogItem,
  getCyberware,
  looseId,
  placeVendorId,
  PLACE_SHOPS,
  sellPrice,
  getVendor,
} from "@/engine";
import type { CampaignInventoryItem, CampaignNpc } from "@/lib/backend";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";

const installCyberware = vi.fn(async () => ({}));
const setInventoryQuantity = vi.fn(async (_id: string, _left: number) => ({}));
vi.mock("@/lib/backend", () => ({
  installCyberware: () => installCyberware(),
  setInventoryQuantity: (id: string, left: number) => setInventoryQuantity(id, left),
}));
const { commitRipperdocInstall, prepareRipperdocInstall } = await import("../cyberware");

const db = freshDb({ eurobucks: 20 });
const arm = getCyberware("cyberarm");
const row = (itemId: string, quantity = 1) =>
  ({ id: "row-1", kind: "gear", item_id: itemId, quantity, notes: null }) as CampaignInventoryItem;
const prepare = (inventory: CampaignInventoryItem[], eurobucks = 20) =>
  prepareRipperdocInstall({
    campaign: db.campaign,
    vitals: { ...db.vitals, eurobucks },
    cyberware: [],
    inventory,
    ripperdoc: { id: "r", name: "Doc", npc_id: "doc", disposition: 1 } as CampaignNpc,
    phase: "life",
    hookSituationKey: null,
    itemId: arm.id,
    rng: () => 0.5,
  });

beforeEach(() => vi.clearAllMocks());

describe("chrome in a bag", () => {
  it("is a thing with a name and a price, and nobody buys it", () => {
    const loose = catalogItem("gear", looseId(arm.id));
    expect(loose.name).toBe("Loose Cyberarm");
    expect(loose.cost).toBe(arm.cost);
    for (const { vendor, place } of PLACE_SHOPS)
      expect(sellPrice(getVendor(placeVendorId(vendor, place))!, "gear", loose.id)).toBeNull();
    expect(() => catalogItem("gear", looseId("nothing_real"))).toThrow();
  });
  it("goes in for nothing, costs the same Humanity, and is not in the bag any more", async () => {
    expect(() => prepare([])).toThrow(/you have 20eb/);
    const ready = prepare([row(looseId(arm.id))]);
    expect(ready.outcome.plan).toMatchObject({ cost: 0, brought: 1 });
    const bought = prepare([], arm.cost).outcome.plan;
    expect(ready.outcome.plan.humanity).toEqual(bought.humanity);
    expect(ready.outcome.plan.recoveryDays).toBe(bought.recoveryDays);
    expect(ready.outcome.narrationFacts).toMatch(/brought the part/);
    await commitRipperdocInstall(ready);
    // Sent twice, it leaves the same nothing.
    await commitRipperdocInstall(ready);
    expect(setInventoryQuantity.mock.calls).toEqual([
      ["row-1", 0],
      ["row-1", 0],
    ]);
  });
  it("is only ever the same piece", () => {
    expect(() => prepare([row(looseId("cyberleg"))])).toThrow(/you have 20eb/);
    expect(prepare([], arm.cost).used).toBeNull();
  });
});
