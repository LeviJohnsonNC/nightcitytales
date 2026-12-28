import { describe, expect, it } from "vitest";
import { composeScene } from "@/engine";
import { battlefieldProjection } from "../battlefieldProjection";

describe("angled battlefield camera", () => {
  for (const kind of ["office", "intersection", "alley", "warehouse"] as const) {
    const { arena } = composeScene(kind, 4).layout;
    it(`maps clicks back to the same continuous position in the ${kind}`, () => {
      const camera = battlefieldProjection(arena.extent.width, arena.extent.height);
      for (const point of [
        arena.playerStart,
        ...arena.hostileSlots,
        { x: 0.173, y: 1.927 },
        { x: arena.extent.width, y: arena.extent.height },
      ]) {
        const screen = camera.project(point);
        expect(screen.x).toBeGreaterThanOrEqual(0);
        expect(screen.x).toBeLessThanOrEqual(1100);
        expect(screen.y).toBeGreaterThanOrEqual(0);
        expect(screen.y).toBeLessThanOrEqual(680);
        const restored = camera.unproject(screen);
        expect(restored.x).toBeCloseTo(point.x, 9);
        expect(restored.y).toBeCloseTo(point.y, 9);
      }
    });
  }
});
