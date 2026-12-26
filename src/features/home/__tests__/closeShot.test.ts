import { describe, it, expect } from "vitest";
import { closeShot } from "../stage/closeShot";
import { onScreen, viewFrom, type V3 } from "../stage/view";

describe("a close view at home", () => {
  const player = { at: { x: 3.15, y: 5.1 }, feet: 0.04, head: 1.85 };
  for (const [width, height] of [
    [1440, 712],
    [390, 423],
    [844, 183],
    [320, 209],
  ] as const)
    it(`leaves space for heads and feet throughout a turn at ${width} × ${height}`, () => {
      const size = { width, height };
      for (let i = 0; i < 24; i++) {
        const angle = (Math.PI * i) / 12;
        const view = viewFrom(angle);
        for (const other of [
          undefined,
          [2, 5.2, 0.36],
          [4.3, 4.1, 2.02],
          [8.5, 0.625, 2.71],
        ] as const) {
          const camera = closeShot(view, size, player, angle + 1.2, other);
          const inside = (at: V3) => {
            const p = onScreen(view, camera, size, at);
            expect(p.x).toBeGreaterThan(camera.zoom * 0.68);
            expect(p.x).toBeLessThan(width - camera.zoom * 0.68);
            expect(p.y).toBeGreaterThan(camera.zoom * 0.5);
            expect(p.y).toBeLessThan(height - camera.zoom * 0.5);
          };
          inside([player.at.x, player.at.y, player.head]);
          inside([player.at.x, player.at.y, player.feet]);
          if (other) {
            inside(other);
            inside([other[0], other[1], 0]);
          }
        }
      }
    });

  it("leaves look room without changing the zoom as the player turns", () => {
    const view = viewFrom(0);
    const size = { width: 1440, height: 800 };
    const right = closeShot(view, size, player, 0);
    const left = closeShot(view, size, player, Math.PI);
    expect(right.zoom).toEqual(left.zoom);
    expect(right.x).toBeGreaterThan(left.x);
    expect(right.zoom).toBeGreaterThan(180);
    expect(closeShot(view, { width: 3840, height: 2100 }, player, 0).zoom).toBe(260);
  });
});
