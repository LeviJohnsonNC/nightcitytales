import { describe, it, expect } from "vitest";
import { CHARACTERS } from "@/engine/skirmish";
import { getGearPackage } from "@/engine/gearPackages";
import { ARMOR } from "@/engine/catalog";
import { BONES } from "@/features/play/people/bones";
import { BUILT, FIGURE_PARTS } from "@/features/play/people/figureParts";
import { playerAppearance } from "@/features/play/people/appearance";
import { armorLoadout, poseWardrobe } from "@/features/play/encounterModel";
import { dwellerOf } from "@/features/home/dweller";
import { figureOf } from "@/features/skirmish/skirmishCast";
import type { CampaignInventoryItem as Row, FullCharacter } from "@/lib/backend";
import { equippedLook, ARMOR_STYLE } from "../equipment";
import { exampleFor } from "../examples";
import { clothing } from "../dress";
import { armorMesh } from "../armor";

function row(item_id: string, slot: string, patch: Partial<Row> = {}): Row {
  return {
    id: item_id + slot,
    campaign_id: "live",
    item_id,
    slot,
    current_sp: null,
    condition: "ok",
    equipped: true,
    quantity: 1,
    ...patch,
  } as Row;
}
const ember = exampleFor("ember")!.appearance;
const light = row("light_armorjack", "body");
const metal = row("metalgear", "body", { current_sp: 3 });
const hat = row("kevlar", "head");

describe("the character's physical equipment", () => {
  it("keeps the original type after damage, including a fully ablated coat", () => {
    const rows = [
      metal,
      hat,
      row("flak", "body", { equipped: false }),
      row("medium_armorjack", "body", { quantity: 0 }),
    ];
    expect(equippedLook(ember, rows).kit).toMatchObject({
      body: { id: "metalgear", sp: 3, max: 18 },
      head: { id: "kevlar", sp: 7 },
    });
    expect(armorLoadout(rows)).toMatchObject({
      body: 3,
      head: 7,
      bodyInventoryId: metal.id,
      headInventoryId: hat.id,
    });
    const spent = { ...metal, current_sp: 0 };
    expect(armorLoadout([spent])).toEqual({ head: 0, body: 0 });
    expect(equippedLook(ember, [spent]).kit?.body?.id).toBe("metalgear");
    expect(equippedLook(ember, [{ ...spent, current_sp: 18 }]).kit?.body?.sp).toBe(18);
  });
  it("selects one worn piece per location exactly as the live armor reader does", () => {
    const inventory = [light, metal, hat];
    expect(equippedLook(ember, inventory).kit?.body?.row).toBe(
      armorLoadout(inventory).bodyInventoryId,
    );
    const fight = {
      armor: { bodyInventoryId: metal.id, headInventoryId: hat.id },
      body: 2,
      head: 4,
      gunRows: [],
    };
    expect(equippedLook(ember, inventory, fight).kit).toMatchObject({
      ablates: true,
      body: { id: "metalgear", sp: 2 },
      head: { sp: 4 },
    });
    expect(equippedLook(ember, [], { body: 11, head: 11, gunRows: [] }).kit).toMatchObject({
      body: null,
      head: null,
      ablates: false,
    });
    expect(equippedLook(ember, [hat], { body: 11, head: 11, gunRows: [] }).kit?.head?.sp).toBe(7);
    expect(equippedLook(ember, [light], fight).kit?.body).toBeNull();
  });
  it("uses the sheet for legacy campaigns and honors a spent last live row", () => {
    const file = {
      character: { name: "Ember", role: "solo" },
      lifepath: { general: { likeness: { traits: ember.likeness } } },
      gear: [row("leathers", "package:weaponsArmor", { equipped: false })],
    } as unknown as FullCharacter;
    expect(dwellerOf(file).look.kit?.body?.id).toBe("leathers");
    expect(dwellerOf(file, [hat]).look.kit).toMatchObject({ body: null, head: { id: "kevlar" } });
    expect(dwellerOf(file, [{ ...metal, quantity: 0 }]).look.kit?.body).toBeNull();
    expect(dwellerOf(file, [metal]).look.likeness).toEqual(ember.likeness);
  });
  it("uses purchased pieces and printed outfits, without fabricating a weapon or implant", () => {
    const rows = [
      row("Businesswear: Jacket, Bottoms x3", "package:outfit", { equipped: false }),
      row("fashion:urban_flash:Top", "fashion"),
    ];
    const dressed = equippedLook(ember, rows);
    expect(dressed.kit).toMatchObject({
      layer: "formal",
      weapons: [],
      clothes: ["Urban Flash Top", "Businesswear Jacket", "Businesswear Bottoms"],
      bottoms: "pressed",
    });
    expect(figureOf(dressed, null).body).toBe("body-formal-w");
    expect(equippedLook(ember, [...rows, light]).kit?.layer).toBe("field");
  });
  it("reads every printed role outfit from the inventory rows used by Streetrat and Edgerunner", () => {
    const saved = CHARACTERS.map((role) => {
      const rows = getGearPackage(role).outfit.map((name, i) =>
        row(name, "package:outfit", { id: String(i), equipped: false }),
      );
      const original = structuredClone(rows);
      const { kit } = equippedLook(ember, rows);
      expect(rows).toEqual(original);
      // Every printed role gets at least one top, lower and shoe.
      expect(kit?.bottoms, role).toBeDefined();
      expect(kit?.footwear, role).toBeDefined();
      expect(
        kit?.clothes.some((c) => c.endsWith(" Top")),
        role,
      ).toBe(true);
      return [role, kit] as const;
    });
    const byRole = new Map(saved);
    expect(byRole.get("fixer")?.clothes).toContain("Urban Flash Footwear");
    expect(byRole.get("fixer")?.clothes).toContain("Generic Chic Contact Lenses");
    expect(byRole.get("medtech")?.clothes).toContain("Generic Chic Jacket");
    expect(byRole.get("media")?.glasses).toBe("mirrorshades");
    expect(byRole.get("rockerboy")?.clothes).toContain("Urban Flash Bottoms");
    expect(byRole.get("nomad")?.bottoms).toBe("cargo");
    expect(byRole.get("nomad")?.fashionHat?.shape).toBe("brim");
    expect(byRole.get("exec")?.jewellery).toBe(true);
    expect(
      equippedLook(ember, [row("Generic Chic: Moonboots, No Such Thing", "package:outfit")]).kit
        ?.clothes,
    ).toEqual([]);
  });
  it("honours independent footwear and bottoms ahead of damaged or spare pieces", () => {
    const outfit = equippedLook(ember, [
      row("fashion:nomad_leathers:Footwear", "fashion", { condition: "broken" }),
      row("fashion:businesswear:Footwear", "fashion", { equipped: false }),
      row("fashion:urban_flash:Footwear", "fashion"),
      row("Nomad Leathers: Bottoms x3", "package:outfit"),
    ]);
    expect(outfit.kit).toMatchObject({ bottoms: "cargo", footwear: "trainers", glowsoles: true });
    expect(outfit.colors.bottom).toBe("#302426");
    expect(outfit.colors.shoes).toBe("#343045");
  });
  it("wears glasses or a mask only when equipped and keeps the saved face intact", () => {
    const eyes = row("virtuality_goggles", "gear");
    expect(equippedLook(ember, [{ ...eyes, equipped: false }]).likeness).toBe(ember.likeness);
    expect(equippedLook(ember, [eyes]).likeness?.optics).toBe("mirrorshades");
    expect(ember.likeness?.optics).toBe("cybernetic");
    expect(
      equippedLook(ember, [
        row("medtech_bag", "gear"),
        row("cyberdeck", "gear"),
        row("anti_smog_breathing_mask", "gear"),
      ]).kit,
    ).toMatchObject({ bag: "medtech_bag", deck: true, mask: true });
  });
  it("keeps the scanner distinct from the tool roll and removes the stowed shield in a fight", () => {
    const medic = [row("medscanner", "gear"), row("bulletproof_shield", "gear")];
    expect(equippedLook(ember, medic).kit).toMatchObject({
      tools: false,
      scanner: true,
      shield: true,
    });
    const both = equippedLook(ember, [...medic, row("techtool", "gear")], {
      body: 0,
      head: 0,
      gunRows: [],
    });
    expect(both.kit).toMatchObject({ tools: true, scanner: true, shield: false });
    expect(
      equippedLook(ember, [row("medscanner", "gear", { quantity: 0 })]).kit?.scanner,
    ).toBeFalsy();
  });
  it("keeps each hand, hip, back and blade mount exclusive on a weapon swap", () => {
    const rifle = row("assault_rifle", "weapon", { equipped: false }),
      pistol = row("heavy_pistol", "weapon");
    const rows = [
      rifle,
      pistol,
      row("very_heavy_pistol", "weapon"),
      row("heavy_melee", "weapon"),
      row("shotgun", "weapon", { condition: "broken" }),
      row("sniper_rifle", "weapon", { quantity: 0 }),
    ];
    const look = equippedLook(ember, rows, { body: 0, head: 0, gunRows: [rifle.id, pistol.id] });
    const { body, head } = figureOf(look, null);
    expect(look.kit?.weapons.map((w) => w.kind)).toEqual(["rifle", "heavyPistol", "sword"]);
    const mounted = (active: Parameters<typeof clothing>[3]) =>
      clothing(look, body, head, active)
        .filter((p) => p.mount)
        .map((p) => p.part);
    expect(mounted(null)).toEqual(["held-rifle", "held-heavyPistol", "held-scabbard"]);
    expect(mounted("rifle")).toEqual(["held-heavyPistol", "held-scabbard"]);
    expect(mounted("heavyPistol")).toEqual(["held-rifle", "held-scabbard"]);
    expect(mounted("sword")).toEqual(["held-rifle", "held-heavyPistol"]);
  });
  it("keeps the helmet and heavy silhouette when using the legacy board", () => {
    const helmet = poseWardrobe({ likeness: exampleFor("ember")!.traits }, [
      metal,
      row("flak", "head"),
    ]);
    expect(playerAppearance("Ember", helmet)).toMatchObject({
      head: "riot",
      wear: "merc",
      build: "w",
    });
    expect(poseWardrobe({}, [hat])).toEqual({ head: "beanie" });
    expect(poseWardrobe({}, [])).toEqual({});
  });
  it("covers the complete armor catalog", () => {
    expect(Object.keys(ARMOR_STYLE).sort()).toEqual(
      ARMOR.filter((a) => a.locations.includes("body"))
        .map((a) => a.id)
        .sort(),
    );
  });
  it.each(Object.keys(ARMOR_STYLE))(
    "builds a bounded, fully rigged %s set in both frames",
    (id) => {
      for (const who of ["rook", "ember"]) {
        const look = equippedLook(exampleFor(who)!.appearance, [
          row(id, "body"),
          row(id, "head"),
          row("tech_bag", "gear"),
          row("heavy_pistol", "weapon"),
        ]);
        const { body } = figureOf(look, null);
        expect(FIGURE_PARTS).toContain(body);
        expect(BUILT[body]!.woman).toBe(who === "ember");
        const mesh = armorMesh(look.kit!);
        expect(mesh.corners).toBeLessThan(16000);
        expect(mesh.tris.every((i) => i < mesh.corners)).toBe(true);
        expect(mesh.bones.every((v) => v < BONES.length)).toBe(true);
        expect(mesh.pull.every((v, i) => v === (i % 4 === 0 ? 255 : 0))).toBe(true);
        expect(mesh.bones.includes(BONES.indexOf("head"))).toBe(id !== "bodyweight_suit");
        expect(mesh.bones.includes(BONES.indexOf("chest"))).toBe(true);
      }
    },
  );
});
