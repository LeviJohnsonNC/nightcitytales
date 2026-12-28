import { describe, expect, it } from "vitest";
import { shadowPlane, soleContact } from "../stage/shadows";
import type { V3 } from "../stage/view";

const floor: V3 = [3, 4, 0];
const lamps = [
  { power: 0.3, to: [1, 1, 4] as V3 },
  { power: 0.88, to: [10, 4, 0.9] as V3 },
  { power: 0.62, to: [1, 5, 3] as V3 },
];
describe("a person in the room light", () => {
  it("uses the two strongest lights, facing away from the sources, without reordering the room", () => {
    const copy = structuredClone(lamps);
    const s = shadowPlane(floor, 0.02, lamps, 1, false)!;
    expect(s.lights).toHaveLength(2);
    expect(s.lights[0]?.x).toBeCloseTo(-1.35);
    expect(s.lights[0]?.y).toBe(0);
    expect(s.lights[1]?.x).toBeGreaterThan(0);
    expect(s.lights[1]?.y).toBeLessThan(0);
    expect(s.ink[0]).toBeGreaterThan(s.ink[1]);
    expect(s.ink[0]).toBeLessThanOrEqual(0.59);
    expect(lamps).toEqual(copy);
  });
  it("projects a boot back onto the same floor point, independent of mask bounds and bed height", () => {
    for (const size of [0.89, 1, 1.12])
      for (const on of [0.02, 0.6]) {
        const { view: m, corners, span, ink } = shadowPlane(floor, on, lamps, size, on > 0.02)!;
        for (const [i, [x, y, z]] of corners.entries()) {
          expect((x - floor[0]) * m[0]! + m[12]!).toBeCloseTo([1, 2].includes(i) ? 1 : -1);
          expect((y - floor[1]) * m[5]! + m[13]!).toBeCloseTo(i < 2 ? -1 : 1);
          expect(z).toBe(on);
        }
        expect(corners[0][0] + ink[2] * span[0]).toBeCloseTo(floor[0]);
        expect(corners[0][1] + ink[3] * span[1]).toBeCloseTo(floor[1]);
      }
  });
  it("does not sample a previous guest’s second shadow or require a lamp for foot contact", () => {
    const s = shadowPlane(floor, 0.02, [lamps[0]!], 1, false)!;
    expect(s.ink[1]).toBe(0);
    expect(shadowPlane(floor, 0.02, [], 1, false)).toBeNull();
    expect(shadowPlane(floor, 0.02, [{ to: floor, power: 0.001 }], 1, false)).toBeNull();
    expect(shadowPlane(floor, 0.02, [{ to: floor, power: 8 }], 1, false)!.lights[0]).toEqual({
      x: 0,
      y: 0,
      opacity: 0.59,
    });
  });
  it("stretches along the boot, fades on lift and disappears above the floor", () => {
    const contact = (z: number) => soleContact({ x: 3, y: 2, z }, { x: 3.19, y: 2, z });
    const {
      opacity,
      corners: [a, b, c],
    } = contact(0.08)!;
    expect(b[0] - a[0]).toBeGreaterThan(c[1] - b[1]);
    expect(b[1]).toBeCloseTo(a[1]);
    expect(contact(0.17)!.opacity).toBeLessThan(opacity);
    expect(contact(0.51)).toBeNull();
    const up = { x: 0, y: 0, z: 0.1 };
    expect(soleContact(up, up)!.corners.flat().every(Number.isFinite)).toBe(true);
  });
});
