import { describe, expect, it, vi } from "vitest";
import { getVendor, priceStock, shopStock } from "@/engine";
import { ammoFits, lastRefill, roundWeapons } from "../counter";
import { compareLoadout, LANE, MAX_CARRIED_GUNS, sightPicture } from "../lane";
import { CHARACTERS } from "../rules";
import { SHEET } from "./anywhere";

describe("Toggle's lane", () => {
  const [, rifle] = SHEET.guns;
  it("shows the real cover, distance, training and injury effects", () => {
    const at = (metres: number, screen = true, total = 14) =>
      sightPicture(SHEET, { ...rifle!, total }, metres, screen)!;
    expect(at(20)).toMatchObject({ metres: 20, shield: "half", percent: 60 });
    expect(at(20, false).percent).toBeGreaterThan(at(20).percent);
    expect(at(20, true, 7).percent).toBeLessThan(at(20).percent);
    expect(at(12).percent).toBeGreaterThan(at(20).percent);
    expect(sightPicture({ ...SHEET, injury: "eye" }, rifle!, 20, true)!.percent).toBeLessThan(
      at(20).percent,
    );
    expect(sightPicture(SHEET, rifle!, 3, false)).toBeNull();
    expect(compareLoadout(SHEET, "light_melee", 14)).toBeNull();
  });

  it("never changes kit or consumes a campaign roll even for a Fixer", () => {
    const snapshot = structuredClone(SHEET);
    const random = vi.spyOn(Math, "random");
    try {
      for (const role of CHARACTERS) {
        for (const metres of LANE) {
          const odds = () => sightPicture({ ...SHEET, role }, rifle!, metres, true);
          expect(odds()).toEqual(odds());
        }
      }
      expect(random).not.toHaveBeenCalled();
      expect(SHEET).toEqual(snapshot);
    } finally {
      random.mockRestore();
    }
  });

  it("compares the real four-gun cut, including a character with no gun", () => {
    const full = (itemId: string) => ({
      ...SHEET,
      guns: Array.from({ length: MAX_CARRIED_GUNS }, (_, n) => ({
        ...rifle!,
        id: "gun" + n,
        itemId,
      })),
    });
    expect(compareLoadout(full("assault_rifle"), "heavy_pistol", 12)).toMatchObject({
      carries: false,
    });
    expect(compareLoadout(full("heavy_pistol"), "assault_rifle", 14)).toMatchObject({
      carries: true,
      displaced: { id: "gun3" },
    });
    expect(compareLoadout({ ...SHEET, guns: [] }, "heavy_pistol", 10)).toMatchObject({
      carried: [],
      carries: true,
    });
  });
});

describe("repeating an ammunition purchase", () => {
  const shelf = shopStock({ vendor: getVendor("gun_shop@d3"), seed: "camp", day: 2 }).map((i) =>
    priceStock(i, 1000, 0),
  );
  const receipt = (itemId: string, form?: string) => ({
    type: "purchase",
    data: { kind: "ammunition", vendorId: "street@k3", itemId, quantity: 2, form },
  });
  it("names just the compatible guns that made the combat loadout, in slot order", () => {
    expect(roundWeapons(SHEET, "basic_ammo")).toEqual(["assault_rifle", "heavy_pistol"]);
    expect(roundWeapons(SHEET, "smoke_ammo")).toEqual([]);
    const guns = Array.from({ length: MAX_CARRIED_GUNS }, (_, n) => ({
      ...SHEET.guns[1]!,
      id: "rifle_" + n,
    }));
    expect(roundWeapons({ ...SHEET, guns: [SHEET.guns[0]!, ...guns] }, "basic_ammo")).toEqual(
      guns.map((g) => g.itemId),
    );
  });

  it("requires compatible kit, a throwable or the right launcher", () => {
    expect(ammoFits(SHEET, "basic_ammo", "rounds")).toBe(true);
    expect(ammoFits({ ...SHEET, guns: [] }, "basic_ammo", "rounds")).toBe(false);
    expect(ammoFits(SHEET, "ap_ammo", "rocket")).toBe(false);
    expect(ammoFits({ ...SHEET, hasRocketTube: true }, "ap_ammo", "rocket")).toBe(true);
    expect(ammoFits(SHEET, "smoke_ammo", "rounds")).toBe(false);
    expect(ammoFits({ ...SHEET, guns: [] }, "smoke_ammo", "grenade")).toBe(true);
  });
  it("skips ambiguous, unavailable and incompatible rows without silently changing the quantity or form", () => {
    const basic = receipt("basic_ammo");
    const frag = receipt("ap_ammo", "grenade");
    expect(
      lastRefill([basic, receipt("ap_ammo"), receipt("ap_ammo", "rocket")], shelf, SHEET),
    ).toMatchObject({ item: { itemId: "basic_ammo" }, quantity: 2, form: "rounds" });
    expect(lastRefill([basic, frag], shelf, SHEET)).toMatchObject({
      item: { itemId: "ap_ammo" },
      quantity: 2,
      form: "grenade",
    });
    for (const changes of [{ left: 1 }, { available: false }]) {
      expect(
        lastRefill(
          [frag],
          shelf.map((row) => ({ ...row, ...changes })),
          SHEET,
        ),
      ).toBeNull();
    }
    expect(lastRefill([receipt("ap_ammo")], shelf, SHEET)).toBeNull();
  });
});
