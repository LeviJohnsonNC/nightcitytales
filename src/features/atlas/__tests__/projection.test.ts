import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/engine/geography";
import { atAddress } from "../scene/camera";
import { projectionOrbit } from "../scene/projection";

const sites = DISTRICTS.flatMap((d) => [d, ...d.locations]);
describe("apartment projection", () => {
  it.each([
    [315, 320],
    [370, 555],
    [590, 253],
    [1280, 706],
    [2048, 630],
  ])("holds all addresses through a complete %i × %i orbit", (width, height) => {
    const orbit = projectionOrbit({ width, height, flat: false });
    const radius = orbit(0).dist;
    let worst = 0;
    for (let az = 0; az < 360; az += 5) {
      const view = orbit(az);
      expect(view.dist).toBe(radius);
      for (const { key } of sites) {
        const { x, y, depth } = view.project(atAddress(key)!);
        if (depth <= 0) throw new Error(key + " behind the projection");
        worst = Math.max(worst, Math.abs(x / width - 0.5), Math.abs(y / height - 0.5));
      }
    }
    expect(worst).toBeLessThanOrEqual(0.391);
    expect(worst).toBeGreaterThan(0.375);
  });
  it("keeps the paper fallback north up with every address on the print", () => {
    const width = 342,
      height = 420,
      orbit = projectionOrbit({ width, height, flat: true });
    const view = orbit(0);
    for (const { key } of sites) {
      const p = atAddress(key)!;
      const { x, y } = view.project(p);
      expect(orbit(90).project(p)).toEqual(view.project(p));
      expect(x).toBeGreaterThan(0);
      expect(y).toBeGreaterThan(0);
      expect(x).toBeLessThan(width);
      expect(y).toBeLessThan(height);
    }
  });
});
