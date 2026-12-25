import { describe, expect, it } from "vitest";
import { AMMUNITION } from "../catalog";
import {
  AMMO_TYPES,
  ammoCount,
  ammoFormFor,
  ammoFormOf,
  ammoForms,
  ammoNeedsTypeChoice,
  ammoTypeOptions,
  ammoNote,
  ammoUnitFor,
  ammoVariantLabel,
  boughtAs,
  boxedAs,
  boxesOf,
  roundsInBoxes,
} from "../ammoTypes";

describe("ammunition delivery types", () => {
  it("resolves every catalog row without guessing", () => {
    for (const ammo of AMMUNITION) {
      const options = ammoTypeOptions(ammo);
      expect(options.length).toBeGreaterThan(0);
      options.forEach((o) => expect(AMMO_TYPES).toContain(o));
    }
  });

  it("expands 'All except Shotgun Shells'", () => {
    const options = ammoTypeOptions("ap_ammo");
    expect(options).not.toContain("Shotgun Shell");
    expect(options).toContain("Grenade");
    expect(options).toContain("Rocket");
    expect(options).toContain("Bullet (Pistol)");
  });

  it("keeps single-type ammo a non-choice", () => {
    expect(ammoTypeOptions("smoke_ammo")).toEqual(["Grenade"]);
    expect(ammoNeedsTypeChoice("smoke_ammo")).toBe(false);
    expect(ammoNeedsTypeChoice("ap_ammo")).toBe(true);
  });

  it("prices grenades and rockets each, everything else per 10", () => {
    expect(ammoUnitFor("Grenade")).toBe("each");
    expect(ammoUnitFor("Rocket")).toBe("each");
    expect(ammoUnitFor("Bullet (Rifle)")).toBe("per 10 units");
    expect(ammoVariantLabel("ap_ammo", "Grenade")).toMatch(/each/);
  });

  it("basic ammunition never lists grenades or rockets", () => {
    const options = ammoTypeOptions("basic_ammo");
    expect(options).not.toContain("Grenade");
    expect(options).not.toContain("Rocket");
  });
});

describe("what a carried row of ammunition is", () => {
  const row = (item_id: string, notes: string | null = null) => ({ item_id, notes });

  it("knows a grenade from a bullet, by what was written on it or by there being no other kind", () => {
    expect(ammoFormOf(row("basic_ammo"))).toBe("rounds");
    expect(ammoFormOf(row("ap_ammo"))).toBe("rounds");
    expect(ammoFormOf(row("ap_ammo", ammoVariantLabel("ap_ammo", "Grenade")))).toBe("grenade");
    expect(ammoFormOf(row("ap_ammo", ammoVariantLabel("ap_ammo", "Rocket")))).toBe("rocket");
    // What a Rockerboy, a Medtech and a Tech start with.
    for (const id of ["flashbang_ammo", "teargas_ammo", "smoke_ammo", "emp_ammo"])
      expect(ammoFormOf(row(id, "Role package"))).toBe("grenade");
    // Nothing from before the catalog is thrown away.
    expect(ammoFormOf(row("something_old"))).toBe("rounds");
  });

  it("writes on a bought one what is read back", () => {
    for (const { id } of AMMUNITION)
      for (const form of ammoForms(id))
        if (form !== "rounds" || ammoForms(id)[0] === "rounds")
          expect(ammoFormOf(row(id, ammoNote(id, form)))).toBe(form);
  });

  it("gives ten rounds or one grenade for the printed price", () => {
    expect(boughtAs("ammunition", "basic_ammo", 2)).toMatchObject({ quantity: 20 });
    expect(boughtAs("ammunition", "ap_ammo", 2, "grenade")).toMatchObject({ quantity: 2 });
    // Asked for a form it does not come in, it is sold the way it does.
    expect(boughtAs("ammunition", "basic_ammo", 1, "grenade")).toMatchObject({ form: "rounds" });
    expect(boughtAs("weapon", "heavy_pistol", 1)).toEqual({ quantity: 1 });
  });

  it("saves a line from creation as what is in the boxes, and reads the line back", () => {
    const lines = AMMUNITION.flatMap((a) =>
      ammoTypeOptions(a).map((type) => ({
        itemId: a.id,
        qty: 3,
        variant: ammoVariantLabel(a.id, type),
      })),
    );
    for (const line of lines) {
      const saved = { item_id: line.itemId, ...boxedAs(line) };
      expect(boxesOf(saved)).toEqual({ qty: line.qty, variant: line.variant });
      expect(roundsInBoxes(saved)).toBeNull();
    }
    // From before the boxes were opened.
    const old = { item_id: "basic_ammo", quantity: 2, notes: lines[0]!.variant };
    expect(boxesOf(old)).toMatchObject({ qty: 2 });
    expect(roundsInBoxes(old)).toBe(20);
  });

  it("calls them what they are", () => {
    expect(ammoCount("basic_ammo", "rounds", 20)).toBe("20 rounds of Basic Ammunition");
    expect(ammoCount("smoke_ammo", "grenade", 2)).toBe("2 Smoke Grenades");
    expect(ammoCount("ap_ammo", "rocket", 1)).toBe("1 Armor-Piercing Rocket");
  });

  it("knows what a weapon is loaded with", () => {
    expect(ammoFormFor("cowboy_u56")).toBe("grenade");
    expect(ammoFormFor("rocket_launcher")).toBe("rocket");
    expect(ammoFormFor("heavy_pistol")).toBe("rounds");
  });
});
