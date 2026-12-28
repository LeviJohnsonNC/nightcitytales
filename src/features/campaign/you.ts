/** Who somebody said they were, read off the saved character. */
import { originOf, peopleOf, readCastPlan, CAST_PLAN_KEY, readYou } from "@/engine";
import type { You, YourPeople } from "@/engine";
import type { FullCharacter } from "@/lib/backend";

type Saved = Pick<FullCharacter, "lifepath">;
const generalOf = (character: Saved) =>
  (character.lifepath?.general ?? {}) as Record<string, unknown>;

export const youFrom = (character: Saved): You => readYou(generalOf(character));
/** The four people behind the pins, as the character was saved. */
export const theirPeople = (character: Saved): YourPeople =>
  peopleOf(youFrom(character), readCastPlan(generalOf(character)[CAST_PLAN_KEY]));

/**
 * The district they know the way locals do: Local Expert's "Your Home", and where the people
 * they know spend their evenings. It is where they said they come from, and for a character
 * who was never asked, where they lived when they were made.
 */
export const homeTurf = (character: Pick<FullCharacter, "lifepath" | "finance">): string | null =>
  originOf(youFrom(character).from)?.district ?? character.finance?.home_district_key ?? null;
