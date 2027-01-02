/** Loaded only by Playwright in place of the remote adapter. No invented
 * stock. Each id is an actual seeded week and persists across page reloads. */
import { fakeBackend, freshDb, type Db } from "@/features/life/__tests__/lifeTurnHarness";
import type { CampaignInventoryItem, ShopDeal } from "@/lib/backend";
import { gadgetId } from "@/engine";

const args = new URL(location.href).searchParams;
const key = "counter-fixture";
const saved = sessionStorage.getItem(key);
export const id = "c4000000-0000-4000-8000-" + (args.get("week") ?? "1").padStart(12, "0");
const db: Db = saved
  ? JSON.parse(saved)
  : freshDb({
      day: 9,
      location: args.get("place") ?? "g6",
      eurobucks: Number(args.get("wallet") ?? "1100"),
    });
const live = fakeBackend(() => db);
export type LocalCounter = {
  db: Db;
  deals: ShopDeal[];
  fail?: "lost" | "changed" | "offline" | null;
  at?: (place: string) => Promise<void>;
};
const test: LocalCounter = { db, deals: [] };
Object.assign(window, { localCounter: test });
const item = (itemId: string, kind: string, slot: string, eq = false) =>
  ({
    id: crypto.randomUUID(),
    item_id: itemId,
    kind,
    slot,
    campaign_id: id,
    equipped: eq,
    current_sp: null,
    quantity: 1,
    notes: null,
    ammo_loaded: kind === "weapon" ? 7 : null,
  }) as CampaignInventoryItem;

if (!saved) {
  db.campaign.id = id;
  db.vitals.campaign_id = id;
  db.campaign.home_place_key = "p4";
  db.campaign.housing_id = args.has("street") ? "street" : "studio_apartment";
  db.campaign.known_places = ["g6", "p4"];
  db.inventory.push(item("heavy_pistol", "weapon", "weapon"));
  if (args.has("sale")) {
    db.inventory[0]!.equipped = true;
    db.inventory.push(
      item(gadgetId("hush_wrap", "quiet", "none", 4), "gear", "gear"),
      item("medscanner", "gear", "gear"),
      item("kevlar", "armor", "body", true),
      item("basic_ammo", "ammunition", "ammunition"),
    );
  }
  if (args.has("armor")) db.inventory.push(item("leathers", "armor", "body", true));
  if (args.has("successor"))
    void live.setCampaignFlag(id, "the_dead", [
      { id: "street@k3", name: "Marrow", at: "k3", known: true, day: 8 },
    ]);
  if (args.has("regular"))
    void live.setCampaignFlag(id, "vendor_regulars", ["gun_shop@d3", "home@h3", "street@k3"]);
  if (args.has("furniture"))
    void live.appendCampaignEvent({
      campaign_id: id,
      type: "shop_interests",
      data: { needs: ["home"] },
    });
  if (args.has("refill")) {
    void live.appendCampaignEvent({
      campaign_id: id,
      id: crypto.randomUUID(),
      type: "purchase",
      data: {
        kind: "ammunition",
        vendorId: "street@k3",
        itemId: "basic_ammo",
        day: 2,
        quantity: 2,
        cost: 20,
        form: "rounds",
      },
    });
  }
  void live.appendCampaignEvent({
    campaign_id: id,
    type: "life_narration",
    summary: "The lift opens on a wet street. The evening is yours.",
    data: { title: "Evening", at: db.campaign.location_key, day: db.campaign.day, actions: [] },
  });
}
window.addEventListener("pagehide", () => sessionStorage.setItem(key, JSON.stringify(db)));
export const api = {
  ...live,
  async commitShopDeal(plan: ShopDeal) {
    test.deals.push(structuredClone(plan));
    if (test.fail === "changed") {
      db.vitals.eurobucks--;
      test.fail = null;
    }
    if (test.fail === "offline") throw new Error("Disconnected before commit");
    const outcome = await live.commitShopDeal(plan);
    if (test.fail === "lost") {
      test.fail = null;
      throw new Error("Lost the reply after commit");
    }
    return outcome;
  },
  async commitShopSale(plan: Parameters<typeof live.commitShopSale>[0]) {
    if (test.fail === "offline") throw new Error("Disconnected before sale");
    if (test.fail === "changed") {
      db.vitals.eurobucks--;
      test.fail = null;
    }
    const outcome = await live.commitShopSale(plan);
    if (test.fail === "lost") {
      test.fail = null;
      throw new Error("Lost the reply after sale");
    }
    return outcome;
  },
  async shopReceipt(campaignId: string, request: string) {
    if (test.fail === "offline") throw new Error("Offline");
    return live.shopReceipt(campaignId, request);
  },
};
export const noGm = async () => {
  throw new Error("Counter controls should not call a GM");
};
