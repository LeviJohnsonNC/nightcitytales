import { statSync } from "node:fs";
import { expect, it } from "vitest";
import {
  ROOM_KINDS,
  ROOM_LIGHTS,
  ROOM_STATES,
  DISTRICTS,
  STORIES,
  placeOpenGround,
  gmNotesEventData,
  type GmNotes,
} from "@/engine";
import { generateJob } from "@/engine/missions/generator";
import { sceneArt } from "@/features/chargen/art";
import { pilotRoomArt } from "../scenePilot";
import second from "../../../../docs/life-screen/life-jobs-two/catalog.json";
import art from "../../../../docs/life-screen/life-jobs/catalog.json";
import type { CampaignEvent, Json } from "@/lib/backend";
import { roomScene } from "../sceneMoment";
import { plannedSceneAreas } from "../sceneArea";
import { sceneArt as locationArt } from "../sceneArt";
import { environmentScene } from "../sceneEnvironment";

function savedView(at: string, notes: GmNotes): CampaignEvent {
  return {
    seq: 1,
    type: "life_narration",
    data: { at, ...gmNotesEventData(notes) } as Json,
    id: "row",
    campaign_id: "local",
    created_at: "",
    beat_id: null,
    roll: null,
    summary: "Here.",
  };
}

it.each([
  { collection: "first", art },
  { collection: "second", art: second },
])(
  "ships distinct, accessible paintings in the $collection collection at both sizes",
  ({ art }) => {
    expect(art.images.length).toBeGreaterThan(0);
    expect(new Set(art.images.map((i) => i.slot)).size).toBe(art.images.length);
    expect(new Set(art.images.map((i) => i.masterSha256)).size).toBe(art.images.length);
    expect(new Set(art.images.map((i) => i.asset)).size).toBe(art.images.length);
    let bytes = 0;
    for (const { slot, asset, alt, bytes: sizes, focalPoint, styleReferences } of art.images) {
      const painting = sceneArt(slot, "");
      expect(painting, slot).toMatchObject({ src: asset, alt, focalPoint });
      expect(alt.trim()).not.toBe("");
      for (const ref of styleReferences) expect(statSync(ref).isFile()).toBe(true);
      for (const [width, limit] of [
        [1024, 250000],
        [512, 73000],
      ] as const) {
        const path = width === 1024 ? asset : asset.replace(".webp", "-512.webp");
        const size = statSync("public" + path).size;
        expect(size, path).toBe(sizes[width]);
        expect(size, path).toBeLessThanOrEqual(limit);
        expect(painting.srcSet).toContain(path + " " + width + "w");
        bytes += size;
      }
    }
    expect(bytes).toBe(art.encodedBytes);
  },
);

it("covers every room at all 14 generated retrieval sites, including plans revealed only on site", () => {
  const sites = new Set<string>();
  const added = new Set<string>();
  for (const seed of [51, 65, 86, 105, 118, 173, 191, 216, 272, 307, 353, 628, 795, 1350]) {
    const mission = generateJob(seed);
    const key = mission.offer!.placeKey!;
    expect(mission.retrieval).toBeDefined();
    sites.add(key);
    const rooms = plannedSceneAreas(key, true);
    expect(rooms.length).toBeGreaterThan(0);
    for (const { id, name } of rooms) {
      const slot = `life.area.${key}.${id}`;
      expect(sceneArt(slot, name).src, slot).toBeTruthy();
      if (plannedSceneAreas(key).length === 0) {
        expect(art.images.find((i) => i.slot === slot)?.allowed).toEqual({
          place: key,
          area: id,
          name,
        });
        const saved = savedView(key, { where: name, view: { at: key, area: { id, name } } });
        const src = sceneArt(slot, name).src;
        expect(roomScene(key, saved, false, 660).artwork?.src).toBe(src);
        expect(roomScene(key, structuredClone(saved), false, 1320).artwork?.src).toBe(src);
        expect(roomScene(key, savedView(key, { where: name }), false, 660).artwork?.src).not.toBe(
          src,
        );
        expect(roomScene("g6", saved, false, 660).artwork?.src).not.toBe(src);
        added.add(slot);
      }
    }
  }
  expect(sites.size).toBe(14);
  expect(added.size).toBe(34);
});

it("matches authored story rooms to their conditions or labels the wider location", () => {
  for (const story of STORIES) {
    for (const { placeKey, room } of story.spots) {
      if (!room) continue;
      const slot = `life.room.${room.kind}.${room.light}.${room.state}`;
      const exact = sceneArt(slot, room.name).src;
      const saved = savedView(placeKey, { where: room.name, room, view: { at: placeKey, room } });
      for (const minute of [660, 1320]) {
        const scene = roomScene(placeKey, saved, false, minute);
        expect(scene.title).toBe(room.name);
        expect(scene.artwork?.src).toBeTruthy();
        if (exact) {
          expect(scene.artwork?.src).toBe(exact);
          expect(scene.viewCaption).toBe("Room illustration");
        } else {
          expect(scene.viewCaption).toMatch(/^View of /);
        }
      }
    }
  }
});

it("uses the actual ground and clock at all 42 authored outdoor locations", () => {
  const places = DISTRICTS.flatMap((d) => d.locations).filter((p) => placeOpenGround(p.key));
  expect(places.length).toBe(42);
  const newViews = new Set<string>();
  for (const { key } of places) {
    const open = placeOpenGround(key)!;
    for (const [minute, clock] of [
      [359, "night"],
      [360, "day"],
      [1079, "day"],
      [1080, "night"],
    ] as const) {
      const hour = open.hour ?? clock;
      const slot = `life.venue.${key}.${hour}`;
      const image = sceneArt(slot, "");
      expect(image.src, slot).toBeTruthy();
      expect(environmentScene(key, minute).artwork?.src).toBe(image.src);
      expect(environmentScene(key + "@12,34", minute, { ground: open.at }).artwork?.src).toBe(
        image.src,
      );
      expect(environmentScene(key, minute, { indoors: true }).artwork?.src).not.toBe(image.src);
      expect(
        environmentScene(key, minute, { ground: open.at === "rooftop" ? "waterfront" : "rooftop" })
          .artwork?.src,
      ).not.toBe(image.src);
      if (image.src?.includes("/life-jobs-v1/")) {
        newViews.add(slot);
        expect(art.images.find((i) => i.slot === slot)?.allowed).toEqual({
          place: key,
          ground: open.at,
          hour,
        });
        expect(
          roomScene(key, savedView(key, { where: "", view: { at: key } }), false, minute).artwork
            ?.src,
        ).toBe(image.src);
      }
    }
  }
  expect(newViews.size).toBe(61);
});

it("adds 200 distinct sources and slots to the first 100 paintings", () => {
  expect(art.images).toHaveLength(100);
  expect(second.images).toHaveLength(200);
  const combined = [...art.images, ...second.images];
  expect(new Set(combined.map((image) => image.masterSha256)).size).toBe(300);
  expect(new Set(combined.map((image) => image.slot)).size).toBe(300);
});

it("pairs every room kind, condition and light with a unique image in play", () => {
  const newRooms = second.images.filter((i) => i.slot.startsWith("life.room."));
  const paths = new Set<string>();
  for (const kind of ROOM_KINDS) {
    for (const light of ROOM_LIGHTS) {
      for (const state of ROOM_STATES) {
        const room = { name: "Back room", kind, light, state, things: [] };
        const slot = `life.room.${kind}.${light}.${state}`;
        const art = sceneArt(slot, room.name);
        expect(art.src, slot).toBeTruthy();
        expect(pilotRoomArt(room)?.src, slot).toBe(art.src);
        const saved = savedView("g6", { where: room.name, view: { at: "g6", room } });
        for (const minute of [600, 1200]) {
          const shown = roomScene("g6", saved, false, minute);
          expect(shown.artwork?.src, slot).toBe(art.src);
          expect(shown.viewCaption).toBe("Room illustration");
        }
        paths.add(art.src!);
      }
    }
  }
  expect(paths.size).toBe(ROOM_KINDS.length * ROOM_LIGHTS.length * ROOM_STATES.length);
  expect(newRooms).toHaveLength(56);
  for (const { slot, allowed, asset } of newRooms) {
    const [, , kind, light, state] = slot.split(".");
    expect(allowed).toEqual({ kind, light, state });
    expect(paths.has(asset)).toBe(true);
  }
});

it("keeps the earlier lighting and condition defaults for incomplete room descriptions", () => {
  for (const kind of ROOM_KINDS) {
    const room = { name: "Room", kind, things: [] };
    const src = (variant: string) => sceneArt(`life.room.${kind}.${variant}`, "").src;
    expect(pilotRoomArt(room)?.src).toBe(src("lamps.worn"));
    expect(pilotRoomArt({ ...room, light: "white" })?.src).toBe(src("white.kept"));
    expect(pilotRoomArt({ ...room, state: "kept" })?.src).toBe(src("white.kept"));
    expect(pilotRoomArt({ ...room, state: "ruined" })?.src).toBe(src("dark.ruined"));
  }
  expect(pilotRoomArt({ name: "Office", kind: "office", state: "filthy", things: [] })?.src).toBe(
    sceneArt("life.room.office.lamps.filthy", "").src,
  );
  expect(pilotRoomArt({ name: "Clinic", kind: "clinic", state: "filthy", things: [] })?.src).toBe(
    sceneArt("life.room.clinic.dark.filthy", "").src,
  );
});

it("pairs each new venue painting with its own atlas view at the other hour", () => {
  const places = new Set<string>();
  for (const { slot, asset, allowed } of second.images) {
    if (!slot.startsWith("life.venue.")) continue;
    const [, , key, hour] = slot.split(".");
    const place = key!;
    expect(allowed).toEqual({ place, hour });
    expect(["day", "night"]).toContain(hour);
    expect(places.has(place), place).toBe(false);
    places.add(place);
    const atlas = locationArt(place);
    expect(atlas.precision, place).toBe("place");
    expect(atlas.artwork?.src).toBeTruthy();
    expect(environmentScene(place).artwork?.src).toBe(atlas.artwork?.src);
    for (const [minute, clock] of [
      [359, "night"],
      [360, "day"],
      [1079, "day"],
      [1080, "night"],
    ] as const) {
      const expected = hour === clock ? asset : atlas.artwork?.src;
      for (const at of [place, place + "@12,34"]) {
        const shown = environmentScene(at, minute);
        expect(shown.title, slot).toBe(atlas.title);
        expect(shown.artwork?.src, slot).toBe(expected);
        if (hour === clock) expect(shown.fallback?.artwork?.src).toBe(atlas.artwork?.src);
      }
      expect(environmentScene(place, minute, { ground: "rooftop" }).artwork?.src).not.toBe(
        expected,
      );
    }
  }
  expect(places.size).toBe(144);
});

it("shows distinct day and night views at each address unless the venue has fixed lighting", () => {
  const all = DISTRICTS.flatMap((district) => district.locations);
  const sheltered: string[] = [];
  for (const { key } of all) {
    const row = savedView(key, { where: "", view: { at: key } });
    const views = new Set<string>();
    const fixed = placeOpenGround(key)?.hour;
    if (fixed) sheltered.push(key);
    for (const [minute, hour] of [
      [360, "day"],
      [1080, "night"],
    ] as const) {
      const scene = roomScene(key, row, false, minute);
      const illustration = sceneArt(`life.venue.${key}.${fixed ?? hour}`, "");
      const expected = illustration.src ?? locationArt(key).artwork?.src;
      expect(scene.precision, key).toBe("place");
      expect(scene.artwork?.src, key).toBeTruthy();
      expect(scene.artwork?.src, key).toBe(expected);
      views.add(scene.artwork!.src);
    }
    expect(views.size, key).toBe(fixed ? 1 : 2);
  }
  expect(sheltered.sort()).toEqual(["l4", "q4"]);
});
