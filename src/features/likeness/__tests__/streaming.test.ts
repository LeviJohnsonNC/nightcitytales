import { describe, expect, it, vi } from "vitest";
import { CAST } from "@/features/skirmish/skirmishCast";
import { design } from "../models/design";
import { library } from "../models/library";
import { boardFile, detailFile, isBoardFile } from "../models/packs";
import { Models } from "../models/renderer";

vi.mock("../models/library", async (original) => ({
  ...(await original<typeof import("../models/library")>()),
  library: vi.fn(),
}));

const looks = [CAST.solo.look, CAST.tech.look, CAST.netrunner.look];
const parts = new Set(looks.flatMap((look) => [...design(look).surfaces]));

// Keep the actual cast, surfaces and pack selection. Stand in for the GPU
// and record what each network batch would need before it can continue.
function fixture(missing?: string) {
  const board = { byName: new Set<string>() };
  const detail = { byName: new Set<string>() };
  const textures = new Set<string>();
  const calls: string[][] = [];
  const load = async (images: Set<string>, files: Set<string>) => {
    calls.push([...files]);
    for (const image of images) textures.add(image);
    for (const part of parts) {
      if (files.has(boardFile(part)) && boardFile(part) !== missing) board.byName.add(part);
      if (files.has(detailFile(part)) && detailFile(part) !== missing) detail.byName.add(part);
    }
  };
  vi.mocked(library).mockReturnValue({ board, detail, textures, load } as unknown as ReturnType<
    typeof library
  >);
  const models = new Models({ isContextLost: () => false } as WebGL2RenderingContext);
  return { calls, models, board, detail, textures };
}

describe("board figures", () => {
  it("starts and restores on board models, pulling detail in pairs only between cuts", async () => {
    const { calls, models, board, detail, textures } = fixture();
    await models.load(looks);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.every(isBoardFile)).toBe(true);
    expect(looks.every((look) => models.covers(look))).toBe(true);
    const extras = new Set([...parts].map(detailFile));
    expect(extras.size).toBeGreaterThan(2);
    for (let turn = 0; turn < 2; turn++) {
      if (turn) {
        board.byName.clear();
        detail.byName.clear();
        textures.clear();
        expect(await models.restore()).toBe(true);
        expect(calls.at(-1)).toEqual(calls[0]);
      }
      const from = calls.length;
      for (let i = 0; i < Math.ceil(extras.size / 2); i++) {
        expect(models.streamDetails()).toBe(false);
        expect(models.streamDetails()).toBe(false);
        expect(calls).toHaveLength(from + i + 1);
        expect(calls.at(-1)!.length).toBeLessThanOrEqual(2);
        await Promise.resolve();
      }
      expect(new Set(calls.slice(from).flat())).toEqual(extras);
      expect(models.streamDetails()).toBe(true);
      expect(models.streamDetails()).toBe(false);
    }
  });

  it("tries the full sculpture immediately when the board mesh is missing", async () => {
    const { models, calls } = fixture("board");
    await models.load(looks);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("detail");
    expect(looks.every((look) => models.covers(look))).toBe(true);
    expect(models.streamDetails()).toBe(false);
  });

  it("keeps both tiers available up front for dedicated scenes without board frames", async () => {
    const { models, calls } = fixture();
    await models.load(looks, "board", [], new Map());
    expect(calls[0]).toEqual(expect.arrayContaining(["board", "detail"]));
    expect(models.streamDetails()).toBe(false);
  });
});
