import { statSync } from "node:fs";
import { expect, it } from "vitest";
import { gmNotesEventData, type GmNotes } from "@/engine";
import { generateJob } from "@/engine/missions/generator";
import { sceneArt } from "@/features/chargen/art";
import art from "../../../../docs/life-screen/life-jobs/catalog.json";
import type { CampaignEvent, Json } from "@/lib/backend";
import { roomScene } from "../sceneMoment";
import { plannedSceneAreas } from "../sceneArea";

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

it("ships distinct, accessible paintings with both responsive files", () => {
  expect(art.images).toHaveLength(39);
  expect(new Set(art.images.map((i) => i.slot)).size).toBe(39);
  expect(new Set(art.images.map((i) => i.masterSha256)).size).toBe(39);
  expect(new Set(art.images.map((i) => i.asset)).size).toBe(39);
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
});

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
