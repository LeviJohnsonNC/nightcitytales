import { describe, expect, it } from "vitest";
import { composeScene, type SceneStructure } from "@/engine";
import { lightPassages, interiorThresholds } from "../courtyard/interiorThresholds";
import { streetWindows } from "../courtyard/streetWindows";
import { faceOpenings } from "../courtyard/buildingFaces";
import { exposedSpans, edgeFrame } from "../courtyard/frontage";
import {
  lengthTints,
  lightAmount,
  nightFor,
  propTints,
  type PoolLight,
} from "../courtyard/nightLighting";
import { containerPaints } from "../courtyard/openPropArt";
import { pointLights, lightOnFace, type PointLight } from "../courtyard/wallLight";
import { industrialLights } from "../courtyard/industrialFinish";
import { nightclubLights } from "../courtyard/nightclubFinish";
import { officeLights } from "../courtyard/officeFinish";

describe("lighting the saved scene", () => {
  it.each(["warehouse", "garage", "office", "nightclub"] as const)(
    "carries the %s fixtures onto the facing walls",
    (recipe) => {
      const env = composeScene(recipe, 4).layout.arena.environment!;
      const before = JSON.stringify(env);
      const fixtures = [...industrialLights(env), ...officeLights(env), ...nightclubLights(env)];
      const lamps = pointLights(env, [], nightFor(env)!, fixtures);
      expect(lamps).toHaveLength(fixtures.length);
      const walls = env.structures.filter((s) => s.style === "interior-wall");
      expect(
        walls.some((s) =>
          lamps.some(
            (l) =>
              lightOnFace(s, "north", l, env.structures) ||
              lightOnFace(s, "east", l, env.structures),
          ),
        ),
      ).toBe(true);
      expect(JSON.stringify(env)).toBe(before);
    },
  );

  it("clips the wash to the lamp's room on a shared wall and rejects the next partition", () => {
    const wall: SceneStructure = {
      rect: { x: 0, y: 8.75, width: 20, height: 0.5 },
      id: "divider",
      label: "Wall",
      height: 2.5,
      style: "interior-wall",
      blocksMovement: true,
      blocksShots: true,
    };
    const light: PointLight = {
      at: { x: 4, y: 6 },
      z: 3,
      color: [1, 0.6, 0.2],
      intensity: 0.7,
      radius: 12,
      bounds: { x: 0, y: 0, width: 8, height: 8 },
    };
    const hit = lightOnFace(wall, "north", light, [wall]);
    expect(hit?.hi).toBe(8.75);
    expect(hit?.lo).toBe(0);
    expect(hit?.peak).toBeGreaterThan(0);
    const far = { ...wall, rect: { ...wall.rect, y: 12 } };
    expect(lightOnFace(far, "north", light, [wall, far])).toBeUndefined();
    expect(lightOnFace(wall, "north", { ...light, at: { x: 4, y: 11 } }, [wall])).toBeUndefined();
  });

  it("tapers a loading strip at the open edge and keeps its full reach down the dock", () => {
    const env = composeScene("warehouse", 4).layout.arena.environment!;
    const strip = industrialLights(env).find((l) => l.spreadY)!;
    const half = strip.bounds.height / 2;
    const { x, y } = strip.centre;
    expect(lightAmount(strip, { x, y })).toBe(strip.intensity);
    expect(lightAmount(strip, { x, y: y - half + 0.01 })).toBeLessThan(0.001);
    expect(lightAmount(strip, { x: x + half, y })).toBeGreaterThan(0.1);
  });

  it("leaves carpet diffuse while catching highlights in glass and polished wood", () => {
    const office = composeScene("office", 4).layout.arena.environment!;
    const panels = officeLights(office);
    const workspace = office.zones.find((z) => z.kind === "workspace")!;
    expect(panels.some((l) => l.bounds === workspace.rect && !l.finish)).toBe(true);
    expect(panels.some((l) => l.finish === "timber")).toBe(true);
    const club = composeScene("nightclub", 4).layout.arena.environment!;
    expect(nightclubLights(club).some((l) => l.finish === "glass")).toBe(true);
  });

  it("lights opposite ends of a prop independently and keeps wrecks low", () => {
    const night = nightFor(composeScene("garage", 4).layout.arena.environment!)!;
    const warm: PoolLight = {
      kind: "pool",
      centre: { x: 1, y: 1 },
      color: [1, 0, 0],
      intensity: 0.24,
      radius: 2,
    };
    const cool: PoolLight = { ...warm, centre: { x: 3, y: 3 }, color: [0, 0, 1] };
    const rect = { x: 1, y: 1, width: 2, height: 2 };
    const [left, right, base] = propTints(night, [warm, cool], [], rect, false);
    expect(left >> 16).toBeGreaterThan(right >> 16);
    expect(right & 255).toBeGreaterThan(left & 255);
    expect(base >> 16).toBeLessThan(left >> 16);
    expect(propTints(night, [warm, cool], [], rect, true)[0] >> 16).toBeLessThan(left >> 16);
  });
});

describe("something long, lit a length at a time", () => {
  const night = nightFor(composeScene("garage", 4).layout.arena.environment!)!;
  const lamp: PoolLight = {
    kind: "pool",
    centre: { x: 5, y: 5 },
    color: [1, 0.6, 0.3],
    intensity: 0.24,
    radius: 5,
  };
  it.each(["x", "y"] as const)("agrees where one length meets the next, along %s", (along) => {
    // The next one is drawn half a picture across, and this much of one down.
    const down = along === "x" ? 0.2 : -0.2;
    const rects = [0, 1, 2].map((i) => ({
      x: along === "x" ? 2 + i * 2 : 4,
      y: along === "y" ? 2 + i * 2 : 4,
      width: 2,
      height: 2,
    }));
    const red = (tints: readonly number[], u: number, v: number) => {
      const [a, b, c, d] = tints.map((t) => t >> 16) as [number, number, number, number];
      return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    };
    const seams = (tints: (readonly number[])[]) =>
      [0, 1].flatMap((i) =>
        [0.4, 0.6, 0.8].map((v) =>
          Math.abs(red(tints[i]!, 0.5, v) - red(tints[i + 1]!, 0, v - down)),
        ),
      );
    const most = Math.max(
      ...seams(rects.map((r) => lengthTints(night, [lamp], [], r, false, along, down))),
    );
    // Each lit by itself, as a desk is, the same box is three different colors.
    const alone = Math.max(...seams(rects.map((r) => propTints(night, [lamp], [], r, false))));
    expect(most).toBeLessThan(alone);
    expect(most).toBeLessThan(20);
  });
  it("paints every box in a yard one color from end to end", () => {
    const box = (clusterId: string) =>
      (["container-a", "container-b", "container-c"] as const).map((art) => ({ art, clusterId }));
    const paints = containerPaints([...box("one"), ...box("two"), { art: "desk", clusterId: "d" }]);
    expect([...paints.keys()]).toEqual(["one", "two"]);
    expect(paints.get("one")).not.toBe(paints.get("two"));
  });
});

describe("street window lighting", () => {
  it.each(["residential", "alley"] as const)(
    "only uses exposed %s glazing with a repeatable selection",
    (recipe) => {
      for (const seed of [1, 4, 8]) {
        const env = composeScene(recipe, seed).layout.arena.environment!;
        const saved = JSON.stringify(env);
        const windows = streetWindows(env);
        expect(windows).toEqual(streetWindows(env));
        expect(windows.length).toBeGreaterThan(0);
        for (const { structure, edge, opening, pool } of windows) {
          expect(faceOpenings(structure, edge, env.entrances)).toContainEqual(opening);
          expect(
            exposedSpans(structure, edge, env.structures).some(
              ([a, b]) => a <= opening.s0 && b >= opening.s1,
            ),
          ).toBe(true);
          expect(opening.kind).toBe(recipe === "alley" ? "clerestory" : "bay");
          if (recipe === "alley") expect(pool).toBeUndefined();
          else
            expect(pool?.centre).toEqual(
              edgeFrame(structure.rect, edge).world((opening.s0 + opening.s1) / 2, 0.1),
            );
        }
        expect(JSON.stringify(env)).toBe(saved);
      }
    },
  );
  it("keeps the commercial window and shop lighting independent", () => {
    expect(streetWindows(composeScene("intersection", 8).layout.arena.environment!)).toEqual([]);
  });
});

it("lets a real strip reach the open service passage, respecting a shutter on the same tile", () => {
  const arena = composeScene("garage", 4).layout.arena;
  const env = arena.environment!;
  const lamps = industrialLights(env);
  const opening = interiorThresholds(arena).find((t) => t.role === "passage")!.opening;
  const p = { x: opening.x + opening.width / 2, y: opening.y + opening.height / 2 };
  const reaches = (lights: typeof lamps) => lights.some((l) => lightAmount(l, p) > 0);
  expect(reaches(lamps)).toBe(false);
  const lit = lightPassages(arena, lamps);
  expect(lit).toHaveLength(lamps.length);
  expect(reaches(lit)).toBe(true);
  expect(reaches(lamps)).toBe(false);
  const closed = {
    ...arena,
    environment: {
      ...env,
      structures: [
        ...env.structures,
        { ...env.structures[0]!, rect: { ...opening, width: 0.5 }, blocksShots: true },
      ],
    },
  };
  expect(reaches(lightPassages(closed, lamps))).toBe(false);
});
