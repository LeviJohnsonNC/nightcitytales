/**
 * What the engine decides when the GM in Life puts something at stake.
 *
 * The GM says what a won roll gets ("the ring of keys", "decent" cash) and roughly
 * how long a turn took. It never says how much, how many minutes or how good
 * somebody is at resisting. Those are here, read from life-gm.json, which is a
 * house rule from end to end. Pure, like the rest of the engine.
 */
import data from "@/data/rules/life-gm.json";
import { isObservation, type Observation } from "./clocks";
import { itemCost, type ItemKind } from "./catalog";
import { PLACE_ACTION_TEMPLATES } from "./placeActions";
import { getSkill } from "./rulesData";
import type { RNG } from "./types";

export const TURN_LENGTHS = ["moments", "a while", "an hour"] as const;
export type TurnLength = (typeof TURN_LENGTHS)[number];
export const turnMinutes = (length: TurnLength): number => data.minutes[length];

export const HAULS = ["none", "small", "decent"] as const;
export type Haul = (typeof HAULS)[number];

/** How much a won roll turns up. Zero once the day's takings are in. */
export function rollHaul(haul: Haul, foundToday: number, rng: RNG): number {
  if (haul === "none") return 0;
  const { from, to, step } = data.found[haul];
  const amount = from + Math.floor(rng() * (Math.floor((to - from) / step) + 1)) * step;
  return Math.max(0, Math.min(amount, data.found.perDay - Math.max(0, foundToday)));
}

/** How much of a bet is really on: what they can lose, and what is left to win today. */
export const betCovered = (bet: number, cash: number, foundToday: number): number =>
  Math.max(0, Math.min(bet, cash, data.found.perDay - Math.max(0, foundToday)));

/** The most the GM may hand over on its own when the player named no amount. */
export const TIP_MOST: number = data.tip.most;

export type Price = { id: string; name: string; price: number };
const MENU = data.prices.menu.map(({ id, name, priceFrom, at }) => {
  const price = PLACE_ACTION_TEMPLATES.find((a) => a.key === priceFrom)?.cost;
  if (!price) throw new Error(`life-gm.json: ${id} borrows a price ${priceFrom} does not have`);
  return { id, name, price, at };
});

/** What an ordinary place with these tags charges for ordinary things. */
export const everydayPrices = (tags: readonly string[]): Price[] =>
  MENU.filter(({ at }) => !at.length || at.some((tag) => tags.includes(tag))).map(
    ({ id, name, price }) => ({ id, name, price }),
  );

/** Whether a won roll or a gift may put this printed item in the kit. Never anything to
 * fight with: that is bought, or found on a job. */
export function fitsInAPocket(kind: ItemKind, itemId: string): boolean {
  return (kind === "gear" || kind === "fashion") && itemCost(kind, itemId) <= data.pocket.most;
}

const resistedBy = new Map<string, string>();
for (const skill of ["persuasion", "human_perception", "evasion"] as const)
  for (const used of data.resist[skill]) resistedBy.set(getSkill(used).id, getSkill(skill).id);

/** The printed Skill somebody resists this one with. */
export const resistSkill = (skillId: string): string =>
  resistedBy.get(skillId) ?? data.resist.otherwise;

/** Somebody nobody has written numbers for. */
export const ORDINARY_PERSON: Readonly<{ stat: number; level: number; reputation: number }> =
  data.ordinary;

/** What the city hears when this goes wrong in front of people, if anything. */
export function noticedWhenItFails(skillId: string): Observation | null {
  const heard = (data.noticed as Record<string, string>)[skillId];
  return isObservation(heard) ? heard : null;
}
