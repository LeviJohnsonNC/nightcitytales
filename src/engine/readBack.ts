/**
 * Somebody's own story, said back to them: five lines, one for each thing they answered.
 *
 * Every line is made only of what was answered. The player may strike one out or put it in
 * their own words, and that is kept with the line it was made from: change the answer
 * underneath and the old words go, because they were about somebody else. The interview
 * reads these out at the end, and the Game Master is told the same ones. Pure.
 */
import { BAD_NIGHTS, nightFor, nightLeft, nightWords, type NightCast } from "./badNight";
import type { NightSoFar } from "./badNight";
import { mannerOf } from "./firstLook";
import { originOf, wantOf } from "./origins";
import type { You, YourPeople } from "./you";
import { enemyOf, friendOf, takenFrom, type Pin } from "./yourPeople";

export const CARDS = ["you", "from", "people", "night", "want"] as const;
export type Card = (typeof CARDS)[number];

/** Somebody, as far as their story goes. */
export type Told = {
  you: You;
  people: YourPeople;
  handle: string;
  role: string;
  /** What they call the work they do. */
  way: string | null;
  age: number;
};

/** What an age has seen, from the other side of the table. */
export function ageSays(age: number): string {
  if (age < 25) return "young enough to think you're quick";
  if (age < 40) return "old enough to know a few names";
  if (age < 60) return "old enough to be a rumor";
  return "nobody gets this old by accident";
}
export const sentence = (words: string) => words[0]!.toUpperCase() + words.slice(1);

/** What the enemy lost, the way somebody would say it. */
export function lootOf({ name, danger }: { name: string; danger: number }): string {
  const taken = takenFrom(name, danger);
  return "name" in taken ? `the ${taken.name.toLowerCase()}` : "the money";
}

/** The bad night as far as it has been played, and who was in it. Null while there is nobody
 * for it to have gone wrong with. */
export function nightOfTheirs({
  you,
  people: { friend, enemy },
}: Pick<Told, "you" | "people">): { soFar: NightSoFar; cast: NightCast } | null {
  if (!friend || !enemy || !you.from) return null;
  return {
    soFar: you.night ?? { id: nightFor(enemy.name, you.from).id, turns: [] },
    cast: { enemy: enemy.name, friend: friendOf(friend)!.calls, loot: lootOf(enemy) },
  };
}

/** The people, one clause each, the way a friend of a friend would put it. */
export function saysOf(pin: Pin, { friend, enemy, payer, supplier }: YourPeople): string {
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

function nightLine(told: Told): string {
  const now = nightOfTheirs(told);
  const night = BAD_NIGHTS.find((n) => n.id === now?.soFar.id);
  if (!now || !night) return "";
  const { scar, debt, saw } = nightLeft(now.soFar);
  const cost =
    scar && debt
      ? `It left you **a scar** and a **${debt}eb** bill.`
      : scar
        ? "It left you **a scar**."
        : debt
          ? `It cost you **${debt}eb** you didn't have.`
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
export function baseLine(card: Card, told: Told): string {
  const { you, people, handle, role, way, age } = told;
  switch (card) {
    case "you": {
      const work = [`**${role}**`, way?.toLowerCase()].filter(Boolean).join(", ");
      return `They call you **${handle.trim()}**. ${work}. ${sentence(ageSays(age))}.`;
    }
    case "from":
      return originOf(you.from)?.told ?? "";
    case "people":
      return (["friend", "enemy", "payer", "supplier"] as const)
        .map((pin) => saysOf(pin, people))
        .join(" ");
    case "night":
      return nightLine(told);
    case "want": {
      const them = enemyOf(people.enemy?.name)?.calls ?? "them";
      return (wantOf(you.want)?.told ?? "").replace("{enemy}", them);
    }
  }
}

/** The line as it stands: theirs if they changed it, null if they struck it out. */
export function lineNow(card: Card, told: Told): string | null {
  const was = baseLine(card, told);
  const edit = told.you.lines[card];
  return edit?.was === was ? edit.text : was;
}
export const unmarked = (line: string): string => line.replaceAll("**", "");

/**
 * Who somebody is, for whoever has to run a game round them: their story the way they left it,
 * and how they carry themselves. Nothing in it is about now. Null for somebody never asked.
 */
export function whoTheyAre(told: Told): string | null {
  if (!originOf(told.you.from)) return null;
  const manner = mannerOf(told.you.manner);
  return [
    ...CARDS.map((card) => lineNow(card, told)),
    manner && `The way you carry yourself: ${manner.says}`,
  ]
    .filter(Boolean)
    .map((said) => unmarked(said!))
    .join(" ");
}
