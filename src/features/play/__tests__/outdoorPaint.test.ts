/** What an alley and a street are painted with, worked out from the map and what was said. */
import { describe, expect, it } from "vitest";
import {
  composeOutdoors,
  groundScene,
  OUTDOOR_LIGHTS,
  OUTDOOR_STATES,
  OUTDOOR_WALLS,
  type FightGround,
  type OutdoorHour,
  type OutdoorLook,
} from "@/engine";
import { backLights } from "../courtyard/backFittings";
import { backFaces } from "../courtyard/backWalls";
import { nightFor } from "../courtyard/nightLighting";
import { isWet, thingLights, unlit } from "../courtyard/outdoorLight";

const alley = (n: number, said: Partial<FightGround> = {}, hour: OutdoorHour = "night") =>
  composeOutdoors("alley", 7919 * n, { things: [], ...said }, hour).layout.arena;
const MANY = Array.from({ length: 40 }, (_, i) => i + 1);

describe("the backs of the buildings", () => {
  it("are what was said, and the same on every visit", () => {
    for (const walls of OUTDOOR_WALLS)
      for (const state of OUTDOOR_STATES) {
        const faces = backFaces(alley(3, { walls, state }));
        expect(faces.length).toBeGreaterThan(1);
        for (const f of faces.filter((f) => f.onto === "lane")) expect(f.finish).toBe(walls);
        expect(backFaces(alley(3, { walls, state }))).toEqual(faces);
      }
  });

  it("draw a door only where the map has one", () => {
    for (const n of MANY) {
      const arena = alley(n);
      const doors = backFaces(arena).filter((f) => f.door !== undefined);
      const saved = new Set(arena.environment!.entrances!.map((e) => e.structureId));
      for (const f of doors) expect(saved).toContain(f.structure.id);
    }
  });

  it("keep everything on the wall it is on", () => {
    for (const n of MANY)
      for (const f of backFaces(alley(n))) {
        for (const w of f.windows) {
          expect(w.s0).toBeGreaterThanOrEqual(0);
          expect(w.s1).toBeLessThanOrEqual(f.length);
          expect(w.z1).toBeLessThanOrEqual(f.height);
        }
        for (const l of [...f.lamps, ...(f.sign ? [f.sign] : [])]) {
          expect(l.s).toBeGreaterThanOrEqual(0);
          expect(l.s).toBeLessThanOrEqual(f.length);
          expect(l.z).toBeLessThanOrEqual(f.height);
        }
      }
  });
});

describe("the light out there", () => {
  it("comes from something hanging on a wall, or from nothing", () => {
    for (const light of OUTDOOR_LIGHTS)
      for (const n of MANY.slice(0, 12)) {
        const faces = backFaces(alley(n, { light }));
        const { ground, walls } = backLights(faces);
        const hung = faces.reduce((sum, f) => sum + f.lamps.length + (f.sign ? 1 : 0), 0);
        expect(ground.length).toBeLessThanOrEqual(hung);
        expect(walls).toHaveLength(ground.length);
        if (light !== "dark") expect(ground.length, `${light} ${n}`).toBeGreaterThan(0);
      }
  });

  it("follows the hour, and never leaves anybody unreadable", () => {
    const at = (light: OutdoorLook["light"], hour: OutdoorHour) =>
      nightFor(alley(2, { light, weather: "dry" }, hour).environment!)!;
    const sum = (rgb: readonly number[]) => rgb.reduce((a, b) => a + b, 0);
    expect(sum(at("dark", "night").ambient)).toBeLessThan(sum(at("lamps", "night").ambient));
    expect(sum(at("dark", "night").ambient)).toBeGreaterThan(1.2);
    expect(sum(at("lamps", "day").ambient)).toBeGreaterThan(2.7);
    expect(at("lamps", "day").strength).toBeLessThan(0.5);
    expect(at("lamps", "night").strength ?? 1).toBe(1);
  });

  it("goes out along a street when somebody said so", () => {
    const street = (light: OutdoorLook["light"]) =>
      groundScene("g2", { at: "street", light, things: [] }, "night").layout.arena.environment!;
    expect(unlit(street("dark").outdoors)).toBe(true);
    expect(nightFor(street("dark"))!.streetLamp.intensity).toBe(0);
    expect(nightFor(street("lamps"))!.streetLamp.intensity).toBeGreaterThan(0);
  });

  it("is given off by the things that burn or glow, where they stand", () => {
    const arena = alley(5, { things: ["fire", "vending", "bags"] });
    const lights = thingLights(arena);
    expect(lights).toHaveLength(
      arena.environment!.props.filter((p) => ["fire-drum", "vending"].includes(p.art)).length,
    );
    const drum = arena.environment!.props.find((p) => p.art === "fire-drum")!;
    const r = arena.cover!.find((c) => c.id === drum.coverId)!.rect;
    expect(lights).toContainEqual(
      expect.objectContaining({ centre: { x: r.x + r.width / 2, y: r.y + r.height / 2 } }),
    );
    expect(thingLights(alley(5))).toEqual([]);
  });

  it("shines on the ground only where it is wet", () => {
    expect(isWet(alley(1, { weather: "dry" }).environment!.outdoors)).toBe(false);
    expect(isWet(alley(1, { weather: "rain" }).environment!.outdoors)).toBe(true);
    // Every street drawn before anybody could say is as wet as it was.
    expect(isWet(undefined)).toBe(true);
  });
});
