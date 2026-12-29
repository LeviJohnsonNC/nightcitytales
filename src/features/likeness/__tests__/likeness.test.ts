import { existsSync } from "node:fs";
import { FollowThrough } from "../../skirmish/figures/drape";
import { describe, it, expect } from "vitest";
import {
  BASE_FACE,
  CUTS,
  readLikeness,
  savedLikeness,
  lookAnswer,
  type Likeness,
} from "@/engine/likeness";
import { readPersonLook } from "@/engine/personLook";
import { REST, BONES } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { figureUrl } from "@/features/play/people/figureParts";
import { playerAppearance } from "@/features/play/people/appearance";
import { figureOf } from "@/features/skirmish/skirmishCast";
import { exampleFor } from "../examples";
import { described } from "../describe";
import { sculptHead } from "../head";

describe("a player's appearance", () => {
  it("keeps only the validated cosmetic fields on encounter reload", () => {
    const face = exampleFor("ember")!.traits;
    expect(readPersonLook({ likeness: { ...face, description: "private", sp: 999 } })).toEqual({
      likeness: face,
    });
    for (const invalid of [
      { hair: "__proto__" },
      { height: 401 },
      { skin: "red" },
      { version: 22 },
      { iris: undefined },
      { freckles: "yes" },
      { accent: "#zzz" },
      { face: "unknown" },
    ])
      expect(readLikeness({ ...face, ...invalid })).toBeUndefined();
    expect(savedLikeness(null)).toEqual({ description: "", traits: undefined });
    expect(lookAnswer({ hairstyle: "Bald" }, "hairstyle")).toBe("Bald");
    const general = { entries: { hairstyle: { value: "Mohawk", custom: "Tall blue mohawk" } } };
    expect(lookAnswer(general, "hairstyle")).toBe("Mohawk");
    expect(lookAnswer(general, "hairstyle", true)).toBe("Tall blue mohawk");
  });

  it("distinguishes skin, hair, streaks, eye colours and height", () => {
    expect(exampleFor("ember")!.traits).toMatchObject({
      hair: "braids",
      skin: "#5c3329",
      color: "#c6cedb",
      accent: "#2fe8ff",
      iris: "#ea8a25",
      optics: "cybernetic",
      height: 174,
    });
    expect(exampleFor("rook")!.traits).toMatchObject({
      hair: "mohawk",
      scar: "brow",
      build: "broad",
      beard: "full",
      ink: "sleeves",
      nose: "crooked",
    });
    expect(exampleFor("echo")!.traits).toMatchObject({
      hair: "bob",
      skin: "#ffe7d7",
      freckles: true,
      iris: "#3d7ade",
      makeup: "liner",
    });
    expect(described("a tall mohawk")).toEqual({ hair: "mohawk", length: "longer" });
    expect(described("Five jobs, three districts, fixer")).toEqual({});
    expect(described("short hair, blue eyes")).toEqual({ hair: "crop", iris: "#3d7ade" });
    expect(described("5'9\" with black hair and amber eyes")).toMatchObject({
      height: 175,
      color: "#17151e",
      iris: "#ea8a25",
    });
  });

  it("the same body frame, height, hair and skin persist across names and encounter seeds", () => {
    const face = exampleFor("rook")!.traits;
    for (const name of ["Rook", "New name", "Unknown"]) {
      const a = playerAppearance(name, { likeness: face }, 121);
      expect(a).toMatchObject({
        build: "m",
        likeness: face,
        colors: { skin: face.skin, hair: face.color },
        size: 190 / 180,
      });
    }
  });
  it.each(CUTS)("attaches %s to a real head bone, within the figure budget", (hair) => {
    for (const frame of ["curved", "straight"] as const) {
      const face: Likeness = {
        ...BASE_FACE,
        frame,
        hair,
        length: "longer",
        accent: "#1aafde",
        beard: "full",
        metal: "both",
        ink: "circuit",
        scar: "brow",
        age: "weathered",
        freckles: true,
        optics: "cybernetic",
      };
      const head = sculptHead(face);
      expect(head.corners).toBeLessThan(36000);
      expect(head.tris.every((i) => i < head.corners)).toBe(true);
      expect(head.pull.every((w, i) => (i % 4 === 0 ? w === 255 : w === 0))).toBe(true);
      expect(head.bones.every((v, i) => i % 4 !== 0 || v === BONES.indexOf("head"))).toBe(true);
      expect(
        head.place.every((v, i) =>
          i % 3 === 2 ? v > 1.21 * 9000 && v < 1.99 * 9000 : Math.abs(v) < 3000,
        ),
      ).toBe(true);
      const look = playerAppearance("Example", { likeness: face });
      expect(existsSync("public" + figureUrl(figureOf(look, null).head))).toBe(true);
      expect(
        existsSync("public/images/people/head/" + look.head + "-" + look.build + ".webp"),
      ).toBe(true);
    }
  });
  it("keeps the roots in the rig and lets the ends and chain settle after a turn", () => {
    const head = skeleton(REST, {}).head.o;
    expect(head[2]).toBeGreaterThan(1.6);
    const motion = new FollowThrough();
    motion.step(0.02, 0, head, 0, 0);
    expect(motion.offset).toEqual([0, 0, 0, 0]);
    motion.step(0.02, 1, head, 2, 0);
    expect(motion.offset[0]).toBeLessThan(0);
    expect(motion.offset[1]).toBeGreaterThan(0);
    expect(motion.offset[3]).toBeGreaterThan(0);
    expect(motion.tips[0]).toBeLessThan(0);
    expect(motion.tips[0]).toBeGreaterThan(motion.offset[0]);
    expect(motion.tips[3]).toBeCloseTo(motion.offset[0], 8);
    // The loose ends keep moving while the heavier section slows.
    for (let step = 0; step < 9; step++) motion.step(0.02, 1, head, 0, 0);
    expect(motion.tips[0]).toBeLessThan(motion.offset[0]);
    for (let step = 0; step < 95; step++) motion.step(0.02, 1, head, 0, 0);
    for (const n of [...motion.offset, ...motion.tips]) expect(n).toBeCloseTo(0, 4);
  });
});
