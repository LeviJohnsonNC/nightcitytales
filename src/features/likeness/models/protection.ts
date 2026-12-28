import { ARMOR_STYLE, type ArmorId, type Shell } from "../equipment";
import { hex } from "@/features/play/people/peoplePaint";

// These are cuts and finishes, independent of SP or the rules for a hit.
// The first layer on leather and bodyweight is already the armor itself.
type Protection = readonly [texture: string, suit: string, pad: string, gloss: number];
const styles = {
  leathers: ["hide", "leathers", "welt", 0.061],
  bodyweight_suit: ["shell", "bodyweight", "contacts", 0.135],
  kevlar: ["vector", "kevlar", "strap", 0.03],
  light_armorjack: ["vector", "vector", "light", 0.088],
  medium_armorjack: ["vector", "vector", "medium", 0.13],
  heavy_armorjack: ["aegis", "aegis", "heavy", 0.16],
  flak: ["bunker", "bunker", "flak", 0.067],
  metalgear: ["aegis", "aegis", "powered", 0.196],
} as const satisfies Record<ArmorId, Protection>;

export function protection(body: Shell | null | undefined, parts: Set<string>) {
  if (!body) return undefined;
  const [sheet, model, pad, gloss] = styles[body.id];
  if (model !== "leathers" && model !== "bodyweight") parts.delete("coat-field");
  parts.add("shell-" + model);
  parts.add("pad-" + pad);
  if (pad === "heavy" || pad === "flak" || pad === "powered") parts.add("knees");
  if (pad === "medium") parts.add("carrier");
  if (pad === "powered") parts.add("servo");
  const { surface, edge, light } = ARMOR_STYLE[body.id];
  return {
    sheet,
    gloss,
    dyes: new Float32Array([surface, edge, light].flatMap((c) => hex(c).map((l) => l / 255))),
  };
}
