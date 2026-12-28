import type { Outfit, Extra } from "@/features/play/people/costumes";

/** The costume book owns these props. Player equipment has its own
 * independent inventory-driven mounts. */
export function accessories(outfit: Outfit | undefined, parts: Set<string>, panel: string) {
  if (!outfit) return false;
  const extras = new Set<Extra>(outfit.extras);
  const bag = extras.has("backpack") || extras.has("bag") || extras.has("medbag");
  if (bag || extras.has("camera") || extras.has("harness")) parts.add("sling-" + panel);
  const tools = extras.has("toolbelt") && !extras.has("apron");
  if (tools) parts.add("toolbelt");
  for (const item of [
    "backpack",
    "bag",
    "medbag",
    "camera",
    "apron",
    "stethoscope",
    "cross",
    "scarf",
    "chain",
    "spine",
    "neckport",
    "wristscreen",
    "studs",
    "cables",
    "insignia",
    "stripes",
    "holster",
    "glowsoles",
  ] as const) {
    if (extras.has(item)) parts.add(item === "scarf" && panel === "formal" ? "cravat" : item);
  }
  if (extras.has("apron")) {
    parts.add("apronHem");
    if (panel === "apron") parts.delete("apron");
  }
  if (extras.has("badge") && outfit.top !== "plate") parts.add("badge");
  if (outfit.top === "poncho" || outfit.top === "robe") parts.add("mantle");
  if (outfit.top === "dress" || outfit.legs === "skirt") parts.add("skirt");
  if (outfit.shoes === "platforms") parts.add("platforms");
  return bag || extras.has("camera") || extras.has("apron") || extras.has("cross") || tools;
}
