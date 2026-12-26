import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { prepareSprites, propLight } from "../courtyard/spriteLight";

function board(units: number, transparent = false) {
  const passes = [{ name: "Texture" }, { name: "Tint" }, { name: "Alpha" }];
  const programManager = {
    getAddition: (name: string) => passes.find((p) => p.name === name),
    addAddition: (pass: { name: string }, index = passes.length) => passes.splice(index, 0, pass),
  };
  const game = {
    config: { transparent },
    renderer: {
      renderNodes: {
        maxParallelTextureUnits: units,
        getNode: (name: string) => (name === "BatchHandlerQuad" ? { programManager } : null),
      },
    },
  } as unknown as Phaser.Game;
  const sprite = {
    scene: { game },
    setTintMode: vi.fn().mockReturnThis(),
    setBlendMode: vi.fn().mockReturnThis(),
  } as unknown as Phaser.GameObjects.Image;
  return { game, sprite, order: () => passes.map((p) => p.name) };
}

describe("a light drawn with its prop", () => {
  it("rounds before sampling and emits after colour and opacity, once per renderer", () => {
    const { game, sprite, order } = board(16);
    prepareSprites(game);
    prepareSprites(game);
    expect(order()).toEqual([
      "CourtyardTextureIndex",
      "Texture",
      "Tint",
      "Alpha",
      "CourtyardEmission",
    ]);
    expect(propLight(sprite)).toBe(sprite);
    expect(sprite.setTintMode).toHaveBeenCalledWith(255);
    expect(sprite.setBlendMode).not.toHaveBeenCalled();
  });

  it("also batches a single sampler without rewriting the index", () => {
    const { game, sprite, order } = board(1);
    prepareSprites(game);
    expect(order()).toEqual(["Texture", "Tint", "Alpha", "CourtyardEmission"]);
    propLight(sprite);
    expect(sprite.setBlendMode).not.toHaveBeenCalled();
  });

  it("leaves transparent and unprepared boards on Phaser's separate additive pass", () => {
    const solid = board(16);
    prepareSprites(solid.game);
    const clear = board(8, true);
    prepareSprites(clear.game);
    expect(clear.order()).toEqual(["CourtyardTextureIndex", "Texture", "Tint", "Alpha"]);
    for (const { sprite } of [clear, board(8)]) {
      expect(propLight(sprite)).toBe(sprite);
      expect(sprite.setBlendMode).toHaveBeenCalledWith("ADD");
      expect(sprite.setTintMode).not.toHaveBeenCalled();
    }
  });
});
