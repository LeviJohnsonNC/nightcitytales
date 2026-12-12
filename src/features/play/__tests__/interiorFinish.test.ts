import { expect, it } from "vitest";
import { composeScene } from "@/engine";
import { finishFigure } from "../courtyard/characterTextures";
import { CHARACTER_FRAME } from "../courtyard/characterAnimation";
import { thresholdLights } from "../courtyard/interiorThresholds";
import { figureShadow, lightAmount } from "../courtyard/nightLighting";

it.each(["office", "warehouse", "garage", "nightclub"] as const)(
  "clips %s header light to exterior sills and their adjoining room",
  (recipe) => {
    for (const seed of [4, 5, 9]) {
      const arena = composeScene(recipe, seed).layout.arena;
      const saved = JSON.stringify(arena);
      const env = arena.environment!;
      const outside = env.interior!.connections.filter((c) => c.to === "outside");
      const lamps = thresholdLights(arena);
      expect(lamps.length).toBeGreaterThan(0);
      expect(lamps).toHaveLength(2 * outside.length);
      for (const c of outside) {
        const [door, room] = lamps.filter((l) => l.id === c.zoneId);
        expect(door!.bounds).toEqual(env.zones.find((z) => z.id === c.zoneId)!.rect);
        expect(room!.bounds).toEqual(env.zones.find((z) => z.id === c.from)!.rect);
        expect(lightAmount(door!, door!.centre)).toBeGreaterThan(0);
        expect(lightAmount(room!, door!.centre)).toBe(0);
        for (const lamp of [door!, room!])
          expect(lightAmount(lamp, { x: lamp.bounds.x - 0.01, y: lamp.centre.y })).toBe(0);
      }
      expect(JSON.stringify(arena)).toBe(saved);
    }
  },
);

it("leaves outdoor entrances alone, blends opposing lights and limits the cast to the actor's tile", () => {
  expect(thresholdLights(composeScene("intersection", 8).layout.arena)).toEqual([]);
  const centre = { x: 3, y: 3 };
  const pool = {
    kind: "pool" as const,
    centre,
    radius: 10,
    intensity: 0.8,
    color: [1, 1, 1] as const,
  };
  const feet = { x: 7, y: 3 };
  expect(figureShadow([pool], centre)).toBeNull();
  expect(figureShadow([pool, { ...pool, centre: { x: 11, y: 3 } }], feet)).toBeNull();
  const cast = figureShadow([pool], feet)!;
  expect(cast.end.y).toBe(feet.y);
  expect(cast.end.x).toBeGreaterThan(feet.x);
  expect(cast.end.x).toBeLessThan(feet.x + 1);
  expect(figureShadow([{ ...pool, bounds: { ...centre, width: 2, height: 2 } }], feet)).toBeNull();
});

it("keeps the silhouette, alpha and adjoining atlas frames intact under rim lighting", () => {
  const width = CHARACTER_FRAME.size * 2;
  const image = { data: new Uint8ClampedArray(width * 5 * 4).fill(75) };
  image.data[3] = 0;
  const before = image.data.slice();
  const ctx = {
    canvas: { width, height: 5 },
    getImageData: () => image,
    putImageData: () => {},
  } as unknown as CanvasRenderingContext2D;
  finishFigure(ctx, "mercenary");
  const alpha = (arr: Uint8ClampedArray) => arr.filter((_, i) => i % 4 === 3);
  expect(alpha(image.data)).toEqual(alpha(before));
  expect(image.data[0]).toBe(before[0]);
  const edge = 4 * (width * 4 + CHARACTER_FRAME.size);
  expect(image.data[edge + 2]).toBeGreaterThan(image.data[edge + 4 * 4 + 2]!);
  expect(image.data[edge + 2]).toBe(image.data[width * 4 * 4 + 2]);
});
