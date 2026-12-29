import { describe, expect, it } from "vitest";
import { contactAt, reaches, shadowHeight } from "../lightReach";
import { onFigure } from "../../courtyard/castLight";
import { figureShadow } from "../../courtyard/nightLighting";
import { reflectedFlash } from "../../courtyard/flashBounce";
import { moveIn } from "@/engine/homeRoom";
import { daylightAt, roomShades, windowCenters } from "@/features/home/stage/windowLight";

const crate = { x: 2, y: 1, w: 1, d: 1, height: 1 };
const light = { x: 0, y: 1.5, z: 2 };
const at = { x: 4, y: 1.5 };
describe("light reaching a moving body", () => {
  it("projects a high lamp from the far edge and a floor flare from the near one", () => {
    const h = shadowHeight([crate], light, at);
    expect(h).toBeCloseTo(2 / 3);
    expect(reaches(h, 0.1)).toBeLessThan(0.2);
    expect(reaches(h, 1.5)).toBe(1);
    expect(shadowHeight([crate], { ...light, z: 0.5 }, at)).toBeCloseTo(1.5);
    expect(shadowHeight([crate], { ...light, x: 4, z: 0.5 }, { ...at, x: 0 })).toBeCloseTo(2.5);
  });
  it("works across both axes and ignores the source, seat and blockers beyond", () => {
    expect(shadowHeight([crate], { x: 2.5, y: 3, z: 1 }, { x: 2.5, y: 0 })).toBe(1);
    for (const x of [-2, -0.5, 3.5, 8]) expect(shadowHeight([{ ...crate, x }], light, at)).toBe(-1);
    expect(shadowHeight([crate], light, light)).toBe(-1);
    expect(shadowHeight([crate], light, { x: 4, y: 4 })).toBe(-1);
  });
  it("loses contact smoothly when the foot lifts", () => {
    const sole = contactAt({ ...at, z: 0.08 }),
      step = contactAt({ ...at, z: 0.2 });
    expect(sole.alpha).toBeGreaterThan(step.alpha);
    expect(sole.radius).toBeLessThan(step.radius);
    expect(contactAt({ ...at, z: 0.6 }).alpha).toBe(0);
  });
  it("cuts the red pool alone and restores its light as the crate breaks", () => {
    const arena = {
      key: "review",
      label: "Review",
      extent: { width: 8, height: 6 },
      playerStart: at,
      hostileSlots: [],
    };
    const lamp = {
      kind: "pool",
      centre: light,
      sourceZ: 2,
      intensity: 0.65,
      radius: 8,
      color: [1, 0, 0],
    } as const;
    const sample = (height: number) =>
      onFigure(
        arena,
        [{ ...crate, height }],
        at,
        [0.1, 0.1, 0.1],
        [lamp, { ...lamp, centre: at, color: [0, 0, 1] }],
        1,
      );
    const lit = sample(0.25),
      shade = sample(1);
    expect(lit.low[0]).toBeGreaterThan(shade.low[0]);
    expect(shade.high).toEqual(lit.high);
    expect(shade.low[2]).toBe(lit.low[2]);
  });
  it("keeps a bright pool colored at both heights and in the reflection", () => {
    const arena = {
      key: "lights",
      label: "Lights",
      extent: { width: 8, height: 6 },
      playerStart: at,
      hostileSlots: [],
    };
    for (const color of [
      [0.31, 0.48, 1],
      [1, 0.36, 0.6],
      [0.4, 1, 0.2],
    ] as const) {
      const lamp = {
        kind: "pool",
        centre: at,
        sourceZ: 3,
        intensity: 9,
        radius: 8,
        color,
      } as const;
      const lit = onFigure(arena, [], at, [0.23, 0.26, 0.3], [lamp], 1);
      const peak = color.indexOf(1);
      expect(lit.high[peak]).toBeCloseTo(1.25);
      for (let i = 0; i < 3; i++) {
        expect(lit.source!.color[i]).toBeCloseTo(color[i]! * 1.25);
        expect(lit.low[i]! - 0.26).toBeCloseTo(lit.high[i]! - 0.52);
        if (i !== peak) expect(lit.high[i]!).toBeLessThan(1.1);
      }
    }
  });
  it("weakens the projected shadow in cover and cuts the stage spill if power fails", () => {
    const lamp = {
      kind: "pool",
      centre: light,
      sourceZ: 2,
      intensity: 0.65,
      radius: 8,
      color: [1, 0, 0],
      finish: "glass",
    } as const;
    expect(figureShadow([lamp], at, [{ ...crate, height: 1.7 }])!.alpha).toBeLessThan(
      figureShadow([lamp], at, [])!.alpha,
    );
    const arena = {
      key: "rig",
      label: "Rig",
      extent: { width: 8, height: 6 },
      playerStart: at,
      hostileSlots: [],
    };
    const cast = (on: boolean) => onFigure(arena, [], at, [0.1, 0.1, 0.1], [lamp], 1, on);
    expect(cast(true).high[0]).toBeGreaterThan(cast(false).high[0]);
    expect(cast(true).high[2]).toEqual(cast(false).high[2]);
  });
  it("limits a muzzle flash to nearby surfaces and the exposed part of each", () => {
    const shot = { ...light, power: 2.6, color: [1, 0.7, 0.3] } as const;
    const rect = { x: 3.5, y: 1, width: 1, height: 1 };
    const blocked = reflectedFlash(shot, rect, 1.5, [crate])!;
    const clear = reflectedFlash(shot, rect, 1.5, [])!;
    expect(blocked[0]).toBe(clear[0]);
    expect(blocked[2]).toBeLessThan(clear[2]);
    expect(clear[0]).toBeGreaterThan(clear[1]);
    expect(reflectedFlash(shot, { ...rect, x: 8 }, 2, [])).toBeNull();
  });
  it("respects actual apartment glazing, partitions, and temporarily hidden furniture", () => {
    const room = moveIn("container");
    expect(daylightAt(room, [], [6.5, 3, 0], true)).toBeGreaterThan(0);
    expect(daylightAt(room, [], [0.3, 3, 0], true)).toBe(0);
    expect(windowCenters(room).slice(0, 4)).toEqual([5.5, 5, 1, 0]);
    const apartment = moveIn("corporate");
    const id = apartment.items.find((i) => i.good === "wardrobe")!.id;
    const boxes = roomShades(apartment, new Set());
    expect(boxes.length).toBeGreaterThan(1);
    expect(roomShades(apartment, new Set([id]))).toHaveLength(boxes.length - 1);
  });
});
