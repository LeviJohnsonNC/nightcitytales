/** The player's own character, at home: dressed as they are in a fight, less the armor. */
import { CHARACTERS } from "@/engine/skirmish";
import type { FullCharacter } from "@/lib/backend";
import { playerFigure } from "@/features/play/encounterModel";
import { playerAppearance } from "@/features/play/people/appearance";
import { CAST } from "@/features/skirmish/skirmishCast";
import type { Dweller } from "./stage/person";

export function dwellerOf(character: FullCharacter): Dweller {
  const { name, role } = character.character;
  return {
    look: playerAppearance(name, playerFigure(character, 0)),
    manner: CAST[CHARACTERS.find((c) => c === role) ?? "solo"].manner,
  };
}
