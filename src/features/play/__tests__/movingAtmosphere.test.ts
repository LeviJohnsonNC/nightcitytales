import { describe, expect, it } from "vitest";
import { composeScene, seededRng, type Arena, type Rect } from "@/engine";
import { startSkirmish } from "@/engine/skirmish";
import { rainWetness, rainField, standingWater } from "../courtyard/afterRain";
import { lookFor, PLACE_LOOKS } from "../courtyard/placeLook";
import { placeScene } from "@/engine/placeLayout";
import { dropsFor, projectionAt, raining, vapourFor } from "../courtyard/atmosphere";

describe("a moving battlefield", () => {
  const yard = startSkirmish("yard", seededRng(5), "solo").arena;
  const club = startSkirmish("club", seededRng(5), "solo").arena;

  it("keeps the skull at both versions of Totentanz and uses each other club's own film", () => {
    const at = (locationKey: string) => {
      const arena = placeScene(locationKey).layout.arena;
      return projectionAt(
        arena,
        lookFor(arena, { source: { manifest: { scene: { locationKey } } } }),
      );
    };
    expect(at("d4")).toEqual(projectionAt(club));
    expect(at("d4")?.skull).toBe(true);
    expect(at("g6")).toMatchObject({
      skull: false,
      print: parseInt(PLACE_LOOKS["g6"]!.stage![0].slice(1), 16),
    });
    expect(at("a1")).toBeNull();
  });
  it("places repeatable rain rings on open, wet patches at Heywood", () => {
    const drops = dropsFor(yard);
    expect(drops).toHaveLength(48);
    expect(dropsFor(yard)).toEqual(drops);
    const roofs = [...yard.environment!.structures, ...yard.cover!];
    for (const { x, y } of drops) {
      expect(rainWetness(x, y)).toBeGreaterThanOrEqual(0.28);
      expect(
        roofs.some(
          ({ rect: r }: { rect: Rect }) =>
            x >= r.x && y >= r.y && x <= r.x + r.width && y <= r.y + r.height,
        ),
      ).toBe(false);
    }
    const { width, height } = yard.extent;
    const scuppers = vapourFor(yard);
    expect(scuppers).toHaveLength(3);
    expect(scuppers.every((p) => p.x > width || p.y > height || p.y < 0 || p.x < 0)).toBe(true);
  });
  it("uses the quay film on the dock, drains in an alley and no water at the club", () => {
    const water = standingWater(yard)!;
    const alley = composeScene("alley", 3).layout.arena;
    const gutter = rainField(alley.environment!);
    const lane = standingWater(alley)!;
    expect(standingWater(club)).toBeNull();
    // The first run from the dock start can splash across the apron.
    expect(water(1, 16.6)).toBeGreaterThan(0.54);
    for (let y = 0; y < 20; y++) {
      expect(water(1, y)).toBe(rainWetness(1, y));
      expect(lane(1, y)).toBe(gutter(1, y));
    }
  });
  it("keeps standing water on a saved street separate from falling rain", () => {
    const outside = (weather: "rain" | "wet" | "dry"): Arena => ({
      ...yard,
      key: "street",
      environment: { ...yard.environment!, outdoors: { ...yard.environment!.outdoors!, weather } },
    });
    expect(raining(outside("wet"))).toBe(false);
    expect(dropsFor(outside("wet"))).toHaveLength(0);
    expect(dropsFor(outside("dry"))).toHaveLength(0);
    expect(dropsFor(outside("rain"))).toHaveLength(48);
  });
  it("keeps street weather and vents out of the club and air-tight rooms", () => {
    for (const room of [
      club,
      composeScene("nightclub", 2).layout.arena,
      startSkirmish("tower", seededRng(5), "solo").arena,
    ]) {
      expect(raining(room)).toBe(false);
      expect(dropsFor(room)).toEqual([]);
      expect(vapourFor(room)).toEqual([]);
    }
  });
});
