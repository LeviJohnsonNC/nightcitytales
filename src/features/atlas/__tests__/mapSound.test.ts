import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { directory } from "../directory";
import { mapSpace, mapClip, type MapBed, type MapCue } from "../mapSound";
import { frameBudget } from "../scene/frameBudget";

const sites = directory({});
const bed = (key: string, minute = 1260) => mapSpace(sites.get(key), minute).bed;

describe("the map's audio palette", () => {
  it("hears the waterfront, the industrial yards, downtown and named clubs", () => {
    expect(bed("heywood_docks")).toBe("harbor");
    expect(bed("heywood_industrial_zone")).toBe("foundry");
    expect(bed("downtown")).toBe("downtown");
    expect(bed("the_hot_zone")).toBe("outskirts");
    expect(bed("d4")).toBe("afterhours");
    expect(bed("g6")).toBe("atlantis");
    expect(bed("t10")).toBe("xanadu");
    expect(mapSpace({ ...sites.get("d4")!, closed: true }, 1260).bed).toBe("outskirts");
    expect(bed("little_china")).toBe("street-night");
    expect(bed("little_china", 620)).toBe("street-day");
  });
  it("has verified game assets for every address and cue, with a bounded total transfer", () => {
    const clips = new Set<MapBed | MapCue>(["tap", "lens", "arrive", "cab", "foot", "motor"]);
    for (const entry of sites.values())
      for (const minute of [445, 1330]) clips.add(mapSpace(entry, minute).bed);
    const catalog = JSON.parse(readFileSync("docs/city-in-motion/catalog.json", "utf8")) as {
      sounds: { asset: string; bytes: number; sha256: string }[];
    };
    let total = 0;
    const seen: string[] = [];
    for (const clip of clips) {
      const url = mapClip(clip);
      const data = readFileSync("public" + url);
      expect(data.length).toBeGreaterThan(2000);
      if (!url.startsWith("/audio/map-v1/")) continue;
      const item = catalog.sounds.find((row) => url.endsWith("/" + row.asset))!;
      expect(createHash("sha256").update(data).digest("hex")).toBe(item.sha256);
      expect(item.bytes).toBe(data.length);
      total += data.length;
      seen.push(item.asset);
    }
    expect(seen).toHaveLength(catalog.sounds.length);
    expect(total).toBeLessThan(1_000_000);
  });
});

describe("adaptive city rendering", () => {
  const frame = { width: 2440, height: 1400, flat: false };
  it("backs off on sustained load and conserves work with the camera still", () => {
    const b = frameBudget("auto", false);
    for (let i = 0; i < 4; i++) b.sample(83);
    expect(b.target(frame).level).toBe("full");
    for (let i = 0; i < 8; i++) b.sample(83);
    expect(b.target(frame)).toMatchObject({ level: "saver", details: false, mirrors: false });
    for (let i = 0; i < 6; i++) b.sample(83);
    expect(b.ambient()).toBe(false);
    expect(b.interval(true)).toBeLessThan(41);
  });
  it("recovers from a transient slowdown once and respects explicit and compact choices", () => {
    const b = frameBudget("auto", false);
    for (let attempt = 0; attempt < 2; attempt++) {
      for (let i = 0; i < 6; i++) b.sample(76);
      expect(b.target(frame).level).toBe("balanced");
      for (let i = 0; i < 120; i++) b.sample(33);
      expect(b.target(frame).level).toBe(attempt ? "balanced" : "full");
    }
    expect(frameBudget("auto", true).target(frame).level).toBe("balanced");
    expect(frameBudget("high", true).target(frame).level).toBe("high");
    const result = frameBudget("saver", false).target(frame);
    expect(result.width * result.height).toBeLessThan(702000);
  });
});
