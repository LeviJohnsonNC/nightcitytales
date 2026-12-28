import { describe, expect, it } from "vitest";
import { metresBetween, rangeMetres } from "@/engine";

describe("measuring", () => {
  it("measures a straight line", () => {
    expect(metresBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("is zero for the same spot, and symmetric", () => {
    const a = { x: 7, y: 2 };
    const b = { x: 19, y: 40 };
    expect(metresBetween(a, a)).toBe(0);
    expect(metresBetween(a, b)).toBeCloseTo(metresBetween(b, a));
  });

  it("rounds to whole metres for the table, because the table is a step", () => {
    // 6m is band 0 and 6.5m is band 1. Reading DVs off a float would make the
    // band depend on arithmetic nobody can see.
    expect(rangeMetres({ x: 0, y: 0 }, { x: 6.4, y: 0 })).toBe(6);
    expect(rangeMetres({ x: 0, y: 0 }, { x: 6.6, y: 0 })).toBe(7);
  });
});
