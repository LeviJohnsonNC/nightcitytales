/**
 * Who has come to trust the player, read off the campaign (`engine/closer.ts`).
 *
 * What two people have been through is on rows that are there for reasons of their own: a
 * promise kept, an evening at home, somebody's own trouble. It is measured each time a
 * campaign is opened, and what is new is written down once, so it stays true when those rows
 * are long gone. The Game Master never hands any of it out.
 */
import {
  CAME_ROUND,
  calledBy,
  everyMatter,
  cameTo,
  furthest,
  furthestWith,
  isAbout,
  isPlayersWord,
  momentSays,
  readTheirId,
  stepFor,
  stepSays,
  wentCold,
  whoseNight,
  type CastRole,
  type CloserStep,
  type Moment,
} from "@/engine";
import {
  LEDGER_EVENTS,
  grewCloserEventData,
  readFinishedWith,
  readFriendCame,
  readGrewCloser,
  readJobSettledMeta,
  readLifeFightMarks,
  readStoryEnd,
  type GrewCloser,
} from "@/engine/ledger";
import {
  fileStartingEvent,
  listCampaignEventsOfTypes,
  type CampaignEvent,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { arcPersonFor, arcSituationKey } from "./arcs";
import { castMemberFrom, knownFactsOf } from "./castSeeding";
import { HOME_VISIT } from "./homeGuests";
import { acquaintanceOf, keyOf, knownAs, peopleIn } from "./people";

/** Rows of these are all that is read back about it, besides what it is measured from. */
export const CLOSER_EVENTS = [
  LEDGER_EVENTS.grewCloser,
  LEDGER_EVENTS.friendCame,
  LEDGER_EVENTS.wordTravelled,
  HOME_VISIT,
  LEDGER_EVENTS.enemyComing,
  LEDGER_EVENTS.enemyCame,
  LEDGER_EVENTS.enemyFate,
] as const;

export type Closeness = {
  key: string;
  name: string;
  /** Which of the six they are, or null for somebody the player ran into. */
  role: CastRole | null;
  step: CloserStep;
  /** The day they came to it. Null while they only know each other. */
  since: number | null;
  /** What the two of them have been through, oldest first. */
  had: { moment: Moment; day: number }[];
  /** As far as the two of them can get. */
  most: CloserStep;
  /** Somebody they ran into, and not one of the six. */
  met: boolean;
  /** They have shown how far they have come in a scene. */
  shown: boolean;
  /** Things are bad enough between them that none of it is any use just now. */
  cold: boolean;
  /** Something is going on with them that the player has not dealt with. */
  inTrouble: boolean;
  /** The last day they did something for the player because they were asked to. */
  lastCame: number | null;
  /** Everything they have put off for the player, which they do once for each. */
  putOff: string[];
};

type Measured = {
  campaignId: string;
  day: number;
  npcs: readonly CampaignNpc[];
  /** Rows of `people_remember`, and of settled fights. */
  memories: readonly CampaignEvent[];
  settledJobs: readonly CampaignEvent[];
  /** Whatever is going on now, by the key it is filed under. */
  live: readonly string[];
};

/** Whose nights the player was there for (`engine/theirs`), and what each of them was good at.
 * Read off the receipts, so it is true whatever has become of them since. */
export const nightsThere = (settledJobs: readonly Pick<CampaignEvent, "data">[]) =>
  settledJobs.flatMap((r) => {
    const { missionId, day } = readJobSettledMeta(r.data);
    const theirs = readTheirId(missionId);
    return theirs && readStoryEnd(r.data)?.there ? [{ ...theirs, day }] : [];
  });

/** What the player has for good from whoever they were there for, whatever has become of them
 * since (`people-closer.json`'s `stays`): something a friend showed them how to do, and
 * something that a ripperdoc put in, a building that comes and gets them, and somebody who knows
 * who they were before any of it. */
export function leftBy(settledJobs: readonly Pick<CampaignEvent, "data">[]) {
  const first = (role: CastRole) =>
    nightsThere(settledJobs).find((n) => whoseNight(n.friend.name) === role)?.friend;
  const from = (who: { name: string } | undefined) => (who ? { from: calledBy(who.name) } : null);
  const friend = first("friend");
  return {
    learned: friend ? { as: friend.good, from: calledBy(friend.name) } : null,
    kick: from(first("ripperdoc")),
    fetched: from(first("landlord")),
    steady: from(first("old_flame")),
  };
}

/** Every different thing the two of them have been through, off the campaign as it stands. */
export function momentsWith(
  npc: CampaignNpc,
  { campaignId, memories, settledJobs }: Measured,
  rows: readonly CampaignEvent[],
): Moment[] {
  const who = knownAs(npc);
  const arc = arcPersonFor(npc, campaignId)?.state;
  const kept = everyMatter(peopleIn(memories)).some(
    (m) => isPlayersWord(m.kind) && m.how === "kept" && isAbout(m, who),
  );
  const evening = rows.some((r) => {
    const visit = (r.data ?? {}) as { npcKey?: unknown; what?: unknown };
    return r.type === HOME_VISIT && visit.npcKey === who.key && visit.what !== "came";
  });
  const fight = memories.some((r) => readLifeFightMarks(r.data)?.beside?.includes(who.key));
  const job = settledJobs.some((r) => readFinishedWith(r.data).includes(who.key));
  return [
    ...(arc && (arc.involved || arc.branch === "involved" || arc.learned.length)
      ? ["trouble" as const]
      : []),
    ...(kept ? ["word" as const] : []),
    ...(knownFactsOf(npc).length ? ["secret" as const] : []),
    ...(evening ? ["evening" as const] : []),
    ...(fight ? ["fight" as const] : []),
    ...(job ? ["job" as const] : []),
    ...(nightsThere(settledJobs).some((n) => n.friend.key === who.key) ? ["night" as const] : []),
  ];
}

const aboutOf = (rows: readonly CampaignEvent[], key: string): GrewCloser[] =>
  rows.flatMap((r) => {
    const grew = r.type === LEDGER_EVENTS.grewCloser ? readGrewCloser(r.data) : null;
    return grew?.who === key ? [grew] : [];
  });

type Settled = readonly Pick<CampaignEvent, "data">[];
/** How far the player can get with somebody. Whoever wanted them dead is on nobody's list until
 * the night that they come round. */
const mostWith = (npc: CampaignNpc, settledJobs: Settled): CloserStep | null =>
  cameRound(npc, settledJobs)
    ? CAME_ROUND
    : furthestWith(castMemberFrom(npc)?.role ?? (acquaintanceOf(npc) ? "met" : null));
const cameRound = (npc: CampaignNpc, settledJobs: Settled) =>
  castMemberFrom(npc)?.role === "enemy" &&
  nightsThere(settledJobs).some((n) => n.friend.key === keyOf(npc));

/** Everybody who could come to trust the player, still alive, each of them once. */
function friendsIn(npcs: readonly CampaignNpc[], settledJobs: Settled): CampaignNpc[] {
  const seen = new Set<string>();
  return npcs.filter((n) => {
    const key = keyOf(n);
    if (n.status === "dead" || seen.has(key) || !mostWith(n, settledJobs)) return false;
    seen.add(key);
    return true;
  });
}

const stepOn = (about: readonly GrewCloser[]) =>
  about.reduce<CloserStep>((s, g) => ("step" in g ? furthest(s, g.step) : s), "know");

/** Where one person stands, off the rows alone, for a fight that has no more than those. */
export async function besideIn(campaignId: string) {
  const rows = await listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.grewCloser]);
  return (key: string) => {
    const about = aboutOf(rows, key);
    return {
      step: stepOn(about),
      had: about.flatMap((g) => ("moment" in g ? [g.moment] : [])),
    };
  };
}

function read(
  npc: CampaignNpc,
  on: Pick<Measured, "live" | "settledJobs">,
  rows: readonly CampaignEvent[],
): Closeness {
  const key = keyOf(npc);
  const about = aboutOf(rows, key);
  const step = stepOn(about);
  const had = about.flatMap((g) => ("moment" in g ? [{ moment: g.moment, day: g.day }] : []));
  return {
    key,
    name: npc.name,
    role: castMemberFrom(npc)?.role ?? null,
    step,
    since: about.reduce<number | null>(
      (day, g) => ("step" in g && g.step === step ? (day ?? g.day) : day),
      null,
    ),
    most: mostWith(npc, on.settledJobs)!,
    met: !castMemberFrom(npc),
    had: had.filter((h, i) => had.findIndex((o) => o.moment === h.moment) === i),
    shown: about.some((g) => "shown" in g && cameTo(g.shown, step)),
    cold: wentCold(npc.disposition),
    inTrouble: on.live.includes(arcSituationKey(key)),
    lastCame: rows.reduce<number | null>((last, r) => {
      const came = r.type === LEDGER_EVENTS.friendCame ? readFriendCame(r.data) : null;
      return came?.who === key ? Math.max(last ?? came.day, came.day) : last;
    }, null),
    putOff: rows.flatMap((r) => {
      const came = r.type === LEDGER_EVENTS.friendCame ? readFriendCame(r.data) : null;
      return came?.who === key && came.about ? [came.about] : [];
    }),
  };
}

/** Write one of these down. Asked for twice, or by two tabs at once, it is one row. */
export async function noteCloser(
  campaignId: string,
  grew: GrewCloser,
  fullName: string,
): Promise<void> {
  const name = calledBy(fullName);
  const [what, summary] =
    "moment" in grew
      ? [grew.moment, momentSays(grew.moment, name)]
      : "step" in grew
        ? [`step:${grew.step}`, `${stepSays(grew.step, name)}.`]
        : [`shown:${grew.shown}`, `${stepSays(grew.shown, name)}.`];
  await fileStartingEvent(campaignId, `closer:${grew.who}:${what}`, {
    type: LEDGER_EVENTS.grewCloser,
    summary,
    data: grewCloserEventData(grew) as unknown as Json,
  });
}

/** Where everybody stands who could come to trust the player, with whatever is new written
 * down the first time it is true. Somebody who has gone cold takes no step that day: it would
 * be read out over an argument. */
export async function closerNow(
  on: Measured,
  rows: readonly CampaignEvent[],
): Promise<{ now: Closeness[]; rows: readonly CampaignEvent[] }> {
  let wrote = false;
  for (const npc of friendsIn(on.npcs, on.settledJobs)) {
    const was = read(npc, on, rows);
    const had = was.had.map((h) => h.moment);
    const fresh = momentsWith(npc, on, rows).filter((m) => !had.includes(m));
    for (const moment of fresh)
      await noteCloser(on.campaignId, { who: was.key, day: on.day, moment }, npc.name);
    const step = cameRound(npc, on.settledJobs)
      ? CAME_ROUND
      : stepFor([...had, ...fresh], was.most);
    const up = !was.cold && furthest(was.step, step) !== was.step;
    if (up) await noteCloser(on.campaignId, { who: was.key, day: on.day, step }, npc.name);
    wrote ||= fresh.length > 0 || up;
  }
  const all = wrote ? await listCampaignEventsOfTypes(on.campaignId, [...CLOSER_EVENTS]) : rows;
  return { now: friendsIn(on.npcs, on.settledJobs).map((npc) => read(npc, on, all)), rows: all };
}
