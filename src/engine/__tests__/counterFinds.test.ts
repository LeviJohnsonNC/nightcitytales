import { describe, expect, it } from "vitest";
import {
  RECOVERED_EVENT,
  waitingAtSteve,
  priceStock,
  shopQuote,
  PLACE_SHOPS,
  VENDORS,
  GEAR,
  getGear,
  getVendor,
  placeVendorId,
  shelfFor,
  shopStock,
  stockItemKey,
  staplesFor,
  answersInterest,
  cleanInterests,
} from "@/engine";
import {
  tryAtHome,
  pack,
  rehouse,
  readHome,
  unpack,
  moveIn,
  cabOccupied,
  hiredCab,
  flip,
  goodOf,
  buy,
  delivered,
  piecesFrom,
  firstFit,
  earn,
} from "../homeRoom";

const seed = "shopping-review-7";
const pilot = [
  ["home@h3", "borrowed_sun", 100, "home"],
  ["gun_shop@d3", "last_stop", 100, "cover"],
  ["street@k3", "rabbit", 50, "pin"],
] as const;
describe("only across the counter", () => {
  it("keeps creation, Aftermath, phone orders, public pins and generic sellers out of the hunt", () => {
    const ids = new Set<string>([
      "rabbit",
      "last_stop",
      "borrowed_sun",
      "cab_light",
      "last_stop_table",
      "marrows_mug",
    ]);
    expect(GEAR.filter((i) => ids.has(i.id))).toEqual([]);
    expect(getGear("rabbit").cost).toBe(50);
    const vendors = [
      ...VENDORS,
      ...PLACE_SHOPS.map((p) => getVendor(placeVendorId(p.vendor, p.place))),
    ];
    for (const vendor of vendors) {
      expect([...shelfFor(vendor), ...staplesFor(vendor)].filter((i) => ids.has(i.itemId))).toEqual(
        [],
      );
      if (pilot.some(([seller]) => seller === vendor.id)) continue;
      for (let day = 1; day <= 56; day += 7)
        expect(
          shopStock({ seed, day, vendor, operatorRank: 10, backRoomOpen: true }).filter((i) =>
            ids.has(i.itemId),
          ),
        ).toEqual([]);
    }
    expect(cleanInterests(["home", "pin", "cover"])).toEqual(["home", "pin"]);
  });
  it("offers a single mug at The Swap and keeps it off the shelf while owned", () => {
    const vendor = getVendor("street@k3");
    const input = { vendor, seed, day: 9 };
    const mug = shopStock(input).find((row) => row.itemId === "marrows_mug");
    expect(mug).toMatchObject({ kind: "home", price: 20, left: 1, available: true });
    expect(shopStock({ ...input, day: 16, had: ["marrows_mug"] })).not.toContainEqual(
      expect.objectContaining({ itemId: "marrows_mug" }),
    );
    expect(shopStock({ ...input, bought: { "home:marrows_mug": 1 } })).not.toContainEqual(
      expect.objectContaining({ itemId: "marrows_mug" }),
    );
  });
  it("offers Signal Glass at The Swap only on stocked weeks", () => {
    const vendor = getVendor("street@k3");
    const byWeek = Array.from({ length: 20 }, (_, week) =>
      shopStock({ seed, day: 1 + week * 7, vendor }).find((i) => i.itemId === "signal_glass"),
    );
    expect(byWeek.some(Boolean)).toBe(true);
    expect(byWeek.some((row) => !row)).toBe(true);
    const day = 1 + byWeek.findIndex(Boolean) * 7;
    expect(shopStock({ seed, day, vendor }).find((i) => i.itemId === "signal_glass")).toMatchObject(
      {
        kind: "home",
        left: 1,
        price: 100,
        key: "special",
      },
    );
    expect(
      shopStock({ seed, day, vendor: getVendor("home@h3") }).some(
        (i) => i.itemId === "signal_glass",
      ),
    ).toBe(false);
    const wish = firstFit(moveIn(), "signal_glass")!;
    expect(buy(moveIn(), wish).ok).toBe(false);
  });

  it("keeps the purchase origin with a delivery through placement, packing and a move", () => {
    const home = moveIn("studio");
    const origin = { vendorId: "street@k3", seller: "The Swap", day: 9, price: 20 };
    const boxed = readHome(delivered(home, "marrows_mug", undefined, origin))!;
    const mug = boxed.boxes.find((box) => box.good === "marrows_mug")!;
    expect(mug.origin).toEqual(origin);
    const placed = unpack(boxed, mug.id, firstFit(boxed, mug.good)!);
    if (!placed.ok) throw new Error(placed.reason);
    expect(placed.home.items.find((item) => item.id === mug.id)?.origin).toEqual(origin);
    const stored = pack(placed.home, mug.id);
    if (!stored.ok) throw new Error(stored.reason);
    const moved = readHome(rehouse(stored.home, "container", "home"))!;
    expect(moved.boxes.find((box) => box.id === mug.id)?.origin).toEqual(origin);
  });

  it.each(pilot)("%s has its own weeks for %s and no bypass", (seller, id, price, need) => {
    const vendor = getVendor(seller);
    let last = false,
      weeks = 0;
    for (let day = 1; day <= 140; day += 7) {
      const has = (more = {}) =>
        shopStock({ seed, day, vendor, ...more }).find((i) => i.itemId === id);
      const find = has();
      expect(has({ day: day + 6, regular: true, operatorRank: 10, backRoomOpen: true })).toEqual(
        find,
      );
      expect(
        has({
          held: { itemId: id, kind: need === "home" ? "home" : "gear", name: "Saved", price },
        }),
      ).toMatchObject({ key: "held", price });
      if (find) {
        expect(last).toBe(false);
        expect(find).toMatchObject({ price, available: true, left: 1, key: "special" });
        expect(answersInterest(id, [need])).toBe(true);
        expect(answersInterest(id, [])).toBe(false);
        expect(has({ bought: { [stockItemKey(find)]: 1 } })).toBeUndefined();
        if (need === "home") expect(has({ had: [id] })).toBeUndefined();
        weeks++;
      }
      last = !!find;
    }
    expect(weeks).toBeGreaterThan(1);
  });
  it("adds Steve's cheap sign until it is in a box without taking a rotating slot", () => {
    const vendor = getVendor("home@h3");
    const had = piecesFrom(delivered(moveIn(), "cab_light"), "h3").map((g) => g.id);
    for (let day = 1; day <= 56; day += 7) {
      const stock = shopStock({ vendor, day, seed });
      expect(stock.filter((i) => i.layer === "piece")).toHaveLength(4);
      expect(stock.find((i) => i.itemId === "cab_light")).toMatchObject({
        key: "fixture",
        price: 20,
      });
      expect(shopStock({ vendor, day, seed, had }).some((i) => i.itemId === "cab_light")).toBe(
        false,
      );
      expect(stock.some((i) => i.itemId === "last_stop_table")).toBe(false);
    }
  });
});

describe("trying the pieces at home", () => {
  it.each(["cab_light", "dock", "borrowed_sun", "last_stop_table"])(
    "tries %s at real size without changing the room",
    (id) => {
      const room = earn(moveIn(), 1000);
      const before = structuredClone(room);
      const trial = tryAtHome(room, id);
      expect(trial?.home.items.at(-1)).toMatchObject({ id: room.next, good: id });
      expect(trial?.home.eurobucks).toBe(room.eurobucks);
      expect(room).toEqual(before);
      expect(buy(room, firstFit(room, id)!)).toMatchObject({ ok: false });
    },
  );
  it("honours the switch when the sitter leaves and gives a cat a warm nap spot", () => {
    const sofa = tryAtHome({ ...moveIn(), items: [] }, "sofa")!;
    const trial = tryAtHome(sofa.home, "cab_light")!;
    expect(cabOccupied(trial.home, (n) => n === sofa.id)).toBe(true);
    expect(cabOccupied(trial.home, () => false)).toBe(false);
    expect(hiredCab(trial.home).items.at(-1)?.glow).toBe(1);
    expect(trial.home.items.at(-1)?.glow).toBe(0);
    expect(flip(trial.home, trial.home.items.at(-1)!.id).items.at(-1)?.glow).toBe(1);
    expect(goodOf("borrowed_sun")?.pet?.naps).toHaveLength(1);
  });
});

describe("Steve's bench", () => {
  const vendor = getVendor("home@h3");
  const a = { id: "last_stop_0", encounterId: "first", damage: 7, day: 8, place: "Medway" };
  const b = { ...a, id: "last_stop_1", damage: 0 };
  const c = { ...a, encounterId: "second" };
  it("uses exactly one panel at the quoted price, even on a second visit in one week", () => {
    const events = [{ type: RECOVERED_EVENT, data: { panels: [a, b, c, null] } }];
    const shelf = {
      vendor,
      day: 12,
      seed,
      operatorRank: 10,
      had: ["last_stop_table"],
      bought: { "home:last_stop_table": 1 },
    };
    const table = shopStock({ ...shelf, panel: a }).find((i) => i.panel)!;
    const quote = shopQuote(vendor, priceStock(table, 99, 25), {
      day: 12,
      cash: 99,
      charged: true,
      inventory: [],
    });
    expect(quote).toMatchObject({
      cost: 50,
      panel: a,
      saved: 0,
      quantity: 1,
      stockKey: "conversion",
    });
    const receipts = [
      ...events,
      { type: "purchase", data: { itemId: quote.itemId, panel: quote.panel } },
    ];
    expect(waitingAtSteve(receipts)).toEqual([b, c]);
    expect(shopStock({ ...shelf, panel: b }).find((i) => i.panel)?.panel).toEqual(b);
    expect(shopStock(shelf).some((i) => i.itemId === "last_stop_table")).toBe(false);
  });
  it.each([a, b])("keeps damage $damage on the box and on the table through a move", (panel) => {
    const id = "last_stop_table";
    const preview = tryAtHome(moveIn(), id, panel)!;
    const table = preview.home.items.at(-1)!;
    expect(table.mark).toMatchObject({ panel, kind: panel.damage });
    expect(table.mark?.says).toContain("Day 8 at Medway");
    expect(table.mark?.says).toContain(panel.damage ? "scars" : "without a scratch");
    const room = delivered(moveIn(), id, panel);
    const actual = unpack(room, room.next - 1, firstFit(room, id)!);
    if (!actual.ok) throw Error(actual.reason);
    const boxed = pack(actual.home, room.next - 1);
    if (!boxed.ok) throw Error(boxed.reason);
    const moved = readHome(JSON.parse(JSON.stringify(rehouse(boxed.home, "cube", "next"))))!;
    expect(moved.boxes.find((i) => i.good === id)?.mark).toEqual(table.mark);
    expect(
      readHome(rehouse(actual.home, "cube", "next"))?.boxes.find((i) => i.good === id)?.mark,
    ).toEqual(table.mark);
  });
});
