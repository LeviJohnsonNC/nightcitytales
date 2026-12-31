import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { EXTRA_MS, orbitFace, orbitIndex, orbitSteps, THROW_MS } from "../glass";

// The renderer indexes these sheets by frame, so an intact file with the
// wrong grid is as much a regression as a missing one.
async function checkGrid(name: string, columns: number, count: number) {
  const meta = await sharp(`public/dice/${name}.webp`).metadata();
  expect(meta.hasAlpha, name).toBe(true);
  const tile = meta.width / columns;
  expect(Number.isInteger(tile), name).toBe(true);
  expect(meta.height, name).toBe(Math.ceil(count / columns) * tile);
}

describe("the glass roll", () => {
  it.each([6, 8, 10])(
    "has a lightning face, a throw and a landing for each d%i face",
    async (sides) => {
      const path = `d${sides}`;
      await checkGrid(`${path}/faces`, 4, 1 + sides);
      await checkGrid(`${path}/quick`, 21, 21 * sides);
      for (let n = 1; n <= sides; n++) await checkGrid(`${path}/roll-${n}`, 7, 42);
    },
  );

  it("can turn past every face in either direction without losing a numeral", async () => {
    expect(new Set(Array.from({ length: 10 }, (_, i) => orbitFace(i))).size).toBe(10);
    for (let face = 1; face <= 10; face++) {
      const i = orbitIndex(face);
      expect(orbitFace(i)).toBe(face);
      expect(orbitFace(i - 10)).toBe(face);
      expect(orbitFace(i + 10)).toBe(face);
      const steps = orbitSteps(i);
      await checkGrid(`orbit/face-${face}`, 1, 1);
      await checkGrid(`orbit/from-${face}`, steps === 25 ? 5 : 4, steps - 1);
    }
  });

  it("keeps the throw and critical contact tracks in sync with the study", () => {
    expect(THROW_MS).toBe(700);
    expect(THROW_MS + EXTRA_MS).toBe(1080);
  });
});
