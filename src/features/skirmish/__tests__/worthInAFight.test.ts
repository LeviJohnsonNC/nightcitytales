import { describe, expect, it } from "vitest";
import { catalogItem, CYBERWARE } from "@/engine";
import { SKIRMISH } from "@/engine/skirmish";
import { worthInAFight } from "../worthInAFight";

const { kit } = SKIRMISH;
const KINDS = ["gear", "cyberware", "weapon", "ammunition", "armor"] as const;
const known = (id: string) =>
  KINDS.some((kind) => {
    try {
      return !!catalogItem(kind, id);
    } catch {
      return false;
    }
  });

describe("what something for sale does in a fight", () => {
  const all = [
    ...Object.keys(kit.items),
    ...Object.keys(kit.traits),
    ...Object.keys(kit.blades),
    ...Object.keys(kit.chrome),
    ...Object.keys(kit.grenades),
    ...kit.ward.carried,
    ...kit.ward.fitted,
  ];
  it("says something for everything that does something there", () => {
    for (const id of all) {
      expect(known(id), id).toBe(true);
      expect(worthInAFight(id), id).toMatch(/^[A-Z].+[.]$/);
      expect(worthInAFight(id), id).not.toMatch(/undefined|NaN/);
    }
  });
  it("says nothing about what does nothing there", () => {
    for (const id of ["toString", "basic_ammo", "olfactory_boost", "toxin_binders", "glow_stick"])
      expect(worthInAFight(id), id).toBeNull();
  });
  it("covers a good share of what a ripperdoc has", () => {
    expect(CYBERWARE.filter((c) => worthInAFight(c.id)).length).toBeGreaterThan(30);
  });
});
