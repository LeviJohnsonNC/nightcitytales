/** The mirror remembers cosmetic choices with this campaign's room. It
 * cannot equip an item, buy fashion, change a roll or grant protection. */
export const WARDROBE = {
  wear: ["equipped", "street", "home"],
  cut: ["own", "racer", "duster", "tailored", "vest"],
  color: ["original", "ice", "cinder", "venom", "violet", "bone", "black"],
  print: ["signature", "jackal", "wings", "eclipse", "serpent", "none"],
  attitude: ["role", "steady", "loose", "restless", "watchful"],
} as const;
export type Wardrobe = {
  [K in keyof typeof WARDROBE]: (typeof WARDROBE)[K][number];
};
export const AS_WORN: Wardrobe = {
  wear: "equipped",
  cut: "own",
  color: "original",
  print: "signature",
  attitude: "role",
};
/** The apartment and its mirror share this fallback. It is never written over a saved choice. */
export const HOME_OUTFIT: Wardrobe = { ...AS_WORN, wear: "home" };

export function readWardrobe(raw: unknown): Wardrobe | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
  const value = raw as Record<string, unknown>;
  const pick = <T extends string>(key: keyof Wardrobe, choices: readonly T[]) =>
    choices.find((v) => value[key] === v) ?? choices[0]!;
  return {
    wear: WARDROBE.wear.find((wear) => wear === value["wear"]) ?? HOME_OUTFIT.wear,
    cut: pick("cut", WARDROBE.cut),
    color: pick("color", WARDROBE.color),
    print: pick("print", WARDROBE.print),
    attitude: pick("attitude", WARDROBE.attitude),
  };
}
