/** Who comes round (`home-guests.json`, house rule): the people who like the player, asked over
 * or knocking of their own accord, and what makes it a good evening. What anybody feels is
 * their disposition and nothing else, and nothing that happens here can lower it.
 *
 * Pure. What a campaign keeps is `features/campaign/homeGuests.ts`; what they get up to on the
 * page is `features/home/stage/guests/`. */
import data from "@/data/rules/home-guests.json";
import { goodOf, HOME_NIGHT, type Good, type Use } from "./goods";
import { leaveTable, readEvening, type Evening } from "./evening";
import { SHARED, type Shared } from "./activities";
import { wakeAt } from "./night";
import type { HomeRoom } from "./room";

export type Taste = keyof typeof data.tastes;
export const TASTES = Object.keys(data.tastes) as Taste[];
export const tasteWords = (t: Taste) => data.tastes[t].words;
export const GUESTS_ARE_HOUSE_RULE = data.houseRule;
export const GUESTS_MOST = data.most;
export const GOOD_EVENING = data.good;

/** Somebody who might come. */
export type Caller = {
  key: string;
  name: string;
  /** Which of the cast they are, or their key: what they like goes by it. */
  who: string;
  /** What they are to the player: one of the six, or somebody met by chance. */
  role: string;
  disposition: number;
  /** The same trust the player sees on their contact's card. */
  trusted?: boolean;
};
/** Something they have enjoyed, each counted once: a taste, a use of something, or a few words. */
export type Enjoyed = `taste:${Taste}` | `with:${Use}` | "talk" | "pet";
export { SHARED, type Shared } from "./activities";
export type HomeMemories = Partial<Record<Shared, { first: number; last: number }>>;
export type Guest = {
  key: string;
  name: string;
  /** The clock when they came, in minutes from the first day. */
  since: number;
  /** Which of the player's times at home it is. They do not wait about for the next. */
  visit: number;
  enjoyed: Enjoyed[];
  /** Explicit invitation through breakfast, in minutes from the first day. */
  until?: number;
  /** Last thing they actually did together on this visit. */
  shared?: Shared;
};
/** What is known of somebody from having had them round. */
export type Known = {
  times: number;
  last: number;
  good?: number;
  likes: Taste[];
  /** A favourite chair, never a reservation. */
  seat?: number;
  mug?: true;
  /** First and latest days together, never a relationship score. */
  memories?: HomeMemories;
};
export type KeptGuests = {
  v: 1;
  here: Guest[];
  evening?: Evening;
  /** The last day anybody knocked, whether or not they were let in. */
  knocked?: number;
  people: Record<string, Known>;
  spare?: {
    key: string;
    name: string;
    day: number;
    lives?: true;
    /** No new offer before the next part of this day, even after reloading. */
    finished?: { day: number; from: number };
    away?: { day: number; visit: number };
  };
};
export const NO_GUESTS: KeptGuests = { v: 1, here: [], people: {} };
export type When = { day: number; minute: number; visit: number; seed: string };

export const guestChance = (text: string) => {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const clock = ({ day, minute }: Pick<When, "day" | "minute">) => day * 1440 + minute;
const nights = [data.asleep[0]! * 60, data.asleep[1]! * 60] as const;

/** Small, persistent differences in their things, using the same seed as their tastes. */
export const mugOf = (key: string) => Math.floor(guestChance("mug/" + key) * 4);

/** The two things somebody likes best, always the same two. */
export function likesOf({ who }: Pick<Caller, "who">): readonly Taste[] {
  const known = (data.people as Record<string, string[]>)[who];
  if (known) return known as Taste[];
  // Nobody new is after gossip about somebody they have only just met.
  return TASTES.filter((t) => t !== "stories")
    .map((t) => ({ t, n: guestChance(`${who}/${t}`) }))
    .sort((a, b) => a.n - b.n)
    .slice(0, 2)
    .map(({ t }) => t);
}
/** What sort of thing this is, to somebody who likes that sort of thing. */
export function tastesFor(good: string): Taste[] {
  const of = TASTES.filter((t) => (data.tastes[t].goods as string[]).includes(good));
  const { given } = goodOf(good) ?? {};
  return given === "trophy" || given === "want" ? ["stories", ...of] : of;
}
/** Everything in the room that would please them, dearest first. */
export const wouldLike = (home: Pick<HomeRoom, "items">, caller: Pick<Caller, "who">) => {
  const likes = likesOf(caller);
  return home.items
    .flatMap((item) => {
      const taste = tastesFor(item.good).find((t) => likes.includes(t));
      return taste ? [{ item, taste }] : [];
    })
    .sort((a, b) => goodOf(b.item.good)!.price - goodOf(a.item.good)!.price);
};

/** Who would come at all. */
export const friendly = <C extends Pick<Caller, "name" | "disposition">>(all: readonly C[]): C[] =>
  all
    .filter((c) => c.disposition >= data.from)
    .sort((a, b) => b.disposition - a.disposition || a.name.localeCompare(b.name));
/** Why they will not come just now, or null if they will. */
export function cannotCome(
  kept: KeptGuests,
  { key, name, disposition }: Caller,
  now: When,
): string | null {
  if (kept.here.some((g) => g.key === key)) return `${name} is already here.`;
  if (kept.here.length >= data.most) return "That's as many as will fit.";
  if (kept.people[key]?.last === now.day) return `${name} has already been over today.`;
  if (disposition >= data.any) return null;
  if (now.minute >= nights[0] && now.minute < nights[1]) return `${name} is asleep.`;
  if (guestChance(`${now.seed}/busy/${now.day}/${key}`) < data.busy)
    return `${name} has something on today.`;
  return null;
}
/** Whoever is at the door today, if anybody is. */
export function whoKnocks<C extends Caller>(
  kept: KeptGuests,
  all: readonly C[],
  now: When,
): C | null {
  const hour = now.minute / 60;
  if (kept.here.length || kept.knocked === now.day) return null;
  if (hour < data.knocks[0]! || hour >= data.knocks[1]!) return null;
  const last = Math.max(kept.knocked ?? 0, ...Object.values(kept.people).map((p) => p.last));
  if (now.day - last < data.every) return null;
  if (guestChance(`${now.seed}/knock/${now.day}`) >= data.chance) return null;
  const could = friendly(all).filter(
    (c) => !cannotCome(kept, c, now) && now.day - (kept.people[c.key]?.last ?? -99) >= data.again,
  );
  const wants = (c: C) => guestChance(`${now.seed}/${now.day}/${c.key}`) * c.disposition;
  return could.sort((a, b) => wants(b) - wants(a))[0] ?? null;
}
export const knocked = (kept: KeptGuests, day: number): KeptGuests => ({ ...kept, knocked: day });

/** What they have brought, the first time they come. */
export function bringsToday(kept: KeptGuests, caller: Pick<Caller, "key" | "who">): Good | null {
  if (kept.people[caller.key]) return null;
  const from = likesOf(caller).flatMap((t) => data.tastes[t].brings);
  return goodOf(from[Math.floor(guestChance(`gift/${caller.who}`) * from.length)] ?? "") ?? null;
}
/** In a box by the door, with who it was from on it. Nobody can sell a present. */
export const given = (home: HomeRoom, good: Good, from: string): HomeRoom => ({
  ...home,
  boxes: [
    ...home.boxes,
    {
      id: home.next,
      good: good.id,
      color: 0,
      second: 0,
      glow: 0,
      of: "you",
      mark: { says: `From ${from}, the first time they came over.` },
    },
  ],
  next: home.next + 1,
});

export function cameIn<C extends Pick<Caller, "key" | "name">, T extends Omit<When, "seed">>(
  kept: KeptGuests,
  { key, name }: C,
  now: T,
): KeptGuests {
  const was = kept.people[key];
  return {
    ...kept,
    here: [
      ...kept.here.filter((g) => g.key !== key),
      { key, name, since: clock(now), visit: now.visit, enjoyed: [] },
    ],
    people: {
      ...kept.people,
      [key]: { likes: [], ...was, times: (was?.times ?? 0) + 1, last: now.day },
    },
  };
}
/** Something they liked. The same thing twice is only liked once, and a taste is remembered.
 * `good` as it becomes a good evening, and `warmer` if they think better of the player for it. */
export function enjoyed(
  kept: KeptGuests,
  key: string,
  what: Enjoyed,
  day: number,
): { kept: KeptGuests; good: boolean; warmer: boolean } {
  const guest = kept.here.find((g) => g.key === key);
  if (!guest || guest.enjoyed.includes(what)) return { kept, good: false, warmer: false };
  const now = { ...guest, enjoyed: [...guest.enjoyed, what] };
  const taste = what.startsWith("taste:") ? (what.slice(6) as Taste) : null;
  const was = kept.people[key] ?? { times: 1, last: Math.floor(guest.since / 1440), likes: [] };
  const good = now.enjoyed.length === data.good;
  const warmer = good && day - (was.good ?? -99) >= data.week;
  const known = {
    ...was,
    likes: taste && !was.likes.includes(taste) ? [...was.likes, taste] : was.likes,
    ...(warmer && { good: day }),
  };
  return {
    good,
    warmer,
    kept: {
      ...kept,
      here: kept.here.map((g) => (g === guest ? now : g)),
      people: { ...kept.people, [key]: known },
    },
  };
}
export const isGood = ({ enjoyed }: Pick<Guest, "enjoyed">) => enjoyed.length >= data.good;
export const wentHome = (kept: KeptGuests, key: string): KeptGuests =>
  kept.here.some((g) => g.key === key)
    ? { ...leaveTable(kept, key), here: kept.here.filter((g) => g.key !== key) }
    : kept;
/** Where a good evening leaves somebody, who may already be past it. */
export const warmerBy = (disposition: number) =>
  Math.max(disposition, Math.min(data.upTo, disposition + 1));

export const livesHere = (kept: KeptGuests, g: Guest, visit: number) =>
  !!kept.spare?.lives && kept.spare.key === g.key && g.visit === visit;

export const periodAt = (minute: number) =>
  data.household.periods.reduce((last, p) => (p.from <= minute ? p : last));

/** Finishing alone or passing on an invitation costs nothing. */
export function finishRoutine(kept: KeptGuests, key: string, when: Pick<When, "day" | "minute">) {
  const { spare } = kept;
  if (!spare?.lives || spare.key !== key || !kept.here.some((g) => g.key === key)) return kept;
  const { day } = when;
  const { from } = periodAt(when.minute);
  if (spare.finished?.day === day && spare.finished.from === from) return kept;
  return { ...kept, spare: { ...spare, finished: { day, from } } };
}

const still = (g: Guest, now: Pick<When, "day" | "minute" | "visit">) =>
  g.visit === now.visit && clock(now) >= g.since && clock(now) < (g.until ?? g.since + data.stay);
/** Who is there by the clock, and who has let themselves out since anybody looked. */
export const stillHere = (kept: KeptGuests, now: Pick<When, "day" | "minute" | "visit">) => ({
  here: kept.here.filter((g) => still(g, now) || livesHere(kept, g, now.visit)),
  gone: kept.here.filter((g) => !still(g, now) && !livesHere(kept, g, now.visit)),
});
/** On coming home a housemate is already inside. A friend with a key can let
 * themselves in for an evening once a day. No second gift or attendance reward.
 * Both Life and the stage read this, even when the apartment hasn't been drawn yet. */
export function withHousehold(
  kept: KeptGuests,
  now: Pick<When, "day" | "minute" | "visit">,
  available: readonly Pick<Caller, "key" | "name">[],
): KeptGuests {
  const { spare } = kept;
  const { here } = stillHere(kept, now);
  const active = here.filter((g) => available.some((f) => f.key === g.key));
  const present = active.length === kept.here.length ? kept : { ...kept, here: active };
  if (!spare || active.length >= data.most || active.some((g) => g.key === spare.key))
    return present;
  const person = available.find((f) => f.key === spare.key);
  if (!person || (spare.away?.day === now.day && spare.away.visit === now.visit)) return present;
  const last = kept.people[spare.key]?.last ?? spare.day;
  if (spare.lives) return cameIn(present, person, now);
  if (
    now.day <= last ||
    now.minute < HOME_NIGHT.evening ||
    now.minute >= HOME_NIGHT.evening + data.stay
  )
    return present;
  // The clock starts at their usual hour, never at the latest page load.
  return cameIn(present, person, { ...now, minute: HOME_NIGHT.evening });
}

/** What a player can offer this particular visitor. They can always take the key back. */
export type Offer = "stay" | "key" | "move";
export function offers(kept: KeptGuests, friend: Caller, now: When): Offer[] {
  const { key, trusted, disposition } = friend;
  const guest = kept.here.find((g) => g.key === key);
  if (!guest || disposition < data.from || !still(guest, now) || livesHere(kept, guest, now.visit))
    return [];
  const known = kept.people[key];
  const out: Offer[] = [];
  if (
    !kept.here.some((g) => g.until && !livesHere(kept, g, now.visit)) &&
    (trusted || guest.shared || isGood(guest))
  )
    out.push("stay");
  if (!known || disposition < data.together.keyFrom) return out;
  if (!kept.spare && (trusted || known.good !== undefined)) out.push("key");
  if (
    trusted &&
    kept.spare?.key === key &&
    !kept.spare.lives &&
    now.day > kept.spare.day &&
    known.times >= data.together.moveAfterVisits
  )
    out.push("move");
  return out;
}

export function welcome(kept: KeptGuests, friend: Caller, now: When, offer: Offer): KeptGuests {
  if (!offers(kept, friend, now).includes(offer)) return kept;
  const { key, name } = friend;
  if (offer === "key") return { ...kept, spare: { key, name, day: now.day } };
  if (offer === "move") return { ...kept, spare: { key, name, day: now.day, lives: true } };
  // Until the morning after this evening (or this morning if still up before dawn).
  const morning = now.day + Number(now.minute >= HOME_NIGHT.morning);
  const until = Math.max(
    morning * 1440 + data.together.breakfastEnds,
    clock(wakeAt(now)) + data.stay,
  );
  return { ...kept, here: kept.here.map((g) => (g.key === key ? { ...g, until } : g)) };
}

export function takeKeyBack(kept: KeptGuests, key: string): KeptGuests {
  if (kept.spare?.key !== key) return kept;
  const { spare: _, ...rest } = kept;
  return rest;
}

/** Saying goodbye to a housemate means a little time alone, not evicting them. */
export function seeOut(kept: KeptGuests, key: string, { day, visit }: When): KeptGuests {
  const next = wentHome(kept, key);
  return kept.spare?.key === key
    ? { ...next, spare: { ...kept.spare, away: { day, visit } } }
    : next;
}

/** Remember only a real visitor and a seat they actually reached. */
export function sharedWith(
  kept: KeptGuests,
  key: string,
  shared: Shared,
  seat?: number,
  when?: Pick<When, "day" | "minute">,
): KeptGuests {
  const known = kept.people[key];
  if (!known || !kept.here.some((g) => g.key === key)) return kept;
  const together = when && kept.spare?.lives && kept.spare.key === key;
  const was = known.memories?.[shared];
  return {
    ...(together ? finishRoutine(kept, key, when) : kept),
    here: kept.here.map((g) => (g.key === key ? { ...g, shared } : g)),
    people: {
      ...kept.people,
      [key]: {
        ...known,
        ...(shared === "coffee" && { mug: true }),
        ...(together && {
          memories: {
            ...known.memories,
            [shared]: { first: was?.first ?? when.day, last: when.day },
          },
        }),
        ...(seat !== undefined && seat >= 0 && { seat }),
      },
    },
  };
}

/** Asked over out loud: whoever of them these words are inviting, if they are inviting anybody.
 * Only what can hardly mean anything else. "Ask Kit if it's over" is not an invitation. */
export function askedOver<C extends Pick<Caller, "name">>(text: string, all: readonly C[]): C[] {
  const words = (t: string) => t.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) ?? [];
  const said = ` ${words(text).join(" ").replace(/’/g, "'")} `;
  if (/ (don't|do not|never|not|stop) /.test(said)) return [];
  const where = "(over|round|around|by|up|home|here|to my place|to mine)";
  const asks = / (invite|ask|have|get|call|phone|ring|text|message|tell|holler at|hit up) /;
  return all.filter((c) =>
    words(c.name)
      .filter((w) => w.length > 2 && !["the", "mama"].includes(w))
      .some((w) => {
        const [before, ...rest] = said.split(` ${w} `);
        if (!rest.length) return false;
        const after = ` ${rest.join(` ${w} `)}`;
        return (
          / invite $/.test(`${before} `) ||
          (asks.test(`${before} `) &&
            (new RegExp(`^ ${where} `).test(after) ||
              new RegExp(` (come|coming|swing|stop|drop|head) (on )?${where} `).test(after)))
        );
      }),
  );
}
/** For a Game Master who cannot see them. */
export const guestsInWords = (here: readonly Pick<Guest, "name">[]) =>
  here.map((g) => g.name).join(" and ");

/** What was kept, as far as it can be read. */
export function readGuests(raw: unknown): KeptGuests {
  const kept = raw as Partial<KeptGuests> | null;
  if (!kept || typeof kept !== "object") return NO_GUESTS;
  const whole = (n: unknown): n is number =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  const text = (s: unknown): s is string => typeof s === "string" && s.length > 0;
  const people: KeptGuests["people"] = {};
  for (const [key, p] of Object.entries(kept.people ?? {})) {
    if (!p || !whole(p.times) || !whole(p.last)) continue;
    const memories: HomeMemories = {};
    for (const activity of SHARED) {
      const saved = p.memories?.[activity];
      if (saved && whole(saved.first) && whole(saved.last) && saved.first <= saved.last)
        memories[activity] = { first: saved.first, last: saved.last };
    }
    people[key] = {
      times: p.times,
      last: p.last,
      ...(whole(p.good) && { good: p.good }),
      ...(whole(p.seat) && { seat: p.seat }),
      ...(p.mug === true && { mug: true }),
      ...(Object.keys(memories).length && { memories }),
      likes: Array.isArray(p.likes) ? TASTES.filter((t) => p.likes.includes(t)) : [],
    };
  }
  const here = (Array.isArray(kept.here) ? kept.here : [])
    .filter((g) => g && text(g.key) && text(g.name) && whole(g.since) && whole(g.visit))
    .map((g) => ({
      key: g.key,
      name: g.name,
      since: g.since,
      visit: g.visit,
      ...(whole(g.until) &&
        g.until > g.since &&
        g.until - g.since < 2 * 1440 && { until: g.until }),
      ...(SHARED.includes(g.shared!) && { shared: g.shared }),
      enjoyed: Array.isArray(g.enjoyed) ? [...new Set(g.enjoyed.filter(text))] : [],
    }))
    .slice(0, data.most) as Guest[];
  const spare = kept.spare;
  const evening = readEvening(kept.evening);
  const out: KeptGuests = {
    v: 1,
    here,
    people,
    ...(evening && { evening }),
    ...(whole(kept.knocked) && { knocked: kept.knocked }),
  };
  if (
    spare &&
    text(spare.key) &&
    text(spare.name) &&
    whole(spare.day) &&
    Object.hasOwn(people, spare.key)
  ) {
    out.spare = {
      key: spare.key,
      name: spare.name,
      day: spare.day,
      ...(spare.lives === true && { lives: true }),
      ...(spare.lives === true &&
        whole(spare.finished?.day) &&
        data.household.periods.some((p) => p.from === spare.finished?.from) && {
          finished: { day: spare.finished.day, from: spare.finished.from },
        }),
      ...(whole(spare.away?.day) &&
        whole(spare.away?.visit) && { away: { day: spare.away.day, visit: spare.away.visit } }),
    };
  }
  return out;
}
