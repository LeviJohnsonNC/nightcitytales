import type { CharacterId } from "@/engine/skirmish";
import { AS_WORN, HOME_OUTFIT, type Wardrobe } from "@/engine/homeRoom/wardrobe";
import type { CampaignInventoryItem as Row } from "@/lib/backend";
import type { Appearance } from "../play/people/appearance";
import type { Look } from "../skirmish/skirmishCast";
import { equippedLook, type Equipment } from "./equipment";
import { withChrome, type Implant } from "./chrome";

export const FINISHES = {
  original: ["As worn", "#39424f", "#202431", "#68efef", "#dfc59b"],
  ice: ["Electric blue", "#176490", "#101832", "#5cfff5", "#ff556d"],
  cinder: ["Redline", "#9e1f34", "#171221", "#ff5a22", "#ffd492"],
  venom: ["Acid rain", "#323d32", "#171d24", "#c6ff28", "#f58337"],
  violet: ["Ultraviolet", "#492669", "#211b39", "#ff498f", "#42eaff"],
  bone: ["Porcelain", "#ceced3", "#202431", "#fe313e", "#fcac35"],
  black: ["Midnight", "#191926", "#0f141e", "#937ffa", "#e4c289"],
} as const;
export const SIGNATURE: Record<CharacterId, Exclude<Wardrobe["print"], "signature" | "none">> = {
  solo: "jackal",
  netrunner: "serpent",
  rockerboy: "wings",
  tech: "eclipse",
  medtech: "wings",
  nomad: "eclipse",
  media: "eclipse",
  fixer: "serpent",
  lawman: "jackal",
  exec: "wings",
};
export const artwork = ({ role, wardrobe }: NonNullable<Appearance["style"]>) =>
  wardrobe.print === "signature" ? SIGNATURE[role] : wardrobe.print;
const CUT: Record<Exclude<Wardrobe["cut"], "own">, Equipment["layer"]> = {
  racer: "moto",
  duster: "duster",
  tailored: "formal",
  vest: "ribbed",
};
/** The apartment can put outer gear aside. The combat view always starts
 * from the actual loadout, preserving its armor material, SP and mounts. */
export function tailor<L extends Look>(
  look: L,
  role: CharacterId,
  wardrobe: Wardrobe = AS_WORN,
): L {
  const { color, cut, wear } = wardrobe;
  const kit = look.kit;
  const layer = wear === "home" ? "ribbed" : kit?.body || cut === "own" ? kit?.layer : CUT[cut];
  const colors = { ...look.colors };
  const sleeves = layer !== "ribbed" && layer !== "clubber";
  if (color !== "original") {
    const [, cloth, base, glow, trim] = FINISHES[color];
    Object.assign(colors, {
      ...(kit?.body ? {} : { top: cloth, inner: base, bottom: base }),
      shoes: "#151921",
      leather: base,
      trim,
      glow,
    });
  }
  return {
    ...look,
    style: { role, wardrobe },
    colors,
    ...(kit && layer && kit.layer !== layer && { kit: { ...kit, layer } }),
    ...(look.chrome && look.chrome.sleeves !== sleeves && { chrome: { ...look.chrome, sleeves } }),
  };
}

/** A second view of the same clothes. Strip outer kit before adding the
 * chrome so an absent helmet can uncover the actual hairstyle and eyes. */
export function homeLooks(
  look: Appearance,
  rows: Row[],
  implants: readonly Implant[],
  role: CharacterId,
) {
  const dressed = (items: Row[]) => withChrome(equippedLook(look, items), implants);
  const fashion = rows.filter(
    (r) => r.slot === "package:outfit" || r.item_id.startsWith("fashion:"),
  );
  return {
    look: tailor(dressed(rows), role),
    street: dressed(fashion),
    casual: dressed([]),
  };
}
export function inMirror<L extends Look>(
  who: { look: L; street?: L; casual?: L },
  choice: Wardrobe = HOME_OUTFIT,
): L {
  const role = who.look.style?.role;
  if (!role) return who.look;
  const layer =
    choice.wear === "home" ? who.casual : choice.wear === "street" ? who.street : who.look;
  return tailor(layer ?? who.look, role, choice);
}
export function combatStyle(look: Appearance, role: CharacterId, wardrobe?: Wardrobe) {
  return tailor(look, role, wardrobe ? { ...wardrobe, wear: "equipped" } : AS_WORN);
}
