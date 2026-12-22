import type Phaser from "phaser";
import { expect } from "vitest";

/** A scene that draws nothing and holds every mark a prop painter makes to its own picture:
 * anything past the edge of the canvas would be cut off on the board. */
export function boundedTextures(name = "") {
  const made: string[] = [];
  const scene = {
    textures: {
      createCanvas: (_key: string, width: number, height: number) => {
        made.push(_key);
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
          expect(x, `${name} ${_key}: x`).toBeGreaterThanOrEqual(1);
          expect(x, `${name} ${_key}: x`).toBeLessThanOrEqual(width - 1);
          expect(y, `${name} ${_key}: y`).toBeGreaterThanOrEqual(1);
          expect(y, `${name} ${_key}: y`).toBeLessThanOrEqual(height - 1);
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
            // A wash laid over the whole picture is meant to reach its edges.
            fillRect: (x: number, y: number, w: number, h: number) => {
              if (x || y || w !== width || h !== height) box(x, y, w, h);
            },
            roundRect: box,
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
  return { scene, made };
}
