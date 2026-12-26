/** The player's own character, at home: wearing their gear, with hands free. */
import { CHARACTERS } from "@/engine/skirmish";
import { withChrome, type Implant } from "../likeness/chrome";
import { equippedLook } from "../likeness/equipment";
import { liveInventory } from "../play/liveInventory";
import type { CampaignInventoryItem, FullCharacter } from "@/lib/backend";
import { playerFigure } from "@/features/play/encounterModel";
import { playerAppearance } from "@/features/play/people/appearance";
import { CAST } from "@/features/skirmish/skirmishCast";

export function dwellerOf(
  character: FullCharacter,
  inventory: CampaignInventoryItem[] = [],
  installed: readonly Implant[] = character.cyberware ?? [],
) {
  const { name, role } = character.character;
  return {
    look: withChrome(
      equippedLook(
        playerAppearance(name, playerFigure(character, 0)),
        liveInventory(inventory, character),
      ),
      installed,
    ),
    manner: CAST[CHARACTERS.find((c) => c === role) ?? "solo"].manner,
  };
}
