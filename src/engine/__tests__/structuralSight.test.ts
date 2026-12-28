import { expect, it } from "vitest";
import { composeScene, structuresBetween, blockedTiles, tileOf, tileKey } from "../index";

function room() {
  const arena = composeScene("intersection").layout.arena;
  arena.cover = [];
  arena.environment!.structures = [
    {
      id: "wall",
      label: "Warehouse wall",
      rect: { x: 8, y: 4, width: 4, height: 16 },
      height: 4,
      style: "warehouse",
      blocksMovement: true,
      blocksShots: true,
    },
  ];
  return arena;
}
it("can model a permanent fence that blocks movement but not shots", () => {
  const arena = room();
  arena.environment!.structures[0]!.blocksShots = false;
  expect(structuresBetween(arena, { x: 5, y: 11 }, { x: 15, y: 11 })).toEqual([]);
  expect(blockedTiles(arena, {}).has(tileKey(tileOf(arena, { x: 9, y: 11 })))).toBe(true);
});
