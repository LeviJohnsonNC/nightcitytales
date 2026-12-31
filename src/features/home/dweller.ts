/** The same resident can wear Home, Street or their equipped gear without changing inventory. */
import { CHARACTERS } from "@/engine/skirmish";
import { type Implant } from "../likeness/chrome";
import { homeLooks } from "../likeness/style";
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
  const who = CHARACTERS.find((c) => c === role) ?? "solo";
  return {
    ...homeLooks(
      playerAppearance(name, playerFigure(character, 0)),
      liveInventory(inventory, character),
      installed,
      who,
    ),
    manner: CAST[who].manner,
  };
}
