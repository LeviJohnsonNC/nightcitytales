/** Where an outfit belongs, held to the map: no kind of place that is not on it. */
import { describe, expect, it } from "vitest";
import data from "@/data/rules/outfits.json";
import {
  DISTRICTS,
  dressedAt,
  dressedFor,
  getSkill,
  OUTFITS,
  PLACE_TAGS,
  resolvePosition,
  isCombatZone,
  tagsOf,
} from "@/engine";

const KEYS = DISTRICTS.flatMap((d) => d.locations.map((l) => l.key));
describe("dressed for the room", () => {
  it("means only kinds of place the map has, two or three to an outfit", () => {
    const tags = new Set<string>([...PLACE_TAGS, "combat_zone"]);
    for (const { id, fits, out } of data.outfits) {
      expect(Object.keys(fits).length, id).toBeGreaterThanOrEqual(2);
      expect(Object.keys(fits).length, id).toBeLessThanOrEqual(3);
      for (const kind of [...Object.values(fits), ...Object.values(out)].flat())
        expect(tags.has(kind), kind).toBe(true);
    }
    for (const skill of data.room.skills) expect(getSkill(skill).id).toBe(skill);
  });

  it.each(OUTFITS.map((o) => [o.name, o] as const))(
    "%s belongs somewhere, stands out somewhere, and is nowhere near right everywhere",
    (_name, { id, fits, out }) => {
      const at = KEYS.map((key) => dressedAt(id, key));
      const right = at.filter((a) => a === "fits").length;
      expect(right).toBeGreaterThanOrEqual(8);
      expect(right).toBeLessThan(KEYS.length / 2);
      expect(at.filter((a) => a === "out").length).toBeGreaterThanOrEqual(2);
      expect(`${fits}${out}`).not.toMatch(/_|undefined/);
    },
  );

  it("is worth one, to somebody talking, where they belong and nowhere else", () => {
    const camp = KEYS.find((key) => tagsOf(key).includes("nomad"))!;
    const tower = KEYS.find((k) => tagsOf(k).join() === "corp_hq")!;
    const one = [{ label: "Dressed for the room", value: 1 }];
    expect(dressedFor("nomad_leathers", camp, "persuasion")).toEqual(one);
    expect(dressedFor("nomad_leathers", camp, "stealth")).toEqual([]);
    expect(dressedFor("nomad_leathers", camp, "interrogation")).toEqual([]);
    expect(dressedFor("nomad_leathers", tower, "persuasion")).toEqual([]);
    expect(dressedFor("businesswear", tower, "persuasion")).toEqual(one);
    expect(dressedFor(null, camp, "persuasion")).toEqual([]);
    expect(dressedAt("nomad_leathers", "nowhere at all")).toBeNull();
  });

  it("knows a Combat Zone, on the street as well as indoors", () => {
    const zone = KEYS.map((k) => resolvePosition(k)!.districtKey).find(isCombatZone)!;
    expect(dressedAt("bag_lady_chic", zone)).toBe("fits");
    expect(dressedAt("leisurewear", zone)).toBe("out");
  });
});
