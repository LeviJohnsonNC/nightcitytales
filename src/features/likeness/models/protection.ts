import type { Look } from "@/features/skirmish/skirmishCast";
import { ARMOR_STYLE, type ArmorId } from "../equipment";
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

/** Uniform silhouettes borrow the player rig and keep their own livery.
 * Purely visual. No shell (or SP) is added to the combatant. */
const uniform: Partial<Record<Look["wear"], ArmorId>> = {
  cop: "light_armorjack",
  merc: "medium_armorjack",
  breacher: "heavy_armorjack",
  hauler: "flak",
};

export function protection(look: Look, parts: Set<string>, costumed: boolean, knees: boolean) {
  const body = look.kit?.body;
  const id = body?.id ?? (costumed ? uniform[look.wear] : undefined);
  if (!id && !knees) return undefined;
  const modelId = id ?? "light_armorjack";
  const [sheet, model, pad, gloss] = styles[modelId];
  if (id) {
    if (model !== "leathers" && model !== "bodyweight") parts.delete("coat-field");
    parts.add("shell-" + model);
    parts.add("pad-" + pad);
    if (pad === "heavy" || pad === "flak" || pad === "powered") parts.add("knees");
    if (pad === "medium") parts.add("carrier");
    // The shell, knee and tasset use the same livery and wear marks.
    // Lighter units carry one plate and a utility pouch opposite.
    if (["medium", "heavy", "flak", "powered"].includes(pad)) {
      parts.delete("satchelR");
      parts.add("tassetR");
      if (pad === "powered" || pad === "heavy") {
        parts.delete("satchelL");
        parts.add("tassetL");
      }
    }
    if (pad === "powered") parts.add("servo");
  }
  if (knees) parts.add("knees");
  const { surface, edge, light } = ARMOR_STYLE[modelId];
  const colors = body
    ? [surface, edge, light]
    : [look.colors.top ?? surface, look.colors.trim ?? edge, look.colors.glow ?? light];
  return {
    sheet,
    gloss,
    dyes: new Float32Array(colors.flatMap((c) => hex(c).map((l) => l / 255))),
  };
}
