/** The jobs the game puts together by itself, as stories (`engine/stories`).
 *
 * One is a plot written by hand, with what is really going on in it, who is in it, where it
 * happens and what else gets in the way all drawn from the number in its own id. Nothing about
 * it is stored but that id, which also carries whoever out of the player's own past is in it,
 * so it reads the same on every load however their life has moved on since. House rule. Pure. */
import data from "@/data/missions/tales.json";
import { rollJobSeed } from "../missions/generator";
import type { PlannedGoal } from "../stories/fightPlan";
import type { Case, Story, StoryPerson, When } from "../stories/storyTypes";
import { stableKey } from "../mission";
import type { RNG } from "../types";
import { complicate } from "./complications";
import { firstMeeting } from "./firstMeeting";
import { dealer, type TaleTier } from "./deal";
import { PLOTS } from "./plots";
import { isReferral, lookingFor, referralLine, type Referral } from "./reputation";
import type { Tale } from "./tale";

export type { TaleTier } from "./deal";
export { PLOTS } from "./plots";

/** Somebody the player knows, who turns up in it: glad to see them, or not. */
export type TaleTie = {
  feels: "warm" | "sour";
  key: string;
  name: string;
  /** Who they are to the player, in a few words. */
  is: string;
  gender?: "male" | "female";
  memory?: string;
};
export type TaleSeed = {
  /** Saved in the optional tail of a new id. An offer made on the old
   * graph always plays out on that graph. */
  edition?: 2;
  since?: number;
  referral?: Referral;
  plot: string;
  seed: number;
  tier: TaleTier;
  tie?: TaleTie;
  /** A faction with a reason to be against them. */
  foe?: string;
  /** The last job anybody heard about, which is why whoever is paying asked for them. */
  after?: string;
};

export const TALE_PREFIX = "tale-";
const SHAPE = /^tale-([a-z]+)-([0-9a-f]{8})-([0-3])(?:-([A-Za-z0-9_.]+))?$/;

/** What an id has to carry past its number, in letters any row can hold. */
export const packed = (value: unknown) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
    .replace(/\+/g, "_")
    .replace(/\//g, ".")
    .replace(/=+$/, "");
export function unpacked(text: string): unknown {
  try {
    const raw = atob(text.replace(/_/g, "+").replace(/\./g, "/"));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}

export function taleId({
  plot,
  seed,
  tier,
  tie,
  foe,
  after,
  edition,
  referral,
  since,
}: TaleSeed): string {
  const past = [
    tie && [tie.feels === "sour" ? 0 : 1, tie.key, tie.name, tie.is, tie.gender],
    foe,
    after,
    ...(edition === 2 ? [[2, referral ?? 0, tie?.memory ?? 0, since ?? 0]] : []),
  ];
  const rest = past.some(Boolean) ? `-${packed(past.map((x) => x ?? 0))}` : "";
  return `${TALE_PREFIX}${plot}-${(seed >>> 0).toString(16).padStart(8, "0")}-${tier}${rest}`;
}

const words = (x: unknown): string | undefined => (typeof x === "string" && x ? x : undefined);
/** The other way about. Null for anything that is not one of these. */
export function readTaleId(id: string): TaleSeed | null {
  const [, plot, seed, tier, rest] = SHAPE.exec(id) ?? [];
  if (!plot || !PLOTS.some((p) => p.id === plot)) return null;
  const past = rest ? unpacked(rest) : [];
  if (!Array.isArray(past)) return null;
  const [who, foe, after, options] = past as unknown[];
  if (
    options !== undefined &&
    (!Array.isArray(options) || options.length !== 4 || options[0] !== 2)
  )
    return null;
  const [edition, referral, memory, since] = (options ?? []) as unknown[];
  if (edition === 2 && (typeof since !== "number" || !Number.isSafeInteger(since) || since < 0))
    return null;
  if (
    edition === 2 &&
    ((referral !== 0 && !isReferral(referral)) ||
      (memory !== 0 && (typeof memory !== "string" || !memory || memory.length > 160)))
  )
    return null;
  const [warm, key, name, is, gender] = Array.isArray(who) ? (who as unknown[]) : [];
  const known = words(key) && words(name);
  if (memory && !known) return null;
  if (isReferral(referral) && !lookingFor(referral, plot)) return null;
  return {
    plot,
    ...(edition === 2 && { edition: 2 as const }),
    ...(typeof since === "number" && since > 0 && { since }),
    ...(isReferral(referral) && { referral }),
    seed: parseInt(seed!, 16) >>> 0,
    tier: Number(tier) as TaleTier,
    ...(known && {
      tie: {
        feels: warm ? ("warm" as const) : ("sour" as const),
        key: words(key)!,
        name: words(name)!,
        ...(typeof memory === "string" && { memory }),
        is: words(is) ?? "somebody the player knows",
        ...((gender === "male" || gender === "female") && { gender }),
      },
    }),
    ...(words(foe) && { foe: words(foe)! }),
    ...(words(after) && { after: words(after)! }),
  };
}
export const isTale = (id: string | null | undefined): boolean => !!id && !!readTaleId(id);

/** Everybody in it by the id the rest of the game will know them by. A plot calls people by the
 * part they play, and the next job has somebody else playing it. */
export function named(story: Story, ids: ReadonlyMap<string, string>): Story {
  const as = (id: string) => ids.get(id) ?? id;
  const flag = (f: string) =>
    f.replace(/^(.+)\.(met|dead|out)$/, (_, who, how) => `${as(who)}.${how}`);
  const when = (w: When): When => ({
    ...w,
    ...(w.all && { all: w.all.map(flag) }),
    ...(w.any && { any: w.any.map(flag) }),
    ...(w.not && { not: w.not.map(flag) }),
    ...(w.some && { some: [w.some[0], w.some[1].map(flag)] as [number, string[]] }),
    ...(w.since && { since: [flag(w.since[0]), w.since[1]] as [string, number] }),
  });
  const conditions = new Set(["when", "needs", "open", "until", "phone"]);
  /** Every condition there is, wherever it stands. */
  const walk = <T>(value: T): T => {
    if (Array.isArray(value)) return value.map(walk) as T;
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        conditions.has(k) && v ? when(v as When) : walk(v),
      ]),
    ) as T;
  };
  const side = (list: Case<{ who: string }>[]) => list.map((c) => ({ ...c, who: as(c.who) }));
  const goal = (g: Case<PlannedGoal>) => ({
    ...g,
    ...(g.who && { who: as(g.who) }),
    ...(g.guard && { guard: as(g.guard) }),
  });
  const s = walk(story);
  return {
    ...s,
    ...(s.brings && { brings: as(s.brings) }),
    people: s.people.map((p) => ({ ...p, id: as(p.id) })),
    ...(s.returns && {
      returns: s.returns.map((r) =>
        r.person ? { ...r, person: { ...r.person, who: as(r.person.who) } } : r,
      ),
    }),
    steps: s.steps.map((x) => (x.with ? { ...x, with: as(x.with) } : x)),
    events: s.events.map((e) =>
      e.threat ? { ...e, threat: { ...e.threat, who: as(e.threat.who) } } : e,
    ),
    fights: s.fights.map((f) => ({
      ...f,
      who: side(f.who),
      ...(f.beside && { beside: side(f.beside) }),
      ...(f.plan && {
        plan: {
          ...f.plan,
          ...(f.plan.goal && { goal: f.plan.goal.map(goal) }),
          ...(f.plan.as && {
            as: Object.fromEntries(Object.entries(f.plan.as).map(([id, role]) => [as(id), role])),
          }),
          ...(f.plan.loyal && { loyal: f.plan.loyal.map(as) }),
        },
      }),
    })),
    endings: s.endings.map((e) => ({
      ...e,
      ...(e.keeps && { keeps: e.keeps.map((k) => ({ ...k, who: as(k.who) })) }),
      ...(e.leaves && {
        leaves: e.leaves.map((l) => (l.who ? { ...l, who: as(l.who) } : l)),
      }),
    })),
  };
}

const QUIT = "quit";
function told(id: string, tale: Tale, pays: number, from: TaleSeed, truth: string): Story {
  const { offer, left, crew: _, mid: __, main: ___, gift: ____, details: _____, ...rest } = tale;
  const { client, org, ...said } = offer;
  const story: Story = {
    ...rest,
    id,
    pays,
    from: { jobs: 0, reputation: 0 },
    quit: QUIT,
    offer: {
      ...said,
      client: client.name,
      clientOrg: org,
      pitch: from.referral
        ? `${from.after ? `Word got around about “${from.after}”. ` : ""}${referralLine(from.referral)} ${said.pitch}`
        : from.after
          ? `They asked for you. They had heard about “${from.after}”. ${said.pitch}`
          : said.pitch,
    },
    endings: [
      ...rest.endings,
      {
        id: QUIT,
        title: "Walked away",
        over: "You dropped it.",
        after: [{ is: left }],
        pay: [{ share: 0, says: "Nobody paid for that." }],
        broker: -1,
      },
    ],
  };
  const known = (p: StoryPerson) =>
    p.id === from.tie?.key
      ? p.id
      : p.name.startsWith("The ")
        ? `${id.slice(0, 40).replace(/[^a-z0-9]+/g, "_")}_${stableKey(p.name)}`
        : `met_${stableKey(p.name)}`;
  const played = from.edition === 2 ? firstMeeting(from.plot, truth, story, tale) : story;
  return named(played, new Map(story.people.map((p) => [p.id, known(p)])));
}

const made = new Map<string, Story>();
/** The whole of one, from its id. Null for an id that is not one of these. */
export function taleStory(id: string): Story | null {
  const kept = made.get(id);
  if (kept) return kept;
  const from = readTaleId(id);
  if (!from) return null;
  const plot = PLOTS.find((p) => p.id === from.plot)!;
  const deal = dealer(from.seed, from.tier, from.foe);
  const truth = deal.pick(plot.truths);
  const story = told(
    id,
    complicate(plot.tell(deal, truth), deal, from.tie),
    deal.pays,
    from,
    truth,
  );
  // A few at a time is all anybody ever has open.
  if (made.size > 200) made.clear();
  made.set(id, story);
  return story;
}

/** What was behind one, so the next of its kind can be about something else. */
export function truthIn(id: string): string | null {
  const from = readTaleId(id);
  if (!from) return null;
  return dealer(from.seed, from.tier, from.foe).pick(PLOTS.find((p) => p.id === from.plot)!.truths);
}

/** What the player's life has in it that a job could be made of. */
export type Past = {
  since?: number;
  referral?: Referral | null;
  tier: TaleTier;
  /** Every job there has been, the oldest first. */
  offered: readonly string[];
  ties: readonly TaleTie[];
  /** Factions that would like a word with them. */
  foes: readonly string[];
  /** Whoever is ringing about it: whose work they have, and who that is always against. */
  from?: { from: string | null; not: string | null };
  after?: string | null;
  /** Names that are somebody else's already. */
  taken: readonly string[];
  /** Places they know the way about in. */
  knows: ReadonlySet<string>;
};
const LOOKS = 24;
/** Whether a faction's own people are in one, by what the job calls them. */
export function hasTheir(id: string, faction: string | null): boolean {
  const theirs = Object.values(data.crews).find((c) => "faction" in c && c.faction === faction);
  const all = theirs && JSON.stringify(taleStory(id)).toLowerCase();
  return !!all && all.includes(theirs.name.toLowerCase());
}
/** The next one: a plot they have not seen for longest, about something it was not about the
 * last time, on ground they know if there is a choice, with nobody in it who shares a name with
 * somebody they have met. */
export function nextTale(
  past: Past,
  rng: RNG,
  inDistrict: (placeKey: string) => string,
  factionIn: (said: string) => string | null = () => null,
): string {
  const seen = past.offered.flatMap((id) => readTaleId(id)?.plot ?? []);
  const last = (plot: string) => seen.lastIndexOf(plot);
  const oldest = Math.min(...PLOTS.map((p) => last(p.id)));
  const due = PLOTS.filter((p) => last(p.id) === oldest);
  // Somebody with a side in things rings about the ones that are against the other side.
  const { from: side, not: rival } = past.from ?? { from: null, not: null };
  const about = due.filter(
    ({ id }) =>
      rival && hasTheir(taleId({ plot: id, seed: 1, tier: past.tier, foe: rival }), rival),
  );
  const plots = about.length ? about : due;
  const preferred = past.referral ? plots.filter((p) => lookingFor(past.referral!, p.id)) : [];
  const pool = preferred.length ? preferred : plots;
  const plot = pool[Math.floor(rng() * pool.length)]!;
  const before = [...past.offered].reverse().find((id) => readTaleId(id)?.plot === plot.id);
  const was = before ? truthIn(before) : null;
  // Their past is in some of them and not in all of them.
  const one = <T>(list: readonly T[], odds: number): T | undefined =>
    list.length && rng() < odds ? list[Math.floor(rng() * list.length)] : undefined;
  const ties = past.ties.flatMap((t) =>
    t.memory ? Array.from({ length: data.past.extraChancesForWork }, () => t) : [],
  );
  const tie = one([...past.ties, ...ties], data.past.tie);
  const foe = rival ?? one(past.foes, data.past.foe);
  const referral = preferred.length ? past.referral : undefined;
  const after = past.after && (referral || rng() < data.past.after) ? past.after : undefined;
  const drawn = Array.from({ length: LOOKS }, () =>
    taleId({
      plot: plot.id,
      edition: 2,
      ...(past.since && { since: past.since }),
      ...(referral && { referral }),
      seed: rollJobSeed(rng),
      tier: past.tier,
      ...(tie && { tie }),
      ...(foe && { foe }),
      ...(after && { after }),
    }),
  );
  const taken = new Set(past.taken.flatMap((name) => name.toLowerCase().split(" ")));
  const score = (id: string) => {
    const story = taleStory(id)!;
    const alike = story.people.filter(
      (p) =>
        p.id !== tie?.key &&
        !p.name.startsWith("The ") &&
        p.name
          .toLowerCase()
          .split(" ")
          .some((w) => taken.has(w)),
    ).length;
    // Nobody hires somebody they would sooner have shot.
    const hired = factionIn(story.offer.clientOrg);
    const spot = story.spots.find((s) => s.id === story.offer.spot)!;
    return (
      (hired && past.foes.includes(hired) ? 0 : 100) +
      (truthIn(id) !== was ? 50 : 0) +
      (side && hasTheir(id, side) ? 0 : 60) -
      alike * 2 +
      (past.knows.has(inDistrict(spot.placeKey)) ? 1 : 0)
    );
  };
  return drawn.reduce((best, id) => (score(id) > score(best) ? id : best));
}
