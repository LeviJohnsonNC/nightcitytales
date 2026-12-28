/** Cosmetic view of what is physically worn. Never a second inventory or a
 * source of SP. The moving fight and home share the same garment and mounts. */
import { ARMOR, FASHION_STYLES, FASHION_SLOTS, getFashion, getWeapon } from "@/engine/catalog";
import { SKIRMISH, type GunId, type BladeId } from "@/engine/skirmish";
import type { CampaignInventoryItem as Row } from "@/lib/backend";
import { wornLayers, type CombatantData } from "../play/encounterModel";
import type { Appearance } from "../play/people/appearance";
import type { HeldKind, FigurePart } from "../play/people/figureParts";
import type { Colors } from "../play/people/peoplePaint";
import { kindOf, kindOfBlade } from "../skirmish/heldKinds";
import { BASE_FACE } from "@/engine/likeness";

export const ARMOR_STYLE = {
  leathers: { surface: "#653a2b", edge: "#c8844b", light: "#ff9942" },
  kevlar: { surface: "#474855", edge: "#b8a980", light: "#fabe43" },
  light_armorjack: { surface: "#23495b", edge: "#57aaba", light: "#51f2ff" },
  bodyweight_suit: { surface: "#302b53", edge: "#9167c9", light: "#e450fb" },
  medium_armorjack: { surface: "#30435f", edge: "#6384a6", light: "#52ddff" },
  heavy_armorjack: { surface: "#64313d", edge: "#cd5b46", light: "#ff592a" },
  flak: { surface: "#4c5540", edge: "#a69e68", light: "#e7ed4f" },
  metalgear: { surface: "#526478", edge: "#c7ddeb", light: "#ff323d" },
} as const;
export type ArmorId = keyof typeof ARMOR_STYLE;
export type Shell = { id: ArmorId; name: string; sp: number; max: number; row: string };
export type Mount = "sling" | "hip" | "sheath";
export type Carried = { kind: HeldKind; name: string; mount: Mount; id: string };
export const storedPart = (w: Carried): FigurePart =>
  w.kind === "sword"
    ? "held-scabbard"
    : w.kind === "knife"
      ? "held-knifesheath"
      : (("held-" + w.kind) as FigurePart);

export type Equipment = {
  layer:
    "field" | "street" | "formal" | "ribbed" | "duster" | "shell" | "moto" | "hoodie" | "clubber";
  body: Shell | null;
  ablates: boolean;
  head: Shell | null;
  woman: boolean;
  weapons: Carried[];
  bag: "medtech_bag" | "tech_bag" | "carryall" | null;
  deck: boolean;
  mask: boolean;
  glasses: "virtuality_goggles" | "smart_glasses" | "mirrorshades" | null;
  radio: boolean;
  shield: boolean;
  tools: boolean;
  scanner?: boolean;
  clothes: string[];
  bottoms?: "pressed" | "cargo" | "slim" | "plain";
  footwear?: import("../play/people/costumes").Outfit["shoes"];
  glowsoles?: boolean;
  ridingBoots?: boolean;
  fashionHat?: { shape: "cap" | "beanie" | "brim" | "bandana" | "headscarf"; dye: string };
  clearGlasses?: boolean;
  jewellery?: boolean;
};
export type InFight = {
  armor?: CombatantData["armor"];
  head: number;
  body: number;
  gunRows: readonly string[];
};
const k = SKIRMISH.kit;

function weapon(row: Row): Carried | null {
  const id = row.item_id;
  if (row.slot !== "weapon") return null;
  const gun = Object.hasOwn(k.guns, id) ? (k.guns[id as keyof typeof k.guns] as GunId) : null;
  const blade = Object.hasOwn(k.blades, id)
    ? (k.blades[id as keyof typeof k.blades] as BladeId)
    : null;
  const kind = gun
    ? kindOf(gun)
    : blade
      ? kindOfBlade(blade)
      : Object.hasOwn(k.launchers, id)
        ? "launcher"
        : null;
  if (!kind || kind === "claws") return null;
  let name: string;
  try {
    name = getWeapon(id).name;
  } catch {
    return null;
  }
  const mount = blade
    ? "sheath"
    : kind === "pistol" || kind === "heavyPistol" || kind === "zap"
      ? "hip"
      : "sling";
  return { kind, name, mount, id: row.id };
}

// Some role packages predate the catalogue spellings. Resolve only
// known aliases and keep their printed inventory rows intact.
const titleOf = (name: string) => name.toLowerCase().replace(/\s+/g, "");
const printedSlots = new Map([
  ...FASHION_SLOTS.map((s) => [s.toLowerCase(), s] as const),
  ["tops", "Top"],
  ["bottom", "Bottoms"],
  ["hat", "Hats"],
  ["contacts", "Contact Lenses"],
]);
function addOutfit(pieces: Map<string, string>, item: string) {
  const line = item.trim();
  const split = line.indexOf(":");
  const style = FASHION_STYLES.find(({ name }) =>
    split >= 0
      ? titleOf(line.slice(0, split)) === titleOf(name)
      : line.toLowerCase().startsWith(name.toLowerCase() + " "),
  );
  if (!style) return;
  const slots = line.slice(split < 0 ? style.name.length : split + 1);
  for (const entry of slots.split(",")) {
    const slot = printedSlots.get(
      entry
        .trim()
        .toLowerCase()
        .replace(/ x\d+$/, ""),
    );
    if (slot && !pieces.has(slot)) pieces.set(slot, style.id);
  }
}

/** Canonical purchases are style/slot pairs. Package outfits are printed
 * lines, e.g. "Urban Flash: Jacket, Bottoms x2". Only one of each is worn. */
function fashion(rows: Row[]) {
  const pieces = new Map<string, string>();
  for (const row of rows) {
    if (row.item_id.startsWith("fashion:")) {
      try {
        const { styleId, slot } = getFashion(row.item_id);
        if (!pieces.has(slot)) pieces.set(slot, styleId);
      } catch {
        continue;
      }
    } else if (row.slot === "package:outfit") addOutfit(pieces, row.item_id);
  }
  return pieces;
}

// Colour and silhouette are chosen together. These are presentation
// choices for the ten catalogue styles. Bottoms and Footwear each keep
// their own source, independently of the jacket or uniform worn above.
function swatch(
  layer: Equipment["layer"],
  top: string,
  lower: string,
  trousers: NonNullable<Equipment["bottoms"]>,
  shoes: NonNullable<Equipment["footwear"]>,
  hat: NonNullable<Equipment["fashionHat"]>["shape"],
  glowsoles = false,
) {
  return { layer, top, lower, trousers, shoes, hat, glowsoles };
}
const fabrics: Record<string, ReturnType<typeof swatch>> = {
  bag_lady_chic: swatch("hoodie", "#7b654e", "#413b3c", "plain", "boots", "beanie"),
  generic_chic: swatch("street", "#475964", "#222938", "plain", "trainers", "cap"),
  leisurewear: swatch("hoodie", "#567393", "#2a3852", "slim", "trainers", "cap"),
  gang_colors: swatch("ribbed", "#b13145", "#302636", "cargo", "boots", "bandana", true),
  bohemian: swatch("ribbed", "#9f5635", "#523b51", "plain", "platforms", "headscarf"),
  urban_flash: swatch("street", "#cf6928", "#343045", "slim", "trainers", "cap", true),
  asia_pop: swatch("clubber", "#d13480", "#3d3173", "slim", "platforms", "beanie", true),
  nomad_leathers: swatch("moto", "#73432d", "#302426", "cargo", "boots", "brim"),
  businesswear: swatch("formal", "#293548", "#202537", "pressed", "shoes", "brim"),
  high_fashion: swatch("formal", "#c2b6a5", "#332e3c", "slim", "heels", "brim"),
};

export function equippedLook(look: Appearance, inventory: Row[], fight?: InFight): Appearance {
  const worn = wornLayers(inventory);
  function shell(location: "body" | "head"): Shell | null {
    const source = fight?.armor?.[location === "head" ? "headInventoryId" : "bodyInventoryId"];
    const row = source
      ? inventory.find((r) => r.id === source && r.slot === location)
      : worn[location]?.row;
    if (!row || row.quantity <= 0 || !row.equipped || !Object.hasOwn(ARMOR_STYLE, row.item_id))
      return null;
    const id = row.item_id as ArmorId;
    const spec = ARMOR.find((a) => a.id === id && a.locations.includes(location));
    if (!spec?.sp) return null;
    const sp = source && fight ? fight[location] : (row.current_sp ?? spec.sp);
    return {
      id,
      name: spec.name,
      sp: row.condition === "broken" ? 0 : sp,
      max: spec.sp,
      row: row.id,
    };
  }
  const body = shell("body"),
    head = shell("head");
  const rows = inventory
    .filter((r) => r.quantity > 0 && r.condition !== "broken")
    .sort((a, b) => Number(b.equipped) - Number(a.equipped) || a.id.localeCompare(b.id));
  const has = (id: string) => rows.some((r) => r.item_id === id);
  const on = (id: string) => rows.some((r) => r.item_id === id && r.equipped);
  const clothes = fashion(rows);
  const fabric = (slot: string) => fabrics[clothes.get(slot) ?? ""];
  const upper = fabric("Jacket") ?? fabric("Top");
  const base: Equipment["layer"] =
    upper?.layer ??
    (["office", "suit", "doctor"].includes(look.wear)
      ? "formal"
      : look.wear === "nomad"
        ? "moto"
        : ["punk", "ganger", "rocker", "tank"].includes(look.wear)
          ? "ribbed"
          : look.wear === "clubber" || look.wear === "hoodie"
            ? look.wear
            : "street");
  const layer =
    body?.id === "leathers"
      ? "moto"
      : body?.id === "bodyweight_suit"
        ? "shell"
        : body
          ? "field"
          : base;
  const bag = rows.find((r) => ["tech_bag", "medtech_bag", "carryall"].includes(r.item_id))
    ?.item_id as Equipment["bag"] | undefined;
  const glasses = on("virtuality_goggles")
    ? "virtuality_goggles"
    : on("smart_glasses")
      ? "smart_glasses"
      : clothes.has("Mirrorshades")
        ? "mirrorshades"
        : null;
  // The fight owns which firearms made the cut. A holster, back sling
  // and scabbard each take just one physical weapon.
  const weapons = rows.flatMap((r) => {
    const w = weapon(r);
    if (!w) return [];
    if (fight && w.mount !== "sheath" && w.kind !== "launcher" && !fight.gunRows.includes(w.id))
      return [];
    return [w];
  });
  if (fight) {
    const order = (id: string) => {
      const at = fight.gunRows.indexOf(id);
      return at < 0 ? fight.gunRows.length : at;
    };
    weapons.sort((a, b) => order(a.id) - order(b.id));
  }
  const lower = fabric("Bottoms");
  const boots = fabric("Footwear");
  const hat = fabric("Hats");
  const kit: Equipment = {
    ...(lower && { bottoms: lower.trousers }),
    ...(clothes.get("Footwear") === "nomad_leathers" &&
      body?.id !== "metalgear" &&
      body?.id !== "bodyweight_suit" && { ridingBoots: true }),
    ...(boots && { footwear: boots.shoes, glowsoles: boots.glowsoles }),
    ...(hat && { fashionHat: { shape: hat.hat, dye: hat.top } }),
    ...(!glasses && clothes.has("Glasses") && { clearGlasses: true }),
    ...(clothes.has("Jewelry") && { jewellery: true }),
    layer,
    body,
    head,
    ablates: !!fight?.armor?.bodyInventoryId,
    woman: look.build === "w",
    weapons,
    bag: bag ?? null,
    deck: has("cyberdeck"),
    mask: on("anti_smog_breathing_mask"),
    glasses,
    radio: has("radio_communicator"),
    tools: has("techtool"),
    ...(has("medscanner") && { scanner: true }),
    shield: !fight && has("bulletproof_shield"),
    clothes: Array.from(
      clothes,
      ([slot, id]) => FASHION_STYLES.find((s) => s.id === id)?.name + " " + slot,
    ),
  };
  const colors: Colors = { ...look.colors };
  if (upper) colors.top = upper.top;
  const bottoms = lower ?? upper;
  if (bottoms) colors.bottom = bottoms.lower;
  if (boots) colors.shoes = boots.lower;
  if (body) {
    const style = ARMOR_STYLE[body.id];
    colors.top =
      body.id === "leathers"
        ? style.surface
        : body.id === "bodyweight_suit"
          ? "#201c36"
          : "#212533";
    colors.inner = "#252331";
    colors.glow = style.light;
    colors.trim = style.edge;
    if (body.id === "bodyweight_suit") colors.bottom = colors.top;
  }
  // The helmet needs a scalp inside it even for pre-editor characters.
  let face = look.likeness;
  if (!face && (head || glasses || kit.mask)) face = legacyFace(look);
  if (face && glasses) face = { ...face, optics: "mirrorshades" };
  return { ...look, colors, kit, ...(face && { likeness: face }) };
}

export function legacyFace(look: Appearance): import("@/engine/likeness").Likeness {
  const { colors } = look;
  return {
    ...BASE_FACE,
    frame: look.build === "w" ? "curved" : "straight",
    color: colors.hair ?? BASE_FACE.color,
    skin: colors.skin ?? BASE_FACE.skin,
    hair: look.head.includes("bald")
      ? "bald"
      : look.head.includes("long")
        ? "long"
        : look.head === "mohawk"
          ? "mohawk"
          : "crop",
    beard: look.head.includes("beard") ? "full" : "none",
    optics: look.head.includes("shades") ? "mirrorshades" : "natural",
  };
}
