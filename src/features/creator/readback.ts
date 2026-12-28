/**
 * The fixer reads it back: five cards, one line on each.
 *
 * Every line is made only of what was answered. A player can strike one out or put it in
 * their own words, and that is kept with the line it was made from: change the answer
 * underneath and the old words go, because they were about somebody else.
 */
import { BAD_NIGHTS, enemyOf, friendOf, nightLeft, nightWords, type Pin } from "@/engine";
import type { ChargenState } from "@/features/chargen/store";
import { ageNow, saying, wayOf, youOf } from "./answers";
import { lootOf, nightNow, originNow, peopleNow, wantNow } from "./past";
import { ROLE_NAME } from "./roleCards";

export const CARDS = ["you", "from", "people", "night", "want"] as const;
export type Card = (typeof CARDS)[number];

/** What an age has seen, from the other side of the table. */
export function ageSays(age: number): string {
  if (age < 25) return "young enough to think you're quick";
  if (age < 40) return "old enough to know a few names";
  if (age < 60) return "old enough to be a rumor";
  return "nobody gets this old by accident";
}
export const sentence = (words: string) => words[0]!.toUpperCase() + words.slice(1);

/** The people, one clause each, the way a friend of a friend would put it. */
export function saysOf(pin: Pin, state: ChargenState): string {
  const { friend, enemy, payer, supplier } = peopleNow(state);
  switch (pin) {
    case "friend":
      return friend ? `**${friendOf(friend)!.calls}** ${friendOf(friend)!.told}.` : "";
    case "enemy":
      return enemy
        ? `**${sentence(enemyOf(enemy.name)!.calls)}** wants ${lootOf(enemy)} back.`
        : "";
    case "payer":
      return payer ? `**${payer.name.split(" ")[0]}** ${payer.told}.` : "";
    case "supplier":
      if (!supplier) return "";
      return supplier.shop ? `**${supplier.name}** ${supplier.told}.` : `${supplier.told}.`;
  }
}

function nightLine(state: ChargenState): string {
  const now = nightNow(state);
  const night = BAD_NIGHTS.find((n) => n.id === now?.soFar.id);
  if (!now || !night) return "";
  const { scar, debt, saw } = nightLeft(now.soFar);
  const cost =
    scar && debt
      ? `It left **a scar** and ${debt}eb owing.`
      : scar
        ? "It left **a scar**."
        : debt
          ? `You still owe **${debt}eb** for it.`
          : "You walked out **without a mark**.";
  const saved = {
    friend: "{friend} knows all of it.",
    stranger: "A stranger saw everything.",
    enemy: "{enemy^} knows your face now.",
  };
  const words = `**${night.when}**, {crew} came for {loot}. ${cost} ${saw ? saved[saw] : ""}`;
  return nightWords(words, now.cast).trim();
}

/** The line as the fixer has it, with the words that matter in **stars**. */
export function baseLine(card: Card, state: ChargenState): string {
  switch (card) {
    case "you": {
      const work = `**${ROLE_NAME[state.roleId ?? ""]}**, ${wayOf(state)?.name.toLowerCase()}`;
      return `They call you **${state.handle.trim()}**. ${work}. ${sentence(ageSays(ageNow(state)))}.`;
    }
    case "from":
      return originNow(state)?.told ?? "";
    case "people":
      return (["friend", "enemy", "payer", "supplier"] as const)
        .map((pin) => saysOf(pin, state))
        .join(" ");
    case "night":
      return nightLine(state);
    case "want": {
      const { enemy } = peopleNow(state);
      return (wantNow(state)?.told ?? "").replace("{enemy}", enemyOf(enemy?.name)?.calls ?? "them");
    }
  }
}

/** The line as it stands: theirs if they changed it, null if they struck it out. */
export function lineNow(card: Card, state: ChargenState): string | null {
  const was = baseLine(card, state);
  const edit = youOf(state).lines[card];
  return edit?.was === was ? edit.text : was;
}
export const LINE_MAX = 220;
/** Put it in their words, strike it out with null, or give the fixer's line back with undefined. */
export function rewrite(state: ChargenState, card: Card, text?: string | null) {
  const { [card]: _gone, ...lines } = youOf(state).lines;
  const own = text?.trim().slice(0, LINE_MAX);
  if (text === undefined || own === "") return saying(state, { lines });
  const was = baseLine(card, state);
  return saying(state, { lines: { ...lines, [card]: { was, text: own ?? null } } });
}
export const unmarked = (line: string): string => line.replaceAll("**", "");
