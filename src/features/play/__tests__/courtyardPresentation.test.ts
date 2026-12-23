import { describe, expect, it } from "vitest";
import {
  composeLifeFight,
  composeScene,
  arenaFor,
  rectContains,
  coverStatuses,
  placeHostiles,
} from "@/engine";
import { battlefieldProjection } from "../battlefieldProjection";
import {
  battlefieldCameraPreset,
  battlefieldActionCamera,
  composedUnitMetrics,
  courtyardCamera,
  routePosition,
  playerCamera,
  scenicPixelRatio,
} from "../courtyard/courtyardPresentation";

describe("courtyard presentation remains registered to the tactical input surface", () => {
  it.each([
    [1440, 750],
    [390, 440],
    [844, 280],
  ])("matches SVG letterboxing at %s by %s, with zoom and pan", (width, height) => {
    const view = { x: 87, y: -31, zoom: 1.75 };
    const camera = courtyardCamera(width, height, view);
    const { project, unproject } = battlefieldProjection(24, 24);
    for (const position of [
      { x: 0, y: 0 },
      { x: 24, y: 24 },
      { x: 8.7, y: 12.4 },
    ]) {
      const p = project(position);
      const screen = {
        x: (p.x - camera.x) * camera.zoom + width / 2,
        y: (p.y - camera.y) * camera.zoom + height / 2,
      };
      // SVG viewBox xMidYMid meet, independently reconstructed.
      const vw = 1100 / view.zoom,
        vh = 680 / view.zoom;
      const scale = Math.min(width / vw, height / vh);
      const fromSvg = unproject({
        x: (screen.x - (width - vw * scale) / 2) / scale + 550 - vw / 2 + view.x,
        y: (screen.y - (height - vh * scale) / 2) / scale + 340 - vh / 2 + view.y,
      });
      expect(fromSvg.x).toBeCloseTo(position.x);
      expect(fromSvg.y).toBeCloseTo(position.y);
    }
  });
  it("plays unequal route segments at constant speed without cutting the corner", () => {
    const path = [
      { x: 0, y: 0 },
      { x: 0, y: 2 },
      { x: 8, y: 2 },
    ];
    expect(routePosition(path, 0.1)).toEqual({ x: 0, y: 1 });
    expect(routePosition(path, 0.5)).toEqual({ x: 3, y: 2 });
    expect(routePosition(path, 2)).toEqual({ x: 8, y: 2 });
    expect(routePosition(path, -1)).toEqual({ x: 0, y: 0 });
    expect(routePosition([], 0.5)).toBeNull();
    expect(
      routePosition(
        [
          { x: 1, y: 1 },
          { x: 1, y: 1 },
        ],
        0.5,
      ),
    ).toEqual({ x: 1, y: 1 });
    expect(path[0]).toEqual({ x: 0, y: 0 });
  });
  it("keeps authored starts and cover on playable ground, with no spawn inside a crate", () => {
    const arena = arenaFor("night_shift");
    expect(arena.key).toBe("night_shift");
    expect(battlefieldCameraPreset(arena, "overview")).toEqual({ x: 0, y: 0, zoom: 0.8 });
    for (const point of [arena.playerStart, ...placeHostiles(arena, 6)]) {
      for (const cover of arena.cover ?? []) expect(rectContains(cover.rect, point)).toBe(false);
    }
    for (const status of coverStatuses(arena, {})) {
      expect(status.hp).toBeGreaterThan(0);
      expect(status.piece.rect.x + status.piece.rect.width).toBeLessThanOrEqual(arena.extent.width);
      expect(status.piece.rect.y + status.piece.rect.height).toBeLessThanOrEqual(
        arena.extent.height,
      );
    }
  });
});

describe("composed scene scale", () => {
  it("keeps character height proportional to a metre across scene sizes", () => {
    const office = composeScene("office", 1).layout.arena;
    const street = composeScene("intersection", 1).layout.arena;
    const small = composedUnitMetrics(office),
      large = composedUnitMetrics(street);
    expect(small.top / large.top).toBeCloseTo(64 / (office.extent.width + office.extent.height));
    expect(small.scale / large.scale).toBeCloseTo(small.top / large.top);
    for (const arena of [office, street]) {
      expect(battlefieldCameraPreset(arena).zoom).toBeGreaterThan(
        battlefieldCameraPreset(arena, "overview").zoom,
      );
    }
  });
});

describe("intersection action composition", () => {
  it.each([
    [2036, 839],
    [682, 498],
    [390, 640],
    [844, 196],
  ])("keeps standing figures and an apron visible at %s × %s", (width, height) => {
    for (const seed of [0, 7, 8, 19]) {
      const arena = composeScene("intersection", seed).layout.arena;
      const positions = [arena.playerStart, ...arena.hostileSlots];
      const before = JSON.stringify({ arena, positions });
      const camera = battlefieldActionCamera(arena, positions, { width, height });
      const view = courtyardCamera(width, height, camera);
      const { project } = battlefieldProjection(arena.extent.width, arena.extent.height);
      const headHeight = composedUnitMetrics(arena).top;
      for (const point of positions) {
        const p = project(point);
        const x = (p.x - view.x) * view.zoom + width / 2;
        const feet = (p.y - view.y) * view.zoom + height / 2;
        expect(x).toBeGreaterThan(24);
        expect(x).toBeLessThan(width - 24);
        expect(feet - headHeight * view.zoom).toBeGreaterThan(Math.min(88, height * 0.22));
        expect(feet).toBeLessThan(height - Math.min(48, height * 0.13));
      }
      expect(camera.zoom).toBeLessThanOrEqual(2.15);
      expect(JSON.stringify({ arena, positions })).toBe(before);
    }
  });
  it("stands closer to a fight outside than to a whole crossing, with everybody in view", () => {
    const { arena } = composeLifeFight({
      id: "n",
      locationKey: "g2",
      name: "Air",
      where: "the alley",
      fight: {
        against: [{ id: "x", name: "A woman", kind: "fists" }],
        others: [],
        crowd: "empty",
        wants: "beat",
        ground: { at: "alley", things: ["cabinet"] },
      },
    }).layout;
    const at = [arena.playerStart, arena.hostileSlots[0]!];
    const { project } = battlefieldProjection(arena.extent.width, arena.extent.height);
    for (const [width, height] of [
      [1200, 680],
      [390, 500],
    ] as const) {
      const camera = battlefieldActionCamera(arena, at, { width, height });
      expect(camera.zoom).toBeGreaterThan(battlefieldCameraPreset(arena).zoom);
      expect(camera.zoom).toBeLessThanOrEqual(width < 600 ? 3.2 : 2.2);
      const view = courtyardCamera(width, height, camera);
      for (const point of at) {
        const p = project(point);
        expect(Math.abs((p.x - view.x) * view.zoom)).toBeLessThan(width / 2);
        expect(Math.abs((p.y - view.y) * view.zoom)).toBeLessThan(height / 2);
      }
    }
  });
  it("fits widely separated participants rather than cropping to reach a preferred zoom", () => {
    const arena = composeScene("intersection", 8).layout.arena;
    const points = [
      { x: 0, y: 0 },
      { x: 32, y: 32 },
      { x: 0, y: 32 },
      { x: 32, y: 0 },
    ];
    const camera = battlefieldActionCamera(arena, points, { width: 390, height: 400 });
    const view = courtyardCamera(390, 400, camera);
    for (const point of points) {
      const p = battlefieldProjection(32, 32).project(point);
      expect(Math.abs((p.x - view.x) * view.zoom)).toBeLessThan(195);
      expect(Math.abs((p.y - view.y) * view.zoom)).toBeLessThan(200);
    }
  });
  it("preserves other arenas and handles empty or invalid participant lists", () => {
    for (const kind of ["office", "residential", "intersection"] as const) {
      const arena = composeScene(kind, 7).layout.arena;
      const size = { width: 1100, height: 680 };
      expect(battlefieldActionCamera(arena, [], size)).toEqual(battlefieldCameraPreset(arena));
      expect(battlefieldActionCamera(arena, [{ x: NaN, y: 1 }], size)).toEqual(
        battlefieldCameraPreset(arena),
      );
      if (kind !== "intersection")
        expect(battlefieldActionCamera(arena, [arena.playerStart], size)).toEqual(
          battlefieldCameraPreset(arena),
        );
    }
  });
});

describe("framing a composed battlefield", () => {
  it.each([
    "warehouse",
    "garage",
    "office",
    "nightclub",
    "intersection",
    "alley",
    "residential",
  ] as const)("fits the action in %s and lets the player inspect their corner", (recipe) => {
    const arena = composeScene(recipe, 4).layout.arena;
    const { project } = battlefieldProjection(arena.extent.width, arena.extent.height);
    const group = [
      { x: 10, y: 16 },
      { x: 20, y: 12 },
      { x: 21, y: 23 },
    ];
    for (const size of [
      { width: 1122, height: 392 },
      { width: 390, height: 440 },
    ]) {
      const { width, height } = size;
      const action = battlefieldActionCamera(arena, group, size);
      expect(action.zoom).toBeGreaterThan(battlefieldCameraPreset(arena, "overview").zoom);
      const view = courtyardCamera(width, height, action);
      for (const p of group.map(project)) {
        expect(Math.abs((p.x - view.x) * view.zoom)).toBeLessThan(width / 2 - 12);
        expect(Math.abs((p.y - view.y) * view.zoom)).toBeLessThan(height / 2 - 20);
      }
      const corner = { x: 1, y: 1 },
        focus = playerCamera(arena, corner, size);
      const close = courtyardCamera(width, height, focus);
      expect(close.zoom).toBeGreaterThan(view.zoom);
      expect(Math.abs((project(corner).x - close.x) * close.zoom)).toBeLessThan(width / 4);
    }
  });
  it("keeps small high-DPI screens sharp without scaling up a full 4K canvas", () => {
    expect(scenicPixelRatio(390, 640, 3)).toBe(2);
    expect(scenicPixelRatio(1280, 810, 2) ** 2 * 1280 * 810).toBeCloseTo(2100000);
    expect(scenicPixelRatio(3840, 2160, 2)).toBe(1);
    expect(scenicPixelRatio(1080, 520, 1)).toBe(1);
  });
});
