/** The cards a character picked as they got better (`engine/climb.ts`), where they count in a
 * fight. Each is one line in the rule it bends; this only says whether they have it, and that
 * it was what did it. */
import data from "@/data/rules/climb.json";
import type { CardId } from "../climb";
import type { Turn } from "./turn";
import type { Fighter, Skirmish } from "./types";

export const CARDS = data.cards;
export const holds = (state: Pick<Skirmish, "cards">, card: CardId): boolean =>
  !!state.cards?.includes(card);
export const byCard = (turn: Turn, card: CardId, id = "you") =>
  turn.say({ type: "card", id, card });
/** Whether the player gets a word in before the first shot at whoever is with them. It is still
 * their word when the other one is being told what to do (`mate.ts`). */
export function headsUp(turn: Turn, who: Fighter): boolean {
  const { state } = turn;
  const own = state.lent?.own ?? state;
  if (!holds(own, "heads_up") || own.warned) return false;
  if (state.lent) state.lent = { ...state.lent, own: { ...own, warned: true } };
  else state.warned = true;
  byCard(turn, "heads_up", who.id);
  return true;
}
/** Nobody wants to be the one on film, whoever of them fires first. */
export function offCamera(turn: Turn, who: Fighter): boolean {
  const { state } = turn;
  if (who.id !== "you" || !state.shy || !state.lit) return false;
  delete state.shy;
  firstTime(turn, "not_on_camera");
  return true;
}
/** What slipping out of sight takes. */
export const costOfHiding = (state: Pick<Skirmish, "cards">): number =>
  holds(state, "slip_away") ? 0 : 1;
/** Said the first time a card does something in a fight, and not every time after that. */
export function firstTime(turn: Turn, card: CardId, id = "you"): void {
  const { state } = turn;
  if (state.done?.includes(card)) return;
  state.done = [...(state.done ?? []), card];
  byCard(turn, card, id);
}
