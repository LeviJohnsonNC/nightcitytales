import { describe, expect, it } from "vitest";
import data from "@/data/atlas/evenings.json";
import { eveningVenue, readEveningVenue } from "../eveningVenue";
import { DISTRICTS, getPlace } from "../geography";
import { hasEveningVenue } from "../hasEveningVenue";
import { PLACE_ACTION_TEMPLATES } from "../placeActions";
import { tagsOf } from "../places";

const locations = data.venues.map((v) => v.location);
const xanadu = () => structuredClone(data.venues.find((v) => v.location === "t10")!);

describe("evenings at atlas places", () => {
  it("offers exactly the authored places in both the browser and the engine", () => {
    expect(data.houseRule).toBe(true);
    expect([...locations].sort()).toEqual(["g6", "t10", "t9"]);
    const places = DISTRICTS.flatMap((d) => d.locations.map((p) => p.key));
    for (const location of [...places, "unknown", "constructor", "", " t10", "T10"]) {
      expect(hasEveningVenue(location), location).toBe(locations.includes(location));
      expect(eveningVenue(location) !== null, location).toBe(locations.includes(location));
    }
  });

  it("keeps the older bouncer at the bar, a Muse at the rail and one in the booth", () => {
    const v = eveningVenue("t10")!;
    expect(v.start).toBe("bar");
    expect(v.people).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ area: "bar", role: "older bouncer" }),
        expect.objectContaining({ area: "bar", role: "bartender" }),
        expect.objectContaining({ area: "rail", role: expect.stringContaining("Muses") }),
        expect.objectContaining({ area: "booth", role: expect.stringContaining("Muses") }),
      ]),
    );
    expect(eveningVenue("t9")!.opening).toContain("Burning Bright Bodega");
  });

  it.each(locations)("%s has a counter, somewhere to look and someone to talk to alone", (key) => {
    const v = eveningVenue(key)!;
    expect(v.name).toBe(getPlace(key)!.name);
    expect(v.opening).toMatch(/\byou\b/i);
    expect(v.areas.find((r) => r.id === v.start)?.private).toBe(false);
    expect(
      v.areas.some((r) => r.private && v.people.filter((p) => p.area === r.id).length === 1),
    ).toBe(true);
    for (const area of v.areas) {
      expect(area.details.length).toBeGreaterThan(0);
      expect(new Set(area.exits).size).toBe(area.exits.length);
      expect(area.details.every((d) => d.trim() && !v.opening.includes(d))).toBe(true);
    }
    for (const p of v.people) {
      expect([p.appearance, p.voice, p.motive, ...p.knowledge].every((s) => s.trim())).toBe(true);
      expect(p.knowledge.length).toBeGreaterThan(0);
      expect(v.menu.some((i) => p.likes.includes(i.id))).toBe(true);
      expect(v.menu.some((i) => p.dislikes.includes(i.id))).toBe(true);
      for (const item of v.menu) {
        expect(p.likes.includes(item.id), p.name).not.toBe(p.dislikes.includes(item.id));
      }
    }
  });

  it.each(locations)(
    "%s borrows just the price for counter service, without adding a bar tag",
    (key) => {
      const v = eveningVenue(key)!;
      expect(tagsOf(key)).not.toContain("bar");
      const drink = key === "t9" ? "coffee" : "beer";
      expect(v.menu.map((i) => i.id).sort()).toEqual([drink, "food", "soda"].sort());
      expect(v.menu.find((i) => i.id === drink)!.name.toLowerCase()).toContain(drink);
      expect(v.menu.find((i) => i.id === "soda")!.description).toContain("Alcohol-free");
      for (const item of v.menu) {
        const source = item.id === "food" ? "eat_cheap" : "drink";
        expect(item.price).toBe(PLACE_ACTION_TEMPLATES.find((a) => a.key === source)!.cost);
        expect(v.people.find((p) => p.id === item.server)?.area).toBe(v.start);
        expect(item).not.toHaveProperty("minutes");
        expect(item).not.toHaveProperty("priceFrom");
      }
    },
  );
});

describe("malformed evening profiles", () => {
  it("refuses invented geography, ambiguous ids and misplaced people", () => {
    const v = xanadu();
    expect(() => readEveningVenue({ ...v, location: "unknown" })).toThrow(/location/);
    expect(() => readEveningVenue({ ...v, people: [...v.people, v.people[0]!] })).toThrow(
      /duplicate/,
    );
    v.people[0]!.area = "missing";
    expect(() => readEveningVenue(v)).toThrow(/no room for/);
  });

  it("rejects missing, one-way and disconnected paths", () => {
    const v = xanadu();
    expect(() => readEveningVenue({ ...v, start: "rooftop" })).toThrow(/no room/);
    v.areas.find((a) => a.id === "rail")!.exits = ["booth"];
    expect(() => readEveningVenue(v)).toThrow(/invalid exit/);
    v.areas.forEach((a) => {
      a.exits = [];
    });
    expect(() => readEveningVenue(v)).toThrow(/unreachable/);
  });

  it("rejects an absent server and unrelated prices", () => {
    const v = xanadu();
    const item = v.menu[0]!;
    item.server = "missing";
    expect(() => readEveningVenue(v)).toThrow(/no server/);
    item.server = "winnie";
    expect(() => readEveningVenue(v)).toThrow(/no server/);
    item.server = "olin";
    item.priceFrom = "stay_for_music";
    expect(() => readEveningVenue(v)).toThrow(/price source/);
  });
});
