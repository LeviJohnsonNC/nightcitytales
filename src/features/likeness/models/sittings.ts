import type { Look } from "@/features/skirmish/skirmishCast";
import type { Plate } from "./plates";

export const SITTINGS = ["nia", "ren", "canyon", "kaia"] as const satisfies readonly Plate[];
export type Sitting = (typeof SITTINGS)[number];

/** One head per measured structure. Never key on a name, dye, skin tone,
 * loadout, role chosen at creation or review URL. A personal likeness
 * takes precedence over a signature, even in a borrowed costume. */
export function sittingFor({ signature, likeness: f }: Look, plate: Plate): Sitting | undefined {
  if (f) {
    if (
      plate === "kaia" &&
      f.frame === "curved" &&
      f.face === "angular" &&
      f.eyes === "almond" &&
      f.nose === "straight" &&
      f.brow === "natural" &&
      f.age === "smooth"
    )
      return plate;
    return;
  }
  if (signature === "netrunner" && plate === "nia") return plate;
  if (signature === "exec" && plate === "ren") return plate;
  if (signature === "nomad" && plate === "canyon") return plate;
  return;
}

/** Mount only the parts that lie directly on the new surface. Ears,
 * hats and hair share the original crown and hinge positions. */
export function fittedPiece(id: Sitting, part: string) {
  if (
    part === "base" ||
    (part === "hair-bun" && id === "ren") ||
    (part === "hair-braids" && id === "kaia") ||
    (part === "fringe" && id === "nia") ||
    /^(optic[LR]|eye[LR]|scope[LR]|seams|tattoo)$/.test(part) ||
    (part === "temples" && id === "nia") ||
    (part === "septum" && (id === "nia" || id === "kaia")) ||
    (id === "canyon" && (part === "beard-mustache" || part === "beard-goatee")) ||
    (id === "kaia" && part.startsWith("beard-"))
  )
    return "fitted-" + id + "-" + part;
  return;
}

/** Each embellishment depends on its actual garment. Treat a personal
 * wardrobe independently of the signature that supplied a Role. */
export function dressSitting(surfaces: Set<string>, id: Sitting, stock: boolean) {
  if (id === "nia" && surfaces.has("hair-undercut")) surfaces.add("fitted-nia-fringe");
  if (stock && id === "nia" && surfaces.has("coat-street")) surfaces.add("fitted-nia-harness");
  if (stock && id === "ren" && surfaces.has("coat-formal")) surfaces.add("fitted-ren-lapel");
  if (stock && id === "canyon" && surfaces.has("rider")) {
    surfaces.add("fitted-canyon-road");
    if (surfaces.delete("scarf")) surfaces.add("fitted-canyon-scarf");
    // The front of the rider cut already has a buckle and broad strap
    // tucked under the lapel. The raised rear joins it to the satchel.
    if (surfaces.has("bag") && surfaces.delete("sling-hide"))
      surfaces.add("fitted-canyon-messenger");
  }
  if (id === "kaia" && surfaces.has("rider") && surfaces.has("sleeves"))
    surfaces.add("fitted-kaia-racing");
  if (stock && (id === "nia" || id === "canyon") && surfaces.delete("knees"))
    surfaces.add("fitted-" + id + "-knees");
}
