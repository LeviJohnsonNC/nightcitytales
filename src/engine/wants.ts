/**
 * What somebody wants, and how far along they are.
 *
 * The want they picked in the interview (`origins.json`) has three rungs, and each is measured
 * from something the campaign already keeps for its own reasons (`wants.json`, house rule):
 * Reputation, the homes they have had, a standing, the truths they found, who is close to
 * them. Nothing here is offered and nothing pays: it says where they stand, what comes next,
 * and, once all three are reached, what the city has heard.
 *
 * A rung stays reached. What was measured once is a row in the ledger (`want_reached`), so
 * a friend who cools off afterwards does not take the night they came through away. Pure.
 */
import data from "@/data/rules/wants.json";
import type { FactionId } from "./factions";
import { getFaction } from "./factions";
import { housingById, homePrice, type Home } from "./home";
import type { WantReached } from "./ledger";
import { HOUSING_OPTIONS } from "./lifestyle";
import type { Want } from "./origins";

export const WANTS_ARE_HOUSE_RULE: boolean = data.houseRule;
/** What a job finished well adds with whoever they want in with. */
export const INSIDE_JOB: number = data.inside.job;
/** How many days ahead the word on where somebody will be can reach. */
export const BLOOD_AHEAD: number = data.blood.ahead;
/** How somebody who used to want them dead has to feel for it to be peace. */
export const BLOOD_PEACE: number = data.blood.peace;

export type WantId = keyof typeof data.says;
type Says = {
  next: string[];
  landed: string[];
  heard: string;
  lost?: string;
  now?: string;
  pick?: string;
  alone?: string;
};
const SAYS = data.says as Record<WantId, Says>;
export const isWantId = (id: string): id is WantId => id in SAYS;

/** Everything a rung can be measured from, as the campaign has it now. */
export type WantFacts = {
  reputation: number;
  cash: number;
  /** The home they started in, whether it was handed to them, and every one they have had since. */
  home: { first: string; granted: boolean; since: readonly Pick<Home, "housingId" | "owned">[] };
  /** Whoever wants them dead. */
  enemy: {
    name: string;
    /** Over, one way or another. */
    ended: boolean;
    /** Where they keep, by name, and the next time they will be in one of them: `when` is
     * null for somebody who is there now. */
    keeps: readonly string[];
    next: { place: string; placeKey: string; when: string | null } | null;
  } | null;
  /** The door they picked, and what is thought of them behind it. */
  door: { id: FactionId; standing: number } | null;
  truths: { found: number; districts: readonly DistrictTruths[] };
  /** Who is closest to them, whether everybody ever came home from a big job, and their word. */
  people: {
    closest: { name: string; disposition: number } | null;
    allHome: boolean;
    open: number;
    kept: number;
  };
};
export type DistrictTruths = { name: string; found: number; all: number };

export type WantRung = { name: string; done: boolean; day: number | null };
export type WantNext = {
  /** Which rung it is, from nought. */
  rung: number;
  text: string;
  /** How far along that is, where it can be counted. */
  bar: { at: number; of: number; what: "Reputation" | "eb" | "standing" | "found" | "" } | null;
  /** Somewhere on the map worth going. */
  placeKey?: string;
};
export type WantNow = {
  id: WantId;
  name: string;
  line: string;
  rungs: WantRung[];
  /** How many are reached. */
  at: number;
  next: WantNext | null;
  /** They have not said whose door it is. */
  pick: boolean;
  /** What the log says for each rung, as things are now. */
  landed: string[];
  /** What people have heard, once it is all theirs. */
  heard: string | null;
};

/** The numbers the game asks for on each rung, where a rung has one. */
const ASKED: Partial<Record<WantId, readonly (number | null)[]>> = {
  name: data.name.reputation,
  inside: data.inside.standing,
  truth: [null, null, data.truth.districts],
  nobody: [null, null, data.nobody.kept],
};
/** The three rungs of a want and what to do for each, for somebody who has not started. */
export const wantSteps = (want: Want): { name: string; how: string }[] =>
  want.rungs.map((name, i) => ({
    name,
    how: fill(want.how[i]!, { n: ASKED[want.id as WantId]?.[i] ?? "" }),
  }));

const rentOf = (housingId: string) => Math.max(0, housingById(housingId)?.rent ?? 0);
const eb = (n: number) => `${n.toLocaleString("en-US")}eb`;
const fill = (words: string, tokens: Record<string, string | number>) =>
  words.replace(/\{(\w+)\}/g, (whole, key: string) => String(tokens[key] ?? whole));

/** Whether a home is a step up from the one they started in. */
function better({ first, granted }: WantFacts["home"], housingId: string): boolean {
  return granted ? rentOf(housingId) >= rentOf(data.door.least) : rentOf(housingId) > rentOf(first);
}
const goodHome = (housingId: string) => rentOf(housingId) >= rentOf(data.door.good);
/** Owning the very place they started in counts as owning it. */
const worthOwning = (home: WantFacts["home"], housingId: string) =>
  better(home, housingId) || (!home.granted && housingId === home.first);
const cheapest = (which: (housingId: string) => boolean): number =>
  Math.min(...HOUSING_OPTIONS.flatMap(({ id }) => (which(id) ? (homePrice(id) ?? []) : [])));

const allFound = (d: DistrictTruths) => d.all >= data.truth.least && d.found >= d.all;
/** The district they are nearest to the bottom of. */
const nearest = (districts: readonly DistrictTruths[]) =>
  [...districts]
    .filter((d) => d.all >= data.truth.least && !allFound(d))
    .sort((a, b) => Number(!a.found) - Number(!b.found) || a.all - a.found - (b.all - b.found))[0];

/** Which rungs the campaign as it is now has earned. */
function measured(id: WantId, f: WantFacts): [boolean, boolean, boolean] {
  switch (id) {
    case "name": {
      const [a, b, c] = data.name.reputation.map((r) => f.reputation >= r);
      return [a!, b!, c!];
    }
    case "door": {
      const { home } = f;
      const owned = home.since.filter((h) => h.owned);
      return [
        home.since.some((h) => better(home, h.housingId)),
        owned.some((h) => worthOwning(home, h.housingId)),
        owned.some((h) => goodHome(h.housingId)),
      ];
    }
    case "blood":
      // Finding and facing somebody are things that happen, so they are written down then.
      return [false, false, !!f.enemy?.ended];
    case "inside": {
      const [a, b, c] = data.inside.standing.map((s) => !!f.door && f.door.standing >= s);
      return [a!, b!, c!];
    }
    case "truth": {
      const clear = f.truths.districts.filter(allFound).length;
      return [f.truths.found > 0, clear > 0, clear >= data.truth.districts];
    }
    case "nobody": {
      const { closest, allHome, open, kept } = f.people;
      return [
        !!closest && closest.disposition >= data.nobody.closest,
        allHome,
        !open && kept >= data.nobody.kept,
      ];
    }
  }
}

/** Three things in a row, except for the one want whose three are not on a road. */
const isLadder = (id: WantId) => id !== "nobody";

function whatNext(id: WantId, rung: number, f: WantFacts): WantNext {
  const says = SAYS[id];
  const words = says.next[rung]!;
  switch (id) {
    case "name":
      return {
        rung,
        text: words,
        bar: { at: f.reputation, of: data.name.reputation[rung]!, what: "Reputation" },
      };
    case "door": {
      const { home, cash } = f;
      const name = housingById(home.first)?.name.toLowerCase() ?? "place";
      if (!rung) return { rung, text: fill(words, { home: name }), bar: null };
      const price = cheapest(rung === 1 ? (h) => worthOwning(home, h) : goodHome);
      return {
        rung,
        text: fill(words, { price: eb(price) }),
        bar: { at: Math.min(cash, price), of: price, what: "eb" },
      };
    }
    case "blood": {
      const { name: who = "them", keeps = [], next = null } = f.enemy ?? {};
      if (rung !== 1) return { rung, text: fill(words, { who }), bar: null };
      if (!next)
        return { rung, text: fill(says.lost!, { who, place: keeps.join(" and ") }), bar: null };
      const { place, when, placeKey } = next;
      const text = when ? fill(words, { who, place, when }) : fill(says.now!, { who, place });
      return { rung, text, bar: null, placeKey };
    }
    case "inside": {
      if (!f.door) return { rung, text: says.pick!, bar: null };
      const of = data.inside.standing[rung]!;
      return {
        rung,
        text: fill(words, { who: getFaction(f.door.id).name }),
        bar: { at: Math.max(0, f.door.standing), of, what: "standing" },
      };
    }
    case "truth": {
      const close = rung ? nearest(f.truths.districts) : undefined;
      if (!close) return { rung, text: words, bar: null };
      const { name: place, found, all } = close;
      const done = f.truths.districts
        .filter(allFound)
        .map((d) => d.name)
        .join(" and ");
      return {
        rung,
        text: fill(words, { place, found, left: all - found, done: done || "One" }),
        bar: { at: found, of: all, what: "found" },
      };
    }
    case "nobody": {
      const { closest, open, kept } = f.people;
      if (!rung)
        return {
          rung,
          text: closest ? fill(words, { who: closest.name }) : says.alone!,
          bar: null,
        };
      if (rung === 1) return { rung, text: words, bar: null };
      const { kept: of } = data.nobody;
      return {
        rung,
        text: fill(words, { kept: `${kept} of ${of}`, open }),
        bar: { at: Math.min(kept, of), of, what: "" },
      };
    }
  }
}

/** Whoever or wherever it was, for the line the log keeps. */
function named(id: WantId, f: WantFacts): Record<string, string> {
  const who =
    id === "blood"
      ? f.enemy?.name
      : id === "inside"
        ? f.door && getFaction(f.door.id).name
        : f.people.closest?.name;
  const place = f.truths.districts.find(allFound)?.name;
  return { ...(who && { who }), ...(place && { place }) };
}

/** Where somebody stands with what they want: what is written down, and what is true today. */
export function wantNow(
  want: Want | null,
  facts: WantFacts,
  kept: readonly WantReached[],
): WantNow | null {
  if (!want || !isWantId(want.id)) return null;
  const { id } = want;
  const rows = kept.filter((k) => k.want === id);
  const now = measured(id, facts);
  const own = now.map((d, i) => d || rows.some((r) => r.rung === i));
  const rungs = own.map((done, i) => {
    const row = rows.find((r) => r.rung === i);
    return {
      name: want.rungs[i]!,
      // Whoever has the top of the ladder has been up the rest of it.
      done: done || (isLadder(id) && own.slice(i).some(Boolean)),
      day: row?.day ?? null,
    };
  });
  const first = rungs.findIndex((r) => !r.done);
  const next = first < 0 ? null : whatNext(id, first, facts);
  const tokens = named(id, facts);
  // Said the way it was when it happened, for whoever has moved on since.
  const said = SAYS[id].landed.map(
    (words, i) => rows.find((r) => r.rung === i)?.says ?? fill(words, tokens),
  );
  const heard = fill(SAYS[id].heard, tokens);
  return {
    id,
    name: want.name,
    line: want.line,
    rungs,
    at: rungs.filter((r) => r.done).length,
    next,
    pick: id === "inside" && !!next && !facts.door,
    landed: said,
    heard: next ? null : heard,
  };
}

/** What has been reached and nobody has written down yet. The last one says so. */
export function newlyReached(now: WantNow, kept: readonly WantReached[], day: number) {
  const fresh = now.rungs.flatMap((r, rung): WantReached[] =>
    r.done && !kept.some((k) => k.want === now.id && k.rung === rung)
      ? [{ want: now.id, rung, day, says: now.landed[rung]! }]
      : [],
  );
  const last = fresh.at(-1);
  if (last && !now.next && !kept.some((k) => k.want === now.id && k.all)) last.all = true;
  return fresh;
}

/** The same thing for the Game Master: what they are after, how far along, and what comes next. */
export function wantInWords(now: WantNow, insideWith: FactionId | null = null): string {
  const got = now.rungs.filter((r) => r.done).map((r) => r.name.toLowerCase());
  if (!now.next) return `${now.name}. They have it: ${now.heard}. People have heard.`;
  const next = now.rungs[now.next.rung]!.name.toLowerCase();
  const theirs = insideWith ? ` The inside they mean is ${getFaction(insideWith).name}.` : "";
  return [
    `${now.name}.${theirs}`,
    got.length ? `So far: ${got.join("; ")}.` : "Nothing of it yet.",
    `What comes next: ${next}.`,
    ...(now.id === "blood" && !now.next.rung ? ["They do not know where that is yet."] : []),
  ].join(" ");
}
