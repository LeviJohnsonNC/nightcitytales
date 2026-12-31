import { describe, expect, it, vi } from "vitest";
import { moveIn } from "@/engine/homeRoom";
import { firstOutfit } from "@/engine/outfits";
import { CHARACTERS, type CharacterId } from "@/engine/skirmish";
import { dressed } from "@/features/creator/figureLook";
import { Person } from "@/features/home/stage/person";
import { CAST, type Look } from "@/features/skirmish/skirmishCast";
import { exampleFor, reviewDweller } from "../examples";
import { roleAtRest } from "../performance/roles";
import { bearing } from "@/features/skirmish/figures/bearing";
import { len, sub } from "@/features/play/people/frames";

// Use the shipping dressing, pose and apartment timing code. Only the
// WebGL upload needs a real browser.
vi.mock("@/features/skirmish/figures/studio", () => ({
  Studio: class {
    async load() {}
  },
}));
const roles = CHARACTERS.filter((role) => role !== "netrunner");
const home = moveIn();
const outfit = (
  role: CharacterId,
  model: string,
  manner: Parameters<typeof dressed>[0]["manner"],
) => dressed({ role, outfit: firstOutfit(role), manner, face: exampleFor(model)!.traits });
const pack = (role: CharacterId, model: string) =>
  reviewDweller(
    new URLSearchParams({
      who: role,
      model,
      body: "heavy_armorjack",
      carry: "cyberdeck,medscanner",
      chrome: "cyberarm",
    }),
  )!.appearance;
const wear = (role: CharacterId, look: Look) => ({ look, manner: CAST[role].manner });
async function arrive(role: CharacterId, look: Look, still = false) {
  const who = new Person({} as WebGL2RenderingContext, still);
  await who.become(wear(role, look), { x: 2.3, y: 2.3 });
  return who;
}

describe("Role performances at the mirror and at home", () => {
  it.each(roles)(
    "gives %s a fitted idle without moving a visitor, injury or inspection",
    async (role) => {
      const standard = bearing(role);
      const player = { ...standard, presence: "personal" as const, front: 0.126 };
      expect(roleAtRest(player)).toBe(role);
      expect(roleAtRest({ ...standard, presence: role })).toBe(role);
      for (const p of [
        { ...player, presence: "visitor" },
        { ...player, presence: "inspection" },
        { ...player, offset: 0 },
        { ...player, injury: "arm" },
        standard,
      ] as const)
        expect(roleAtRest(p)).toBeUndefined();

      for (const model of ["echo", "rook"]) {
        const person = await arrive(role, outfit(role, model, "restless"), true);
        const body = person["body"]!;
        expect(roleAtRest(body.bearing!)).toBe(role);
        const { handR, handL } = body.bones;
        // No hands clasped together in mid-air, or behind the back.
        expect(len(sub(handR.o, handL.o))).toBeGreaterThan(0.23);
        expect(Math.min(handL.o[1], handR.o[1])).toBeGreaterThan(-0.14);
        for (let f = 0; f < 140; f++) person.update(1000 / 24, home);
        expect(body.projection).toBeUndefined();
        expect(body.bones.handR.o).toEqual(handR.o);
        expect(body.bones.handL.o).toEqual(handL.o);
        expect(body.expression).toEqual([0, 0, 0, 0]);
        await person.become(wear(role, pack(role, model)), person.at, true);
        for (let f = 0; f < 30; f++) person.update(1000 / 30, home);
        expect(person["body"]).toBe(body);
        expect(body.pocket).toBeCloseTo(0);
        const { chest, handR: r, handL: l } = body.bones;
        expect(Math.min(l.o[2], r.o[2])).toBeLessThan(chest.o[2] - 0.24);
        expect(Math.max(l.o[2], r.o[2])).toBeGreaterThan(chest.o[2] - 0.19);
      }
    },
  );
});
