import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { HOME_PLANS, type CityView } from "@/engine/homeRoom";
import { windowView } from "../stage/shell";

const districts = { sprawl: 1, towers: 1, neon: 1, water: 1, stacks: 1 } satisfies Record<
  CityView,
  1
>;
describe("the city through the glass", () => {
  it.each(Object.entries(HOME_PLANS))("spreads the city across the windows of %s", (_, plan) => {
    const row = plan.windows
      .filter((w) => w.side === "back")
      .slice()
      .sort((a, b) => a.at - b.at);
    for (const w of plan.windows) {
      const uv = windowView(plan, w);
      expect(uv.u).toBeGreaterThan(0);
      expect(uv.v).toBeGreaterThan(0);
      expect(uv.u + uv.w).toBeLessThan(1);
      expect(uv.v + uv.h).toBeLessThan(1);
      expect((2 * uv.w) / uv.h).toBeCloseTo(w.wide / ((w.to ?? 2) - (w.from ?? 1)));
    }
    const start = row[0]!,
      a = windowView(plan, start);
    const ppm = a.w / start.wide;
    for (const w of row.slice(1)) {
      const b = windowView(plan, w);
      expect(b.u).toBeGreaterThan(a.u + a.w);
      expect(b.u - a.u).toBeCloseTo((w.at - start.at) * ppm);
      expect(b.v - a.v).toBeCloseTo(((start.to ?? 2) - (w.to ?? 2)) * ppm * 2);
    }
  });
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
