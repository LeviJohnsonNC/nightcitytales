import { statSync } from "node:fs";
import refresh from "../../../../docs/life-screen/art-refresh/catalog.json";
import waveSix from "../../../../docs/life-screen/wave-six/catalog.json";
import outdoorArt from "../../../../docs/life-screen/outdoor-art/catalog.json";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import waveFive from "../../../../docs/life-screen/wave-five/catalog.json";
import { flavorArt, type FlavorGender } from "@/features/cast/flavorArt";
import waveFour from "../../../../docs/life-screen/wave-four/catalog.json";
import { PLACES_WITH_ROOMS } from "@/engine/placeLayout";
import { NPC_DIRECTORY } from "@/features/cast/npcDirectory";
import { KEEPER_ART_READY } from "../shop/keeperArt";
import waveThree from "../../../../docs/life-screen/wave-three/catalog.json";
import waveTwo from "../../../../docs/life-screen/wave-two/catalog.json";
import { plannedSceneAreas, savedPilotArea } from "../sceneArea";
import { pilotRoomArt, pilotPerson } from "../scenePilot";
import { portraitOfCastName, portraitOfKeeper, portraitOfFace } from "../scenePortrait";
import { AREAS, DISTRICTS, getPlace, placeOpenGround, type MadeUpRoom } from "@/engine";
import { arrivalScene, environmentScene } from "../sceneEnvironment";
import type { CampaignEvent } from "@/lib/backend";
import catalog from "../../../../docs/life-screen/phase-three/catalog.json";
import { sceneArt } from "@/features/chargen/art";

const replacements = new Map(refresh.images.map((entry) => [entry.slot, entry]));

function currentAsset(entry: { slot: string; asset: string; alt: string }) {
  const replacement = replacements.get(entry.slot);
  if (replacement) expect(replacement.previousAsset).toBe(entry.asset);
  return replacement ?? entry;
}

describe("Life pilot artwork catalog", () => {
  it("has 48 unique illustration slots, each with two local responsive files", () => {
    expect(catalog.images).toHaveLength(48);
    expect(new Set(catalog.images.map((entry) => entry.slot)).size).toBe(48);
    for (const subject of ["named-place", "reusable-room", "recurring-person", "turning-point"])
      expect(catalog.images.filter((entry) => entry.subject === subject)).toHaveLength(12);
    for (const entry of catalog.images) {
      const art = sceneArt(entry.slot, "");
      const current = currentAsset(entry);
      expect(art.src).toEqual(current.asset);
      expect(art.alt).toEqual(current.alt);
      for (const [width, suffix, budget] of [
        [1024, "", 350_000],
        [512, "-512", 150_000],
      ] as const) {
        const url = entry.asset.replace(".webp", suffix + ".webp");
        const file = resolve(process.cwd(), "public" + url);
        const bytes = statSync(file).size;
        expect(bytes).toBe(entry.bytes[width]);
        expect(bytes).toBeLessThanOrEqual(budget);
        expect(art.srcSet).toContain(
          `${current.asset.replace(".webp", suffix + ".webp")} ${width}w`,
        );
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
      const current = currentAsset(entry);
      expect(art.src).toBe(current.asset);
      expect(art.alt).toBe(current.alt);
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
        expect(art.srcSet).toContain(
          `${current.asset.replace(".webp", suffix + ".webp")} ${width}w`,
        );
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
        expect(pilotRoomArt(room)?.src).toBe(current.asset);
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

describe("Life wave three artwork", () => {
  it("adds 200 unique illustrations that resolve through the shipping selectors", () => {
    const previous = [...catalog.images, ...waveTwo.images];
    expect(waveThree.images).toHaveLength(200);
    expect(new Set([...previous, ...waveThree.images].map(({ slot }) => slot)).size).toBe(392);
    expect(new Set(waveThree.images.map(({ masterSha256 }) => masterSha256)).size).toBe(200);
    for (const [subject, count] of Object.entries({
      "named-place": 80,
      "reusable-room": 64,
      "recurring-person": 56,
    })) {
      expect(waveThree.images.filter((entry) => entry.subject === subject)).toHaveLength(count);
    }
    let bytes = 0;
    for (const entry of waveThree.images) {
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
      } else if (allowed.kind === "cast") {
        expect(portraitOfCastName(allowed.name!, allowed.variant!)?.artwork.src).toBe(entry.asset);
      } else {
        expect(
          portraitOfKeeper(allowed.vendor!, allowed.name!, allowed.variant!)?.artwork.src,
        ).toBe(entry.asset);
      }
    }
    expect(bytes).toBe(waveThree.encodedBytes);
  });

  it("uses additional room conditions only when they match saved descriptions", () => {
    const workshop: MadeUpRoom = { name: "Workshop", kind: "workshop", things: [] };
    expect(pilotRoomArt(workshop)?.src).toBe("/images/life-refresh-v1/workshop-lamps-worn.webp");
    expect(pilotRoomArt({ ...workshop, light: "neon", state: "worn" })?.src).toBe(
      "/images/life-wave-three-v1/workshop-neon-worn.webp",
    );
    expect(pilotRoomArt({ ...workshop, state: "ruined" })?.src).toBe(
      "/images/life-wave-three-v1/workshop-dark-ruined.webp",
    );
    expect(pilotRoomArt({ ...workshop, light: "white", state: "ruined" })?.src).toBe(
      "/images/life-jobs-v2/workshop-white-ruined.webp",
    );
  });
});

describe("Life wave four artwork", () => {
  it("adds 200 unique images with real venue, condition and identity selection", () => {
    const previous = [...catalog.images, ...waveTwo.images, ...waveThree.images];
    expect(waveFour.images).toHaveLength(200);
    expect(new Set([...previous, ...waveFour.images].map(({ slot }) => slot)).size).toBe(592);
    expect(new Set(waveFour.images.map(({ masterSha256 }) => masterSha256)).size).toBe(200);
    for (const [subject, count] of Object.entries({
      "named-place": 120,
      "reusable-room": 40,
      "recurring-person": 40,
    })) {
      expect(waveFour.images.filter((entry) => entry.subject === subject)).toHaveLength(count);
    }
    let bytes = 0;
    for (const entry of waveFour.images) {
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
        expect(
          savedPilotArea(place, getPlace(place)!.name, `${getPlace(place)!.name}, ${area.name}`),
        ).toEqual(area);
      } else if (entry.subject === "reusable-room") {
        const room = { ...allowed, name: "Test room", things: [] } as MadeUpRoom;
        expect(pilotRoomArt(room)?.src).toBe(entry.asset);
      } else if (allowed.kind === "cast") {
        expect(portraitOfCastName(allowed.name!, allowed.variant!)?.artwork.src).toBe(entry.asset);
      } else {
        expect(
          portraitOfKeeper(allowed.vendor!, allowed.name!, allowed.variant!)?.artwork.src,
        ).toBe(entry.asset);
      }
    }
    expect(bytes).toBe(waveFour.encodedBytes);
  });

  it("covers every public floor-plan venue and alternate portraits for all standing cast and illustrated keepers", () => {
    for (const place of PLACES_WITH_ROOMS) {
      const known = plannedSceneAreas(place);
      expect(
        known.some(({ id }) => !!sceneArt(`life.area.${place}.${id}`, "").src),
        place,
      ).toBe(true);
    }
    for (const entry of NPC_DIRECTORY.filter(({ kind }) => kind === "cast")) {
      for (const day of [2, 3])
        expect(portraitOfCastName(entry.name, day)?.artwork.src).toMatch(
          /life-wave-(two|three|four)-v1/,
        );
    }
    for (const id of KEEPER_ART_READY) {
      for (const variant of [2, 3])
        expect(sceneArt(`life.keeper.${id}.${variant}`, "").src, id).toBeTruthy();
    }
  });

  it("matches maintained rooms in colored or dim light and filthy warm-lit rooms honestly", () => {
    const flat: MadeUpRoom = { name: "Home", kind: "flat", things: [] };
    expect(pilotRoomArt({ ...flat, light: "neon", state: "kept" })?.src).toBe(
      "/images/life-wave-four-v1/flat-neon-kept.webp",
    );
    expect(pilotRoomArt({ ...flat, light: "dark", state: "kept" })?.src).toBe(
      "/images/life-wave-four-v1/flat-dark-kept.webp",
    );
    expect(pilotRoomArt({ ...flat, light: "lamps", state: "filthy" })?.src).toBe(
      "/images/life-wave-four-v1/flat-lamps-filthy.webp",
    );
    expect(pilotRoomArt({ ...flat, light: "white", state: "ruined" })?.src).toBe(
      "/images/life-jobs-v2/flat-white-ruined.webp",
    );
    expect(pilotRoomArt(flat)?.src).toBe("/images/life-refresh-v1/flat-lamps-worn.webp");
  });
});

describe("Life wave five artwork", () => {
  it("adds 200 unique images through actual area, room, face and receipt slots", () => {
    const previous = [
      ...catalog.images,
      ...waveTwo.images,
      ...waveThree.images,
      ...waveFour.images,
    ];
    expect(waveFive.images).toHaveLength(200);
    expect(new Set([...previous, ...waveFive.images].map(({ slot }) => slot)).size).toBe(792);
    expect(new Set(waveFive.images.map(({ masterSha256 }) => masterSha256)).size).toBe(200);
    for (const [subject, count] of Object.entries({
      "named-place": 80,
      "reusable-room": 48,
      "recurring-person": 48,
      "turning-point": 24,
    })) {
      expect(waveFive.images.filter((entry) => entry.subject === subject)).toHaveLength(count);
    }
    let bytes = 0;
    for (const entry of waveFive.images) {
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
        expect(
          savedPilotArea(place, getPlace(place)!.name, `${getPlace(place)!.name}, ${area.name}`),
        ).toEqual(area);
      } else if (entry.subject === "reusable-room") {
        const room = { ...allowed, name: "Test room", things: [] } as MadeUpRoom;
        expect(pilotRoomArt(room)?.src).toBe(entry.asset);
      } else if (entry.subject === "recurring-person") {
        const face = {
          kind: "walkon" as const,
          key: "walkon:test",
          subject: allowed.subject!,
          gender: allowed.gender as FlavorGender,
          face: allowed.id!,
          label: "Contact",
          name: "Someone",
        };
        expect(flavorArt(face.subject, face.gender, face.face)?.id).toBe(allowed.id);
        expect(portraitOfFace(face, false, 1)?.artwork.src).toBe(
          `/images/flavor/${allowed.id}.webp`,
        );
        expect(portraitOfFace(face, false, 2)?.artwork.src).toBe(entry.asset);
        expect(portraitOfFace(face, false, 3)?.artwork.src).toBe(
          `/images/flavor/${allowed.id}.webp`,
        );
      }
    }
    expect(bytes).toBe(waveFive.encodedBytes);
  });

  it("illustrates every confirmed public floor-plan area", () => {
    for (const place of PLACES_WITH_ROOMS) {
      for (const area of plannedSceneAreas(place)) {
        expect(
          sceneArt(`life.area.${place}.${area.id}`, "").src,
          `${place}: ${area.name}`,
        ).toBeTruthy();
      }
    }
  });

  it("matches additional dirty and ruined room conditions without changing earlier defaults", () => {
    const flat: MadeUpRoom = { name: "Home", kind: "flat", things: [] };
    expect(pilotRoomArt({ ...flat, light: "white", state: "filthy" })?.src).toBe(
      "/images/life-wave-five-v1/flat-white-filthy.webp",
    );
    expect(pilotRoomArt({ ...flat, light: "neon", state: "filthy" })?.src).toBe(
      "/images/life-wave-five-v1/flat-neon-filthy.webp",
    );
    expect(pilotRoomArt({ ...flat, light: "lamps", state: "ruined" })?.src).toBe(
      "/images/life-wave-five-v1/flat-lamps-ruined.webp",
    );
    expect(pilotRoomArt({ ...flat, light: "neon", state: "ruined" })?.src).toBe(
      "/images/life-jobs-v2/flat-neon-ruined.webp",
    );
  });
});

describe("Life wave six artwork", () => {
  it("adds 200 unique, referenced and responsive illustrations to the dedicated library", () => {
    const previous = [
      ...catalog.images,
      ...waveTwo.images,
      ...waveThree.images,
      ...waveFour.images,
      ...waveFive.images,
    ];
    expect(waveSix.images).toHaveLength(200);
    expect(new Set([...previous, ...waveSix.images].map(({ slot }) => slot)).size).toBe(992);
    expect(new Set(waveSix.images.map(({ masterSha256 }) => masterSha256)).size).toBe(200);
    for (const [subject, count] of Object.entries({
      "street-level": 72,
      travel: 48,
      "day-night": 56,
      "turning-point": 24,
    })) {
      expect(waveSix.images.filter((entry) => entry.subject === subject)).toHaveLength(count);
    }
    let bytes = 0;
    for (const entry of waveSix.images) {
      const art = sceneArt(entry.slot, "");
      const current = currentAsset(entry);
      expect(art.src).toBe(current.asset);
      expect(art.alt).toBe(current.alt);
      expect(entry.styleReferences.every((ref) => statSync(resolve(ref)).isFile())).toBe(true);
      for (const [width, suffix, limit] of [
        [1024, "", 350_000],
        [512, "-512", 150_000],
      ] as const) {
        const url = entry.asset.replace(".webp", suffix + ".webp");
        const size = statSync(resolve(process.cwd(), "public" + url)).size;
        expect(size).toBe(entry.bytes[width]);
        expect(size).toBeLessThanOrEqual(limit);
        expect(art.srcSet).toContain(
          `${current.asset.replace(".webp", suffix + ".webp")} ${width}w`,
        );
        bytes += size;
      }
    }
    expect(bytes).toBe(waveSix.encodedBytes);
  });

  it("supplies street views in both hours for every district and travel views for both atlas modes in all areas", () => {
    for (const district of DISTRICTS) {
      for (const [hour, minute] of [
        ["day", 660],
        ["night", 1320],
      ] as const) {
        expect(environmentScene(district.key, minute).artwork?.src).toBe(
          sceneArt(`life.outdoor.${district.key}.street.${hour}`, "").src,
        );
        expect(sceneArt(`life.outdoor.${district.key}.street.${hour}`, "").src).toBeTruthy();
      }
    }
    for (const area of AREAS) {
      for (const mode of ["foot", "cab"]) {
        for (const hour of ["day", "night"]) {
          for (const variant of [1, 2, 3]) {
            expect(
              sceneArt(`life.travel.${area.key}.${mode}.${hour}.${variant}`, "").src,
            ).toBeTruthy();
          }
        }
      }
    }
    for (const entry of waveSix.images) {
      const [, type, key, groundOrHour, hour] = entry.slot.split(".");
      if (type === "venue") {
        expect(getPlace(key!)).toBeTruthy();
        const fixedHour = placeOpenGround(key!)?.hour;
        const art = fixedHour ? sceneArt(`life.venue.${key}.${fixedHour}`, "").src : entry.asset;
        expect(environmentScene(key!, groundOrHour === "day" ? 660 : 1320).artwork?.src).toBe(art);
      } else if (type === "outdoor" && groundOrHour === "alley") {
        expect(
          environmentScene(key!, hour === "day" ? 660 : 1320, { ground: "alley" }).artwork?.src,
        ).toBe(entry.asset);
      }
    }
  });
});

describe("Life outdoor artwork", () => {
  it("has responsive day and night views of each reusable outdoor ground and preserves existing slots", () => {
    const previous = [
      catalog.images,
      waveTwo.images,
      waveThree.images,
      waveFour.images,
      waveFive.images,
      waveSix.images,
    ];
    const seen = new Set(previous.flatMap((images) => images.map(({ slot }) => slot)));
    expect(seen.size).toBe(992);
    expect(outdoorArt.images).toHaveLength(21);
    const masters = new Set<string>();
    let bytes = 0;
    for (const entry of outdoorArt.images) {
      const art = sceneArt(entry.slot, "");
      expect(seen.has(entry.slot)).toBe(false);
      seen.add(entry.slot);
      masters.add(entry.masterSha256);
      expect(art.src).toBe(entry.asset);
      expect(entry.styleReferences.length).toBeGreaterThan(0);
      for (const ref of entry.styleReferences) expect(statSync(resolve(ref)).isFile()).toBe(true);
      for (const [width, suffix, limit] of [
        [1024, "", 350_000],
        [512, "-512", 150_000],
      ] as const) {
        const image = entry.asset.replace(".webp", suffix + ".webp");
        const size = statSync(resolve(process.cwd(), "public" + image)).size;
        expect(size).toBe(entry.bytes[width]);
        expect(size).toBeLessThanOrEqual(limit);
        expect(art.srcSet).toContain(`${image} ${width}w`);
        bytes += size;
      }
    }
    expect(seen.size).toBe(1013);
    expect(masters.size).toBe(21);
    expect(bytes).toBe(outdoorArt.encodedBytes);
    for (const ground of [
      "alley",
      "rooftop",
      "waterfront",
      "park",
      "market",
      "camp",
      "containers",
      "lot",
    ]) {
      expect(sceneArt(`life.ground.${ground}.day`, "").src).toBe(
        `/images/life-outdoor-v1/${ground}-day.webp`,
      );
      expect(sceneArt(`life.ground.${ground}.night`, "").src).toBe(
        `/images/life-outdoor-v1/${ground}-night.webp`,
      );
    }
  });
});

describe("Life refresh artwork", () => {
  it("replaces 12 existing slots with one responsive painting each", () => {
    const previous = new Map(
      [...catalog.images, ...waveTwo.images, ...waveSix.images].map((entry) => [entry.slot, entry]),
    );
    expect(refresh.images).toHaveLength(12);
    expect(replacements.size).toBe(12);
    expect(new Set(refresh.images.map((entry) => entry.masterSha256)).size).toBe(12);
    let totalBytes = 0;
    for (const entry of refresh.images) {
      expect(previous.get(entry.slot)?.asset).toBe(entry.previousAsset);
      const art = sceneArt(entry.slot, "");
      expect(art).toMatchObject({ src: entry.asset, alt: entry.alt, focalPoint: entry.focalPoint });
      for (const [width, suffix, limit] of [
        [1024, "", 350_000],
        [512, "-512", 150_000],
      ] as const) {
        const asset = entry.asset.replace(".webp", suffix + ".webp");
        const bytes = statSync(resolve(process.cwd(), "public" + asset)).size;
        expect(bytes).toBe(entry.bytes[width]);
        expect(bytes).toBeLessThanOrEqual(limit);
        expect(art.srcSet).toContain(`${asset} ${width}w`);
        totalBytes += bytes;
      }
    }
    expect(totalBytes).toBe(refresh.encodedBytes);
  });

  it("selects the eight replacements when a saved room has no bespoke look", () => {
    for (const kind of [
      "flat",
      "bedsit",
      "landing",
      "diner",
      "bar",
      "shop",
      "workshop",
      "den",
    ] as const) {
      expect(pilotRoomArt({ kind, name: kind, things: [] })?.src).toBe(
        `/images/life-refresh-v1/${kind}-lamps-worn.webp`,
      );
    }
  });

  it("serves the three cab variants on matching daylight trips", () => {
    for (const [from, to, image] of [
      ["o3", "p4", "mainland-cab-day-2"],
      ["g6", "x3", "southside-cab-day-1"],
      ["o3", "x3", "southside-cab-day-3"],
    ] as const) {
      const receipt: CampaignEvent = {
        type: "travelled",
        seq: 1,
        data: { from, to, minutes: 17 },
        id: "trip",
        campaign_id: "campaign",
        beat_id: null,
        created_at: "2026-12-24T00:00:00Z",
        roll: null,
        summary: null,
      };
      expect(arrivalScene(to, 660, receipt, environmentScene(to, 660))?.artwork?.src).toBe(
        `/images/life-refresh-v1/${image}.webp`,
      );
      expect(arrivalScene(to, 1320, receipt, environmentScene(to, 1320))?.artwork?.src).toMatch(
        /life-wave-six-v1.*cab-night/,
      );
    }
  });
});
