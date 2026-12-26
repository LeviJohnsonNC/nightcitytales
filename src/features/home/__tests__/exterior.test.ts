import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { CityView } from "@/engine/homeRoom";

const districts = { sprawl: 1, towers: 1, neon: 1, water: 1, stacks: 1 } satisfies Record<
  CityView,
  1
>;
describe("the city through the glass", () => {
  it.each(Object.keys(districts))(
    "pairs night with a brighter day on the %s sheet",
    async (key) => {
      const file = readFileSync(`public/images/after-dark/${key}.webp`);
      expect(file.length).toBeLessThan(200 * 1024);
      const sheet = sharp(file);
      const { width, height, format } = await sheet.metadata();
      expect(format).toBe("webp");
      expect(width).toEqual(height);
      expect(width).toBeLessThanOrEqual(1024);
      expect(height % 2).toEqual(0);
      const light = async (top: number) => {
        const pixels = await sheet
          .clone()
          .extract({ left: 0, top, width, height: height / 2 })
          .resize(32, 16)
          .greyscale()
          .raw()
          .toBuffer();
        return pixels.reduce((sum, v) => sum + v, 0) / pixels.length;
      };
      expect(await light(height / 2)).toBeGreaterThan((await light(0)) + 25);
    },
  );
});
