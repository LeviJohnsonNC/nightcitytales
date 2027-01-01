/** What people hold on to between visits: promises, plans, debts, kindnesses, slights.
 *
 * The Game Master says what was said, off the closed list in people-remember.json (a house
 * rule), and by what day. What comes of it is decided here: when it falls due, how long
 * somebody waits, whether they keep their own word, and who becomes somebody the player
 * knows. All of it is folded off the ledger (`people_remember` rows), so nothing is kept
 * twice. Pure. */
import data from "@/data/rules/people-remember.json";
import { stableKey } from "./mission";
import type { PersonLook } from "./personLook";
import { looksLikeAPerson } from "./settlement";
import type { RNG } from "./types";

export type MemoryKind = keyof typeof data.kinds;
export const MEMORY_KINDS = Object.keys(data.kinds) as [MemoryKind, ...MemoryKind[]];
export const isMemoryKind = (kind: string): kind is MemoryKind =>
  (MEMORY_KINDS as string[]).includes(kind);
export const memoryMeanings = (): string =>
  MEMORY_KINDS.map((k) => `${k}: ${data.kinds[k]}`).join(". ");

/** The ones that stay open until something comes of them. */
export type MatterKind = "promise" | "plan" | "you_owe" | "owes_you";
const MATTERS: readonly string[] = ["promise", "plan", "you_owe", "owes_you"];
export const isMatterKind = (kind: string): kind is MatterKind => MATTERS.includes(kind);
/** Whether it is the player who said they would. */
export const isPlayersWord = (kind: string): boolean => isMatterKind(kind) && kind !== "owes_you";

export const KNOWN_MOST: number = data.known.most;
/** How likely somebody met by chance is to be back where they were met, by part of day. */
export const KNOWN_PRESENCE: Partial<Record<string, number>> = data.known.inTonight;

export type Memory = {
  id: string;
  /** The key they go by, or their name when they have none. */
  who: string;
  name: string;
  /** The place it was said, which is where a stranger belongs. */
  at: string;
  day: number;
  kind: MemoryKind;
  fact: string;
  /** Only for a job receipt. Never parsed from something the GM said. */
  call?: string;
  due?: number;
  /** What the player lent them, when it was money. It comes back to the eurobuck. */
  lent?: number;
  /** What the player owes them, when it is money. Only paying it settles it. */
  owed?: number;
};

export const MATTER_ENDS = ["kept", "broken", "let_go"] as const;
export type MatterEnd = (typeof MATTER_ENDS)[number];
/** What has come of one since. `raised` is only that they brought it up, `moved` that the
 * two of them settled on another day. */
export type MatterChange = {
  id: string;
  how: MatterEnd | "raised" | "moved";
  day: number;
  due?: number;
};
export const MATTER_HOWS: readonly string[] = [...MATTER_ENDS, "raised", "moved"];
export type Warmth = { who: string; at: string; by: number; day: number };

/** Everything the campaign's people hold on to, in the order it happened. */
export type PeopleMemory = {
  memories: Memory[];
  /** Only pending invitations. Contact history stays on the original receipt. */
  work?: Memory[];
  changes: MatterChange[];
  warmer: Warmth[];
};

/** One that nothing has come of yet. */
export type Matter = Memory & { kind: MatterKind; raised?: true };

/** Somebody, by the key they have now and by whatever they went by before they had one. */
export type Known = { key: string; was?: { who: string; at: string } | undefined };

const same = (a: string, b: string) => {
  const key = stableKey(a);
  // A name with no letters the key keeps is only ever itself.
  return a === b || (key !== "unknown" && key === stableKey(b));
};
export const isAbout = (m: { who: string; at: string }, { key, was }: Known): boolean =>
  same(m.who, key) || (!!was && m.at === was.at && same(m.who, was.who));

/** The same thing said twice is one memory. */
export function memoryId(m: Pick<Memory, "who" | "at" | "day" | "kind" | "fact">): string {
  let h = 0x811c9dc5;
  for (const c of `${stableKey(m.who)}|${m.at}|${m.day}|${m.kind}|${m.fact}`)
    h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** What is to be done, whoever wrote it down: "the player will bring her amp back." is
 * "bring her amp back". */
export function asDeed(fact: string, name = ""): string {
  const names = [name, name.split(" ")[0]!].filter(Boolean).map(literal);
  const who = ["(?:the )?player", "you", "they", "he", "she", "i", ...names].join("|");
  const will = "will|would|must|has to|have to|is to|are to|(?:has |have )?(?:agreed|promised) to";
  const said =
    "(?:said|promised|agreed)(?: that)? (?:they|he|she|you)(?:[’']d|[’']ll| would| will)";
  const start = new RegExp(`^(?:(?:${who})(?:[’'](?:ll|d)| (?:${will}|${said}))|to) `, "i");
  const text = fact.trim().replace(/[.!\s]+$/, "");
  return text.replace(start, "") || text;
}

type Between = Pick<Matter, "kind" | "fact" | "name" | "lent">;
/** What is between the two of them, said to the player. The Game Master reads the same. */
export function matterLine(m: Between): string {
  const deed = asDeed(m.fact, m.name);
  switch (m.kind) {
    case "promise":
      return `You told ${m.name} you would ${deed}`;
    case "plan":
      return `You and ${m.name} have a plan: ${deed}`;
    case "you_owe":
      return `You owe ${m.name}: ${deed}`;
    case "owes_you":
      return m.lent ? `${m.name} owes you ${m.lent}eb` : `${m.name} owes you: ${deed}`;
  }
}

const ENDED: Record<MatterEnd, [yours: string, theirs: string]> = {
  kept: ["you did", "they came through"],
  broken: ["you never did", "they never did"],
  let_go: ["the two of you let it go", "you let it go"],
};
const endedLine = (m: Between, how: MatterEnd) =>
  `${matterLine(m)}. In the end ${ENDED[how][isPlayersWord(m.kind) ? 0 : 1]}`;

const isEnd = (how: string): how is MatterEnd => (MATTER_ENDS as readonly string[]).includes(how);
/** Given up on in the night and then done the same day after all: the last word is what counts. */
const endOf = (id: string, changes: readonly MatterChange[]): MatterEnd | undefined =>
  changes.flatMap((c) => (c.id === id && isEnd(c.how) ? [c.how] : [])).at(-1);

/** Every promise, plan and debt there has been, and how the finished ones finished. */
export const everyMatter = ({
  memories,
  changes,
}: PeopleMemory): (Matter & { how?: MatterEnd })[] =>
  memories.flatMap((m) => {
    if (!isMatterKind(m.kind)) return [];
    const how = endOf(m.id, changes);
    return [{ ...m, kind: m.kind, ...(how && { how }) }];
  });

/** What of it was money, and came back. */
export const paidBack = (matters: readonly Memory[], changes: readonly MatterChange[]): Memory[] =>
  matters.filter((m) => m.lent && changes.some((c) => c.id === m.id && c.how === "kept"));

/** Everything still between the player and anybody, oldest first. */
export function openMatters({ memories, changes }: PeopleMemory, today: number): Matter[] {
  return memories.flatMap((m) => {
    if (!isMatterKind(m.kind) || endOf(m.id, changes)) return [];
    let due = m.due;
    let raised = false;
    for (const c of changes.filter((c) => c.id === m.id)) {
      if (c.due !== undefined) due = c.due;
      // Another day settled on between them is a clean slate.
      raised = c.how === "raised";
    }
    if (due === undefined && !m.owed && today - m.day > data.matters.dropAfterDays) return [];
    const { due: _, ...kept } = m;
    return [
      {
        ...kept,
        kind: m.kind,
        ...(due !== undefined && { due }),
        ...(raised && { raised: true as const }),
      },
    ];
  });
}

/** The person themself, in lines the Game Master may not contradict: what they said about
 * themselves, what was done for them or to them, and what came of what was promised. What
 * is still open is `openMatters`. */
export function factsAbout(
  { memories, changes }: PeopleMemory,
  who: Known,
  most: number,
): string[] {
  const lines = memories.flatMap((m) => {
    if (!isAbout(m, who)) return [];
    if (!isMatterKind(m.kind)) return [{ line: m.fact, lasts: m.kind !== "fact" }];
    const how = endOf(m.id, changes);
    return how ? [{ line: endedLine({ ...m, kind: m.kind }, how), lasts: true }] : [];
  });
  const once = lines.filter((l, i) => lines.findIndex((o) => o.line === l.line) === i);
  // Small talk goes first: what somebody did for them outlives what their cat is called.
  const lasting = once.filter((l) => l.lasts).slice(-Math.ceil(most / 2));
  const small = once.filter((l) => !l.lasts).slice(-(most - lasting.length) || once.length);
  return once.filter((l) => lasting.includes(l) || small.includes(l)).map((l) => l.line);
}

/** How somebody without a row of their own has come to feel, from -3 to 3. */
export const warmthOf = ({ warmer }: PeopleMemory, who: Known): number =>
  warmer
    .filter((w) => isAbout(w, who))
    .reduce((sum, w) => Math.max(-3, Math.min(3, sum + w.by)), 0);

/** When something is due, the way anybody would say it. */
export function whenDue(due: number | undefined, today: number): string {
  if (due === undefined) return "no day was named";
  const days = due - today;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday, and it has not happened";
  return days > 0 ? `in ${days} days` : `${-days} days ago, and it has not happened`;
}

// ---------------------------------------------------------------------------
// One turn: what the Game Master says was said.
// ---------------------------------------------------------------------------

/** What a scene did to people, as the Game Master put it. `who` is a key when they have one. */
export type PeopleSaid = {
  remember: {
    who: string;
    name: string;
    kind: MemoryKind;
    fact: string;
    days: number;
    lent?: number;
  }[];
  settled: { id: string; how: MatterEnd }[];
  warmer: { who: string; by: number }[];
};

const small = new Set("the a an to of for and with at in on her his their them it back".split(" "));
const wordsOf = (m: Pick<Memory, "fact" | "name">) =>
  new Set(
    (
      asDeed(m.fact, m.name)
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) ?? []
    ).filter((w) => !small.has(w)),
  );
/** The same thing, put another way. It gets brought up again every time they talk. */
function sameMatter(a: Memory, b: Memory): boolean {
  if (isPlayersWord(a.kind) !== isPlayersWord(b.kind)) return false;
  const [x, y] = [wordsOf(a), wordsOf(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared * 2 >= Math.min(x.size, y.size);
}

/** What one scene leaves in people's heads. Only what is really open can be settled, and
 * nobody has given their word who has not typed any. */
export function peopleAfter(input: {
  before: PeopleMemory;
  said: PeopleSaid;
  /** Everybody in the player's phone. How they feel is kept on their own row. */
  known: readonly Known[];
  at: string;
  day: number;
  /** Whether the player said anything this turn. */
  spoke: boolean;
}): PeopleMemory & { deltas: { who: string; by: number }[] } {
  const { before, said, known, at, day, spoke } = input;
  const open = openMatters(before, day);
  const contact = (m: { who: string; at: string }) => known.find((k) => isAbout(m, k))?.key;
  const samePerson = (a: Memory, b: Memory) =>
    contact(a) === contact(b) && (!!contact(a) || (a.at === b.at && same(a.who, b.who)));
  const memories: Memory[] = [];
  const changes: MatterChange[] = [];
  const by = new Map<string, number>();
  for (const { id, how } of said.settled) {
    const m = open.find((o) => o.id === id);
    if (!m || changes.some((c) => c.id === id)) continue;
    changes.push({ id, how, day });
    if (isPlayersWord(m.kind) && how !== "let_go")
      by.set(contact(m) ?? m.who, how === "kept" ? 1 : -1);
  }
  for (const { who, name, kind, fact, days, lent } of said.remember) {
    const due =
      isMatterKind(kind) && days >= 0 ? day + Math.min(days, data.matters.daysMost) : undefined;
    const made = {
      ...{ who, name, at, day, kind, fact },
      ...(due !== undefined && { due }),
      ...(kind === "owes_you" && lent && { lent }),
    };
    const memory: Memory = { id: memoryId(made), ...made };
    const taken = () => [...before.memories, ...memories].some((m) => m.id === memory.id);
    // The same words twice are one memory. The same loan twice is twice the money.
    while (memory.lent && taken()) memory.id += "+";
    if (taken()) continue;
    if (isMatterKind(kind)) {
      if (isPlayersWord(kind) && !spoke) continue;
      const already = [...open, ...memories].find(
        (m) => isMatterKind(m.kind) && samePerson(m, memory) && sameMatter(m, memory),
      );
      // Money lent on top of money lent is more of it, not the same loan again.
      if (already && !memory.lent) {
        const over = changes.some((c) => c.id === already.id);
        if (!over && due !== undefined && due !== already.due)
          changes.push({ id: already.id, how: "moved", day, due });
        continue;
      }
      if (memories.filter((m) => isMatterKind(m.kind)).length >= data.matters.mostPerTurn) continue;
    }
    memories.push(memory);
  }
  // Keeping a promise and being thanked for it is one thing, not two.
  for (const w of said.warmer) if (!by.has(w.who)) by.set(w.who, Math.sign(w.by));
  const felt = [...by].flatMap(([who, by]) => (by ? [{ who, by }] : []));
  return {
    memories,
    changes,
    warmer: felt.filter(({ who }) => !contact({ who, at })).map((w) => ({ ...w, at, day })),
    deltas: felt.flatMap(({ who, by }) => {
      const key = contact({ who, at });
      return key ? [{ who: key, by }] : [];
    }),
  };
}

// ---------------------------------------------------------------------------
// One day: what people do about it.
// ---------------------------------------------------------------------------

/** Whether somebody does what they told the player they would. */
export function keepsTheirWord(disposition: number, rng: RNG): boolean {
  const roll = 1 + Math.floor(rng() * 10);
  return roll + disposition * data.theirWord.perFeeling >= data.theirWord.needs;
}

export type MatterTurn = {
  /** Why they are in touch. */
  why: "today" | "late" | "broken" | "asking" | "came_through" | "let_down" | "returns" | "calls";
  who: Known & { name: string; disposition: number };
  memory: Memory;
};
export type MatterDay = {
  changes: MatterChange[];
  /** How it changed the way they feel, by the name the matter is filed under. */
  warmer: Warmth[];
  /** The one person who is in touch about it. */
  turn: MatterTurn | null;
};

const URGENCY: MatterTurn["why"][] = [
  "today",
  "broken",
  "late",
  "let_down",
  "came_through",
  "asking",
  "calls",
  "returns",
];

/**
 * One day passing over everything people are waiting on.
 *
 * A day that was named is a day: whoever is waiting gets in touch on it, with no roll,
 * because the player set it going. What has no day on it waits for `stirring`, the same
 * nightly roll that lets anybody move. However many are waiting, one person is in touch,
 * and nobody at all when somebody louder has tonight (`busy`). A promise that has run out
 * has run out whether or not they say so.
 */
export function matterDay(input: {
  people: PeopleMemory;
  /** Everybody alive in the player's phone. A stranger keeps it for the next visit. */
  known: readonly MatterTurn["who"][];
  day: number;
  stirring: boolean;
  /** An urgent visit takes precedence. A flexible story may wait for a message. */
  workCanCall?: boolean;
  busy: boolean;
  rng: RNG;
}): MatterDay {
  const { people, known, day, stirring, busy, rng } = input;
  const out: MatterDay = { changes: [], warmer: [], turn: null };
  const turns: MatterTurn[] = [];
  const whoIs = (m: Memory) => known.find((p) => isAbout(m, p));
  for (const m of openMatters(people, day)) {
    const who = whoIs(m);
    const say = (why: MatterTurn["why"]) => {
      if (who) turns.push({ why, who, memory: m });
    };
    if (m.due === undefined) {
      const waited = day - m.day;
      if (isPlayersWord(m.kind) && waited >= data.matters.askAfterDays) say("asking");
      if (!isPlayersWord(m.kind) && waited > 0) say("returns");
      continue;
    }
    if (day < m.due) continue;
    if (!isPlayersWord(m.kind)) {
      // Nobody can come through for somebody they have no way to reach. It waits.
      if (!who) continue;
      const kept = keepsTheirWord(who.disposition, rng);
      out.changes.push({ id: m.id, how: kept ? "kept" : "broken", day });
      say(kept ? "came_through" : "let_down");
      continue;
    }
    if (day <= m.due + data.matters.graceDays[m.kind as keyof typeof data.matters.graceDays]) {
      // They bring it up once. After that it is on the player.
      if (!m.raised) say(day === m.due ? "today" : "late");
      continue;
    }
    out.warmer.push({ who: m.who, at: m.at, by: -1, day });
    if (m.owed) {
      // Money does not run out. It gets colder, and it comes round again.
      out.changes.push({ id: m.id, how: "moved", day, due: day + data.matters.owedAgainDays });
      say("late");
      continue;
    }
    out.changes.push({ id: m.id, how: "broken", day });
    say("broken");
  }
  for (const m of people.memories) {
    if (m.kind !== "kindness" || day <= m.day || people.changes.some((c) => c.id === m.id))
      continue;
    const who = whoIs(m);
    if (who && who.disposition > 0) turns.push({ why: "returns", who, memory: m });
  }
  if (busy) return out;
  if (input.workCanCall ?? stirring)
    for (const m of people.work ?? []) {
      if (
        !m.call ||
        day <= m.day ||
        day - m.day > data.work.callDays ||
        people.changes.some((c) => c.id === m.id)
      )
        continue;
      // A shared location or a similar name is not enough to speak for a
      // specific person from a finished job.
      const who = known.find((n) => n.key === m.who && n.name === m.name);
      if (who) turns.push({ why: "calls", who, memory: m });
    }
  // The most pressing first, and of those the one that has waited longest.
  const [turn] = turns
    .filter(({ why }) => stirring || (why !== "asking" && why !== "returns"))
    .sort((a, b) => URGENCY.indexOf(a.why) - URGENCY.indexOf(b.why) || a.memory.day - b.memory.day);
  if (!turn) return out;
  out.turn = turn;
  const { why, memory } = turn;
  if (why === "today" || why === "late") out.changes.push({ id: memory.id, how: "raised", day });
  if (why === "asking")
    out.changes.push({ id: memory.id, how: "raised", day, due: day + data.matters.answerDays });
  // They are in touch to do it, so it is done. A kindness is only ever returned once.
  if (why === "returns" || why === "calls") out.changes.push({ id: memory.id, how: "kept", day });
  return out;
}

/** The person in touch, as something the Life loop can put in front of the player. `dueDay`
 * is when there is something left to do about it. */
export function matterNews(
  { why, who, memory }: MatterTurn,
  day: number,
): {
  title: string;
  summary: string;
  severity: number;
  category: "people" | "opportunity";
  dueDay?: number;
} {
  const { name, disposition } = who;
  const about = isMatterKind(memory.kind)
    ? `${matterLine({ ...memory, kind: memory.kind, name })}.`
    : `${name} has not forgotten this: ${memory.fact}.`;
  const people = (title: string, then: string, severity = 3, dueDay?: number) => ({
    title,
    summary: `${about} ${then}`,
    severity,
    category: "people" as const,
    ...(dueDay !== undefined && { dueDay }),
  });
  switch (why) {
    case "today":
      return people(
        memory.kind === "plan"
          ? `${name} is expecting you today`
          : `${name} is counting on you today`,
        `It is today, and ${name} is in touch to be sure of you.`,
        2,
        memory.due,
      );
    case "late":
      return people(
        `${name} is still waiting`,
        `The day has gone by. ${name} asks about it, once, and there is still time to put it right.`,
        2,
        memory.due,
      );
    case "broken":
      return people(
        `You let ${name} down`,
        disposition <= 0
          ? `It never happened. ${name} has stopped waiting, is done being polite about it, and says so.`
          : `It never happened. ${name} has stopped waiting, and says what it cost them.`,
        disposition <= 0 ? 4 : 3,
      );
    case "asking":
      return people(
        `${name} wants to know when`,
        `Nobody ever said when. ${name} would like to know, and means in the next day or two.`,
        2,
        day + data.matters.answerDays,
      );
    case "let_down":
      return people(
        `${name} has not come through`,
        `They have not done it. ${name} is in touch with an excuse, and it is not a good one.`,
        2,
      );
    case "came_through":
      return {
        ...people(
          `${name} came through`,
          memory.lent
            ? `They have paid back all ${memory.lent}eb of it, and are in touch to say so.`
            : `They have done it, and are in touch to say so.`,
        ),
        category: "opportunity",
      };
    case "calls":
      return {
        title: `${name} left a message`,
        summary: `“${memory.call}”`,
        severity: 3,
        category: "opportunity",
      };
    case "returns":
      return {
        ...people(
          `${name} has not forgotten`,
          `They are in touch to do you a good turn of about that size. It is never money.`,
        ),
        category: "opportunity",
      };
  }
}

// ---------------------------------------------------------------------------
// Strangers who stop being strangers.
// ---------------------------------------------------------------------------

/** Somebody met by chance who is in the player's life now. Kept on their own row. */
export type Acquaintance = {
  /** Who they are, in a few words: "fixes amps over the laundry". */
  is: string;
  /** What they went by, and where, before they had a key of their own. */
  was: { who: string; at: string };
  day: number;
  look?: PersonLook;
  /** Somebody the player knew before any of this. There was no day they met. */
  before?: true;
};

/** A name somebody could be found by. "The bouncer" is a job. */
export const isAName = (name: string): boolean =>
  looksLikeAPerson(name) &&
  /^\p{Lu}/u.test(name.trim()) &&
  !/^(?:the|an?|some|your|my|his|her|their|that|this) /i.test(name.trim());

/** Whether somebody the player keeps coming back to has become a friend without anybody
 * saying so: this warm, over this many different days. */
export function isRegularFace(people: PeopleMemory, who: Known): boolean {
  const days = [...people.memories, ...people.warmer].filter((m) => isAbout(m, who));
  return (
    warmthOf(people, who) >= data.known.warmth &&
    new Set(days.map((m) => m.day)).size >= data.known.days
  );
}
