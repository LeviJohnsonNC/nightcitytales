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
