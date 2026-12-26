/** Unsaved examples shared by /test-home and named /test-fight fixtures. */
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
