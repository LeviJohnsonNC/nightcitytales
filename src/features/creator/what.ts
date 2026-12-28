/** What somebody would want to know about a thing before it is theirs, in a line. */
import { getSkill, KIT_BONUSES } from "@/engine";
import { ITEM_FLAVOR } from "@/features/chargen/itemFlavor";
import { worthInAFight } from "@/features/skirmish/worthInAFight";

const firstOf = (words: string): string => /^.*?[.!?](?=\s|$)/s.exec(words)?.[0] ?? words;

/** What it does in a fight if it does anything there, and what it is if it does not. */
export const whatItDoes = (itemId: string): string =>
  worthInAFight(itemId) ?? firstOf(ITEM_FLAVOR[itemId] ?? "");

/** The Skills it is worth something to, by name. */
export function whatItHelps(itemId: string): string | null {
  const helps = KIT_BONUSES.filter((b) => b.item === itemId && !b.of);
  if (!helps.length) return null;
  const names = [...new Set(helps.flatMap((b) => b.skills))].map((id) => getSkill(id).name);
  return `+${helps[0]!.value} ${names.join(", ")}`;
}
