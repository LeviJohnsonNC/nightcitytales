/**
 * The fixer reads it back: five cards, one line on each (`engine/readBack.ts`), and what the
 * player does to them. The Game Master is told the same lines once the campaign starts.
 */
import {
  baseLine as lineOf,
  lineNow as lineOfNow,
  saysOf as saysOfThem,
  type Card,
  type Pin,
  type Told,
} from "@/engine";
import type { ChargenState } from "@/features/chargen/store";
import { ageNow, saying, wayOf, youOf } from "./answers";
import { peopleNow } from "./past";
import { ROLE_NAME } from "./roleCards";

export { ageSays, CARDS, sentence, unmarked, type Card } from "@/engine";

const told = (state: ChargenState): Told => ({
  you: youOf(state),
  people: peopleNow(state),
  handle: state.handle,
  role: ROLE_NAME[state.roleId ?? ""] ?? "",
  way: wayOf(state)?.name ?? null,
  age: ageNow(state),
});
export const saysOf = (pin: Pin, state: ChargenState): string => saysOfThem(pin, peopleNow(state));
export const baseLine = (card: Card, state: ChargenState): string => lineOf(card, told(state));
export const lineNow = (card: Card, state: ChargenState): string | null =>
  lineOfNow(card, told(state));

export const LINE_MAX = 220;
/** Put it in their words, strike it out with null, or give the fixer's line back with undefined. */
export function rewrite(state: ChargenState, card: Card, text?: string | null) {
  const { [card]: _gone, ...lines } = youOf(state).lines;
  const own = text?.trim().slice(0, LINE_MAX);
  if (text === undefined || own === "") return saying(state, { lines });
  const was = baseLine(card, state);
  return saying(state, { lines: { ...lines, [card]: { was, text: own ?? null } } });
}
