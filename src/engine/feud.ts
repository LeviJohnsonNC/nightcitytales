/**
 * Whoever wants the player dead, doing something about it.
 *
 * They come up to three times, some days apart: people they sent, people sent for whoever is
 * closest to the player, and then themselves. Every time is said days ahead, and what they send
 * is picked by how the player really fought. When it has all been tried they ask to see the
 * player (`theirs/foeNight.ts`), and if that is refused they come once more.
 *
 * None of it is stored as a state. Where it stands is folded here from what has happened, so
 * asking twice, or in two tabs, gives the same answer. House rule (`people-enemy.json`). Pure.
 */
import data from "@/data/rules/people-enemy.json";
import { FIGHTERS_MOST, type FighterKind, type LifeFighter } from "./lifeFight";
import { readPersonLook } from "./personLook";
import type { FoeRole } from "./skirmish/rules";
import type { PlanNow } from "./stories/fightPlan";
import { calledBy } from "./yourPeople";

export const FEUD_KINDS = ["people", "friend", "self"] as const;
export type FeudKind = (typeof FEUD_KINDS)[number];
export const FEUD_HABITS = ["words", "blast", "company", "close", "far"] as const;
export type FeudHabit = (typeof FEUD_HABITS)[number];
export const FEUD_MARKS = ["arm", "leg", "face"] as const;
export type FeudMark = (typeof FEUD_MARKS)[number];
export const FEUD_ENDS = ["won", "lost", "left", "quiet", "missed"] as const;
export type FeudEnd = (typeof FEUD_ENDS)[number];
/** What became of the enemy in it. `down` is on the floor and let live. */
export const FEUD_FOES = ["absent", "away", "down", "dead"] as const;
export type FeudFoe = (typeof FEUD_FOES)[number];

/** One of the times they come: said on `day`, and on for `on`. */
export type FeudComing = {
  n: number;
  who: string;
  kind: FeudKind;
  day: number;
  on: number;
  /** Because the player would not see them. There is nothing after it. */
  last?: true;
  /** Who they are after, when it is not the player, and where that person will be. */
  friend?: { key: string; name: string; at: string };
  /** What they have worked out about how the player fights, and are ready for. */
  habit?: FeudHabit;
};
/** One of them being over, or a fight with them that was somebody else's idea. */
export type FeudMeeting = {
  day: number;
  /** Which of the times they came it was, when it was one. */
  n: number | null;
  kind: FeudKind | "met";
  how: FeudEnd;
  foe: FeudFoe;
  left?: FeudMark;
  friend?: string;
};
/** How it has all come out, once it has. */
export type FeudOver = "dead" | "side" | "peace" | "beaten" | "gone";
/** The ways that seeing them can come out, which are the names of its endings too. */
export const FEUD_SETTLED = ["side", "peace", "beaten"] as const;
export type FeudSettled = (typeof FEUD_SETTLED)[number];

const D = data;
export const FEUD_FEELS: Record<FeudSettled, number> = D.feels;
export type FeudDanger = 1 | 2 | 3;
const by = <T>(table: Record<"1" | "2" | "3", T>, danger: FeudDanger): T => table[`${danger}`];
const order = (danger: FeudDanger) => by(D.comings, danger) as FeudKind[];
/** Somebody from before the player was asked how bad it is holds a grudge of the middling sort. */
export const feudDanger = (raw: unknown): FeudDanger => (raw === 1 || raw === 3 ? raw : 2);

export type FeudFacts = {
  danger: FeudDanger;
  comings: readonly FeudComing[];
  meetings: readonly FeudMeeting[];
  dead: boolean;
  /** They feel well enough about the player for it to count as peace. */
  peace: boolean;
  /** Their own trouble was seen through, and they would sooner talk. */
  talk: boolean;
  /** Being asked to see them: still open, said no to, or how it came out. */
  night: "asked" | "refused" | FeudSettled | null;
};
export type FeudNow =
  | { at: "over"; how: FeudOver }
  /** Somebody is on the way. */
  | { at: "coming"; coming: FeudComing }
  /** Nobody is, and this is what there will be next and the first day of it. */
  | { at: "waiting"; next: { n: number; kind: FeudKind; last?: true }; from: number }
  /** They want to see the player, from that day on. */
  | { at: "night"; from: number };

export function feudNow(facts: FeudFacts): FeudNow {
  const { danger, comings, meetings, night } = facts;
  const over = (how: FeudOver): FeudNow => ({ at: "over", how });
  if (facts.dead) return over("dead");
  if (night && night !== "asked" && night !== "refused") return over(night);
  if (facts.peace) return over("peace");
  const met = (n: number) => meetings.some((m) => m.n === n);
  const open = comings.find((c) => !met(c.n));
  const wasLast = comings.find((c) => c.last);
  if (wasLast) return open ? { at: "coming", coming: open } : over("gone");
  // Beaten in person, they have nobody left to send. So has somebody who would sooner talk.
  const beaten = meetings.some((m) => m.foe === "down");
  const done = beaten || facts.talk || comings.length >= order(danger).length;
  if (open && !beaten && !facts.talk) return { at: "coming", coming: open };
  const lately = Math.max(0, ...meetings.map((m) => m.day));
  if (!done) {
    const n = comings.length + 1;
    const from = n === 1 ? by(D.days.first, danger) : lately + by(D.days.gap, danger);
    return { at: "waiting", next: { n, kind: order(danger)[n - 1]! }, from };
  }
  if (night === "refused")
    return {
      at: "waiting",
      next: { n: comings.length + 1, kind: "self", last: true },
      from: lately,
    };
  return { at: "night", from: lately + D.days.night };
}
export const FEUD_NOTICE: number = D.days.notice;

/** A fight there has been, for what it says about how the player goes about one. */
export type FeudFought = {
  /** Nobody threw a punch: the player got out of it some other way. */
  quiet: boolean;
  company: boolean;
  /** What the player used, once for each time they did. */
  used: { weapon: string | null; melee: boolean }[];
};
/** What the player does often enough to get ready for, the newest fights only. */
export function habitOf(fights: readonly FeudFought[]): FeudHabit | null {
  const H = D.habits;
  const last = fights.slice(-H.fights);
  const share = (n: number, of: number) => (of ? n / of : 0);
  const fought = last.filter((f) => !f.quiet);
  const used = fought.flatMap((f) => f.used);
  const said = (list: readonly string[], weapon: string | null) =>
    !!weapon && list.some((w) => weapon.toLowerCase().includes(w));
  const blast = used.filter((u) => said(H.blast.guns, u.weapon));
  const close = used.filter((u) => u.melee || said(H.close.guns, u.weapon));
  const shares: Record<FeudHabit, number> = {
    words: share(last.length - fought.length, last.length),
    blast: share(blast.length, used.length),
    company: share(fought.filter((f) => f.company).length, fought.length),
    close: share(close.length, used.length),
    far: share(used.length - blast.length - close.length, used.length),
  };
  return FEUD_HABITS.find((h) => shares[h] > 0 && shares[h] >= H[h].least) ?? null;
}
export const habitSays = (habit: FeudHabit) => {
  const { knows, gm, brings, beats } = D.habits[habit];
  return { knows, gm, brings, beats };
};

type Sent = { name: string; kind: string; look: unknown; as?: string };
type Foe = { as: string; kind: string; look: unknown; sent: string; crew: Sent[] };
const PEOPLE = Object.fromEntries(
  Object.entries(D.people).filter(([k]) => k !== "note"),
) as unknown as Record<string, Foe>;
export const FEUD_NAMES = Object.keys(PEOPLE);
/** Who somebody sends, in a line for the Game Master. Null for an enemy nobody has written. */
export const whoTheySend = (name: string): string | null => PEOPLE[name]?.sent ?? null;

/** What they themselves fight with, and what they look like doing it. */
export const foeArms = (name: string) => {
  const { as, kind, look } = PEOPLE[name]!;
  return { as, kind: kind as FighterKind, look: readPersonLook(look) ?? {} };
};

/** Everybody who comes, and what each of them fights as where that is not what they carry. The
 * same ones send whoever is left: somebody who died the last time is not there this time. */
export function feudFighters(
  foe: { key: string; name: string },
  coming: Pick<FeudComing, "n" | "kind" | "habit" | "last">,
  danger: FeudDanger,
  dead: readonly string[] = [],
): { against: LifeFighter[]; as: Record<string, FoeRole> } | null {
  const who = PEOPLE[foe.name];
  if (!who) return null;
  const as: Record<string, FoeRole> = {};
  const one = (id: string, p: Sent): LifeFighter => {
    if (p.as) as[id] = p.as as FoeRole;
    const look = readPersonLook(p.look);
    return { id, name: p.name, kind: p.kind as FighterKind, ...(look && { look }) };
  };
  const self = coming.kind === "self";
  const wanted = by(D.sends, danger)[coming.kind];
  const answer = coming.habit ? (D.habits[coming.habit].who as Sent) : null;
  const left = who.crew.filter((p) => !dead.includes(p.name));
  // Different ones each time while there are any, and then the ones who got away.
  const from = ((coming.n - 1) * 2) % Math.max(1, left.length);
  // Whoever is the answer to it comes as well as everybody else, up to as many as there is room
  // for. Somebody worth two of them comes instead of one.
  const plain = coming.habit && "instead" in D.habits[coming.habit] ? wanted - 1 : wanted;
  const room = FIGHTERS_MOST - (self ? 1 : 0) - (answer ? 1 : 0);
  const crew = [...left.slice(from), ...left.slice(0, from)].slice(0, Math.min(plain, room));
  const sent = [...crew, ...(answer ? [answer] : [])].map((p, i) =>
    one(`sent${coming.n}_${i + 1}`, p),
  );
  // With nobody left to send, they come themselves.
  const boss = self || !sent.length ? [one(foe.key, { ...who, name: foe.name })] : [];
  return { against: [...boss, ...sent], as };
}
/** With them there in person the fight is about not letting them walk away from it. `after` is
 * whoever it is really about, when that is a friend. */
export function feudPlan(
  foe: { key: string; name: string },
  as: Record<string, FoeRole>,
  after?: string,
): PlanNow | null {
  if (!(foe.key in as))
    return after || Object.keys(as).length ? { as, ...(after && { after }) } : null;
  const say = (text: string) => text.replaceAll("{name}", calledBy(foe.name));
  const { says, met, missed } = D.goal;
  return {
    goal: {
      kind: "catch",
      who: foe.key,
      until: D.goal.until,
      says: say(says),
      met: say(met),
      missed: say(missed),
    },
    as,
  };
}

/** Them walking in, for the Game Master. */
export function walksIn(name: string, coming: FeudComing, mark: FeudMark | null): string {
  const { habit, kind, friend } = coming;
  const fill = (text: string) =>
    text
      .replaceAll("{who}", upper("{who}", "{who}", whoTheySend(name) ?? ""))
      .replaceAll("{name}", name)
      .replaceAll("{friend}", friend?.name ?? "");
  return [
    fill(D.scene[kind]),
    habit &&
      fill(D.scene.habit)
        .replace("{gm}", D.habits[habit].gm)
        .replace("{brings}", D.habits[habit].brings),
    kind === "self" && mark && fill(D.scene.scar).replace("{gm}", D.marks[mark].gm),
  ]
    .filter(Boolean)
    .join(" ");
}

type Words = { name: string; coming: FeudComing; at?: string };
const filled = (text: string, { name, coming, at }: Words) =>
  text
    .replaceAll("{name}", upper(text, "{name}", calledBy(name)))
    .replaceAll("{friend}", calledBy(coming.friend?.name ?? ""))
    .replaceAll("{at}", at ?? "")
    .replaceAll("{on}", String(coming.on));
/** "the Deacon" is "The Deacon" at the front of a line. */
function upper(text: string, slot: string, called: string) {
  return text.startsWith(slot) ? called.replace(/^./, (c) => c.toUpperCase()) : called;
}
/** What the player is told about it, and what they have been told all along on the day. `at` is
 * the place in words. */
export function comingSays(words: Words, day: number) {
  const { coming, name } = words;
  const which = coming.last
    ? D.says.last
    : coming.kind === "people" && coming.n > 1
      ? D.says.again
      : D.says[coming.kind];
  const habit = coming.habit ? D.habits[coming.habit] : null;
  return {
    title: filled(which.title, words),
    says: filled(day >= coming.on ? D.says.now[coming.kind] : which.says, words),
    ...(habit && {
      knows: `${habit.knows}, and ${calledBy(name)} has noticed. ${habit.brings}`,
      beats: habit.beats,
    }),
  };
}
/** One of the times it came to something, for the page. */
export const metSays = (name: string, m: FeudMeeting): string => {
  const table = D.came[m.kind] as Partial<Record<FeudEnd, string>>;
  const text = table[m.how] ?? D.came.met.quiet;
  return filled(text, {
    name,
    coming: { friend: { key: "", name: m.friend ?? "", at: "" }, on: m.day } as FeudComing,
  });
};
const say = (text: string, name: string) =>
  text.replaceAll("{name}", upper(text, "{name}", calledBy(name)));
/** Where it stands, in a line for the page. */
export function feudSays(now: FeudNow, name: string, danger: FeudDanger): string {
  if (now.at === "over") return say(D.page[now.how], name);
  if (now.at === "night") return say(D.page.night, name);
  return by(D.page.waiting, danger);
}
export const markSays = (mark: FeudMark, name: string) => ({
  page: say(D.marks[mark].page, name),
  gm: D.marks[mark].gm,
});
/** What a fight did to them that shows: the same one, however often it is asked. */
export const markFrom = (hash: number): FeudMark => FEUD_MARKS[hash % FEUD_MARKS.length]!;
export const fateSays = (name: string) =>
  Object.fromEntries(Object.entries(D.fate).map(([k, v]) => [k, say(v, name)])) as Record<
    keyof typeof D.fate,
    string
  >;
/** What the Game Master is told about somebody who was got at, or left there. */
export const hurtSays = (how: keyof typeof D.missed | "left", friend: string, days = 0, bed = "") =>
  (how === "left" ? D.left : D.missed[how])
    .replaceAll("{friend}", calledBy(friend))
    .replaceAll("{days}", String(days))
    .replaceAll("{bed}", bed);

const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const oneOf = <T extends string>(ids: readonly T[], v: unknown): T | null =>
  ids.find((id) => id === v) ?? null;
type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Bag) : {};

export function readFeudComing(raw: unknown): FeudComing | null {
  const d = bag(raw);
  const [n, day, on, who, kind] = [
    ...[num(d["n"]), num(d["day"]), num(d["on"])],
    ...[str(d["who"]), oneOf(FEUD_KINDS, d["kind"])],
  ] as [number | null, number | null, number | null, string | null, FeudKind | null];
  if (n === null || day === null || on === null || !who || !kind) return null;
  const f = bag(d["friend"]);
  const [key, name, at] = [str(f["key"]), str(f["name"]), str(f["at"])];
  const habit = oneOf(FEUD_HABITS, d["habit"]);
  if (kind === "friend" && !(key && name && at)) return null;
  return {
    ...{ n, who, kind, day, on },
    ...(d["last"] === true && { last: true as const }),
    ...(key && name && at && { friend: { key, name, at } }),
    ...(habit && { habit }),
  };
}
export function readFeudMeeting(raw: unknown, day?: number): FeudMeeting | null {
  const d = bag(raw);
  const [how, foe] = [oneOf(FEUD_ENDS, d["how"]), oneOf(FEUD_FOES, d["foe"])];
  const on = day ?? num(d["day"]);
  if (!how || !foe || on === null) return null;
  const [left, friend] = [oneOf(FEUD_MARKS, d["left"]), str(d["friend"])];
  return {
    day: on,
    n: num(d["n"]),
    kind: oneOf(FEUD_KINDS, d["kind"]) ?? "met",
    ...{ how, foe },
    ...(left && { left }),
    ...(friend && { friend }),
  };
}
