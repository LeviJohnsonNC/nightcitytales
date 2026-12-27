import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, it, expect } from "vitest";
import { reviewDweller } from "@/features/likeness/examples";
import { type FigurePart, FIGURE_PARTS } from "@/features/play/people/figureParts";
import { MADE } from "@/features/play/people/peopleSheet";
import { packMesh, readMesh, PLACE } from "@/features/play/people/meshFile";
import { BONES } from "@/features/play/people/bones";
import { figureOf } from "../../skirmishCast";

const load = (name: FigurePart) =>
  readMesh(gunzipSync(readFileSync(`public/images/people/figures/${name}.fig`)));
describe("the cast's shared patterns", () => {
  it("wears the chosen clothes without permanent hardware on either arm", () => {
    for (const build of ["m", "w"] as const)
      for (const layer of ["clubber", "hoodie"] as const) {
        const { appearance } = reviewDweller(new URLSearchParams("model=echo"))!;
        const player = figureOf({ ...appearance, build, kit: { ...appearance.kit!, layer } }, null);
        const civilian = figureOf(
          { wear: layer, build, head: "bob", size: 1, colors: appearance.colors, hat: {} },
          null,
        );
        expect(player.body).not.toEqual(civilian.body);
        const mesh = load(player.body);
        const forearms = new Set(["foreR", "foreL", "handL", "handR"]);
        for (let i = 0; i < mesh.corners; i++) {
          const j = BONES[mesh.bones[4 * i]!]!;
          if (forearms.has(j) && mesh.made[i] === MADE.metal)
            throw Error(`permanent chrome on ${player.body} ${j}`);
        }
      }
  });
  it("weights every thumb and independently extends all eight fingers on both hands", () => {
    for (const part of FIGURE_PARTS.filter((n) => n.startsWith("body-"))) {
      const m = load(part);
      const ids = new Set<number>();
      const feet = [Infinity, Infinity];
      let boot = 0;
      for (let i = 0; i < m.corners; i++) {
        const feature = m.motion?.[4 * i] ?? 0;
        if (feature >= 8) {
          ids.add(feature);
          const bone = BONES[m.bones[i * 4]!]!;
          if (bone !== (feature < 12 ? "handR" : "handL"))
            throw Error(`${part} moves a digit with ${bone}`);
        }
        const z = m.place[3 * i + 2]! / PLACE;
        const side = m.place[3 * i]! < 0 ? 0 : 1;
        feet[side] = Math.min(feet[side]!, z);
        if (z < 0.136 && m.made[i] === MADE.shoes) boot++;
      }
      expect(
        [...ids].sort((a, b) => a - b),
        part,
      ).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
      expect(boot, part).toBeGreaterThan(100);
      for (const z of feet) expect(Math.abs(z), part).toBeLessThan(0.006);
    }
  });
  it("round trips the flex channels, reads older rigid assets and rejects incomplete tails", () => {
    const hand = load("body-furcoat-w");
    const packed = packMesh(hand);
    const copy = readMesh(packed);
    expect(copy.motion?.every((v, i) => v === hand.motion![i])).toBe(true);
    const { motion, ...rigid } = hand;
    expect(motion).toBeDefined();
    expect(readMesh(packMesh(rigid)).motion).toBeUndefined();
    expect(() => readMesh(packed.subarray(0, -1))).toThrow(/figure/);
    expect(() => packMesh({ ...rigid, motion: new Float32Array(1) })).toThrow(/movement/);
  });
});
