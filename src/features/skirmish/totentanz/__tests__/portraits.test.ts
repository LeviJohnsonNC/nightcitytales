import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, it, expect } from "vitest";
import { design } from "@/features/likeness/models/design";
import { readModel } from "@/features/likeness/models/format";
import { boardFile, detailFile, isBoardFile } from "@/features/likeness/models/packs";
import { company, fittings, tableau } from "../actors";
import { barFight, opening } from "../case";
import { film } from "../lens";
import type { Moment } from "../score";

const cast = company(barFight(opening()));
describe("The Totentanz portrait packs", () => {
  it.each(["you", "krail"] as const)("covers every worn fitting on %s at both distances", (id) => {
    const designOf = design(cast[id].look);
    const names = [...designOf.surfaces].filter((part) => part.startsWith("fitted-"));
    const costs = [boardFile, detailFile].map((tier) => {
      const files = new Set(names.map((name) => fittings.get(tier(name))));
      expect(files.size).toBe(1);
      const [file] = files;
      expect(file).toBeDefined();
      expect(isBoardFile(file!)).toBe(tier === boardFile);
      const data = gunzipSync(readFileSync("public/images/people/models/" + file + ".bin"));
      const { pieces, indices } = readModel(Uint8Array.from(data).buffer);
      expect(pieces.map((p) => p.name).sort()).toEqual([...names].sort());
      expect(pieces.every((p) => p.count > 0)).toBe(true);
      return indices.length;
    });
    expect(costs[0]).toBeLessThan(costs[1]! * 0.25);
  });

  it("switches distance on a cut, even as the camera zooms and turns", () => {
    for (const aspect of [0.46, 1, 1.78, 2.31]) {
      for (const [clip, from, until, close] of [
        ["enter", 0, 2.94, false],
        ["enter", 2.95, 11.4, true],
        ["win", 0.8, 2.66, true],
        ["win", 2.67, 5.6, false],
        ["split", 2, 4.16, false],
        ["draw", 2.11, 2.95, true],
      ] as const) {
        for (let i = 0; i <= 8; i++) {
          const t = from + ((until - from) * i) / 8;
          const moment: Moment = { clip, t, clock: t, first: false, door: false, alone: false };
          expect(
            film(tableau(cast, moment), moment, aspect).close,
            clip + " " + t + " @ " + aspect,
          ).toBe(close);
        }
      }
    }
  });
});
