/** Cosmetic choices only. Never use the proportions for reach, speed or hit tests.
 * The general Lifepath owns the text. Only the closed, bounded traits travel into a fight. */
export const CUTS = [
  "crop",
  "buzz",
  "fade",
  "undercut",
  "mohawk",
  "spikes",
  "bob",
  "long",
  "braids",
  "ponytail",
  "bun",
  "curls",
  "afro",
  "bald",
] as const;
export const TRAITS = {
  frame: ["straight", "curved"],
  build: ["lean", "regular", "athletic", "broad"],
  face: ["oval", "angular", "round", "square", "heart", "long"],
  nose: ["straight", "wide", "narrow", "crooked"],
  brow: ["natural", "fine", "heavy", "arched"],
  eyes: ["almond", "wide", "hooded", "narrow"],
  hair: CUTS,
  length: ["shorter", "standard", "longer"],
  beard: ["none", "stubble", "goatee", "mustache", "full"],
  ink: ["none", "teardrop", "circuit", "sleeves"],
  scar: ["none", "brow", "cheek"],
  metal: ["none", "earrings", "septum", "both"],
  makeup: ["none", "liner", "crimson", "plum"],
  optics: ["natural", "luminous", "cybernetic", "mirrorshades"],
  age: ["smooth", "mature", "weathered"],
} as const;
type Choices = { -readonly [K in keyof typeof TRAITS]: (typeof TRAITS)[K][number] };
export const SITES = ["arm", "leg", "eye", "ear"] as const;
export type Site = (typeof SITES)[number];
export type Side = "left" | "right";
// For the first implant in each pair. Surgical location records a clinic
// class, so anatomical placement is an optional appearance preference.
export type Placement = Partial<Record<Site, Side>>;
export type Likeness = Choices & {
  placement?: Placement;
  version: 1;
  height: number;
  skin: string;
  color: string;
  accent: string | null;
  iris: string;
  freckles: boolean;
};
export const BASE_FACE: Likeness = {
  version: 1,
  frame: "straight",
  build: "regular",
  height: 178,
  skin: "#ad7151",
  face: "oval",
  nose: "straight",
  brow: "natural",
  eyes: "almond",
  hair: "crop",
  length: "standard",
  color: "#382322",
  accent: null,
  iris: "#935c36",
  beard: "none",
  ink: "none",
  scar: "none",
  metal: "none",
  makeup: "none",
  optics: "natural",
  age: "smooth",
  freckles: false,
};
export const MIN_HEIGHT = 155;
export const MAX_HEIGHT = 200;
const hex = (s: unknown): s is string => typeof s === "string" && /^#[\da-f]{6}$/i.test(s);
export function readLikeness(raw: unknown): Likeness | undefined {
  if (!raw || typeof raw !== "object") return;
  const v = raw as Record<string, unknown>;
  const { version, height, skin, color, iris, freckles, accent } = v;
  if (
    version !== 1 ||
    typeof height !== "number" ||
    !Number.isInteger(height) ||
    height < MIN_HEIGHT ||
    height > MAX_HEIGHT ||
    !hex(skin) ||
    !hex(color) ||
    !hex(iris) ||
    typeof freckles !== "boolean" ||
    (accent !== null && !hex(accent))
  )
    return;
  const choices: Record<string, string> = {};
  for (const [key, values] of Object.entries(TRAITS)) {
    const found = values.find((value) => value === v[key]);
    if (!found) return;
    choices[key] = found;
  }
  const placement: Placement = {};
  if (v["placement"] && typeof v["placement"] === "object") {
    for (const site of SITES) {
      const side = (v["placement"] as Record<string, unknown>)[site];
      if (side === "left" || side === "right") placement[site] = side;
    }
  }
  return {
    version,
    height,
    skin,
    color,
    iris,
    freckles,
    accent,
    ...(choices as Choices),
    ...(Object.keys(placement).length && { placement }),
  };
}
export function savedLikeness(general: unknown) {
  const record = (general as { likeness?: { traits?: unknown; description?: unknown } } | null)
    ?.likeness;
  return {
    traits: readLikeness(record?.traits),
    description: typeof record?.description === "string" ? record.description : "",
  };
}

/** Newer sheets keep the table entry and its custom wording. Old sheets
 * stored bare strings. The canonical value still controls the outfit. */
export function lookAnswer(general: Record<string, unknown>, key: string, custom = false) {
  const entry = (
    general["entries"] as Record<string, { value?: unknown; custom?: unknown }> | undefined
  )?.[key];
  const v =
    custom && typeof entry?.custom === "string" && entry.custom.trim()
      ? entry.custom
      : (entry?.value ?? general[key]);
  return typeof v === "string" ? v : undefined;
}
