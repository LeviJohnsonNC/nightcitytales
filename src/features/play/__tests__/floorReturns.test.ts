import { describe, it, expect } from "vitest";
import { composeScene, type OutdoorLook } from "@/engine";
import { floorReturn, mirrorLine, polished } from "../courtyard/floorReturns";
import { quayLights } from "../courtyard/heywood";
import { rainWetness } from "../courtyard/afterRain";
import { PLACE_LOOKS } from "../courtyard/placeLook";

describe("reflections under cover", () => {
  it("uses the first painted foot in each column and ignores a floating sign", () => {
    const w = 20,
      h = 22;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const dot = (x: number, y: number, a = 255) => (rgba[(y * w + x) * 4 + 3] = a);
    dot(4, 16);
    dot(5, 14);
    dot(8, 8);
    dot(9, 21);
    dot(10, 20);
    dot(11, 20, 10);
    dot(12, 19);
    dot(13, 19);
    dot(19, 17);
    const row = mirrorLine(rgba, w, h, 0.7, 0.5, 1);
    expect(Array.from(row).filter((y) => y >= 0)).toEqual([16, 21, 20, 19, 19]);
    expect(row[5]).toBe(-1);
    expect(row[8]).toBe(-1);
    expect(row[11]).toBe(-1);
    expect(row[19]).toBe(-1);
  });
  it("takes the shine from each room and ends at the lounge rug", () => {
    const arena = composeScene("nightclub", 4).layout.arena;
    const sample = floorReturn(arena, PLACE_LOOKS["d4"])!;
    const middle = (kind: string) => {
      const r = arena.environment!.zones.find((z) => z.kind === kind)!.rect;
      return sample(r.x + r.width / 2, r.y + r.height / 2);
    };
    expect(middle("dance")).toBeGreaterThan(0);
    expect(middle("seating")).toBe(0);
    expect(sample(-0.2, 0)).toBe(0);
    expect(polished.plate).toBeLessThan(polished.marble);
    expect(polished.carpet).toBe(0);
    expect(polished.tatami).toBe(0);
  });
  it("keeps marker hardware beyond the playable quay", () => {
    const extent = { width: 32, height: 24 };
    const lights = quayLights(extent);
    expect(lights.length).toBeGreaterThan(5);
    for (const p of lights) expect(p.y < 0 || p.x > extent.width).toBe(true);
    expect(lights.some((p) => p.red) && lights.some((p) => !p.red)).toBe(true);
  });
  it("follows the rain field and cuts off at the edge of the dock", () => {
    const arena = composeScene("intersection", 4).layout.arena;
    const outdoors: OutdoorLook = {
      ground: "containers",
      light: "lamps",
      walls: "metal",
      state: "worn",
      weather: "rain",
      hour: "night",
    };
    const ground = (patch: Partial<OutdoorLook>) =>
      floorReturn({
        ...arena,
        environment: { ...arena.environment!, outdoors: { ...outdoors, ...patch } },
      });
    const sample = ground({})!;
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++) expect(sample(x, y)).toBeCloseTo(0.73 * rainWetness(x, y), 4);
    expect(sample(arena.extent.width, 3)).toBe(0);
    expect(ground({ weather: "dry" })).toBeNull();
    expect(ground({ floor: "grass" })).toBeNull();
    expect(ground({ floor: "dirt" })).toBeNull();
  });
});
