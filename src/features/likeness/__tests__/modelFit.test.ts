import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { BONES } from "@/features/play/people/bones";
import { FINISH, readModel, STRIDE, type Model } from "../models/format";
import { boardFile, detailFile } from "../models/packs";
import { garment, MATERIALS, type Pattern } from "../models/wardrobe";

// Compare the delivered vertices after quantization and compression. Two
// points coincident in REST will separate on motion unless the bone matches.
function meshes(fileOf: (part: string) => string) {
  const loaded = new Map<string, Model>();
  return (name: string) => {
    const file = fileOf(name);
    if (!loaded.has(file)) {
      const bytes = gunzipSync(readFileSync("public/images/people/models/" + file + ".bin"));
      loaded.set(file, readModel(new Uint8Array(bytes).buffer));
    }
    const { vertices, pieces, indices } = loaded.get(file)!;
    const piece = pieces.find((p) => p.name === name)!;
    const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
    return [...new Set(indices.subarray(piece.first, piece.first + piece.count))].map((i) => {
      const j = i * STRIDE;
      const mm = (offset: number) => view.getInt16(j + offset, true) / 16;
      const w = vertices[j + 23]!;
      return {
        x: mm(0),
        y: mm(2),
        z: mm(4),
        finish: vertices[j + 22],
        bone: w === 0 ? BONES[vertices[j + 6]!] : w === 255 ? BONES[vertices[j + 7]!] : undefined,
      };
    });
  };
}
type Point = ReturnType<ReturnType<typeof meshes>>[number];
const fixed = (points: Point[]) =>
  new Set(points.filter((p) => p.bone).map((p) => [p.x, p.y, p.z, p.bone].join(",")));
const shared = (a: Set<string>, b: Set<string>) => [...a].filter((p) => b.has(p)).length;
const cuts = Object.keys(MATERIALS) as Pattern[];

describe("shoulder fit", () => {
  for (const [name, tier, stations] of [
    ["close", detailFile, 40],
    ["board", boardFile, 16],
  ] as const) {
    it(
      "joins every sleeveless cut to both natural and artificial arms in the " + name + " mesh",
      () => {
        const points = meshes(tier);
        const garments = cuts
          .filter((c) => MATERIALS[c][2] === "bare")
          .map(
            (c) =>
              [c, fixed(points("coat-" + c).filter((p) => p.finish === FINISH.fabric))] as const,
          );
        for (const side of ["L", "R"])
          for (const skin of ["bare", "bionic"]) {
            const label = skin + "-shoulder" + side;
            const cap = points(label);
            expect(
              cap.some((p) => !p.bone),
              label,
            ).toBe(true);
            const seams = fixed(cap);
            for (const [cut, cloth] of garments)
              expect(shared(seams, cloth), cut + " " + label).toBe(stations);
            expect(shared(seams, fixed(points(skin + side))), label).toBe(stations);
          }
      },
    );
  }

  it("keeps the elbow but drops the covered shoulder under a short sleeve", () => {
    for (const special of cuts) {
      const parts = new Set<string>();
      garment("clubber", undefined, parts, false, true, { special });
      const length = MATERIALS[special][2];
      for (const [arm, side] of [
        ["bare", "L"],
        ["bionic", "R"],
      ] as const) {
        expect(parts.has(arm + "-shoulder" + side), special).toBe(length === "bare");
        expect(parts.has(arm + side), special).toBe(length === "bare" || length === "short");
      }
    }
  });
});
