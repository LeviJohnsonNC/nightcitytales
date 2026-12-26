import { describe, it, expect } from "vitest";
import { moveIn, planOf } from "@/engine/homeRoom";
import { traffic, crossingAt } from "../stage/passing";
import { daylightAt } from "../stage/windowLight";
import { skyOf } from "../stage/lamps";
describe("a car passing the windows", () => {
  it("crosses in both directions on a shared clock at any frame rate", () => {
    for (const w of [4, 9, 16]) {
      const mid = traffic(4.3, w, false);
      expect(mid.x).toBeCloseTo(w * 0.5);
      expect(traffic(3, w, false).x).toBeLessThan(mid.x);
      expect(traffic(18, w, false).x).toBeGreaterThan(mid.x);
      expect(traffic(34.3, w, false).flight[0]).toBeCloseTo(mid.flight[0]);
    }
  });
  it("leaves neither a moving light nor a suspended vehicle in reduced motion", () => {
    expect(traffic(4, 9, true)).toEqual(traffic(15, 9, true));
    expect(traffic(4, 9, true).flight[3]).toBe(0);
    expect(crossingAt(moveIn(), [4, 3, 1.6], traffic(4, 9, true).x, false)).toBe(0);
  });
  it("lines up the crossing on the figure and the floor through the same opening", () => {
    const home = moveIn("container");
    for (const day of [false, true]) {
      const { way } = skyOf(day).window;
      const point = (t: number) =>
        [5.5 - t * way[0], planOf(home.plan).depth - t * way[1], 1.68 - t * way[2]] as const;
      for (const t of [0.4, 1, 1.5]) {
        const p = point(t);
        expect(daylightAt(home, [], p, day)).toBeGreaterThan(0.3);
        expect(crossingAt(home, p, 5.5, day)).toBeCloseTo(1);
        expect(crossingAt(home, p, 8, day)).toBe(0);
      }
    }
  });
});
