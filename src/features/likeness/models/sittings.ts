import { PLATES, type Plate } from "./plates";

export type Sitting = Exclude<Plate, "vex">;
/** Vex already has a dedicated head and crown. Every other surface is
 * paired with its own front and profile, including the shared players. */
export const SITTINGS = (Object.keys(PLATES) as Plate[]).filter(
  (id): id is Sitting => id !== "vex",
);

/** Mount only the parts that lie directly on the new surface. Ears,
 * hats and hair share the original crown and hinge positions. */
export function fittedPiece(id: Sitting, part: string) {
  if (
    part === "base" ||
    (part === "hair-bun" && id === "ren") ||
    (part === "hair-braids" && id === "kaia") ||
    (part === "fringe" && id === "nia") ||
    /^(optic[LR]|eye[LR]|scope[LR]|seams|tattoo)$/.test(part) ||
    (part === "temples" && (id === "nia" || id === "kai")) ||
    (part === "jawBrace" && (id === "sol" || id === "koa")) ||
    part === "septum" ||
    part.startsWith("beard-")
  )
    return "fitted-" + id + "-" + part;
  return;
}

/** Each embellishment depends on its actual garment. Treat a personal
 * wardrobe independently of the signature that supplied a Role. */
export function dressSitting(surfaces: Set<string>, id: Sitting, stock: boolean) {
  if (id === "nia" && surfaces.has("hair-undercut")) surfaces.add("fitted-nia-fringe");
  if (stock && id === "nia" && surfaces.has("coat-street")) surfaces.add("fitted-nia-harness");
  if (surfaces.has("coat-formal")) {
    surfaces.add("satin-lapels");
    if (stock && id === "ren") surfaces.add("fitted-ren-lapel");
  }
  if (stock && id === "canyon" && surfaces.has("rider")) {
    surfaces.add("fitted-canyon-road");
    if (surfaces.delete("scarf")) surfaces.add("fitted-canyon-scarf");
    // The front of the rider cut already has a buckle and broad strap
    // tucked under the lapel. The raised rear joins it to the satchel.
    if (surfaces.has("bag") && surfaces.delete("sling-hide"))
      surfaces.add("fitted-canyon-messenger");
  } else if (surfaces.has("rider") && surfaces.has("sleeves")) surfaces.add("racing-trim");
  if (stock && (id === "nia" || id === "canyon") && surfaces.delete("knees"))
    surfaces.add("fitted-" + id + "-knees");
}
