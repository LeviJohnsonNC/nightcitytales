import { describe, expect, it } from "vitest";
import {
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
