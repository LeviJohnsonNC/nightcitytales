import { it, expect, describe } from "vitest";
import { AS_WORN, readWardrobe, readHome, moveIn, rehouse, readKept } from "@/engine/homeRoom";
import { combatStyle, inMirror, SIGNATURE } from "../style";
import { WARDROBE } from "@/engine/homeRoom/wardrobe";
import { BONES } from "../../play/people/bones";
import { figureOf } from "../../skirmish/skirmishCast";
import { tailoringMesh } from "../tailoring";
import { clothing } from "../dress";
import { printPlate } from "../prints";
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
  it("defaults to home clothes without overwriting a deliberate choice or the combat loadout", () => {
    const who = source();
    const home = inMirror(who, readHome(room)?.wardrobe);
    expect(home.style?.wardrobe.wear).toBe("home");
    expect(home.kit).toMatchObject({ body: null, head: null, layer: "ribbed", weapons: [] });
    expect(readWardrobe({ color: "ice" })).toMatchObject({ wear: "home", color: "ice" });
    for (const wear of WARDROBE.wear) {
      const saved = readHome({ ...room, wardrobe: { ...AS_WORN, wear } });
      expect(inMirror(who, saved?.wardrobe).style?.wardrobe.wear).toBe(wear);
    }
    expect(inMirror(who, AS_WORN).kit).toEqual(who.look.kit);
    expect(combatStyle(who.look, "solo").kit).toEqual(who.look.kit);
  });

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
  it("fits every cut to both rigs and gives each boot and heel the correct joint", () => {
    for (const model of ["rook", "echo"]) {
      const who = reviewDweller(new URLSearchParams({ model }))!.outfits;
      const cuts = new Set<string>();
      for (const cut of WARDROBE.cut) {
        const look = inMirror(who, { ...AS_WORN, wear: "street", cut });
        const { body, head } = figureOf(look, null);
        if (cut === "duster")
          expect(body).toBe(model === "rook" ? "body-duster-m" : "body-duster-w");
        if (cut !== "own") cuts.add(body);
        const layers = clothing(look, body, head);
        const mesh = tailoringMesh(layers.find((p) => p.tailor)!.tailor!);
        expect(mesh.corners).toBeLessThan(6000);
        expect(mesh.motion!.length).toBe(mesh.corners * 4);
        const moving = new Set(mesh.motion!.filter((_, i) => i % 4 === 0).filter((j) => j >= 8));
        expect([...moving]).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
        expect(mesh.motion!.every(Number.isFinite)).toBe(true);
        expect(mesh.tris.every((i) => i < mesh.corners)).toBe(true);
        expect(mesh.bones.every((i) => i < BONES.length)).toBe(true);
        for (const bone of ["chest", "shinL", "shinR", "footL", "footR", "handL", "handR"] as const)
          expect(mesh.bones).toContain(BONES.indexOf(bone));
      }
      expect(cuts.size).toBe(WARDROBE.cut.length - 1);
    }
  });
  it("uses one plate for the cloth and protective shell without printing on hands, face, weapons or implants", () => {
    const who = source();
    for (const print of WARDROBE.print) {
      const look = combatStyle(who.look, "solo", { ...AS_WORN, print, color: "venom" });
      const { body, head } = figureOf(look, null);
      const layers = clothing(look, body, head);
      const plate = print === "signature" ? SIGNATURE.solo : print;
      const printed = layers.filter((p) => p.print);
      expect(printed.map((p) => p.print!.tile)).toEqual([printPlate(plate), printPlate(plate)]);
      expect(printed[1]!.armor).toBe(look.kit);
      expect(printed.every((p) => p.part === body && !p.hardware && !p.device && !p.mount)).toBe(
        true,
      );
    }
    expect(printPlate("none")).toBe(-1);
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
