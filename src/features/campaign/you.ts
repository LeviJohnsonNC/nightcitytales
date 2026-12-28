/** Who somebody said they were, read off the saved character. */
import {
  AGE_FIRST,
  CAST_PLAN_KEY,
  dressedAt,
  IDENTITY_KEY,
  originOf,
  outfitOf,
  peopleOf,
  presetsFor,
  readCastPlan,
  readYou,
  readIdentity,
  roleAbilityOf,
  whoTheyAre,
} from "@/engine";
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

/** Who they said they were, for the Game Master: the story read back to them at the end of the
 * interview, the way they left it. Null for a character who was never asked. */
export function storyOf(character: Pick<FullCharacter, "lifepath" | "character">): string | null {
  const { handle, name, role } = character.character;
  const you = youFrom(character);
  return whoTheyAre({
    you,
    people: theirPeople(character),
    handle: handle ?? name,
    role: roleAbilityOf(role)?.roleName ?? "",
    way: presetsFor(role).find((p) => p.id === you.way)?.name ?? null,
    age: readIdentity(generalOf(character)[IDENTITY_KEY]).age ?? AGE_FIRST,
  });
}

/** What they have on, and how it goes down where they are. */
export function wearing(character: Saved, location: string): string | undefined {
  const outfit = outfitOf(youFrom(character).outfit);
  if (!outfit) return undefined;
  const goes = dressedAt(outfit.id, location);
  if (!goes) return outfit.name;
  return `${outfit.name}, ${goes === "fits" ? "just right for this place" : "and they stand out in here"}`;
}
