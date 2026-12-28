/**
 * What a campaign starts with, out of what somebody said about themselves.
 *
 * A card in the interview promises something and costs something, and this is where each of
 * them becomes a fact: who is in the phone and how they feel, what is owed and to whom, who
 * starts a step colder, whose back room is open, and what is in a bag that belongs to
 * somebody else. All of it is a value and never a change, so writing it twice is writing it
 * once (`features/campaign/startingLife.ts` does that, before the campaign has a cast).
 *
 * Every figure is in the row that promised it (`your-people.json`, `origins.json`,
 * `bad-nights.json`: house rules). A character who was never asked starts with nothing. Pure.
 */
import nights from "@/data/rules/bad-nights.json";
import data from "@/data/rules/your-people.json";
import { arcFor, freshArcState, type ArcState } from "./arcs";
import { nightLeft, nightOf, nightWords } from "./badNight";
import type { CastMember } from "./cast";
import { looseId, type ItemKind } from "./catalog";
import { seededRng } from "./dice";
import type { FactionId } from "./factions";
import type { Sex } from "./identity";
import { asDeed, memoryId, type Memory, type MemoryKind } from "./memories";
import { stableKey } from "./mission";
import { ORIGIN_COLDER, originOf } from "./origins";
import { nightOfTheirs } from "./readBack";
import type { FriendRole } from "./skirmish/rules";
import type { You, YourPeople } from "./you";
import { dangerOf, friendOf, takenFrom, type Payer } from "./yourPeople";

/** Somebody in the phone from the first day, who is not one of the campaign's own six. */
export type StartingContact = {
  key: string;
  name: string;
  /** Who they are, in a few words, the way the player would put it. */
  is: string;
  /** Where they can be found. */
  at: string;
  /** What the place calls them, when it already has somebody by that id behind the counter. */
  who: string;
  feels: number;
  sex?: Sex;
  /** A portrait on file, for somebody the city has no picture of by name. */
  face?: string;
  /** They ring with work: whose it is, whose it never is, and whose back it is behind. */
  calls?: { from: FactionId | null; not: FactionId | null; behind: string | null };
};
/** What one of the six starts with that a stranger's would not. */
export type StartingCast = {
  feels?: number;
  /** How far along their own story already is. */
  arc?: ArcState;
  /** How badly they want the player, and the day they are sure to have moved by. */
  danger?: number;
  movesOn?: number;
  /** What they were always any good at, for whoever has the player’s back. */
  goodAt?: FriendRole;
};
export type StartingItem = { kind: ItemKind; itemId: string };
export type StartingLife = {
  contacts: StartingContact[];
  cast: Record<string, StartingCast>;
  memories: Memory[];
  /** Where each organization starts, for the ones that have heard of them. */
  standings: Partial<Record<FactionId, number>>;
  /** The shop that has its back room open for them. */
  regular: string | null;
  items: StartingItem[];
  cash: number;
  /** Districts they already know the way about in. */
  knows: string[];
};

const { starts, dangers } = data;
/** The visits somebody has behind them at the shop that knows them. */
export const REGULAR_VISITS: number = starts.visits;
/** What the first fixer makes of a second one: words, and what it does to how they feel. */
export const NOTICED = { fact: starts.noticed, by: starts.noticedCosts } as const;

type NightPerson = {
  name: string;
  sex: Sex;
  age: number;
  face: string;
  at: string;
  is: string;
};
export type NightPeople = {
  owed: NightPerson & { debt: string };
  stranger: NightPerson & { kind: MemoryKind; fact: string; feels: number };
};
/** Whoever else was there on a given night. */
export function nightPeople(id: string): NightPeople {
  const { owed, stranger } = nights.nights.find((n) => n.id === id)!;
  return { owed, stranger } as unknown as NightPeople;
}

const metKey = (name: string) => `met_${stableKey(name)}`;
/** The key somebody who calls with work goes by once there is a campaign. */
export const payerKey = (payer: Pick<Payer, "name">): string => metKey(payer.name);

const lower = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);

/** The day somebody that dangerous is sure to have moved by: the same one after a reload. */
function movesOn(danger: number, seed: number, today: number): number | undefined {
  const row = dangers.find((d) => d.level === danger);
  const [from, to] = (row && "movesOn" in row && row.movesOn) || [];
  if (from === undefined || to === undefined) return undefined;
  return today + from + Math.floor(seededRng((seed ^ 0xda7e) >>> 0)() * (to - from + 1));
}

export function startingLife(input: {
  you: You;
  people: YourPeople;
  /** The six, as the campaign has them. */
  cast: readonly CastMember[];
  campaignId: string;
  seed: number;
  /** The campaign's first day. */
  day: number;
}): StartingLife {
  const { you, people, cast, campaignId, seed, day } = input;
  const out: StartingLife = {
    contacts: [],
    cast: {},
    memories: [],
    standings: {},
    regular: null,
    items: [],
    cash: 0,
    knows: [],
  };
  const origin = originOf(you.from);
  // Everybody who was asked comes from somewhere. Nobody else was told any of this would count.
  if (!origin) return out;

  const member = (role: CastMember["role"]) => cast.find((m) => m.role === role);
  const remember = (
    who: { key: string; name: string; at?: string },
    kind: MemoryKind,
    fact: string,
    owed?: number,
  ) => {
    const made = { who: who.key, name: who.name, at: who.at ?? "", day, kind, fact };
    out.memories.push({ id: memoryId(made), ...made, ...(owed && { owed }) });
  };
  const colder = (faction: FactionId | null, by: number) => {
    if (faction) out.standings[faction] = (out.standings[faction] ?? 0) + by;
  };
  const inPhone = (p: Omit<StartingContact, "key" | "who">): StartingContact => {
    const contact = { ...p, key: metKey(p.name), who: p.name };
    out.contacts.push(contact);
    return contact;
  };

  out.knows.push(origin.district);
  colder(origin.cold, ORIGIN_COLDER);

  const friend = people.friend ? member("friend") : undefined;
  if (friend) {
    const { asks, goodAt } = friendOf(people.friend)!;
    out.cast[friend.key] = { goodAt };
    remember(friend, "promise", asDeed(lower(asks)));
  }

  const enemy = people.enemy ? member("enemy") : undefined;
  const night = nightOfTheirs({ you, people });
  const left = nightLeft(night?.soFar ?? null);
  if (enemy && people.enemy) {
    const { danger } = people.enemy;
    const { feels, ahead } = dangerOf(danger);
    const sooner = ahead + (left.saw === "enemy" ? nights.saw.enemy.ahead : 0);
    const arc = arcFor("enemy", `${campaignId}:${enemy.key}`);
    const sure = movesOn(danger, seed, day);
    out.cast[enemy.key] = {
      feels,
      danger,
      ...(arc && { arc: { ...freshArcState(arc), lastDay: day - 1 - sooner } }),
      ...(sure !== undefined && { movesOn: sure }),
    };
    const taken = takenFrom(people.enemy.name, danger);
    if ("itemId" in taken) {
      const { kind, itemId } = taken;
      // Chrome comes away in a bag. Whether it goes in is up to them, and costs what it costs.
      out.items.push(
        kind === "cyberware" ? { kind: "gear", itemId: looseId(itemId) } : { kind, itemId },
      );
    } else out.cash += taken.cash;
  }

  const { payer, supplier } = people;
  if (payer) {
    const { name, at, is, sex, face } = payer;
    const calls = {
      from: payer.with,
      not: payer.rival,
      behind: payer.kind === "fixer" ? (member("fixer")?.key ?? null) : null,
    };
    const feels = starts.payer;
    inPhone({ name, at, is, feels, calls, ...(sex && { sex }), ...(face && { face }) });
    colder(payer.rival, starts.rival);
  }
  if (supplier?.shop) {
    const { place, label, keeper } = supplier.shop;
    const { id, name } = supplier;
    const is = `runs ${label}, and ${supplier.told}`;
    const sex = keeper?.sex;
    out.contacts.push({ key: id, who: id, name, at: place, is, feels: 0, ...(sex && { sex }) });
    out.regular = place;
    remember({ key: id, name, at: place }, "you_owe", starts.favor);
  } else if (supplier) out.items.push({ kind: "gear", itemId: supplier.id });

  if (night && left.over) {
    const { owed, stranger } = nightPeople(nightOf(night.soFar.id)!.id);
    if (left.debt) {
      const { debt, age: _, ...them } = owed;
      const contact = inPhone({ ...them, feels: 0 });
      remember(contact, "you_owe", debt.replace("{debt}", String(left.debt)), left.debt);
    }
    if (left.saw === "stranger") {
      const { kind, fact, age: _, ...them } = stranger;
      remember(inPhone(them), kind, fact);
    }
    if (left.saw === "friend" && friend)
      remember(friend, "fact", nightWords(nights.saw.friend.fact, night.cast));
    if (left.saw === "enemy" && enemy) remember(enemy, "fact", nights.saw.enemy.fact);
  }
  return out;
}
