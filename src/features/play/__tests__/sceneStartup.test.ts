import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { placeScene } from "@/engine/placeLayout";
import { PLACE_LOOKS } from "../courtyard/placeLook";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { composeScene, madeUpScene, composeLifeFight } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { buildScene } from "../courtyard/sceneBuild";
import { loadSceneSources } from "../courtyard/sceneSources";
import { wallPaintBounds } from "../courtyard/composedEnvironment";
import { valueNoise } from "../courtyard/groundReflection";
import { hash } from "../courtyard/frontage";
import { scenePropKeys, streetPropFiles } from "../courtyard/streetPropArt";

const PEOPLE = vi.hoisted(() => new Map());
vi.mock("../people/peopleAtlas", () => ({ paintPeople: async () => PEOPLE }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function roomSources(locationKey: string, scene = placeScene(locationKey)) {
  return loadSceneSources(sceneReviewEncounter(scene, false, locationKey));
}

describe("scenic startup", () => {
  it("returns control between expensive steps and stops immediately when the board is retired", async () => {
    let elapsed = 0,
      retired = false;
    vi.spyOn(performance, "now").mockImplementation(() => elapsed);
    const stages: string[] = [];
    function* paint() {
      stages.push("atlas");
      elapsed += 20;
      yield;
      stages.push("environment");
    }
    await buildScene(
      paint(),
      () => retired,
      async () => {
        stages.push("input");
        retired = true;
      },
    );
    expect(stages).toEqual(["atlas", "input"]);
  });

  it("completes short steps together and propagates a rendering error to the diagram fallback", async () => {
    vi.spyOn(performance, "now").mockReturnValue(0);
    const pause = vi.fn(async () => {});
    function* paint() {
      yield;
      throw new Error("lost context");
    }
    await expect(buildScene(paint(), () => false, pause)).rejects.toThrow("lost context");
    expect(pause).not.toHaveBeenCalled();
  });

  it("decodes shared damage strips once and lets procedural art take over if a painting fails", async () => {
    const files: string[] = [];
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        async decode() {
          files.push(this.src);
          if (this.src.includes("/street-props/")) throw new Error("offline");
        }
      },
    );
    const live = { layout: composeScene("garage", 4).layout } as LiveEncounter;
    const { sheets, streetProps, people } = await loadSceneSources(live);
    const strips = streetProps.filter((file) => file.kind === "workbench");
    expect(strips).toHaveLength(3);
    expect(files.filter((url) => url === strips[0]!.url)).toHaveLength(1);
    expect(new Set(files).size).toBe(files.length);
    expect(strips.some(({ key }) => sheets.has(key))).toBe(false);
    expect(people).toBe(PEOPLE);
  });

  it("loads one small picture for the actual venue, keeping the two bespoke rooms separate", async () => {
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        async decode() {}
      },
    );
    for (const key of Object.keys(PLACE_LOOKS)) {
      const { tiles, signatureArt } = await roomSources(key);
      if (key === "c2" || key === "d4") {
        expect(tiles.grain).toBeUndefined();
        expect(signatureArt.gallery).toBeUndefined();
        expect(signatureArt.continental ?? signatureArt.totentanz).toBeDefined();
      } else {
        expect(tiles.grain?.src, key).toBe("/images/combat/places/grain.webp");
        const url = signatureArt.gallery?.src;
        expect(url, key).toMatch(/^\/images\/places\/.+-640\.webp$/);
        expect(existsSync("public" + url), key).toBe(true);
      }
    }
    const upstairs = madeUpScene("g2", { kind: "flat", name: "Upstairs", things: [] });
    const { tiles, signatureArt } = await roomSources("g2", upstairs);
    expect(tiles.grain).toBeDefined();
    expect(signatureArt.gallery).toBeUndefined();
  });

  it("retains the Life location in a playable test fight, without a separate review selection", async () => {
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        async decode() {}
      },
    );
    const scene = composeLifeFight({
      id: "review",
      locationKey: "g2",
      name: "Air",
      where: "",
      fight: {
        against: [{ id: "guard", name: "Guard", kind: "pistol" }],
        others: [],
        crowd: "few",
        wants: "beat",
      },
    });
    const { look, signatureArt } = await loadSceneSources(sceneReviewEncounter(scene));
    expect(look?.name).toBe("Air");
    expect(signatureArt.gallery?.src).toBe("/images/places/air-640.webp");
  });

  it("keeps a fight playable when both optional room images fail", async () => {
    vi.stubGlobal(
      "Image",
      class {
        src = "";
        async decode() {
          if (this.src.includes("/places/")) throw new Error("offline");
        }
      },
    );
    const { tiles, signatureArt, look } = await roomSources("g2");
    expect(look?.name).toBe("Air");
    expect(tiles.grain).toBeUndefined();
    expect(signatureArt.gallery).toBeUndefined();
    expect(tiles["facade-concrete"]).toBeDefined();
  });

  it("keeps all three damage states, the painted car and its fallback in the saved orientation", () => {
    const keys = scenePropKeys(
      [{ art: "sedan-cabin", rotation: 90, clusterId: "car" }],
      new Map([["car", "charcoal"]]),
    );
    const files = streetPropFiles(["sedan-cabin"], keys);
    expect(files.flatMap((file) => file.textures).sort()).toEqual([
      "prop-sedan-cabin-damaged-90",
      "prop-sedan-cabin-damaged-90~charcoal",
      "prop-sedan-cabin-intact-90",
      "prop-sedan-cabin-intact-90~charcoal",
      "prop-sedan-cabin-wrecked-90",
    ]);
  });

  it("crops a cutaway with room for light spill while keeping the building's device-pixel grid", () => {
    const building = { x: -3.2, y: 7.5, width: 600, height: 400 };
    const part = { x: 100.7, y: 121, width: 120, height: 150 };
    for (const scale of [1, 1.5, 2]) {
      const box = wallPaintBounds(building, part, scale);
      expect(box.width).toBeLessThan(180);
      expect(box.height).toBeLessThan(210);
      expect(box.x).toBeLessThanOrEqual(part.x - 16);
      expect(box.y).toBeLessThanOrEqual(part.y - 16);
      expect(box.x + box.width).toBeCloseTo(part.x + part.width + 16);
      expect(box.y + box.height).toBeCloseTo(part.y + part.height + 16);
      for (const delta of [box.x - building.x, box.y - building.y])
        expect((delta * scale) / 8).toBeCloseTo(Math.round((delta * scale) / 8));
      expect(wallPaintBounds(building, building, scale)).toEqual(building);
    }
  });

  it("keeps the exact reflection noise when revisiting a cell, even across negative coordinates", () => {
    const smooth = (v: number) => v * v * (3 - 2 * v);
    const fields = [91, 113].map((seed) => ({ seed, sample: valueNoise(seed) }));
    for (const [x, y] of [
      [-5.1, 1.8],
      [-5.05, 1.81],
      [0, 0],
      [0.5, -1.2],
      [1, -1.2],
      [1.02, -2.02],
      [-5.1, 1.8],
    ] as const) {
      const i = Math.floor(x),
        j = Math.floor(y),
        a = smooth(x - i),
        b = smooth(y - j);
      for (const { seed, sample } of fields)
        expect(sample(x, y)).toBe(
          hash(i, j, seed) * (1 - a) * (1 - b) +
            hash(i + 1, j, seed) * a * (1 - b) +
            hash(i, j + 1, seed) * (1 - a) * b +
            hash(i + 1, j + 1, seed) * a * b,
        );
    }
  });
});
