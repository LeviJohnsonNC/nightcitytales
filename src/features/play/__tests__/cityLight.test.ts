import { describe, it, expect } from "vitest";
import { DISTRICTS, type Arena } from "@/engine";
import { placeScene, ownGround, groundScene } from "@/engine/placeLayout";
import { rainWetness, standingWater } from "../courtyard/afterRain";
import { dropsFor, vapourFor } from "../courtyard/atmosphere";
import { obstacles, onFigure } from "../courtyard/castLight";
import { dressingLights } from "../courtyard/composedGround";
import { floorReturn } from "../courtyard/floorReturns";
import { industrialLights } from "../courtyard/industrialFinish";
import { thresholdLights } from "../courtyard/interiorThresholds";
import { nightclubLights } from "../courtyard/nightclubFinish";
import { nightFor, figureShadow } from "../courtyard/nightLighting";
import { officeLights } from "../courtyard/officeFinish";
import { thingLights } from "../courtyard/outdoorLight";
import { PLACE_LOOKS } from "../courtyard/placeLook";

const places = DISTRICTS.flatMap((d) => d.locations.map((p) => p.key));
const outside = places.filter(ownGround);

describe("after dark across the atlas", () => {
  it("uses the actual roofline outside, full height partitions inside and skips mesh", () => {
    const arena = placeScene("a11").layout.arena;
    const env = arena.environment!;
    const wall = env.structures.find((s) => s.style === "interior-wall")!;
    const sample: Arena = {
      ...arena,
      environment: {
        ...env,
        props: [],
        structures: [
          wall,
          { ...wall, style: "warehouse", height: 7.5 },
          { ...wall, style: "mesh-fence", height: 2 },
          { ...wall, style: "shop", height: 2.5 },
        ],
      },
    };
    expect(obstacles(sample, new Set()).map((b) => b.height)).toEqual([3, 7.5, 2.5]);
  });
  it("preserves fill and finite shadows at every start, including under damaged lights", () => {
    for (const key of places) {
      const arena = placeScene(key).layout.arena;
      const env = arena.environment!;
      const look = PLACE_LOOKS[key];
      const night = nightFor(env, look)!;
      const lamps = [
        ...officeLights(env, look),
        ...industrialLights(env, look),
        ...nightclubLights(env, look),
        ...thresholdLights(arena, look),
        ...dressingLights(env, night, new Set()),
        ...thingLights(arena),
      ];
      const film = floorReturn(arena, look);
      if (env.interior) {
        expect(standingWater(arena), key).toBeNull();
        expect(dropsFor(arena), key).toEqual([]);
        expect(vapourFor(arena), key).toEqual([]);
      }
      for (const powered of [true, false]) {
        const gone = powered ? new Set<string>() : new Set(arena.cover?.map((c) => c.id));
        const blockers = obstacles(arena, gone);
        for (const at of [arena.playerStart, ...arena.hostileSlots]) {
          const { low, high } = onFigure(
            arena,
            blockers,
            at,
            night.ambient,
            lamps,
            night.gain,
            powered,
          );
          expect(
            high.every((v, i) => v >= 0.52 && v >= low[i]! && v <= 1.25),
            key,
          ).toBe(true);
          const shadow = figureShadow(lamps, at, blockers);
          if (shadow) {
            const { end, alpha } = shadow;
            expect(Math.hypot(end.x - at.x, end.y - at.y), key).toBeLessThanOrEqual(0.861);
            expect(alpha > 0 && alpha <= 0.36, key).toBe(true);
          }
          const shine = film?.(at.x, at.y) ?? 0;
          expect(shine >= 0 && shine <= 1, key).toBe(true);
        }
      }
    }
  }, 15_000);
  it("only splashes on the paved paths and the fountain square in a grassy park", () => {
    const park = groundScene("g11", { at: "here", things: [], weather: "rain" }).layout.arena;
    const drops = dropsFor(park);
    expect(drops.length).toBeGreaterThan(0);
    const walks = park.environment!.zones.filter(
      (z) => z.kind === "sidewalk" || z.kind === "frontage",
    );
    const paved = (x: number, y: number) =>
      walks.some(({ rect: r }) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
    expect(drops.every(({ x, y }) => paved(x, y))).toBe(true);
    const water = standingWater(park)!;
    const shine = floorReturn(park)!;
    for (let x = 0.5; x < park.extent.width; x++) {
      for (let y = 0.5; y < park.extent.height; y++) {
        expect(water(x, y)).toBe(paved(x, y) ? rainWetness(x, y) : 0);
        expect(shine(x, y) > 0).toBe(water(x, y) > 0);
      }
    }
  });
  it.each(["day", "night"] as const)(
    "keeps rain and standing water on the receiving surface by %s",
    (hour) => {
      function check(arena: Arena, key: string) {
        const env = arena.environment!;
        const wet = standingWater(arena);
        const shine = floorReturn(arena);
        const drops = dropsFor(arena);
        expect(!!shine, key).toBe(!!wet);
        if (env.outdoors?.weather !== "rain" || !wet) expect(drops, key).toHaveLength(0);
        if (env.outdoors?.weather === "dry") expect(wet, key).toBeNull();
        for (const { x, y } of drops) {
          expect(wet!(x, y), key).toBeGreaterThanOrEqual(0.28);
          expect(shine!(x, y), key).toBeGreaterThan(0);
        }
        expect(drops.length, key).toBeLessThanOrEqual(48);
        expect(vapourFor(arena).length, key).toBeLessThanOrEqual(3);
      }
      for (const key of outside) {
        for (const weather of ["dry", "rain"] as const) {
          check(groundScene(key, { at: "here", things: [], weather }, hour).layout.arena, key);
        }
      }
    },
    15_000,
  );
});
