import { describe, expect, it } from "vitest";
import { battlefieldProjection } from "@/features/play/battlefieldProjection";
import { Camera } from "../stage/camera";
import { routeOf } from "../stage/route";

const start = { x: 10, y: 10 };
const shot = (width: number, height: number, calm = false) => {
  const cam = new Camera(battlefieldProjection(32, 32), start, () => calm);
  cam.size = { width, height };
  cam.wide = true;
  return cam;
};
describe("framing a move and a hit", () => {
  it("leaves room in front of the runner and respects a manual pan", () => {
    const cam = shot(1280, 820);
    const route = routeOf([start, { x: 16, y: 16 }, { x: 16, y: 22 }], 7, true);
    cam.frame([start], 1.18, 0);
    for (let elapsed = 16; elapsed <= 720; elapsed += 16) {
      const { point } = route.at(elapsed);
      cam.follow(point, 1.18, 16, 154, route.at(elapsed + 278).point);
      cam.step(16);
      expect(cam.toScreen(point).x).toBeLessThan(640);
    }
    cam.pan(82, 42);
    const pose = cam.view();
    cam.follow(route.at(940).point, 1.18, 16, 154, route.at(1220).point);
    cam.step(16);
    expect(cam.view()).toEqual(pose);
    expect(cam.held).toBe(true);
  });
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [568, 320],
  ] as const) {
    it(`shows both the target and the actual cover contact on ${width} × ${height}`, () => {
      const cam = shot(width, height);
      const shooter = { x: 1, y: 2 };
      for (const point of [
        { x: 9.7, y: 9.8 },
        { x: 5, y: 2 },
        { x: 1, y: 19 },
      ]) {
        cam.frame([start, point], 1.8, 0, { fitAll: true, toward: shooter });
        for (const show of [start, point]) {
          const top = cam.toScreen(show, 1.9);
          const foot = cam.toScreen(show);
          expect(foot.x).toBeGreaterThan(40);
          expect(foot.x).toBeLessThan(width - 40);
          expect(top.y).toBeGreaterThan(84);
          expect(foot.y).toBeLessThan(height - 84);
        }
      }
    });
  }
  it.each([390, 1440])("shows the flash on a slow frame and arrives by impact at %i", (width) => {
    const cam = shot(width, 844);
    const dest = { x: 28, y: 23 };
    for (const flight of [150, 210]) {
      cam.frame([start], 1.8, 0);
      cam.frame([dest], 1.8, flight, { round: true, toward: start, fitAll: true });
      cam.step(60);
      const flash = cam.toScreen(start, 1.42);
      expect(flash.x).toBeGreaterThan(44);
      expect(flash.x).toBeLessThan(width - 44);
      expect(flash.y).toBeGreaterThan(84);
      cam.step(flight - 60);
      const hit = cam.toScreen(dest, 1.42);
      expect(hit.x).toBeLessThan(width - 44);
      expect(hit.x).toBeGreaterThan(44);
      expect(hit.y).toBeLessThan(844 - 84);
    }
  });
  it("lets a round enter from either edge and keeps reduced motion centred", () => {
    const cam = shot(1280, 820);
    const end = { x: 23, y: 23 };
    cam.frame([start], 1.8, 0, { toward: end });
    expect(cam.toScreen(start).x).toBeLessThan(600);
    cam.frame([end], 1.8, 0, { toward: start });
    expect(cam.toScreen(end).x).toBeGreaterThan(680);
    const calm = shot(1280, 820, true);
    calm.frame([start], 1.8, 0, { toward: end });
    expect(calm.toScreen(start).x).toBeCloseTo(640);
    calm.follow(start, 1.18, 16, 154, end);
    expect(calm.toScreen(start).x).toBeCloseTo(640);
  });
});
