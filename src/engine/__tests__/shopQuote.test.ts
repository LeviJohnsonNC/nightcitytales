import { describe, expect, it } from "vitest";
import {
  getVendor,
  holdPlacedEventData,
  priceStock,
  shopBarred,
  shopQuote,
  shopStock,
  type ShelfStock,
} from "..";

const vendor = getVendor("gun_shop@d3");
const rifle = shopStock({ vendor, day: 1, seed: "quotes" }).find(
  (i) => i.itemId === "assault_rifle",
)!;
const visit = { day: 1, cash: 500, inventory: [], charged: false };
const held = holdPlacedEventData({
  vendorId: vendor.id,
  vendorLabel: vendor.label,
  itemId: rifle.itemId,
  kind: rifle.kind,
  name: rifle.name,
  price: 500,
  deposit: 100,
  day: 1,
});
const pickup: ShelfStock = { ...rifle, key: "held", left: 1, available: true, price: held.price };

describe("a single quote for the ticket and the till", () => {
  it.each([399, 400, 425])("respects the original deposit and no second haggle at %ieb", (cash) => {
    const item = priceStock(pickup, cash, 20, held);
    expect(item).toMatchObject({ price: 400, affordable: cash >= 400 });
    expect(shopQuote(vendor, item, { ...visit, cash }, { quantity: 3 })).toMatchObject({
      cost: 400,
      after: cash - 400,
      quantity: 1,
      saved: 0,
      pickup: held,
      minutes: vendor.minutes,
    });
  });
  it("locks a negotiated total and takes the deposit once", () => {
    const item = priceStock({ ...rifle, key: "in", left: 2, price: 500 }, 500, 10);
    const quote = shopQuote(vendor, item, visit, { hold: true });
    expect(quote).toMatchObject({
      cost: 90,
      after: 410,
      minutes: 0,
      hold: { price: 450, deposit: 90 },
    });
    const later = priceStock({ ...pickup, price: 450 }, 360, 40, quote.hold);
    expect(shopQuote(vendor, later, { ...visit, charged: true })).toMatchObject({
      cost: 360,
      minutes: 0,
    });
    expect(priceStock({ ...rifle, key: "last_one", price: 500 }, 450, 10).price).toBe(500);
  });
  it("keeps grenade and rounds purchases distinct at the same price", () => {
    const item = shopStock({ vendor, day: 1, seed: "quote" }).find((i) => i.itemId === "ap_ammo")!;
    const stock = priceStock({ ...item, left: null }, 1000);
    const a = shopQuote(vendor, stock, visit, { form: "grenade", quantity: 2 });
    const b = shopQuote(vendor, stock, visit, { form: "rounds", quantity: 2 });
    expect(a.cost).toBe(b.cost);
    expect([a.got.quantity, b.got.quantity]).toEqual([2, 20]);
  });
  it("keeps a door shut for one day, without punishing the real shop for a room next door", () => {
    const fight = {
      type: "life_fight_settled",
      data: { day: 4, marks: { at: "d3", barred: "Keeper" } },
    };
    expect(shopBarred([fight], "d3", 4)).toBe(true);
    expect(shopBarred([fight], "d3", 5)).toBe(false);
    expect(shopBarred([fight], null, 4)).toBe(false);
    expect(
      shopBarred(
        [{ ...fight, data: { day: 4, marks: { ...fight.data.marks, room: "next" } } }],
        "d3",
        4,
      ),
    ).toBe(false);
  });
});
