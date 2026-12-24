import { statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import waveTwo from "../../../../docs/life-screen/wave-two/catalog.json";
import { plannedSceneAreas, savedPilotArea } from "../sceneArea";
import { pilotRoomArt, pilotPerson } from "../scenePilot";
import { portraitOfCastName, portraitOfKeeper } from "../scenePortrait";
import { getPlace, type MadeUpRoom } from "@/engine";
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

describe("Life wave two artwork", () => {
  it("ships 144 unique additional paintings and responsive derivatives in the actual manifest", () => {
    expect(waveTwo.images).toHaveLength(144);
    expect(new Set([...catalog.images, ...waveTwo.images].map((entry) => entry.slot)).size).toBe(
      192,
    );
    expect(new Set(waveTwo.images.map((entry) => entry.masterSha256)).size).toBe(144);
    for (const [subject, count] of Object.entries({
      "named-place": 48,
      "reusable-room": 36,
      "recurring-person": 36,
      "turning-point": 24,
    })) {
      expect(waveTwo.images.filter((entry) => entry.subject === subject)).toHaveLength(count);
    }
    let bytes = 0;
    for (const entry of waveTwo.images) {
      const art = sceneArt(entry.slot, "");
      expect(art.src).toBe(entry.asset);
      expect(art.alt).toBe(entry.alt);
      expect(
        entry.styleReferences.some(
          (ref) => ref.startsWith("public/images/") && statSync(resolve(ref)).isFile(),
        ),
      ).toBe(true);
      for (const [width, suffix, limit] of [
        [1024, "", 350_000],
        [512, "-512", 150_000],
      ] as const) {
        const url = entry.asset.replace(".webp", suffix + ".webp");
        const size = statSync(resolve(process.cwd(), "public" + url)).size;
        expect(size).toBe(entry.bytes[width]);
        expect(size).toBeLessThanOrEqual(limit);
        expect(art.srcSet).toContain(`${url} ${width}w`);
        bytes += size;
      }
      const allowed = entry.allowed;
      if (entry.subject === "named-place") {
        const place = allowed.place!;
        const area = { id: allowed.area!, name: allowed.name! };
        expect(plannedSceneAreas(place)).toContainEqual(area);
        const venue = getPlace(place)!.name;
        expect(savedPilotArea(place, venue, `${venue}, ${area.name}`)).toEqual(area);
      } else if (entry.subject === "reusable-room") {
        const room = { ...allowed, name: "Test room", things: [] } as MadeUpRoom;
        expect(pilotRoomArt(room)?.src).toBe(entry.asset);
      }
    }
    expect(bytes).toBe(waveTwo.encodedBytes);
  });

  it("keeps known identities while rotating reference-matched portraits", () => {
    expect(portraitOfKeeper("street@o3", "Mama Ishii", 1)?.artwork.src).toBe(
      "/images/keepers/street-o3.webp",
    );
    expect(portraitOfKeeper("street@o3", "Mama Ishii", 2)?.artwork.src).toBe(
      "/images/life-wave-two-v1/keeper-street-o3-2.webp",
    );
    expect(portraitOfCastName("Yuri Pastrana", 3)?.artwork.src).toBe(
      "/images/life-wave-two-v1/cast-yuri-pastrana-3.webp",
    );
    expect(pilotPerson("g6", "lenora", 1)?.artwork.src).toBe(
      "/images/life-wave-two-v1/venue-g6-lenora-primary.webp",
    );
    expect(pilotPerson("g6", "lenora", 2)?.artwork.src).toBe(
      "/images/life-wave-two-v1/venue-g6-lenora-alternate.webp",
    );
    expect(pilotPerson("t10", "lenora")).toBeNull();
  });
});
