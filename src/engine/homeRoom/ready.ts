/** What a home does for whoever lives in it (`home-ready.json`, house rule): nights that give
 * back some of the Humanity chrome took, and one thing done before a job that helps once on it.
 * Pure. What is kept of either is `features/campaign/homeReady.ts`. */
import data from "@/data/rules/home-ready.json";
import { MINUTES_PER_DAY } from "../clock";
import type { GameClock } from "../campaign";
import type { Sure } from "../skirmish/types";
import { goodOf, ORDERED, type Good, type Use } from "./goods";
import type { HomeRoom, Item } from "./room";
import { rolePieceAt, rolePieceOf } from "./trophies";

// --- Humanity ------------------------------------------------------------------------------
const H = data.humanity;
export type Humanity = {
  now: number;
  /** As far as nights in this home can bring it. */
  upTo: number;
  /** What the next one gives. */
  night: number;
  /** All that chrome has taken. */
  lost: number;
};
/** What sleeping here is worth to somebody with that much chrome in them. New chrome takes what
 * it takes, and is that much more to win back. */
export function humanityAt(
  rank: number,
  { current, max }: { current: number; max: number },
  /** What each thing fitted cost them. */
  chrome: readonly (number | null | undefined)[],
): Humanity {
  const lost = Math.min(
    max,
    chrome.reduce<number>((sum, n) => sum + Math.max(0, n ?? 0), 0),
  );
  const at = Math.max(0, Math.min(H.back.length - 1, rank));
  // Never less than they have: moving somewhere worse takes nothing off anybody.
  const upTo = Math.max(current, Math.min(max, max - lost + Math.floor(lost * H.back[at]!)));
  return { now: current, upTo, night: Math.min(H.night[at]!, upTo - current), lost };
}
/** Whether that was a night: long enough, and the only one that ended that morning. */
export const aNight = (from: GameClock, up: GameClock, lastMorning: number | null): boolean =>
  (up.day - from.day) * MINUTES_PER_DAY + up.minute - from.minute >= H.hours * 60 &&
  (lastMorning === null || up.day > lastMorning);

// --- one thing before a job ----------------------------------------------------------------
const R = data.ready;
export type ThingId = keyof typeof R.things;
export type ReadyId = ThingId | "role";
export const READY_MINUTES = R.minutes;
export type Ready = {
  id: ReadyId;
  /** What doing it is called, and what it is called once it is helping. */
  name: string;
  label: string;
  /** Said when it is done. */
  done: string;
  /** Any one of these, and never two. */
  hp?: number;
  sure?: Sure;
  check?: { value: number; skills: readonly string[] };
  /** Only with a `check`, for a job there is nothing to find out about. */
  learn?: true;
};
export const THINGS = Object.keys(R.things) as ThingId[];
type Entry = {
  name: string;
  done: string;
  label: string;
  use: string;
  or?: string;
  goods?: string[];
  with?: string;
  guns?: boolean;
  hp?: number | boolean;
  sure?: { tenths: number; shots?: number };
  skills?: string[];
  learn?: boolean;
};
const entryOf = (id: ReadyId, role: string | null | undefined): Entry | undefined =>
  id === "role"
    ? (R.role as Record<string, Entry | undefined>)[role ?? ""]
    : (R.things as Record<string, Entry | undefined>)[id];
export type Dweller = { role: string | null | undefined; rank: number };

/** One of them, as it is for this person. Null for one nobody has. */
export function readyOf(id: ReadyId, { role, rank }: Dweller): Ready | null {
  const e = entryOf(id, role);
  if (!e) return null;
  const { kind } = rolePieceAt(rank);
  const own = id === "role";
  const { name, label, done } = e;
  return {
    id,
    name,
    label,
    done,
    ...(e.hp && { hp: own ? R.steps.hp[kind]! : Number(e.hp) }),
    ...(e.sure && {
      sure: {
        label,
        tenths: e.sure.tenths,
        left: own ? R.steps.shots[kind]! : (e.sure.shots ?? 1),
        // Cleaning a gun does nothing for a fist.
        ...(own && { hands: true as const }),
      },
    }),
    ...(e.skills && {
      check: { value: own ? R.steps.check[kind]! : R.check, skills: e.skills },
    }),
    ...(e.learn && { learn: true as const }),
  };
}

type ReadyUse = { item: number; use: Use };
/** What the player picked, including the bonus they agreed to replace. */
export type ReadyRequest = ReadyUse & { id: ReadyId; replaces: ReadyId | null };

/** One of them, and what in the room it is done with, or what the room would need. */
export type ReadyChoice = {
  ready: Ready;
  how: ReadyUse | null;
  /** The cheapest thing that would do, for one there is nothing here for. */
  needs: { words: string; good: Good } | null;
  /** Something other than furniture is missing. */
  short: string | null;
};

/** Which use of a furnishing does this preparation? A drink from
 * the fridge isn't coffee, and a Solo's dummy is never an ordinary bag. */
function matchingUse(good: Good, entry: Entry, piece?: Good): Use | undefined {
  if (piece ? good.id !== piece.id : good.given) return;
  if (entry.goods && !entry.goods.includes(good.id)) return;
  return good.uses?.find((use) => use === entry.use || use === entry.or);
}

/** Even a piece with just one use needs to show its time cost before the player acts. */
export const offersPreparation = (good: Good) =>
  good.given === "role" || THINGS.some((id) => matchingUse(good, R.things[id]));

/** The menu picks the best furnishing. A player can use any qualifying
 * one in the room, including the shower when they own a better tub. */
export function readyAt(choices: readonly ReadyChoice[], item: Item, use: Use): ReadyChoice | null {
  const good = goodOf(item.good)!;
  const choice = choices.find(
    ({ ready, how }) =>
      how &&
      (ready.id === "role"
        ? how.item === item.id && how.use === use
        : matchingUse(good, R.things[ready.id]) === use),
  );
  return choice ? { ...choice, how: { item: item.id, use } } : null;
}

/** Everything they could do here, their Role's first, then whatever there is something for. */
export function readyChoices(
  home: HomeRoom,
  who: Dweller & { guns: boolean },
): readonly ReadyChoice[] {
  const piece = rolePieceOf(who.role);
  const choices = (["role", ...THINGS] as const).flatMap((id): ReadyChoice[] => {
    const ready = readyOf(id, who);
    const e = entryOf(id, who.role);
    if (!ready || !e || (id === "role" && !piece)) return [];
    const match = (good: Good) => matchingUse(good, e, id === "role" ? piece : undefined);
    let how: ReadyUse | null = null;
    let price = -1;
    for (const item of home.items) {
      const good = goodOf(item.good)!;
      const use = match(good);
      if (use && good.price > price) {
        how = { item: item.id, use };
        price = good.price;
      }
    }
    const short = e.guns && !who.guns ? "You don't own a gun." : null;
    if (how) return [{ ready, how, needs: null, short }];
    const good =
      id === "role" ? piece! : ORDERED.filter(match).reduce((a, b) => (b.price < a.price ? b : a));
    return [
      {
        ready,
        how: null,
        needs: { words: id === "role" ? good.name.toLowerCase() : (e.with ?? ""), good },
        short,
      },
    ];
  });
  return choices.sort((a, b) => Number(!a.how) - Number(!b.how));
}

/** What the campaign keeps of it. `on` is the job it has helped with already. */
export type KeptReady = { id: ReadyId; on: string | null };
export function readReady(value: unknown): KeptReady | null {
  if (!value || typeof value !== "object") return null;
  const { id, on } = value as Partial<Record<keyof KeptReady, unknown>>;
  if (id !== "role" && !THINGS.some((t) => t === id)) return null;
  return { id: id as ReadyId, on: typeof on === "string" ? on : null };
}
/** Whether they have had their one for the job they are on. */
export const hadTheirs = (kept: KeptReady | null, job: string | null): boolean =>
  !!kept?.on && kept.on === job;
/** What they have ready and have not used, whether or not there is a job yet. */
export const inHand = (kept: KeptReady | null, who: Dweller): Ready | null =>
  kept && !kept.on ? readyOf(kept.id, who) : null;
/** What it puts on a roll of this Skill, if it is any help there. */
export const readyForCheck = (ready: Ready | null | undefined, skillId: string) =>
  ready?.check?.skills.includes(skillId) ? { label: ready.label, value: ready.check.value } : null;
