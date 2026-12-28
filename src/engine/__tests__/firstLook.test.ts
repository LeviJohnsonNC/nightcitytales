import { describe, expect, it } from "vitest";
import {
  AGE_FIRST,
  AGE_MAX,
  AGE_MIN,
  FACES,
  firstOutfit,
  getLifepathTable,
  HAIR_COLORS,
  HAIRCUTS,
  HANDLES,
  lookEntries,
  MANNERS,
  outfitFiles,
  outfitPieces,
  outfitPrice,
  OUTFITS,
  outfitTerms,
  PRESET_ROLES,
  seededRng,
  throwAge,
  throwHair,
  throwHandle,
  throwManner,
  throwOutfit,
  throwOver,
} from "@/engine";
import { BASE_FACE, CUTS, type Likeness } from "@/engine/likeness";
import { SWATCHES } from "@/features/likeness/describe";

const rows = (table: string) => getLifepathTable(table).entries.map((e) => e.value);

describe("outfits", () => {
  it("offers every style in the book once, each a row of the book's own table", () => {
    expect(OUTFITS).toHaveLength(10);
    expect(new Set(OUTFITS.map((o) => outfitFiles(o.id)))).toEqual(new Set(rows("clothing_style")));
  });

  it("gives away what the clothing budget covers and charges for the rest", () => {
    const terms = Object.fromEntries(OUTFITS.map((o) => [o.id, outfitTerms(o.id, "solo").kind]));
    expect(Object.values(terms).filter((t) => t === "yours")).toHaveLength(8);
    expect(terms["businesswear"]).toBe("purse");
    expect(terms["high_fashion"]).toBe("locked");
    expect(outfitTerms("businesswear", "exec")).toEqual({ kind: "paid" });
    for (const o of OUTFITS) {
      expect(outfitPieces(o.id)).toHaveLength(4);
      expect(outfitPrice(o.id)).toBeGreaterThan(0);
    }
  });

  it("stands every Role up in something it can afford", () => {
    for (const role of [...PRESET_ROLES, null])
      expect(["yours", "paid"]).toContain(outfitTerms(firstOutfit(role), role).kind);
  });
});

describe("the first look", () => {
  it("draws every cut there is and files each in the book's table", () => {
    expect(HAIRCUTS.map((c) => c.id)).toEqual([...CUTS]);
    for (const { files } of HAIRCUTS) expect(rows("hairstyle")).toContain(files);
    for (const name of [...HAIR_COLORS.natural, ...HAIR_COLORS.dyes])
      expect(SWATCHES).toHaveProperty(name);
  });

  it("turns every roll on the book's tables into something that can be drawn", () => {
    const rolled = MANNERS.flatMap((m) => m.rolled);
    expect([...rolled].sort()).toEqual([...rows("personality")].sort());
    for (const m of MANNERS) expect(m.rolled).toContain(m.files);
    const faces = Array.from({ length: 10 }, (_, i) => () => i / 10);
    for (const face of faces) {
      const hair = throwHair(face);
      expect(CUTS).toContain(hair.value.hair);
      for (const c of [hair.value.color, hair.value.accent])
        if (c) expect(SWATCHES).toHaveProperty(c);
    }
    expect(new Set(faces.map((f) => throwHair(f).value.hair)).size).toBeGreaterThanOrEqual(9);
  });

  it("files a dye as a dye and highlights as highlights", () => {
    const at = (hair: "bob" | "bald", dyed: boolean, accent: string | null) =>
      lookEntries({
        outfit: "asia_pop",
        manner: "loose",
        face: { ...BASE_FACE, hair, accent },
        dyed,
      })["hairstyle"]!.value;
    expect(at("bob", false, null)).toBe("Neat and short");
    expect(at("bob", true, null)).toBe("Wild colors");
    expect(at("bob", true, "#2fe8ff")).toBe("Striped");
    expect(at("bald", true, "#2fe8ff")).toBe("Bald");
  });

  it("reads what they are never without off their own face", () => {
    const never = (face: Partial<Likeness>) =>
      lookEntries({
        outfit: "asia_pop",
        manner: "loose",
        face: { ...BASE_FACE, ...face },
        dyed: false,
      })["affectation"]!.value;
    expect(never({})).toBe("Fingerless gloves");
    expect(never({ scar: "brow" })).toBe("Ritual scars");
    expect(never({ scar: "brow", ink: "circuit" })).toBe("Tattoos");
    expect(never({ ink: "circuit", optics: "mirrorshades" })).toBe("Mirrorshades");
    for (const { traits } of FACES) expect(rows("affectation")).toContain(never(traits));
  });

  it("never throws clothes nobody could pay for, or an age the file refuses", () => {
    const rng = seededRng(7);
    for (let i = 0; i < 300; i += 1) {
      expect(outfitTerms(throwOutfit(rng, "tech").value, "tech").kind).not.toBe("locked");
      const age = throwAge(rng);
      expect(age.value).toBeGreaterThanOrEqual(AGE_MIN);
      expect(age.value).toBeLessThanOrEqual(AGE_MAX);
      expect(age.rolls).toHaveLength(2);
      expect(age.result.total).toBe(age.value);
      expect(HANDLES).toContain(throwHandle(rng).value);
      expect(MANNERS.map((m) => m.id)).toContain(throwManner(rng).value);
    }
    expect(AGE_FIRST).toBeGreaterThanOrEqual(AGE_MIN);
  });

  it("gives everything on a short list the same chance", () => {
    const faces = Array.from({ length: 6 }, (_, i) => throwOver(["a", "b", "c"], 6, () => i / 6));
    expect(faces.map((f) => f.value).join("")).toBe("aabbcc");
    expect(() => throwOver(["a", "b", "c", "d"], 6, () => 0)).toThrow();
  });
});
