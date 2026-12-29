import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { everyDoor } from "@/engine";
import { cameraAt, paintingAt } from "../descentRender";
import { homeOnMap } from "../cityLights";
import { windowArt } from "../windows";
import {
  CITY_END_MS,
  SEARCH_END_MS,
  ROOF_MS,
  DIVE_END_MS,
  CHOICES_MS,
  beatAt,
  virtualTime,
  populationAt,
} from "../descentTimeline";

describe("from Enter to the four doors", () => {
  it("starts in the city, gives the name a clean read, and lands within seven seconds", () => {
    expect(beatAt(0)).toBe("city");
    expect(beatAt(1500)).toBe("pin");
    expect(ROOF_MS - SEARCH_END_MS).toBeGreaterThanOrEqual(1300);
    expect(beatAt(3200)).toBe("roof");
    expect(beatAt(4600)).toBe("room");
    expect(CHOICES_MS).toBeLessThan(7000);
    expect(beatAt(7000)).toBe("hold");
  });
  it("stays wide through a slow save, and goes straight inside after a late address", () => {
    expect(virtualTime(8100, false)).toBe(CITY_END_MS);
    expect(beatAt(virtualTime(8100, true))).toBe("hold");
  });
  it("holds every home at the same point in both shots, covering every edge of the viewport", () => {
    const doors = new Set(
      ["media", "exec"].flatMap((role) => everyDoor(role).map((door) => door.placeKey)),
    );
    expect(doors.size).toBeGreaterThanOrEqual(46);
    for (const key of doors) {
      const window = windowArt(key)!;
      const onMap = homeOnMap(key, null)!;
      expect(window, key).toBeTruthy();
      expect(existsSync("public" + window.src), key).toBe(true);
      for (const [width, height] of [
        [320, 568],
        [1440, 900],
        [844, 390],
        [768, 1024],
        [2560, 1080],
      ] as const) {
        const map = cameraAt(ROOF_MS, onMap, width, height);
        const art = paintingAt(ROOF_MS, window.focus, 1.5, width, height);
        expect(map.left + onMap.u * map.w).toBeCloseTo(art.left + (art.w * window.focus[0]) / 100);
        expect(map.top + onMap.v * map.h).toBeCloseTo(art.top + (art.h * window.focus[1]) / 100);
        expect(
          Math.max(art.left, art.top, width - art.w - art.left, height - art.h - art.top),
        ).toBeLessThan(0.001);
      }
    }
  });
});

describe("the population counter", () => {
  const counts = [1_400_000, 180_000, 9_000, 600, 1];

  it("holds at the whole city, then falls through every step to one", () => {
    expect(populationAt(0, 7_000_000, counts)).toBe(7_000_000);
    expect(populationAt(CITY_END_MS - 1, 7_000_000, counts)).toBe(7_000_000);
    let last = 7_000_000;
    for (let ms = CITY_END_MS; ms <= SEARCH_END_MS; ms += 50) {
      const n = populationAt(ms, 7_000_000, counts);
      expect(n).toBeLessThanOrEqual(last);
      last = n;
    }
    expect(populationAt(SEARCH_END_MS, 7_000_000, counts)).toBe(1);
    expect(populationAt(DIVE_END_MS, 7_000_000, counts)).toBe(1);
  });
});
