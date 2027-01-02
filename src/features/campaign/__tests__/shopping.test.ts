import { beforeEach, describe, expect, it, vi } from "vitest";
import { atArrival } from "../../life/lifeArrival";
import type {
  ShopDeal,
  ShopSale,
  CampaignEvent,
  CampaignFlag,
  CampaignInventoryItem,
  Json,
} from "@/lib/backend";
import { ammoFormOf, saleQuote, spareRounds, type AmmoForm } from "@/engine";

/** A campaign's inventory, vitals and ledger, small enough to hold in one hand. */
const inventory: CampaignInventoryItem[] = [];
const ledger: { type: string; summary: string; data: Record<string, unknown> }[] = [];
let eurobucks = 0;
const flags = new Map<string, Json>();
let clock = { day: 1, minute: 18 * 60 };
/** What listCampaignEvents hands back, so "is a regular" can be exercised. */
let ledgerEvents: CampaignEvent[] = [];
const ammoWrites: { id: string; loaded: number }[] = [];
const quantityWrites: { id: string; quantity: number }[] = [];
const equippedWrites: { id: string; equipped: boolean }[] = [];

vi.mock("@/lib/backend", () => ({
  commitShopDeal: vi.fn(async (deal: ShopDeal) => {
    if (deal.before.cash !== eurobucks) return "changed";
    const { kind, itemId, got, slot, equip, hold, after } = deal.quote;
    if (!hold) {
      if (deal.stack)
        inventory.find((r) => r.id === deal.stack!.id)!.quantity = deal.stack.quantity;
      else {
        if (equip)
          for (const worn of inventory.filter((r) => r.equipped && r.slot === slot)) {
            worn.equipped = false;
            equippedWrites.push({ id: worn.id, equipped: false });
          }
        inventory.push({
          id: "row-" + inventory.length,
          kind,
          item_id: itemId,
          quantity: got.quantity,
          slot,
          equipped: equip,
          ammo_loaded: null,
          notes: got.notes ?? null,
        } as CampaignInventoryItem);
      }
    }
    if (deal.regulars) flags.set("vendor_regulars", deal.regulars);
    clock = deal.after;
    eurobucks = after;
    for (const event of [deal.receipt, ...deal.events])
      ledger.push({
        type: event.type,
        summary: event.summary ?? "",
        data: event.data as Record<string, unknown>,
      });
    return "saved";
  }),
  commitShopSale: vi.fn(async (deal: ShopSale) => {
    const row = inventory.find((item) => item.id === deal.quote.row.id);
    if (!row || row.quantity !== deal.quote.row.quantity || deal.before.cash !== eurobucks)
      return "changed";
    row.quantity--;
    if (!row.quantity) row.equipped = false;
    eurobucks = deal.quote.after;
    ledger.push({
      type: "sold",
      summary: deal.receipt.summary,
      data: deal.receipt.data as Record<string, unknown>,
    });
    return "saved";
  }),
  updateCampaignVitals: vi.fn(async (_id: string, patch: { eurobucks?: number }) => {
    if (patch.eurobucks !== undefined) eurobucks = patch.eurobucks;
    return {};
  }),
  setCampaignClock: vi.fn(async (_id: string, next: { day: number; minute: number }) => {
    clock = next;
    return {};
  }),
  setInventoryAmmo: vi.fn(async (id: string, loaded: number) => {
    ammoWrites.push({ id, loaded });
    const row = inventory.find((r) => r.id === id);
    if (row) row.ammo_loaded = loaded;
    return {};
  }),
  setInventoryEquipped: vi.fn(async (id: string, equipped: boolean) => {
    equippedWrites.push({ id, equipped });
    const row = inventory.find((r) => r.id === id);
    if (row) row.equipped = equipped;
    return {};
  }),
  setInventoryQuantity: vi.fn(async (id: string, quantity: number) => {
    quantityWrites.push({ id, quantity });
    const row = inventory.find((r) => r.id === id);
    if (row) row.quantity = quantity;
    return {};
  }),
  appendCampaignEvent: vi.fn(async (row: Record<string, unknown>) => {
    ledger.push({
      type: row["type"] as string,
      summary: row["summary"] as string,
      data: (row["data"] ?? {}) as Record<string, unknown>,
    });
    return row;
  }),
  listCampaignEvents: vi.fn(async () => ledgerEvents),
  // The shop reads its week back off the same ledger the purchases are written to.
  listLatestCampaignEventsOfTypes: vi.fn(
    async (_c: string, types: readonly string[], limit = 400, before: number | null = null) =>
      ledger
        .map((e, index) => ({ seq: index + 1, type: e.type, data: e.data }))
        .filter((e) => types.includes(e.type) && (before === null || e.seq < before))
        .slice(-limit),
  ),
  olderShopRecords: vi.fn(async (_c: string, before: number) =>
    ledger.slice(0, before - 1).filter((e) => e.type === "hold_placed"),
  ),
  getCampaign: vi.fn(async () => ({
    campaign: { id: "c", day: clock.day, minute: clock.minute },
    vitals: { eurobucks },
    inventory,
    flags: [...flags.entries()].map(([flag, value]) => ({ flag, value })),
  })),
  setCampaignFlag: vi.fn(async (_c: string, flag: string, value: Json) => {
    flags.set(flag, value);
    return { flag, value };
  }),
  listCampaignFlags: vi.fn(async () =>
    [...flags.entries()].map(([flag, value]) => ({ flag, value })),
  ),
}));

vi.mock("../placeState", () => ({ loadPlaceStates: vi.fn(async () => ({})) }));

const {
  PURCHASE_EVENT,
  RELOAD_EVENT,
  REGULARS_FLAG,
  isRegularAt,
  purchase,
  reloadWeapon,
  reloadableWeapons,
  stockedShelf,
  loadShopEvents,
  boughtThisWeek,
  sell,
  resoldAt,
  placeHold,
  shopShelf,
  wordAround,
  recordHaggle,
  rollHaggle,
} = await import("../shopping");
const {
  RESALE_WEEKS,
  getVendor,
  shelfFor,
  shopStock,
  weaponProfile,
  shopQuote,
  WEAPONS,
  AMMUNITION,
  vendorPrice,
} = await import("@/engine");

const GUNS = getVendor("gun_shop");
const STREET = getVendor("street");

const ORDINARY = shelfFor(GUNS).find((i) => i.tier === "ordinary" && i.kind === "weapon")!;
const UNUSUAL = shelfFor(GUNS).find((i) => i.tier === "unusual" && i.kind === "weapon")!;

function event(type: string, data: Record<string, unknown> = {}): CampaignEvent {
  return { type, data } as unknown as CampaignEvent;
}

beforeEach(() => {
  inventory.length = 0;
  ledger.length = 0;
  ammoWrites.length = 0;
  quantityWrites.length = 0;
  equippedWrites.length = 0;
  eurobucks = 10000;
  clock = { day: 1, minute: 18 * 60 };
  ledgerEvents = [];
  flags.clear();
});

describe("the shelf as the character sees it", () => {
  it("lists everything, affordable or not", () => {
    const shelf = stockedShelf(shopStock({ vendor: GUNS, seed: "c", day: 1 }), 60);
    expect(shelf.filter((i) => i.layer !== "find").length).toBe(shelfFor(GUNS).length);
    expect(shelf.some((i) => !i.affordable)).toBe(true);
    for (const item of shelf) expect(item.affordable).toBe(item.price <= 60);
  });

  it("marks nothing affordable when the character is broke", () => {
    const shelf = stockedShelf(shopStock({ vendor: GUNS, seed: "c", day: 1 }), 0);
    expect(shelf.length).toBeGreaterThan(0);
    expect(shelf.every((i) => !i.affordable)).toBe(true);
  });
});

describe("busy campaigns", () => {
  it("does not restock the last unit when its receipt moves off the newest page", async () => {
    ledger.push({
      type: "purchase",
      summary: "",
      data: { vendorId: "street@k3", day: 8, quantity: 1, itemId: "rabbit", kind: "gear" },
    });
    for (let i = 0; i < 420; i++)
      ledger.push({ type: "shop_interests", summary: "", data: { needs: [] } });
    const rows = await loadShopEvents("c");
    expect(rows).toHaveLength(421);
    expect(Object.values(boughtThisWeek(rows, "street@k3", 9))).toEqual([1]);
  });
  it("keeps sparse old history without fetching every old shop visit", async () => {
    ledger.push({ type: "hold_placed", summary: "", data: { day: 1 } });
    for (let i = 0; i < 500; i++)
      ledger.push({ type: "shop_seen", summary: "", data: { day: i + 1 } });
    ledger.push({ type: "haggle", summary: "", data: { day: 500 } });
    const rows = await loadShopEvents("c");
    expect(rows).toHaveLength(401);
    expect(rows[0]!.type).toBe("hold_placed");
    expect(rows.at(-1)?.type).toBe("haggle");
  });
});

describe("buying something", () => {
  it("writes the item into the kit and takes the money", async () => {
    const out = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(out.ok).toBe(true);
    expect(inventory).toHaveLength(1);
    expect(inventory[0]).toMatchObject({ kind: ORDINARY.kind, item_id: ORDINARY.itemId });
    expect(eurobucks).toBe(10000 - ORDINARY.price);
  });

  it("gives the row a slot, so the game can actually see what was bought", async () => {
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: "weapon",
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    // The whole original defect: a bought gun with no slot is invisible to
    // weaponCapabilities, which skips every row whose slot is not "weapon".
    expect(inventory[0]!.slot).toBe("weapon");
    expect(ledger[0]!.data["slot"]).toBe("weapon");
  });

  it("records the purchase in the ledger with what it cost and who sold it", async () => {
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    const row = ledger.find((e) => e.type === PURCHASE_EVENT)!;
    expect(row.summary).toContain(ORDINARY.name);
    expect(row.data).toMatchObject({ vendorId: "gun_shop", cost: ORDINARY.price });
  });

  it("refuses what this vendor does not deal in, in their own words", async () => {
    const armor = shelfFor(getVendor("armorer")).find((i) => i.kind === "armor")!;
    const out = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: "armor",
      itemId: armor.itemId,
      quantity: 1,
    });
    expect(out.ok).toBe(false);
    expect(inventory).toHaveLength(0);
    if (!out.ok) expect(out.reason).toBe(GUNS.refusal);
  });

  it("refuses what the character cannot pay for, and takes nothing", async () => {
    eurobucks = 1;
    const out = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(out.ok).toBe(false);
    expect(inventory).toHaveLength(0);
    expect(eurobucks).toBe(1);
    if (!out.ok) expect(out.reason).toMatch(/you have 1eb/);
  });

  it("stacks ammunition onto one row rather than filing a second", async () => {
    const ammo = AMMUNITION.find((a) => a.cost <= 100)!;
    for (let i = 0; i < 3; i += 1) {
      await purchase({
        campaignId: "c",
        vendorId: "street",
        kind: "ammunition",
        itemId: ammo.id,
        quantity: 2,
      });
    }
    expect(inventory).toHaveLength(1);
    // Three lots of two boxes of ten.
    expect(inventory[0]!.quantity).toBe(60);
  });

  it("hands over what was in the box, and says so", async () => {
    eurobucks = 5000;
    const buy = (itemId: string, form?: AmmoForm) =>
      purchase({
        campaignId: "c",
        vendorId: "street",
        kind: "ammunition",
        itemId,
        quantity: 1,
        ...(form && { form }),
      });
    const [rounds, grenade, flash] = [
      await buy("ap_ammo"),
      await buy("ap_ammo", "grenade"),
      // Only ever sold as a grenade, so nobody has to say so.
      await buy("flashbang_ammo"),
    ];
    expect(rounds).toMatchObject({ what: "10 rounds of Armor-Piercing Ammunition" });
    expect(grenade).toMatchObject({ what: "1 Armor-Piercing Grenade" });
    expect(flash).toMatchObject({ what: "1 Flashbang Grenade" });
    expect(inventory.map((r) => [r.item_id, r.quantity, ammoFormOf(r)])).toEqual([
      ["ap_ammo", 10, "rounds"],
      ["ap_ammo", 1, "grenade"],
      ["flashbang_ammo", 1, "grenade"],
    ]);
    expect(spareRounds(inventory)).toBe(10);
    expect(spareRounds(inventory, "grenade")).toBe(2);
  });

  it("prices a second purchase against what is left, not a stale balance", async () => {
    // The bug this guards: a React bundle is a snapshot from the last render,
    // so two presses of Buy before the refetch would both price themselves
    // against the same balance and spend it twice. Money is read live instead.
    eurobucks = ORDINARY.price + 1;
    const first = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    const second = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(eurobucks).toBe(1);
    expect(inventory).toHaveLength(1);
  });

  it("charges the fixer's markup rather than the printed price", async () => {
    const item = shelfFor(getVendor("fixer")).find((i) => i.tier === "ordinary")!;
    await purchase({
      campaignId: "c",
      vendorId: "fixer",
      kind: item.kind,
      itemId: item.itemId,
      quantity: 1,
    });
    expect(10000 - eurobucks).toBe(vendorPrice(getVendor("fixer"), item.kind, item.itemId));
  });
});

describe("armor you buy is armor you are wearing", () => {
  const ARMORER = getVendor("armorer");
  const vest = () => shelfFor(ARMORER).find((i) => i.kind === "armor")!;

  it("puts the new piece on, so it actually stops a bullet", async () => {
    const item = vest();
    await purchase({
      campaignId: "c",
      vendorId: "armorer",
      kind: "armor",
      itemId: item.itemId,
      quantity: 1,
    });
    // Only worn armor gives SP (encounterModel.armorSp), so a purchase that
    // left equipped=false would be a vest that protects nothing.
    expect(inventory[0]!.equipped).toBe(true);
  });

  it.each([true, false])("replaces the old vest only with explicit consent (%s)", async (wear) => {
    inventory.push({
      id: "old",
      kind: "armor",
      item_id: "light_armorjack",
      slot: "body",
      equipped: true,
      quantity: 1,
    } as unknown as CampaignInventoryItem);
    const item = vest();
    await purchase({
      campaignId: "c",
      vendorId: "armorer",
      kind: "armor",
      itemId: item.itemId,
      quantity: 1,
      ...(wear && { wear }),
    });
    expect(equippedWrites).toEqual(wear ? [{ id: "old", equipped: false }] : []);
    expect(inventory.find((r) => r.id === "old")!.equipped).toBe(!wear);
    expect(inventory.at(-1)!.equipped).toBe(wear);
  });

  it("leaves a helmet on when you buy a vest", async () => {
    inventory.push({
      id: "helmet",
      kind: "armor",
      item_id: "light_armorjack",
      slot: "head",
      equipped: true,
      quantity: 1,
    } as unknown as CampaignInventoryItem);
    await purchase({
      campaignId: "c",
      vendorId: "armorer",
      kind: "armor",
      itemId: vest().itemId,
      quantity: 1,
    });
    expect(inventory.find((r) => r.id === "helmet")!.equipped).toBe(true);
  });

  it("does not go fiddling with equipped for anything that is not armor", async () => {
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(equippedWrites).toHaveLength(0);
  });
});

describe("whether it is in stock", () => {
  it("never rolls for the ordinary, and writes no stock line", async () => {
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(ledger.filter((e) => e.type === "oracle_roll")).toHaveLength(0);
  });

  it("rolls for the unusual and shows the player the roll", async () => {
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: UNUSUAL.kind,
      itemId: UNUSUAL.itemId,
      quantity: 1,
    });
    const rolls = ledger.filter((e) => e.type === "oracle_roll");
    expect(rolls).toHaveLength(1);
    expect(rolls[0]!.summary).toContain("On the shelf");
  });

  /** An unusual weapon this week's roll put at `key` at the gun shop, for campaign "c". */
  function rolled(key: string) {
    return shopStock({ vendor: GUNS, seed: "c", day: 1 }).find(
      (i) => i.layer === "unusual" && i.key === key,
    );
  }

  it("takes no money when the shelf comes up empty, and asking again does not reroll it", async () => {
    const out = rolled("out");
    expect(out).toBeDefined();
    eurobucks = 100000;
    for (let i = 0; i < 20; i += 1) {
      const result = await purchase({
        campaignId: "c",
        vendorId: "gun_shop",
        kind: out!.kind,
        itemId: out!.itemId,
        quantity: 1,
      });
      expect(result.ok).toBe(false);
      expect(result.ok ? null : result.stockKey).toBe("out");
    }
    expect(eurobucks).toBe(100000);
    expect(inventory).toHaveLength(0);
  });

  it("sells a week's stock and no more: buying it out leaves the shelf bare", async () => {
    const shelf = shopStock({ vendor: GUNS, seed: "c", day: 1 });
    const inStock = shelf.find((i) => i.layer === "unusual" && i.key === "in")!;
    expect(inStock.left).toBeGreaterThan(1);
    const first = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: inStock.kind,
      itemId: inStock.itemId,
      quantity: 99,
    });
    expect(first.ok && first.quantity).toBe(inStock.left);
    const again = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: inStock.kind,
      itemId: inStock.itemId,
      quantity: 1,
    });
    expect(again.ok).toBe(false);
    expect(again.ok ? null : again.stockKey).toBe("sold_out");
  });

  it("restocks when the week turns", async () => {
    const shelf = shopStock({ vendor: GUNS, seed: "c", day: 1 });
    const inStock = shelf.find((i) => i.layer === "unusual" && i.key === "in")!;
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: inStock.kind,
      itemId: inStock.itemId,
      quantity: 99,
    });
    // A week on, the shelf is rolled afresh and last week's buying takes nothing off it.
    clock = { day: 8, minute: 18 * 60 };
    const later = shopStock({ vendor: GUNS, seed: "c", day: 8 }).find(
      (i) => i.itemId === inStock.itemId,
    )!;
    const result = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: inStock.kind,
      itemId: inStock.itemId,
      quantity: 1,
    });
    expect(result.ok).toBe(later.available);
  });

  it("writes the day into the purchase, which is what takes it off this week's shelf", async () => {
    clock = { day: 5, minute: 18 * 60 };
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(ledger.find((e) => e.type === PURCHASE_EVENT)?.data["day"]).toBe(5);
  });

  it("knows a regular from stored state, not by scanning the campaign", () => {
    const stored = (vendors: string[]): CampaignFlag[] =>
      [{ flag: REGULARS_FLAG, value: vendors }] as unknown as CampaignFlag[];
    expect(isRegularAt([], "gun_shop")).toBe(false);
    expect(isRegularAt(stored([]), "gun_shop")).toBe(false);
    expect(isRegularAt(stored(["street"]), "gun_shop")).toBe(false);
    expect(isRegularAt(stored(["street", "gun_shop"]), "gun_shop")).toBe(true);
  });

  it("survives a stored value that is not a list of vendors", () => {
    const junk = (value: unknown): CampaignFlag[] =>
      [{ flag: REGULARS_FLAG, value }] as unknown as CampaignFlag[];
    for (const value of [null, "gun_shop", 7, { gun_shop: true }, [1, 2]]) {
      expect(isRegularAt(junk(value), "gun_shop")).toBe(false);
    }
  });

  it("records the vendor on a successful buy, so the next visit knows them", async () => {
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(flags.get(REGULARS_FLAG)).toEqual(["gun_shop"]);
  });

  it("does not record a vendor the character could not afford", async () => {
    eurobucks = 1;
    await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
    });
    expect(flags.get(REGULARS_FLAG)).toBeUndefined();
  });

  it("does not file the same vendor twice", async () => {
    for (let i = 0; i < 3; i += 1) {
      await purchase({
        campaignId: "c",
        vendorId: "gun_shop",
        kind: ORDINARY.kind,
        itemId: ORDINARY.itemId,
        quantity: 1,
      });
    }
    expect(flags.get(REGULARS_FLAG)).toEqual(["gun_shop"]);
  });
});

describe("the visit costs an evening", () => {
  it("spends the vendor's own minutes, off the clock it reads for itself", async () => {
    clock = { day: 1, minute: 60 };
    const input = {
      campaignId: "c",
      vendorId: "gun_shop",
      kind: ORDINARY.kind,
      itemId: ORDINARY.itemId,
      quantity: 1,
      visitId: "one",
    };
    await purchase(input);
    await purchase(input);
    expect(clock.minute).toBe(60 + GUNS.minutes);
    await purchase({ ...input, visitId: "two" });
    expect(clock.minute).toBe(60 + GUNS.minutes * 2);
  });

  it("costs more to go through a fixer than to walk to the street", () => {
    expect(getVendor("fixer").minutes).toBeGreaterThan(STREET.minutes);
  });
});

describe("reloading", () => {
  const GUN = WEAPONS.find((w) => w.magazine !== null && w.magazine >= 6)!;
  const MAG = weaponProfile(GUN.id).magazine!;

  function kit(loaded: number | null, rounds: number): CampaignInventoryItem[] {
    return [
      {
        id: "gun",
        kind: "weapon",
        item_id: GUN.id,
        slot: "weapon",
        quantity: 1,
        ammo_loaded: loaded,
      },
      {
        id: "ammo",
        kind: "ammunition",
        item_id: "basic_ammo",
        slot: "ammunition",
        quantity: rounds,
        ammo_loaded: null,
      },
    ] as unknown as CampaignInventoryItem[];
  }

  it("counts spare rounds across every ammunition row", () => {
    expect(spareRounds(kit(0, 40))).toBe(40);
    expect(spareRounds([])).toBe(0);
  });

  it("fills the magazine and spends the rounds it used", async () => {
    inventory.push(...kit(0, 40));
    const out = await reloadWeapon("c", "gun");
    expect(out.ok).toBe(true);
    expect(ammoWrites).toEqual([{ id: "gun", loaded: MAG }]);
    expect(quantityWrites).toEqual([{ id: "ammo", quantity: 40 - MAG }]);
  });

  it("writes what happened to the ledger", async () => {
    inventory.push(...kit(0, 40));
    await reloadWeapon("c", "gun");
    const row = ledger.find((e) => e.type === RELOAD_EVENT)!;
    expect(row.summary).toContain(`${MAG}/${MAG}`);
    expect(row.data).toMatchObject({ itemId: GUN.id, rounds: MAG });
  });

  it("refuses a full gun without touching anything", async () => {
    inventory.push(...kit(MAG, 40));
    const out = await reloadWeapon("c", "gun");
    expect(out.ok).toBe(false);
    expect(ammoWrites).toHaveLength(0);
    expect(quantityWrites).toHaveLength(0);
  });

  it("refuses when there are no rounds to load", async () => {
    inventory.push(...kit(0, 0));
    const out = await reloadWeapon("c", "gun");
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.reason).toMatch(/No spare rounds/);
  });

  it("refuses a weapon that is not in the kit", async () => {
    inventory.push(...kit(0, 40));
    const out = await reloadWeapon("c", "not-a-row");
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.reason).toMatch(/not in your kit/);
  });

  it("does not load the same rounds into the gun twice", async () => {
    // Same class as the double-spend: a snapshot of the inventory would let two
    // reloads each take a full magazine from one box of ammunition.
    inventory.push(...kit(0, MAG + 1));
    const first = await reloadWeapon("c", "gun");
    const second = await reloadWeapon("c", "gun");
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(inventory.find((r) => r.id === "ammo")!.quantity).toBe(1);
  });

  it("offers only the guns that could actually take rounds now", () => {
    expect(reloadableWeapons(kit(0, 40)).map((w) => w.row.id)).toEqual(["gun"]);
    // Full: nothing to do.
    expect(reloadableWeapons(kit(MAG, 40))).toHaveLength(0);
    // Empty pockets: nothing to do either.
    expect(reloadableWeapons(kit(0, 0))).toHaveLength(0);
  });

  it("reports what is in each gun, for a UI that has to say so", () => {
    const [only] = reloadableWeapons(kit(2, 40));
    expect(only).toMatchObject({ loaded: 2, magazine: MAG, name: weaponProfile(GUN.id).name });
  });
});

describe("buying a find", () => {
  it("sells the week's find once, as a gear row that names itself, and refuses one that is not there", async () => {
    let day = 1;
    let find = shopStock({ vendor: STREET, seed: "c", day }).find((i) => i.layer === "find");
    while (!find) {
      day += 7;
      find = shopStock({ vendor: STREET, seed: "c", day }).find((i) => i.layer === "find");
    }
    clock = { day, minute: 18 * 60 };
    const out = await purchase({
      campaignId: "c",
      vendorId: "street",
      kind: "gear",
      itemId: find.itemId,
      quantity: 3,
    });
    expect(out.ok && out.quantity).toBe(1);
    expect(out.ok && out.what).toBe(find.name);
    expect(inventory.find((r) => r.item_id === find!.itemId)).toBeDefined();
    const again = await purchase({
      campaignId: "c",
      vendorId: "street",
      kind: "gear",
      itemId: find.itemId,
      quantity: 1,
    });
    expect(again.ok).toBe(false);

    const absent = await purchase({
      campaignId: "c",
      vendorId: "street",
      kind: "gear",
      itemId: "gadget.hush_wrap.quiet.none.1",
      quantity: 1,
    });
    // Unless this week happened to turn exactly that one up, it is not for sale.
    const listed = shopStock({ vendor: STREET, seed: "c", day }).some(
      (i) => i.itemId === "gadget.hush_wrap.quiet.none.1",
    );
    expect(absent.ok).toBe(listed);
  });
});

describe("selling", () => {
  it("pays half the printed price, takes one off the row, and writes the sale", async () => {
    inventory.push({
      id: "rifle",
      kind: "weapon",
      item_id: "assault_rifle",
      quantity: 1,
      slot: "weapon",
      equipped: false,
      ammo_loaded: 0,
    } as unknown as CampaignInventoryItem);
    eurobucks = 0;
    const expected = saleQuote(getVendor("gun_shop"), inventory[0]!, clock.day, eurobucks)!;
    const out = await sell({ campaignId: "c", requestId: "sale-1", expected });
    expect(out).toEqual({ ok: true, name: "Assault Rifle", paid: 250 });
    expect(eurobucks).toBe(250);
    expect(inventory.find((r) => r.id === "rifle")!.quantity).toBe(0);
    expect(ledger.find((e) => e.type === "sold")?.data["itemId"]).toBe("assault_rifle");
    const again = await sell({ campaignId: "c", requestId: "sale-2", expected });
    expect(again.ok).toBe(false);
  });

  it("refuses what the seller does not buy, and takes nothing", async () => {
    inventory.push({
      id: "vest",
      kind: "armor",
      item_id: "kevlar",
      quantity: 1,
      slot: "body",
      equipped: true,
    } as unknown as CampaignInventoryItem);
    eurobucks = 0;
    const expected = saleQuote(getVendor("fixer"), inventory[0]!, clock.day, eurobucks)!;
    expect(saleQuote(getVendor("gun_shop"), inventory[0]!, clock.day, eurobucks)).toBeNull();
    const out = await sell({
      campaignId: "c",
      requestId: "no-offer",
      expected: { ...expected, vendorId: "gun_shop" },
    });
    expect(out.ok).toBe(false);
    expect(eurobucks).toBe(0);
    expect(inventory.find((r) => r.id === "vest")!.quantity).toBe(1);
  });

  it("keeps a find you sold on that shelf until you buy it back", () => {
    const find = "gadget.sound_puck.remote.none.0";
    const sold = {
      type: "sold",
      data: { vendorId: "street@k3", kind: "gear", itemId: find, quantity: 1, paid: 50, day: 3 },
    };
    expect(resoldAt([sold], "street@k3", 5)).toEqual([find]);
    expect(resoldAt([sold], "street@o3", 5)).toEqual([]);
    expect(resoldAt([sold], "street@k3", 2)).toEqual([]);
    expect(resoldAt([sold], "street@k3", 3 + 7 * RESALE_WEEKS)).toEqual([]);
    const boughtBack = {
      type: "purchase",
      data: {
        vendorId: "street@k3",
        kind: "gear",
        itemId: find,
        quantity: 1,
        cost: 100,
        saved: 0,
        stockKey: "resold",
        day: 4,
      },
    };
    expect(resoldAt([sold, boughtBack], "street@k3", 5)).toEqual([]);
    // Sold again after buying it back: on the shelf again.
    expect(
      resoldAt([sold, boughtBack, { ...sold, data: { ...sold.data, day: 5 } }], "street@k3", 5),
    ).toEqual([find]);
    // A commodity sale never comes back.
    expect(
      resoldAt([{ ...sold, data: { ...sold.data, itemId: "rope_60m_yd" } }], "street@k3", 5),
    ).toEqual([]);
  });
});

describe("a seller who knows you", () => {
  function rolledIn() {
    return shopStock({ vendor: GUNS, seed: "c", day: 1, regular: true }).find(
      (i) => i.layer === "unusual" && i.available,
    )!;
  }

  it("holds one thing for a regular against a deposit, and sells it at the held price less it", async () => {
    flags.set(REGULARS_FLAG, ["gun_shop"]);
    eurobucks = 10000;
    const item = rolledIn();
    const placed = await placeHold({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: item.kind,
      itemId: item.itemId,
    });
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    expect(eurobucks).toBe(10000 - placed.hold.deposit);
    const second = await placeHold({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: item.kind,
      itemId: item.itemId,
    });
    expect(second.ok).toBe(false);

    // Weeks later, past this week's roll, it is still there for them.
    clock = { day: 6, minute: 18 * 60 };
    const before = eurobucks;
    const bought = await purchase({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: item.kind,
      itemId: item.itemId,
      quantity: 1,
    });
    expect(bought.ok && bought.spent).toBe(placed.hold.price - placed.hold.deposit);
    expect(eurobucks).toBe(before - (placed.hold.price - placed.hold.deposit));
    expect(ledger.some((e) => e.type === "hold_ended")).toBe(true);
  });

  it.each([399, 400, 425])("agrees with a held rifle tag at %ieb", async (cash) => {
    eurobucks = cash;
    const data = {
      vendorId: "gun_shop",
      vendorLabel: GUNS.label,
      kind: "weapon",
      itemId: "assault_rifle",
      name: "Assault Rifle",
      price: 500,
      deposit: 100,
      day: 1,
      until: 8,
    };
    ledger.push(
      { type: "hold_placed", summary: "", data },
      { type: "haggle", summary: "", data: { vendorId: GUNS.id, day: 1, won: true, percent: 15 } },
    );
    const shelf = shopShelf({
      vendor: GUNS,
      campaignId: "c",
      day: 1,
      eurobucks,
      context: { events: ledger, flags: [], places: {} },
    }).shelf;
    const item = shelf.find((i) => i.itemId === data.itemId)!;
    const expected = shopQuote(GUNS, item, { day: 1, cash, inventory, charged: false });
    expect(item.price).toBe(400);
    const out = await purchase({
      campaignId: "c",
      vendorId: GUNS.id,
      kind: "weapon",
      itemId: data.itemId,
      quantity: 1,
      expected,
    });
    expect(out.ok).toBe(cash >= 400);
    expect(eurobucks).toBe(cash < 400 ? cash : cash - 400);
    expect(ledger.filter((e) => e.type === "hold_ended")).toHaveLength(Number(cash >= 400));
  });

  it("requires a new confirmation after a changed balance", async () => {
    const item = stockedShelf(shopStock({ vendor: GUNS, day: 1, seed: "c" }), eurobucks).find(
      (i) => i.itemId === ORDINARY.itemId,
    )!;
    const expected = shopQuote(GUNS, item, { day: 1, cash: eurobucks, inventory, charged: false });
    eurobucks++;
    const out = await purchase({
      campaignId: "c",
      vendorId: GUNS.id,
      kind: item.kind,
      itemId: item.itemId,
      quantity: 1,
      expected,
    });
    expect(out).toMatchObject({ ok: false, stockKey: "changed" });
    expect([inventory.length, eurobucks]).toEqual([0, 10001]);
  });

  it("does not hold things for a stranger", async () => {
    const item = rolledIn();
    const out = await placeHold({
      campaignId: "c",
      vendorId: "gun_shop",
      kind: item.kind,
      itemId: item.itemId,
    });
    expect(out.ok).toBe(false);
  });

  it("spots a find that answers what you asked for, and passes the word", () => {
    const swap = getVendor("street@k3");
    let day = 1;
    let find = shopStock({ vendor: swap, seed: "c", day }).find((i) => i.layer === "find");
    while (!find) {
      day += 7;
      find = shopStock({ vendor: swap, seed: "c", day }).find((i) => i.layer === "find");
    }
    const capability = find.itemId.split(".")[2]!;
    const context = {
      events: [{ type: "shop_interests", data: { needs: [capability] } }],
      flags: [{ flag: REGULARS_FLAG, value: ["street@k3"] }] as unknown as CampaignFlag[],
      places: {},
    };
    const { shelf } = shopShelf({ vendor: swap, campaignId: "c", day, eurobucks: 0, context });
    expect(shelf.find((i) => i.itemId === find!.itemId)?.forYou).toBe(true);
    const word = wordAround({ campaignId: "c", day, context });
    expect(word.map((w) => w.item.itemId)).toContain(find.itemId);
    // A stranger to that shop hears nothing.
    expect(wordAround({ campaignId: "c", day, context: { ...context, flags: [] } })).toEqual([]);
  });
});

describe("arguing over the price", () => {
  // A haggle rolled with a die that always lands high, then a die that always
  // lands low for the seller: a win, written the way the Counter writes it.
  const won = (approachId?: string) => {
    let n = 0;
    // Actor rolls first; the seller's die follows.
    const rng = () => (n++ === 0 ? 0.85 : 0.05);
    return rollHaggle(
      {
        vendorId: "gun_shop",
        actor: { stats: { cool: 8 }, skills: [{ skillId: "trading", level: 6 }] },
        actorName: "V",
        isFixer: false,
        operatorRank: 0,
        ...(approachId && { approachId }),
      },
      rng,
    );
  };

  it("uses ordinary Trading for a freeform pitch and consumes the same daily attempt", async () => {
    const outcome = won("own");
    const plain = won();
    expect(outcome).toEqual({
      ...plain,
      result: {
        ...plain.result,
        actor: { ...plain.result.actor, timestamp: expect.any(String) },
        opponent: { ...plain.result.opponent, timestamp: expect.any(String) },
      },
    });
    await recordHaggle({
      campaignId: "c",
      vendorId: "gun_shop",
      day: 1,
      outcome,
      approachId: "own",
    });
    await expect(
      recordHaggle({ campaignId: "c", vendorId: "gun_shop", day: 1, outcome, approachId: "walk" }),
    ).rejects.toThrow(/already argued/);
    expect(() => won("invented")).toThrow();
  });

  it("is argued once a day at each seller, read off the ledger", async () => {
    const outcome = won();
    await recordHaggle({ campaignId: "c", vendorId: "gun_shop", outcome, day: 1 });
    await expect(
      recordHaggle({ campaignId: "c", vendorId: "gun_shop", outcome, day: 1 }),
    ).rejects.toThrow(/already argued/);
    // Another seller, or tomorrow, is another argument.
    await recordHaggle({ campaignId: "c", vendorId: "street", outcome, day: 1 });
    await recordHaggle({ campaignId: "c", vendorId: "gun_shop", outcome, day: 2 });
    expect(ledger.filter((e) => e.type === "haggle")).toHaveLength(3);
  });

  it("takes the discount off at the till only when the ledger says it was won", async () => {
    const full = async () =>
      purchase({
        campaignId: "c",
        vendorId: "gun_shop",
        kind: ORDINARY.kind,
        itemId: ORDINARY.itemId,
        quantity: 1,
      });
    const before = await full();
    expect(before.ok && before.saved).toBe(0);

    const outcome = won();
    expect(outcome.won).toBe(true);
    await recordHaggle({ campaignId: "c", vendorId: "gun_shop", outcome, day: clock.day });
    const after = await full();
    expect(after.ok && after.saved).toBeGreaterThan(0);
  });
});

it("ignores only shelf bookmarks when deciding whether to open Life", () => {
  const seen = { type: "shop_seen" };
  expect(atArrival([])).toBe(false);
  expect(atArrival([seen])).toBe(false);
  expect(atArrival([{ type: "neighborhood_action" }, seen, seen])).toBe(true);
  expect(atArrival([{ type: "travelled" }, { type: "job_settled" }, seen])).toBe(false);
});
