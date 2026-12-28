import { describe, expect, it } from "vitest";
import { composeScene, coverStatuses, applyCoverDamage, rectContains } from "@/engine";
import { GRID_DEPTH, propPlacement } from "../courtyard/propPresentation";
import { battlefieldProjection } from "../battlefieldProjection";

const arena = composeScene("warehouse", 4).layout.arena;
describe("courtyard props tell the same truth as the engine", () => {
  it("puts every section and every spawn on a whole square", () => {
    for (const piece of arena.cover!) {
      expect([piece.rect.x % 2, piece.rect.y % 2]).toEqual([0, 0]);
      expect([piece.rect.width, piece.rect.height]).toEqual([2, 2]);
    }
    for (const point of [arena.playerStart, ...arena.hostileSlots])
      expect([point.x % 2, point.y % 2]).toEqual([1, 1]);
  });
  it("keeps everybody clear of what they could be standing in", () => {
    for (const point of [arena.playerStart, ...arena.hostileSlots])
      for (const piece of arena.cover!) expect(rectContains(piece.rect, point)).toBe(false);
  });
  it("registers every condition to the engine's projected footprint and keeps wreckage under units", () => {
    const { project } = battlefieldProjection(arena.extent.width, arena.extent.height);
    for (const intact of coverStatuses(arena, {})) {
      const r = intact.piece.rect;
      const hit = applyCoverDamage(intact.piece, {}, intact.hpMax);
      const wreck = coverStatuses(arena, hit.damageMap).find(
        (s) => s.piece.id === intact.piece.id,
      )!;
      const a = propPlacement(intact, project),
        b = propPlacement(wreck, project);
      expect([a.x, a.y, a.width, a.groundDepth]).toEqual([b.x, b.y, b.width, b.groundDepth]);
      expect(a.y).toBe(project({ x: r.x + r.width, y: r.y }).y);
      expect(a.width).toBeCloseTo(
        project({ x: r.x + r.width, y: r.y + r.height }).x - project({ x: r.x, y: r.y }).x,
      );
      expect(b.depth).toBeLessThan(project({ x: r.x, y: r.y + r.height }).y);
    }
  });
  it("keeps the movement overlay under everything standing on the floor", () => {
    // The lit squares are painted into the scene at GRID_DEPTH so the art
    // occludes them. That only holds while nothing standing on the ground
    // sorts below it — props by their projected centre, wreckage by a fixed
    // -500, and units by their own projected y.
    const { project } = battlefieldProjection(arena.extent.width, arena.extent.height);
    for (const status of coverStatuses(arena, {})) {
      expect(propPlacement(status, project).depth).toBeGreaterThan(GRID_DEPTH);
      const wrecked = coverStatuses(
        arena,
        applyCoverDamage(status.piece, {}, status.hpMax).damageMap,
      ).find((s) => s.piece.id === status.piece.id)!;
      expect(propPlacement(wrecked, project).depth).toBeGreaterThan(GRID_DEPTH);
    }
    for (const point of [arena.playerStart, ...arena.hostileSlots])
      expect(project(point).y).toBeGreaterThan(GRID_DEPTH);
  });
});
