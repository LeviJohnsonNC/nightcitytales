import { expect, it } from "vitest";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { readMesh } from "@/features/play/people/meshFile";
import { BONES } from "@/features/play/people/bones";
import { sculptHead } from "@/features/likeness/head";
import { exampleFor } from "@/features/likeness/examples";
import { silhouette } from "../silhouette";
it("keeps projection cheap without changing visible geometry or welding the two coat tails", () => {
  const coat = readMesh(gunzipSync(readFileSync("public/images/people/figures/body-duster-w.fig")));
  const face = sculptHead(exampleFor("ember")!.traits);
  for (const mesh of [coat, face]) {
    const full = mesh.tris.slice();
    const reduced = silhouette(mesh);
    expect(reduced.length).toBeGreaterThan(300);
    expect(reduced.length).toBeLessThan(full.length * 0.32);
    expect(reduced.length % 3).toBe(0);
    expect(mesh.tris.every((v, i) => v === full[i])).toBe(true);
    expect(
      reduced.every((v, i) => v < mesh.corners && v !== reduced[i % 3 === 2 ? i - 2 : i + 1]),
    ).toBe(true);
    if (mesh === coat) {
      const bones = new Set(Array.from(reduced, (index) => mesh.bones[4 * index]!));
      for (const bone of [
        "hemFL",
        "hemFR",
        "hemBL",
        "hemBR",
        "handL",
        "handR",
        "footR",
        "footL",
      ] as const)
        expect(bones.has(BONES.indexOf(bone)), bone).toBe(true);
    }
  }
});
