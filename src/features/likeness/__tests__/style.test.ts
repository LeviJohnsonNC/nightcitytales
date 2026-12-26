import { it, expect, describe } from "vitest";
import { AS_WORN, readWardrobe, readHome, moveIn, rehouse, readKept } from "@/engine/homeRoom";
import { combatStyle, inMirror } from "../style";
import { reviewDweller } from "../examples";
import { sculptHead } from "../head";
const room = moveIn();
const source = () =>
  reviewDweller(
    new URLSearchParams(
      "model=ember&body=metalgear&head=metalgear&guns=heavy_pistol&chrome=cyberarm,wolvers,cybereye,cyberleg",
    ),
  )!.outfits;
describe("the apartment mirror", () => {
  it("accepts only known cosmetic choices and carries them to a new apartment", () => {
    expect(readHome(room)).not.toHaveProperty("wardrobe");
    expect(readHome({ ...room, wardrobe: "invalid" })).not.toHaveProperty("wardrobe");
    const wardrobe = readWardrobe({
      wear: "street",
      cut: "racer",
      attitude: "watchful",
      armor: "metalgear",
      print: "bluff",
      color: "red",
    });
    expect(wardrobe).toEqual({ ...AS_WORN, wear: "street", cut: "racer", attitude: "watchful" });
    const kept = readKept({ v: 1, by: "a", rev: 3, room: { ...room, wardrobe } })!;
    expect(rehouse(kept.room, "studio", "Westbrook").wardrobe).toEqual(wardrobe);
  });
  it("can leave gear at the door while keeping both chrome and the actual combat loadout", () => {
    const who = source(),
      before = JSON.stringify(who);
    const choice = { ...AS_WORN, cut: "racer", color: "ice", attitude: "steady" } as const;
    const home = inMirror(who, { ...choice, wear: "home" });
    const street = inMirror(who, { ...choice, wear: "street" });
    const combat = combatStyle(who.look, "solo", { ...choice, wear: "home" });
    expect(home.kit).toMatchObject({ layer: "ribbed", body: null, head: null, weapons: [] });
    expect(street.kit).toMatchObject({ layer: "moto", body: null, head: null, weapons: [] });
    expect(home.chrome?.sleeves).toBe(false);
    expect(home.chrome?.metalgear).toBe(false);
    expect(home.chrome?.devices).toEqual(combat.chrome?.devices);
    expect(home.likeness).toEqual(combat.likeness);
    expect(combat.kit).toEqual(who.look.kit);
    expect(combat.style?.wardrobe.wear).toBe("equipped");
    expect(combat.style?.wardrobe.attitude).toBe("steady");
    expect(JSON.stringify(who)).toBe(before);
  });
  it("marks only articulated details and keeps lids, lashes and eyes independently controllable", () => {
    const { look } = source();
    const mesh = sculptHead(look.likeness!);
    expect(mesh.motion?.length).toBe(mesh.corners * 4);
    expect(mesh.motion?.every(Number.isFinite)).toBe(true);
    const features = new Set(mesh.motion!.filter((_, i) => i % 4 === 0));
    expect(features).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]));
  });
});
