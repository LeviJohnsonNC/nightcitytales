import { describe, expect, it } from "vitest";
import { getVendor, PLACE_SHOPS, placeVendorId, shelfFor, shopStock, STOCK_PIECES } from "@/engine";
import {
  buy,
  delivered,
  earn,
  goodOf,
  GOODS,
  moveIn,
  piecesAt,
  piecesFrom,
  rehouse,
  spaceFor,
  squareUp,
  tryAtHome,
} from "../homeRoom";

const SHOPS = PLACE_SHOPS.filter((s) => s.vendor === "home").map((s) =>
  getVendor(placeVendorId("home", s.place)),
);
const out = (vendor: (typeof SHOPS)[number], more = {}) =>
  shopStock({ vendor, seed: "camp", day: 1, ...more })
    .filter((i) => i.layer !== "local")
    .map((i) => i.itemId);

describe("the city's furniture shops", () => {
  it("sell between them every piece that cannot be ordered, each in one place", () => {
    const sold = SHOPS.flatMap((v) => shelfFor(v).map((i) => i.itemId));
    expect(new Set(sold).size).toBe(sold.length);
    expect(sold.sort()).toEqual(GOODS.flatMap((g) => (g.shop && !g.offer ? [g.id] : [])).sort());
    for (const v of SHOPS) {
      expect(v.backRoom).toHaveLength(1);
      expect(shelfFor(v).every((i) => goodOf(i.itemId)!.shop === v.place)).toBe(true);
    }
  });

  it.each(SHOPS.map((v) => [v.label, v] as const))(
    "%s puts a few out a week and is round the lot in two",
    (_, v) => {
      const [first, second] = [out(v), out(v, { day: 8 })];
      expect(first).toHaveLength(STOCK_PIECES);
      expect(out(v, { day: 7 })).toEqual(first);
      expect(new Set([...first, ...second, ...v.backRoom])).toEqual(
        new Set(
          piecesAt(v.place!)
            .filter((g) => !g.offer)
            .map((g) => g.id),
        ),
      );
      expect(first).not.toContain(v.backRoom[0]);
      expect(out(v, { backRoomOpen: true })).toContain(v.backRoom[0]);
    },
  );

  it("has the one of each: yours for the rest of the week, and then never out again", () => {
    const v = SHOPS[0]!;
    const id = out(v)[0]!;
    const row = shopStock({
      vendor: v,
      seed: "camp",
      day: 1,
      had: [id],
      bought: { [`home:${id}`]: 1 },
    }).find((i) => i.itemId === id)!;
    expect([row.available, row.key]).toEqual([false, "sold_out"]);
    for (const day of [8, 15, 22, 29]) expect(out(v, { day, had: [id] })).not.toContain(id);
    // What they still want keeps coming, until there is nothing more to want.
    const rest = piecesAt(v.place!).map((g) => g.id);
    expect(out(v, { day: 8, had: rest.slice(0, 3) })).toHaveLength(3);
    expect(out(v, { day: 8, had: rest, backRoomOpen: true })).toEqual([]);
  });
});

describe("getting it home", () => {
  const some = piecesAt("s1")[0]!;
  it("cannot be ordered, only found, and then waits in a box", () => {
    const home = earn(moveIn(), 50_000);
    const wish = squareUp(home, { good: some.id, x: 3, y: 1.3, turn: 0 });
    expect(buy(home, wish)).toMatchObject({ ok: false });
    expect(piecesFrom(home, "s1")).toEqual([]);
    const has = delivered(home, some.id);
    expect(has.boxes.at(-1)).toMatchObject({ good: some.id });
    expect(has.next).toBe(home.next + 1);
    expect(piecesFrom(has, "s1")).toEqual([some]);
    expect(piecesFrom(has, "w5")).toEqual([]);
  });

  it("says whether there is anywhere for it to go", () => {
    const bare = { ...moveIn(), items: [] };
    expect(spaceFor(bare, "piano")).toBe("fits");
    expect(spaceFor(rehouse(bare, "cube", ""), "nothing_anybody_sells")).toBe("too_big");
    // Fill it until nothing more goes in.
    let full = earn(bare, 100_000);
    for (const good of ["sofa", "crate"])
      for (let y = 0.5; y < 9; y += 0.25)
        for (let x = 0.5; x < 14; x += 0.25) {
          const o = buy(full, squareUp(full, { good, x, y, turn: 0 }));
          if (o.ok) full = o.home;
        }
    expect(spaceFor(full, "piano")).toBe("crowded");
    expect(spaceFor(full, "borrowed_sun")).toBe("crowded");
    expect(tryAtHome(full, "borrowed_sun")).toBeNull();
    const boxed = delivered(full, "borrowed_sun");
    expect(boxed.items).toEqual(full.items);
    expect(piecesFrom(boxed, "h3").map((g) => g.id)).toContain("borrowed_sun");
  });
});
