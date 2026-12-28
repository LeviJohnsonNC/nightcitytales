import type { Likeness } from "@/engine/likeness";
import { hex } from "@/features/play/people/peoplePaint";
import type { Look } from "@/features/skirmish/skirmishCast";
import { ARMOR_STYLE, type ArmorId } from "../equipment";

const helmet: Record<ArmorId, string[]> = {
  leathers: ["leathercap"],
  kevlar: ["kevlarcap"],
  bodyweight_suit: [], // The suit occupies only the body slot.
  light_armorjack: ["ballistic"],
  medium_armorjack: ["ballistic", "headRails"],
  heavy_armorjack: ["ballistic", "headRails", "mandible"],
  flak: ["ballistic", "headRails", "mandible", "flakBand"],
  metalgear: ["ballistic", "headRails", "mandible", "respirator", "shield"],
};
const pieces: Record<string, string[]> = {
  helmet: ["ballistic"],
  riot: ["ballistic", "headRails", "shield", "respirator"],
  hood: ["hood"],
  hoodmask: ["hood", "respirator"],
  welder: ["hardhat", "respirator", "shield"],
  visor: ["screen"],
  goggles: ["goggles"],
  glasses: ["glasses"],
  patch: ["patch"],
  jaw: ["jaw"],
  optics: ["eyeR", "eyeL", "mandible"],
  cap: ["cap"],
  peaked: ["peaked"],
  beanie: ["beanie"],
  hardhat: ["hardhat"],
  brim: ["brim"],
  headscarf: ["headscarf"],
  scrubcap: ["scrubcap", "scrubMask"],
  chef: ["chef"],
  bandana: ["bandana"],
  firehat: ["firehat"],
};
const short = new Set([
  "cap",
  "peaked",
  "beanie",
  "hardhat",
  "brim",
  "headscarf",
  "chef",
  "scrubcap",
  "bandana",
  "firehat",
  "hood",
  "hoodmask",
  "welder",
  "riot",
  "helmet",
]);
const usesPanel = new Set(["ballistic", "respirator", "shield", "screen", "mandible", "jaw"]);
const rgb = (c: string) => hex(c).map((x) => x / 255);
export function headwear(look: Look, f: Likeness, parts: Set<string>, eyewear?: readonly string[]) {
  const { kit, colors, hat } = look;
  const head = kit?.head?.id;
  const bought = head ? undefined : kit?.fashionHat;
  const stock = bought?.shape ?? (look.likeness || look.signature === "solo" ? "" : look.head);
  const garden = !bought && stock === "brim" && look.sitter?.portrait === "ayu";
  const selected = head
    ? helmet[head]
    : garden
      ? ["sunhat"]
      : (eyewear ?? (stock === "goggles" && look.signature === "zero" ? ["wrap"] : pieces[stock]));
  for (const id of selected ?? []) parts.add(id);
  // These fittings belong to the character's issued uniform. A player
  // swapping in their own likeness or a helmet always gets the chosen kit.
  if (!head && !eyewear && !bought) {
    if (stock === "brim" && look.signature === "lawman") parts.add("brimBadge");
    if (stock === "riot" && look.signature === "bulwark") parts.add("helm-sight");
    if (stock === "riot" && look.signature === "aegis") parts.add("helm-brow");
    if (stock === "welder" && look.signature === "ox") parts.add("helm-arc");
    if (stock === "welder" && look.signature === "kiln") parts.add("helm-smoke");
  }
  // Short styles taper on the scalp. Keep longer ends visible below
  // head armor and open hats, independently of the wearer's body type.
  if (head || ["cap", "beanie", "brim", "hardhat", "bandana"].includes(stock)) {
    if (garden && !head && f.hair === "braids") parts.add("plait-low");
    else if (f.hair === "ponytail") parts.add("tieback");
    else if (f.hair === "curls" || f.hair === "afro") parts.add("hat-curls");
    else if (f.hair === "braids" || f.hair === "bob" || f.hair === "long")
      parts.add("hat-" + f.hair);
  }
  if (kit?.mask) parts.add("respirator");
  if (kit?.glasses === "virtuality_goggles" && !parts.has("shield")) parts.add("screen");
  const visor =
    parts.has("shield") || parts.has("screen") || parts.has("goggles") || parts.has("wrap");
  if (!visor && kit?.clearGlasses && !parts.has("rounds") && f.optics !== "mirrorshades")
    parts.add("glasses");
  if (
    !visor &&
    !parts.has("rounds") &&
    (kit?.glasses === "mirrorshades" ||
      kit?.glasses === "smart_glasses" ||
      f.optics === "mirrorshades")
  ) {
    parts.delete("glasses");
    parts.add("shades");
  }
  const gear = head ? ARMOR_STYLE[head] : null;
  const textile = hat.extra ?? colors.extra ?? colors.top ?? "#38435a";
  const dyedWithCoat =
    stock.startsWith("hood") || (stock === "beanie" && look.sitter?.portrait === "armorer@m6");
  const surface =
    gear?.surface ?? bought?.dye ?? (dyedWithCoat ? colors.top : hat.extra) ?? textile;
  const edge = gear?.edge ?? hat.trim ?? colors.trim ?? "#b0afb0";
  const light = gear?.light ?? hat.glow ?? colors.glow ?? "#55d4ff";
  return {
    covered: !!head || short.has(stock),
    visor,
    hard: [...parts].some((p) => usesPanel.has(p)),
    headDye: new Float32Array([...rgb(surface), ...rgb(edge), ...rgb(light)]),
    headFit: new Float32Array([
      Number(!!selected || !!head),
      Number(visor),
      Number(parts.has("respirator") || parts.has("scrubMask") || parts.has("jaw")),
      kit?.head ? 1 - kit.head.sp / Math.max(1, kit.head.max) : 0,
    ]),
  };
}
