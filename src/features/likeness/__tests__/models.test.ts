import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { BONES } from "@/features/play/people/bones";
import { FINISH, STRIDE, readModel } from "../models/format";

function bytes(tier: string) {
  const buffer = gunzipSync(readFileSync("public/images/people/models/" + tier + ".bin"));
  return new Uint8Array(buffer).buffer;
}
describe("the models packed for Studio", () => {
  for (const tier of ["board", "detail"])
    it("can draw each packed " + tier + " surface and its own shadow", () => {
      const { vertices, indices, pieces } = readModel(bytes(tier));
      const names = new Set(pieces.map((p) => p.name));
      for (const name of [
        "head",
        "vex",
        "handL",
        "handR",
        "metalL",
        "metalR",
        "pants",
        "boots",
        "rifle",
      ])
        expect(names.has(name), name).toBe(true);
      let front = 0,
        shadow = pieces[0]!.start;
      for (const p of pieces) {
        expect(p.first).toBe(front);
        expect(p.start).toBe(shadow);
        front += p.count;
        shadow += p.shadow;
      }
      expect(front).toBe(pieces[0]!.start);
      expect(shadow).toBe(indices.length);
      const max = Math.max(...Object.values(FINISH));
      for (let i = 0; i < vertices.length; i += STRIDE) {
        if (
          vertices[i + 6]! >= BONES.length ||
          vertices[i + 7]! >= BONES.length ||
          vertices[i + 22]! > max
        )
          throw Error("Unknown material or bone at " + i);
      }
    });
  it("rejects truncated, incompatible and out-of-bounds geometry before upload", () => {
    const b = bytes("board");
    expect(() => readModel(b.slice(0, -4))).toThrow();
    const u = new DataView(b);
    u.setUint32(b.byteLength - 4, 0x80000000, true);
    expect(() => readModel(b)).toThrow();
    u.setUint32(0, 0, true);
    expect(() => readModel(b)).toThrow();
  });
});
