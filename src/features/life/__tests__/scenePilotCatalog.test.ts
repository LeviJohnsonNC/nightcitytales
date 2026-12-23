import { statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import catalog from "../../../../docs/life-screen/phase-three/catalog.json";
import { sceneArt } from "@/features/chargen/art";

describe("Life pilot artwork catalog", () => {
  it("has 48 unique illustration slots, each with two local responsive files", () => {
    expect(catalog.images).toHaveLength(48);
    expect(new Set(catalog.images.map((entry) => entry.slot)).size).toBe(48);
    for (const subject of ["named-place", "reusable-room", "recurring-person", "turning-point"])
      expect(catalog.images.filter((entry) => entry.subject === subject)).toHaveLength(12);
    for (const entry of catalog.images) {
      const art = sceneArt(entry.slot, "");
      expect(art.src).toEqual(entry.asset);
      expect(art.alt).toEqual(entry.alt);
      for (const [width, suffix, budget] of [
        [1024, "", 350_000],
        [512, "-512", 150_000],
      ] as const) {
        const url = entry.asset.replace(".webp", suffix + ".webp");
        const file = resolve(process.cwd(), "public" + url);
        const bytes = statSync(file).size;
        expect(bytes).toBe(entry.bytes[width]);
        expect(bytes).toBeLessThanOrEqual(budget);
        expect(art.srcSet).toContain(`${url} ${width}w`);
      }
    }
  });
});
