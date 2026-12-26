/** Unsaved examples shared by /test-home and named /test-fight fixtures. */
import { ARMOR } from "@/engine/catalog";
import type { CampaignInventoryItem as Row } from "@/lib/backend";
import { sampleImplants } from "./chrome";
import { CHARACTERS } from "@/engine/skirmish";
import { homeLooks } from "./style";
import { readWardrobe } from "@/engine/homeRoom/wardrobe";
import { BASE_FACE, type Likeness } from "@/engine/likeness";
import { described } from "./describe";
import { playerAppearance } from "../play/people/appearance";
import { playerLook } from "@/engine/personLook";

export const EXAMPLES = {
  ember: {
    frame: "curved",
    description:
      "Athletic, dark brown skin, angular face, silver braids with cyan tips. Amber cybernetic eyes, cheek scar, earrings and plum lips. 174 cm.",
  },
  rook: {
    frame: "straight",
    description:
      "190 cm, broad shoulders, tan skin. Square jaw and a heavy brow, crooked nose, scar through one eyebrow, black mohawk with red streaks, full beard, green eyes and a sleeve tattoo.",
  },
  echo: {
    frame: "curved",
    description:
      "Slim, pale skin with freckles, heart-shaped face, pink bob with violet highlights, blue eyes, septum ring, eyeliner and a circuit tattoo. 163 cm.",
  },
} as const;
export function exampleFor(key: string | null) {
  if (!key || !Object.hasOwn(EXAMPLES, key)) return;
  const { description, frame } = EXAMPLES[key as keyof typeof EXAMPLES];
  const traits: Likeness = { ...BASE_FACE, frame, ...described(description) };
  const name = key[0]!.toUpperCase() + key.slice(1);
  const look = {
    ...playerLook({ role: "solo", identity: { age: null, sex: null } }),
    likeness: traits,
  };
  return {
    name,
    look,
    description: String(description),
    traits,
    appearance: playerAppearance(name, look),
  };
}

/** Unsaved, named armor slots for both review routes. Never guess armor type from SP. */
export function sampleArmor(params: URLSearchParams) {
  return (["body", "head"] as const).flatMap((slot) => {
    const armor = ARMOR.find((a) => a.id === params.get(slot) && a.locations.includes(slot));
    if (!armor || !armor.sp) return [];
    const current = Number(params.get(slot === "body" ? "sp" : "headSp") ?? armor.sp);
    return [
      {
        id: slot,
        campaign_id: "review",
        item_id: armor.id,
        slot,
        kind: "armor",
        quantity: 1,
        equipped: true,
        condition: "ok",
        current_sp: Number.isFinite(current) ? Math.max(0, Math.min(current, armor.sp)) : armor.sp,
      } as Row,
    ];
  });
}
export function reviewDweller(p: URLSearchParams) {
  const example = exampleFor(p.get("model"));
  if (!example) return;
  const rows = sampleArmor(p);
  for (const [key, slot, defaults] of [
    ["guns", "weapon", "assault_rifle,heavy_pistol"],
    ["carry", "gear", ""],
  ] as const) {
    for (const id of (p.get(key) ?? defaults).split(",").filter(Boolean)) {
      rows.push({
        id: key + rows.length,
        slot,
        item_id: id,
        quantity: 1,
        condition: "ok",
        equipped: true,
      } as Row);
    }
  }
  const implants = sampleImplants((p.get("chrome") ?? "").split(","));
  const role =
    CHARACTERS.find((c) => c === p.get("who")) ??
    (example.name === "Echo" ? "netrunner" : example.name === "Rook" ? "nomad" : "solo");
  const outfits = homeLooks(example.appearance, rows, implants, role);
  const injury = (["arm", "leg", "eye"] as const).find((s) => s === p.get("injury")) ?? null;
  return {
    ...example,
    rows,
    implants,
    appearance: outfits.look,
    outfits,
    role,
    injury,
  };
}

export function reviewWardrobe(p: URLSearchParams) {
  return ["wear", "cut", "dye", "print", "attitude"].some((key) => p.has(key))
    ? readWardrobe({ ...Object.fromEntries(p), color: p.get("dye") })
    : undefined;
}
