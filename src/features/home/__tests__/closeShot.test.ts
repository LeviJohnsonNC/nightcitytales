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

  it("keeps the solo player readable on a short phone and gives a guest room", () => {
    const view = viewFrom(0.62);
    for (const screen of [
      { width: 390, height: 234 },
      { width: 375, height: 416 },
      { width: 320, height: 205 },
    ]) {
      const solo = closeShot(view, screen, player, 0.8);
      const paired = closeShot(view, screen, player, 0.8, [2, 4, 1.9]);
      const height = solo.zoom * (player.head - player.feet) * view.up[2];
      expect(height).toBeGreaterThan(Math.min(screen.width, screen.height) * 0.46);
      expect(solo.zoom).toBeGreaterThan(paired.zoom);
    }
  });

  it("clears a three-line guest bubble at either side of a conversation", () => {
    const other = [4.1, 4.6, 1.8] as const;
    for (const height of [172, 209, 273, 452]) {
      const screen = { width: 390, height };
      for (let i = 0; i < 16; i++) {
        const view = viewFrom((Math.PI * i) / 8);
        const camera = closeShot(view, screen, player, 1, other, 68);
        for (const [x, y, top] of [other, [player.at.x, player.at.y, player.head] as const]) {
          expect(onScreen(view, camera, screen, [x, y, top + 0.22]).y).toBeGreaterThan(78);
          expect(onScreen(view, camera, screen, [x, y, 0]).y).toBeLessThan(height - 7);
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

it("keeps four heads and feet on the page at portrait and landscape crops", () => {
  const people = [
    { at: { x: 1, y: 1 }, head: 1.3, feet: 0 },
    { at: { x: 3, y: 4 }, head: 1.74, feet: 0.1 },
    { at: { x: 5, y: 1 }, head: 1, feet: 0 },
  ];
  const player = { at: { x: 4, y: 2 }, head: 1.83, feet: 0.1 };
  for (const size of [
    { width: 340, height: 480 },
    { width: 1200, height: 480 },
  ])
    for (let angle = 0; angle < 6.28; angle += Math.PI / 8) {
      const view = viewFrom(angle);
      const camera = closeShot(view, size, player, 0, [1, 1, 1.3], 70, people);
      for (const { at, head, feet } of [...people, player])
        for (const z of [head, feet]) {
          const p = onScreen(view, camera, size, [at.x, at.y, z]);
          expect(p.x).toBeGreaterThan(0);
          expect(p.x).toBeLessThan(size.width);
          expect(p.y).toBeGreaterThan(0);
          expect(p.y).toBeLessThan(size.height);
        }
    }
});
