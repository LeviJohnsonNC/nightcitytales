import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ARMOR,
  WEAPONS,
  gadgetId,
  getVendor,
  placeVendorId,
  readGadget,
  shopStock,
} from "@/engine";
import { GOODS } from "@/engine/homeRoom";
import { stockedShelf } from "@/features/campaign/shopping";
import { ITEM_ART_SLUGS, itemArtSlug, itemArtUrl, itemPictures } from "../itemArt";
import {
  claimNumber,
  featured,
  shelfMatches,
  counterSections,
  findCard,
  pieceCard,
  restockLine,
  stockMark,
} from "../shopViewModel";

const TOGGLE = getVendor(placeVendorId("gun_shop", "d3"));

describe("laying out the counter", () => {
  const shelf = stockedShelf(
    shopStock({ vendor: TOGGLE, seed: "camp", day: 1, backRoomOpen: true }),
    1000,
  );
  const sections = counterSections(shelf, TOGGLE.deals);

  it("puts every item in exactly one place", () => {
    const placed = [
      ...sections.counter,
      ...sections.line,
      ...sections.backRoom,
      ...sections.shelves.flatMap((s) => s.items),
    ];
    expect(placed).toHaveLength(shelf.length);
    expect(new Set(placed.map((i) => `${i.kind}:${i.itemId}`)).size).toBe(shelf.length);
  });

  it("keeps the line and the back room off the shelves", () => {
    expect(sections.line.map((i) => i.itemId).sort()).toEqual([...TOGGLE.signature].sort());
    expect(sections.backRoom.map((i) => i.itemId).sort()).toEqual([...TOGGLE.backRoom].sort());
  });

  it("leads each shelf with what came in, and ends it with what is out", () => {
    for (const { items } of sections.shelves) {
      const firstOut = items.findIndex((i) => !i.available);
      if (firstOut >= 0) expect(items.slice(firstOut).every((i) => !i.available)).toBe(true);
      const firstStaple = items.findIndex((i) => i.layer === "staple");
      if (firstStaple >= 0) {
        expect(items.slice(0, firstStaple).every((i) => i.layer === "unusual")).toBe(true);
      }
    }
  });

  it("puts the held thing first on the counter, then what was set aside", () => {
    const find = (id: string, extra = {}) => ({
      ...shelf[0]!,
      kind: "gear" as const,
      itemId: id,
      layer: "find" as const,
      key: "find" as const,
      price: 10,
      ...extra,
    });
    const a = find(gadgetId("hush_wrap", "quiet", "none", 0));
    const b = find(gadgetId("sound_puck", "remote", "none", 0), { forYou: true });
    const held = { ...shelf[0]!, key: "held" as const, price: 1 };
    const { counter } = counterSections([a, b, held], TOGGLE.deals);
    expect(counter.map((i) => i.key === "held" || i.forYou === true)).toEqual([true, true, false]);
    expect(counter[0]!.key).toBe("held");
  });
});

describe("what a row says", () => {
  it("says nothing about staple stock and something about everything else", () => {
    const shelf = stockedShelf(shopStock({ vendor: TOGGLE, seed: "camp", day: 1 }), 1000);
    for (const item of shelf) {
      if (item.key === "ordinary") expect(stockMark(item)).toBeNull();
      else expect(stockMark(item)?.text).toBeTruthy();
    }
  });

  it("calls a hot find hot", () => {
    const id = `${gadgetId("lock_gun", "quiet", "none", 0)}.h-d3-arasaka`;
    const item = {
      ...stockedShelf(shopStock({ vendor: TOGGLE, seed: "c", day: 1 }), 0)[0]!,
      kind: "gear" as const,
      itemId: id,
      layer: "find" as const,
      key: "find" as const,
    };
    expect(stockMark(item)?.tone).toBe("hot");
    expect(findCard(id)?.hot).toBe(true);
    expect(findCard(id)?.contract).toBe(readGadget(id)!.contract);
    expect(findCard("rope_60m_yd")).toBeNull();
  });

  it("counts down to a restock", () => {
    expect(restockLine(1)).toBe("restocks tomorrow");
    expect(restockLine(4)).toBe("restocks in 4 days");
    expect(restockLine(null)).toBeNull();
  });
});

describe("item pictures", () => {
  it("has a slug for every weapon and armor, and only slugs it can name", () => {
    for (const w of WEAPONS) expect(ITEM_ART_SLUGS).toContain(itemArtSlug("weapon", w.id));
    for (const a of ARMOR) expect(ITEM_ART_SLUGS).toContain(itemArtSlug("armor", a.id));
    expect(itemArtSlug("ammunition", "basic_ammo")).toBe("ammo");
    expect(itemArtSlug("gear", "rope_60m_yd")).toBe("gear");
    expect(itemArtSlug("gear", gadgetId("crawler", "remote", "none", 0))).toBe("find-crawler");
  });

  it("asks for no picture until its file has landed", () => {
    expect(itemArtUrl("weapon", "heavy_pistol", true, [])).toBeNull();
    expect(itemArtUrl("weapon", "heavy_pistol", true, ["pistol"])).toBe(
      "/images/items/pistol-640.webp",
    );
    expect(itemArtUrl("weapon", "heavy_pistol", false, ["pistol"])).toBe(
      "/images/items/pistol.webp",
    );
  });
});

describe("the item pictures that have landed", () => {
  it("are all slugs the shop can ask for, each with both cuts on disk", async () => {
    const { existsSync } = await import("node:fs");
    const { ITEM_ART_READY } = await import("../itemArt");
    for (const slug of ITEM_ART_READY) {
      expect(ITEM_ART_SLUGS).toContain(slug);
      expect(existsSync(`public/images/items/${slug}.webp`), slug).toBe(true);
      expect(existsSync(`public/images/items/${slug}-640.webp`), slug).toBe(true);
    }
  });
});

describe("itemPictures", () => {
  it("shows a catalog item's own picture, the one its detail shows, before its category", () => {
    const [own, category] = itemPictures("weapon", "heavy_pistol");
    expect(own!.url).toBe("/images/weapons/heavy_pistol-512.webp");
    expect(category!.url).toBe("/images/items/pistol-640.webp");
    expect(itemPictures("weapon", "heavy_pistol", false)[0]!.url).toBe(
      "/images/weapons/heavy_pistol.webp",
    );
  });

  it("has a picture of its own for every catalog line a shop can sell", () => {
    for (const w of WEAPONS)
      expect(itemPictures("weapon", w.id)[0]!.url).toContain("/images/weapons/");
    for (const a of ARMOR) expect(itemPictures("armor", a.id)[0]!.url).toContain("/images/armor/");
    expect(itemPictures("ammunition", "basic_ammo")[0]!.url).toContain("/images/ammunition/");
    expect(itemPictures("gear", "agent")[0]!.url).toContain("/images/gear/");
  });

  it("shows a find as its base object, never as a catalog line", () => {
    const pictures = itemPictures("gear", gadgetId("crawler", "remote", "none", 0));
    expect(pictures.map((p) => p.url)).toEqual(["/images/items/find-crawler-640.webp"]);
  });
});

describe("furniture", () => {
  const pieces = GOODS.filter((g) => g.shop);

  it("has a picture of every piece the city sells", () => {
    for (const { id } of pieces)
      expect(existsSync(`public${itemPictures("home", id)[0]!.url}`), id).toBe(true);
  });

  it("says how big it is and what can be done with it", () => {
    for (const { id, line } of pieces) expect(pieceCard(id)).toMatchObject({ line });
    expect(pieceCard("piano")).toMatchObject({ does: "Play" });
    expect(pieceCard("stag")!.size).toMatch(/on a wall$/);
  });

  it("stands on the counter, dearest first", () => {
    const vendor = getVendor("home@s1");
    const shelf = stockedShelf(shopStock({ vendor, seed: "camp", day: 1 }), 1000);
    const { counter, shelves, line } = counterSections(shelf, vendor.deals);
    expect(counter).toHaveLength(shelf.length);
    expect([shelves, line]).toEqual([[], []]);
    expect(stockMark(counter[0]!)?.text).toBe("only one");
  });
});

describe("one counter from the window to search", () => {
  const stock = (vendor: string) =>
    stockedShelf(shopStock({ vendor: getVendor(vendor), seed: "shopping-review-7", day: 9 }), 500);
  const swap = stock("street@k3");
  it("finds real answers at the requested price and never promises missing stock", () => {
    const query = "Fifty eddies. What if a gunner pins my friend?";
    expect(shelfMatches(swap, query).map((i) => i.itemId)).toEqual(["rabbit", "smoke_ammo"]);
    expect(
      shelfMatches(
        swap.filter((i) => i.itemId !== "rabbit"),
        query,
      ).map((i) => i.itemId),
    ).toEqual(["smoke_ammo"]);
    expect(shelfMatches(swap, "Help a pinned friend 40eb")).toEqual([]);
    expect(shelfMatches(swap, "I'm pinned 100eb").map((i) => i.itemId)).toContain("grapple_gun");
  });

  it("opens the same shelf row from search, including requested furniture, holds and the ordinary line", () => {
    const steve = stock("home@h3");
    const sun = featured(steve)!;
    expect(sun.itemId).toBe("borrowed_sun");
    expect(shelfMatches(steve, "borrowed sun")[0]).toBe(sun);
    const sign = { ...steve.find((i) => i.itemId === "cab_light")!, forYou: true };
    expect(featured([sign, sun])).toBe(sign);
    const guns = stock("gun_shop@d3");
    const rifle = guns.find((i) => i.itemId === "assault_rifle")!;
    expect(shelfMatches(guns, "assault rifle")[0]).toBe(rifle);
    const pickup = {
      ...rifle,
      key: "held" as const,
      pickup: {
        name: rifle.name,
        vendorLabel: TOGGLE.label,
        vendorId: "gun_shop@d3",
        kind: "weapon",
        itemId: rifle.itemId,
        price: 500,
        deposit: 100,
        until: 4,
        day: 1,
      },
    };
    expect(claimNumber(pickup.pickup)).toBe("001");
    expect(claimNumber({ ...pickup.pickup, receiptId: "4ad7f8-04acc1" })).toBe("041");
    expect(featured([sign, pickup, sun])).toBe(pickup);
    expect(featured([sign, pickup, sun], sun.itemId)).toBe(sun);
    expect(featured([sign, pickup, { ...sun, available: false }], sun.itemId)).toBe(pickup);
    expect(shelfMatches([pickup], "rifle")[0]).toBe(pickup);
    expect(featured([{ ...pickup, available: false }, sun])).toBe(sun);
  });
});
