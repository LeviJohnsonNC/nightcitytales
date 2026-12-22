import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { composeScene } from "@/engine";
import { COMPOSITION_REVIEW_SEEDS } from "@/features/dev/sceneReviewQuery";
import { battlefieldProjection } from "../battlefieldProjection";
import {
  battlefieldCameraPreset,
  composedUnitMetrics,
  courtyardCamera,
} from "../courtyard/courtyardPresentation";
import { createInteriorPropTextures, INTERIOR_PROP_KINDS } from "../courtyard/interiorPropArt";
import { givesLight } from "../courtyard/outdoorPropArt";
import { propHeightMetres, PROP_PIXELS_PER_METRE } from "../courtyard/sceneArtMetrics";

describe("physical scenic scale", () => {
  it("calibrates people, desks and joined vehicle modules in metres", () => {
    for (const size of [24, 32, 48]) {
      const arena = {
        ...composeScene("office", 4).layout.arena,
        extent: { width: size, height: size },
      };
      const { pixelsPerMetre } = battlefieldProjection(size, size);
      const person = composedUnitMetrics(arena);
      expect(person.top / pixelsPerMetre).toBeCloseTo(1.8);
      expect(person.scale * 78).toBeCloseTo(person.top);
      expect(propHeightMetres("desk", 38)).toBeCloseTo(0.76);
      for (const kind of ["sedan-engine", "sedan-cabin"])
        expect(propHeightMetres(kind, 83)).toBeCloseTo(1.45);
      const textureScale = pixelsPerMetre / PROP_PIXELS_PER_METRE;
      expect(
        (propHeightMetres("desk", 38) * PROP_PIXELS_PER_METRE * textureScale) / person.top,
      ).toBeCloseTo(0.76 / 1.8);
    }
  });

  for (const kind of INTERIOR_PROP_KINDS)
    it(`${kind} stays inside its texture in every rotation and damage state`, () => {
      for (const rotation of [0, 90] as const) {
        let canvases = 0;
        const scene = {
          textures: {
            createCanvas: (_key: string, width: number, height: number) => {
              canvases++;
              // The canvas's own transform, so a part drawn in its own metres is still held
              // to the texture; what is drawn through a clip is held by the clip's shape.
              type M = [number, number, number, number, number, number];
              let at: { m: M; clipped: boolean } = { m: [1, 0, 0, 1, 0, 0], clipped: false };
              const stack: (typeof at)[] = [];
              const transform = (...[a, b, c, d, e, f]: M) => {
                const [A, B, C, D, E, F] = at.m;
                at.m = [
                  A * a + C * b,
                  B * a + D * b,
                  A * c + C * d,
                  B * c + D * d,
                  A * e + C * f + E,
                  B * e + D * f + F,
                ];
              };
              const check = (u: number, v: number) => {
                if (at.clipped) return;
                const [a, b, c, d, e, f] = at.m;
                const [x, y] = [a * u + c * v + e, b * u + d * v + f];
                expect(x, `${_key}: x`).toBeGreaterThanOrEqual(1);
                expect(x, `${_key}: x`).toBeLessThanOrEqual(width - 1);
                expect(y, `${_key}: y`).toBeGreaterThanOrEqual(1);
                expect(y, `${_key}: y`).toBeLessThanOrEqual(height - 1);
              };
              const box = (x: number, y: number, w: number, h: number) => {
                for (const u of [x, x + w]) for (const v of [y, y + h]) check(u, v);
              };
              return {
                refresh: () => {},
                context: {
                  createLinearGradient: () => ({ addColorStop() {} }),
                  createRadialGradient: () => ({ addColorStop() {} }),
                  beginPath() {},
                  closePath() {},
                  fill() {},
                  stroke() {},
                  moveTo: check,
                  lineTo: check,
                  save: () => stack.push({ ...at }),
                  restore: () => (at = stack.pop()!),
                  clip: () => (at.clipped = true),
                  transform,
                  translate: (x: number, y: number) => transform(1, 0, 0, 1, x, y),
                  scale: (x: number, y: number) => transform(x, 0, 0, y, 0, 0),
                  rotate: (r: number) =>
                    transform(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0),
                  rect: box,
                  strokeRect: box,
                  fillRect: box,
                  arc(x: number, y: number, radius: number) {
                    check(x - radius, y - radius);
                    check(x + radius, y + radius);
                  },
                  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
                    check(cx, cy);
                    check(x, y);
                  },
                  bezierCurveTo(...p: number[]) {
                    for (let i = 0; i < 6; i += 2) check(p[i]!, p[i + 1]!);
                  },
                  // As wide and as tall as it is drawn: one lying flat is not a circle.
                  ellipse(x: number, y: number, rx: number, ry: number, turn = 0) {
                    const [c, s] = [Math.cos(turn), Math.sin(turn)];
                    const [w, h] = [Math.hypot(rx * c, ry * s), Math.hypot(rx * s, ry * c)];
                    box(x - w, y - h, w * 2, h * 2);
                  },
                },
              };
            },
          },
        } as unknown as Phaser.Scene;
        createInteriorPropTextures(scene, kind, rotation);
        // One for each condition, and as many again for what a thing that shines gives off.
        expect(canvases).toBe(givesLight(kind) ? 6 : 3);
      }
    });

  it("fits all saved building corners and roof heights in overview at desktop and narrow sizes", () => {
    for (const [kind, seeds] of Object.entries(COMPOSITION_REVIEW_SEEDS))
      for (const seed of seeds) {
        const arena = composeScene(kind as keyof typeof COMPOSITION_REVIEW_SEEDS, seed).layout
          .arena;
        const preset = battlefieldCameraPreset(arena, "overview");
        const { project, pixelsPerMetre } = battlefieldProjection(
          arena.extent.width,
          arena.extent.height,
        );
        for (const [width, height] of [
          [1440, 640],
          [390, 440],
        ]) {
          const camera = courtyardCamera(width!, height!, preset);
          for (const s of arena.environment!.structures)
            for (const x of [s.rect.x, s.rect.x + s.rect.width])
              for (const y of [s.rect.y, s.rect.y + s.rect.height])
                for (const z of [0, s.height]) {
                  const p = project({ x, y });
                  const sx = (p.x - camera.x) * camera.zoom + width! / 2;
                  const sy = (p.y - z * pixelsPerMetre - camera.y) * camera.zoom + height! / 2;
                  expect(sx).toBeGreaterThan(0);
                  expect(sx).toBeLessThan(width!);
                  expect(sy).toBeGreaterThan(0);
                  expect(sy).toBeLessThan(height!);
                }
        }
      }
  });
});
