/**
 * The four people a new character already knows: who has their back, who wants them dead,
 * who pays them and who supplies them.
 *
 * Three faces are dealt for each from the character's own seed, so the same three are there
 * after a reload. Friends and enemies are the campaign's own cast. The bigger the grudge,
 * the better the thing that was taken from whoever holds it.
 *
 * House rule (`your-people.json`). Pure.
 */
import data from "@/data/rules/your-people.json";
import { castCandidates, fixerCandidates } from "./cast";
import { itemName, type ItemKind } from "./catalog";
import { seededRng } from "./dice";
import type { FactionId } from "./factions";
import { throwOver, type Thrown } from "./firstLook";
import { readGadget } from "./gadgets";
import type { Sex } from "./identity";
import { chooseLifepathEntry, type EnemyRecord, type LifepathEntryRecord } from "./lifepath";
import { PLACE_SHOPS, placeVendorId, type PlaceShop } from "./vendors";
import type { RNG } from "./types";

/** What somebody is good at in a fight: the kinds `skirmish.json` lets come along. */
export type GoodAt = "trigger" | "bruiser" | "sawbones" | "wirehead";

export const PINS = ["friend", "enemy", "payer", "supplier"] as const;
export type Pin = (typeof PINS)[number];

export type Friend = {
  calls: string;
  goodAt: GoodAt;
  gain: string;
  price: string;
  /** What they were promised, for the books. */
  asks: string;
  told: string;
  files: string;
};
export type Enemy = {
  calls: string;
  /** Whoever they send. Always more than one. */
  crew: string;
  line: string;
  takes: Record<string, string>;
  files: { who: string; cause: string };
};
export type Danger = {
  level: number;
  name: string;
  says: string;
  cash: number;
  /** How they feel about the character, and how many days along their own story starts. */
  feels: number;
  ahead: number;
  /** Days before they move first, or null when they are in no hurry. */
  opensWithin: number | null;
  files: { throw: string; revenge: string };
};
/** Somebody who calls with work. `with` is null for a second fixer, who is with nobody. */
export type Payer = {
  id: string;
  kind: "fixer" | "gang" | "company";
  name: string;
  gain: string;
  price: string;
  told: string;
  sex?: Sex;
  age?: number;
  face?: string;
  /** Where they can be found, and how the phone has them. */
  at: string;
  is: string;
  with: FactionId | null;
  rival: FactionId | null;
};
/** A shop, or `null` for a thing they found themselves. */
export type Supplier = {
  id: string;
  name: string;
  line: string;
  gain: string;
  price: string;
  told: string;
  shop: PlaceShop | null;
};
/** Something taken from somebody who would like it back. */
export type Taken = { cash: number } | { cash: 0; kind: ItemKind; itemId: string; name: string };

const FRIENDS = data.friends as unknown as Record<string, Friend>;
const ENEMIES = data.enemies as unknown as Record<string, Enemy>;
export const DANGERS = data.dangers as Danger[];
const CONTACTS = data.payers as unknown as Payer[];

export const friendOf = (name: string | null | undefined): Friend | null =>
  (name && FRIENDS[name]) || null;
export const enemyOf = (name: string | null | undefined): Enemy | null =>
  (name && ENEMIES[name]) || null;
export const dangerOf = (level: number): Danger =>
  DANGERS.find((d) => d.level === level) ?? DANGERS[0]!;

export const friendsOffered = (seed: number): string[] =>
  castCandidates({ seed, role: "friend" }).candidates;
/** Three people with a grudge, from the smallest to the worst. */
export const enemiesOffered = (seed: number): { name: string; danger: number }[] =>
  castCandidates({ seed, role: "enemy" }).candidates.map((name, i) => ({
    name,
    danger: DANGERS[i % DANGERS.length]!.level,
  }));

export function takenFrom(name: string, danger: number): Taken {
  const { cash } = dangerOf(danger);
  const ref = enemyOf(name)?.takes[danger];
  if (!ref) return { cash };
  const at = ref.indexOf(".");
  const [kind, itemId] = [ref.slice(0, at) as ItemKind, ref.slice(at + 1)];
  return { cash: 0, kind, itemId, name: itemName(kind, itemId) };
}

const dealt = <T>(list: readonly T[], seed: number, salt: number): T =>
  list[Math.floor(seededRng((seed ^ salt) >>> 0)() * list.length)]!;

const secondFixer = (name: string, first: string): Payer => ({
  id: `fixer:${name}`,
  kind: "fixer",
  name,
  gain: data.fixers.gain,
  price: data.fixers.price.replace("{fixer}", first),
  told: data.fixers.told.replace("{fixer}", first),
  at: data.fixers.at[name as keyof typeof data.fixers.at],
  is: data.fixers.is.replace("{fixer}", first),
  with: null,
  rival: null,
});
/** What people call a fixer: the nickname if there is one, or the first name. */
export const calledBy = (name: string): string =>
  name.match(/["“](.+?)["”]/)?.[1] ?? name.split(" ")[0]!;

/** One of the two fixers they walked past, somebody in a gang and somebody in a company. */
export const payersOffered = (seed: number, fixer: string): Payer[] => [
  secondFixer(
    fixerCandidates(seed).find((name) => name !== fixer)!,
    calledBy(fixer),
  ),
  ...(["gang", "company"] as const).map((kind, i) =>
    dealt(
      CONTACTS.filter((c) => c.kind === kind),
      seed,
      0x9a11 + i,
    ),
  ),
];

const { deals, ...supply } = data.supply;
const SHOPS: Supplier[] = data.suppliers.map(({ at, line }) => {
  const shop = PLACE_SHOPS.find((s) => placeVendorId(s.vendor, s.place) === at)!;
  const gain = deals[shop.vendor as keyof typeof deals];
  return { ...supply, id: at, name: shop.keeper!.name, line, gain, shop };
});
const found = (itemId: string): Supplier => ({
  id: itemId,
  name: data.scavenge.name,
  line: data.scavenge.line,
  gain: `You start with a ${readGadget(itemId)!.name.toLowerCase()}`,
  price: data.scavenge.price,
  told: data.scavenge.told,
  shop: null,
});

/** Somebody who sells guns, somebody who sells armor, somebody who sells everything, or nobody. */
export const suppliersOffered = (seed: number): Supplier[] => [
  ...["gun_shop", "armorer", "street"].map((vendor, i) =>
    dealt(
      SHOPS.filter((s) => s.shop!.vendor === vendor),
      seed,
      0x5e11 + i,
    ),
  ),
  found(dealt(data.scavenge.finds, seed, 0xf1d)),
];
/** A die over three faces. Whoever is fourth is somebody to go looking for, not to be dealt. */
export const throwFaceOf = <T>(offered: readonly T[], rng: RNG): Thrown<T> =>
  throwOver(offered.slice(0, 3), 6, rng);

export const friendEntry = (friend: Friend): LifepathEntryRecord =>
  chooseLifepathEntry("friends", friend.files);
/** The same grudge in the book's own rows. They are the one who lost something. */
export function enemyRecord(enemy: Enemy, danger: number): EnemyRecord {
  const { files } = dangerOf(danger);
  return {
    who: chooseLifepathEntry("enemy_who", enemy.files.who),
    cause: chooseLifepathEntry("enemy_cause", enemy.files.cause),
    throwAtYou: chooseLifepathEntry("enemy_throw", files.throw),
    revenge: chooseLifepathEntry("sweet_revenge", files.revenge),
    injuredParty: "them",
  };
}
