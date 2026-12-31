/** The same resident can wear Home, Street or their equipped gear without changing inventory. */
import { CHARACTERS } from "@/engine/skirmish";
import { type Implant } from "../likeness/chrome";
import { homeLooks } from "../likeness/style";
import { liveInventory } from "../play/liveInventory";
import type { CampaignInventoryItem, CampaignVitals, FullCharacter } from "@/lib/backend";
import { playerFigure } from "@/features/play/encounterModel";
import { playerAppearance } from "@/features/play/people/appearance";
import { CAST } from "@/features/skirmish/skirmishCast";

/** The wardrobe and the sheet use the same visual wear on the figure. */
export function visibleHurt(vitals: Pick<CampaignVitals, "hp_current" | "hp_max">) {
  return 1 - vitals.hp_current / Math.max(1, vitals.hp_max);
}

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
