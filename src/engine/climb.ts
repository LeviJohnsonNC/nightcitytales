/** Getting better at the way you do things.
 *
 * What a job was worth, which Rank all of it comes to, how somebody has been going about
 * things and which two cards that deals them. All of it is worked out from the campaign's own
 * rows and nothing but the card that was taken is ever written down. The figures and the cards
 * are climb.json, a house rule from end to end. Pure. */
import data from "@/data/rules/climb.json";
import {
  LEDGER_EVENTS,
  payloadOf,
  readAttackEventData,
  readBattlefieldRecap,
  readCardTaken,
  readGmStakes,
  readIpAwardedEventData,
  readJobMoved,
  readLifeFightMarks,
  readLifeFightSettled,
  readPeopleRemember,
  readRoleRankRaisedEventData,
  readSkillCheckEventData,
  readStandoffRolled,
  readStoryEnd,
  readStoryMoved,
} from "./ledger";
import { lifeFightResult } from "./lifeFight";
import { lifeFightId } from "./lifeFightScene";
import { isPlayersWord } from "./memories";
import { readSettlement } from "./settlement";
import { presetSkillId, presetsFor } from "./skillPresets";
import { storyOf } from "./stories";

/** A row of the ledger, as much of one as this needs. */
export type ClimbRow = { id?: string; seq: number; type: string; data?: unknown };

export type Counted = keyof typeof data.points.kinds;
export const COUNTED = Object.keys(data.points.kinds) as Counted[];
export type Way = keyof typeof data.ways;
export const PLAY_WAYS = Object.keys(data.ways) as Way[];
export type CardId = keyof typeof data.cards;
export const CARD_IDS = Object.keys(data.cards) as CardId[];
export const isCard = (id: unknown): id is CardId => (CARD_IDS as unknown[]).includes(id);
/** What each of them comes to, for the one rule it bends. */
export const CARD_DOES = data.cards;
export type GrowthCard = { id: CardId; name: string; by: string; does: string };
export const cardOf = (id: CardId): GrowthCard => {
  const { name, by, does } = data.cards[id];
  return { id, name, by, does };
};
const isWay = (by: string): by is Way => (PLAY_WAYS as string[]).includes(by);
export const waySays = (way: Way): string => data.ways[way].says;

export const TOP_RANK: number = data.top;
const MARKS: Record<string, number> = data.ranks;
const FIRST_RANK = Math.min(...Object.keys(MARKS).map(Number));
/** The points a Rank comes at. The one everybody starts at comes at none. */
export const markOf = (rank: number): number =>
  rank < FIRST_RANK ? 0 : (MARKS[String(Math.min(10, rank))] ?? 0);

// ---------------------------------------------------------------------------
// What it was worth
// ---------------------------------------------------------------------------

export type Count = { finished: boolean; kinds: Counted[] };
/** In tens, and never more than `most`. Walking out is worth the same however it went. */
export const pointsFor = ({ finished, kinds }: Count): number =>
  finished
    ? Math.min(data.points.most, data.points.finish + data.points.each * new Set(kinds).size)
    : data.points.quit;
/** What counted, a line each, with what each brought. The last ones of a very full night bring
 * nothing more, and are said all the same. */
export function countLines({ finished, kinds }: Count): { says: string; ip: number }[] {
  const P = data.points;
  if (!finished) return [{ says: P.left, ip: P.quit }];
  let left = P.most - P.finish;
  return [
    { says: P.finished, ip: P.finish },
    ...COUNTED.filter((k) => kinds.includes(k)).map((k) => {
      const ip = Math.min(left, P.each);
      left -= ip;
      return { says: P.kinds[k], ip };
    }),
  ];
}

/** The rows `whatCounted` and `waysOf` read, and nothing else. */
export const CLIMB_ROWS: readonly string[] = [
  "mission_started",
  "encounter_ended",
  "check_prompt",
  "truth_found",
  LEDGER_EVENTS.attack,
  LEDGER_EVENTS.deathSave,
  LEDGER_EVENTS.encounterStarted,
  LEDGER_EVENTS.jobMoved,
  LEDGER_EVENTS.jobSettled,
  LEDGER_EVENTS.lifeFightSettled,
  LEDGER_EVENTS.peopleRemember,
  LEDGER_EVENTS.skillCheck,
  LEDGER_EVENTS.storyMoved,
];

/** Whether there is a job nobody has been given points for yet: one that is over, or one the
 * character died on. A day of ordinary life is worth nothing by itself. */
export function isDue(rows: readonly ClimbRow[], died: boolean): boolean {
  const last = (type: string) => rows.filter((r) => r.type === type).at(-1)?.seq ?? -1;
  const awarded = last(LEDGER_EVENTS.ipAwarded);
  const settled = last(LEDGER_EVENTS.jobSettled);
  return settled > awarded || (died && last("mission_started") > Math.max(awarded, settled));
}

const missionOf = (row: ClimbRow | undefined): string | null => {
  const id = payloadOf(row ?? {})["missionId"];
  return typeof id === "string" ? id : null;
};
/** Seen to an end, whichever end that was. Dropping it is not one, and nor is being too late. */
function sawItThrough(job: readonly ClimbRow[]): boolean {
  const settled = job.find((r) => r.type === LEDGER_EVENTS.jobSettled);
  if (!settled) return false;
  const story = storyOf(missionOf(settled));
  if (story) {
    const end = readStoryEnd(settled.data)?.id;
    return end !== story.quit && end !== story.days.ends;
  }
  const moves = job.flatMap((r) =>
    r.type === LEDGER_EVENTS.jobMoved ? (readJobMoved(r.data) ?? []) : [],
  );
  const ended = moves.filter((m) => m.ended).at(-1)?.ended;
  return moves.length ? !!ended && ended !== "quit" : true;
}

/** The fights there were, and how the player stood in them. */
const foughtIn = (rows: readonly ClimbRow[]) =>
  rows.flatMap((r) => {
    if (r.type !== "encounter_ended") return [];
    const d = payloadOf(r);
    const recap =
      !d["calledOff"] && lifeFightId(d["origin"]) && readBattlefieldRecap(d["sceneResult"]);
    if (!recap) return [];
    return [lifeFightResult(String(d["status"]), recap)];
  });
type Tried = { fight: string; move: string; won: boolean };
const triesIn = (rows: readonly ClimbRow[]): Tried[] =>
  rows.flatMap((r) => {
    const rolled = r.type === LEDGER_EVENTS.skillCheck && readStandoffRolled(r.data);
    const won = payloadOf(r)["success"] === true;
    return rolled ? [{ fight: rolled.fight, move: rolled.move, won }] : [];
  });
/** The ones that ended with nobody hitting anybody, by the roll that did it. */
const talkedDown = (rows: readonly ClimbRow[], tries: readonly Tried[]): number =>
  rows.filter((r) => {
    if (r.type !== LEDGER_EVENTS.lifeFightSettled) return false;
    const marks = readLifeFightMarks(r.data);
    const id = readLifeFightSettled(r.data)?.encounterId;
    if (!marks?.quiet || marks.undone || !id) return false;
    const last = tries.filter((t) => id.endsWith(t.fight)).at(-1);
    return !!last?.won && last.move !== "run" && last.move !== "strike";
  }).length;

/** How many things somebody found out for themselves on a job, off the job's own rows. */
export function foundOut(job: readonly ClimbRow[], missionId: string | null): number {
  const story = storyOf(missionId);
  // The first row of a job is what they set out knowing, which somebody else found out.
  const [, ...moves] = job.filter((r) => r.type === LEDGER_EVENTS.jobMoved);
  const did = new Set(
    job.flatMap((r) =>
      r.type === LEDGER_EVENTS.storyMoved ? (readStoryMoved(r.data)?.did ?? []) : [],
    ),
  );
  return (
    new Set(moves.flatMap((r) => readJobMoved(r.data)?.learned ?? [])).size +
    (story?.steps.filter((s) => did.has(s.id) && s.roll && s.note).length ?? 0)
  );
}

/** Everything that happened since the last points were given, one of each kind at most. */
export function whatCounted(input: {
  rows: readonly ClimbRow[];
  /** Every row there is of what people hold on to, for what a kept word was about. */
  memories: readonly ClimbRow[];
  playerName: string;
}): Count {
  const { rows, playerName } = input;
  const started = rows.map((r) => r.type).lastIndexOf("mission_started");
  const job = rows.slice(started + 1);
  const finished = sawItThrough(job);
  const fights = foughtIn(rows);
  const tries = triesIn(rows);
  const beside = fights.filter((f) => f.beside.length);
  const hurt = beside.some(
    (f) =>
      f.ending === "lost" ||
      [...f.dead, ...f.down].some((p) => f.beside.some((b) => b.id === p.id)),
  );
  const word = new Set(
    input.memories.flatMap(
      (r) =>
        readPeopleRemember(r.data)
          ?.memories.filter((m) => isPlayersWord(m.kind))
          .map((m) => m.id) ?? [],
    ),
  );
  const kept = rows
    .filter((r) => r.type === LEDGER_EVENTS.peopleRemember)
    .flatMap((r) => readPeopleRemember(r.data)?.changes ?? [])
    .some((c) => c.how === "kept" && word.has(c.id));
  const settled = job.find((r) => r.type === LEDGER_EVENTS.jobSettled);
  const story = storyOf(missionOf(settled));
  const found = rows.some((r) => r.type === "truth_found") || foundOut(job, missionOf(settled)) > 0;
  // Something nobody had written down, tried on a story and rolled.
  const own = new Set<string | undefined>(
    rows.flatMap((r) =>
      r.type === "check_prompt" && readGmStakes(r.data)?.step === "any" ? [r.id] : [],
    ),
  );
  const idea =
    tries.some((t) => t.move === "idea" && t.won) ||
    rows.some(
      (r) =>
        r.type === LEDGER_EVENTS.skillCheck &&
        payloadOf(r)["success"] === true &&
        own.has(String(payloadOf(r)["prompt_event_id"])),
    );
  const clean = readSettlement({ events: [...job], playerName }).some(
    (f) => f.observation === "clean",
  );
  const is: Record<Counted, boolean> = {
    won: fights.some((f) => f.ending === "won"),
    talked:
      talkedDown(
        rows,
        tries.filter((t) => t.move !== "idea"),
      ) > 0,
    clean: finished && clean,
    word: kept,
    home: !hurt && (beside.length > 0 || !!(settled && readStoryEnd(settled.data)?.home)),
    found,
    idea,
  };
  return { finished, kinds: COUNTED.filter((k) => is[k]) };
}

// ---------------------------------------------------------------------------
// How far that has got them
// ---------------------------------------------------------------------------

export type Climb = {
  rank: number;
  /** The Rank they came into this campaign with. */
  began: number;
  /** Where they stand on the way up, counting from the Rank they began at. */
  points: number;
  /** The Rank all of it comes to. Never below the one they have. */
  due: number;
  /** How many times they have come to `past` since the top one. Each is a card, and no Rank. */
  past: number;
  /** What the next one takes. Past the top one it is a card and nothing else, and they go on
   * being counted from there: 11 is the first of them. */
  next: { rank: number; from: number; at: number };
};
/** Off every award and every Rank this campaign has seen. */
export function climbOf(rank: number, rows: readonly ClimbRow[]): Climb {
  const raised = rows.flatMap((r) =>
    r.type === LEDGER_EVENTS.roleRankRaised ? (readRoleRankRaisedEventData(r.data) ?? []) : [],
  );
  const began = raised[0]?.fromRank ?? rank;
  const points = markOf(began) + earnedBy(rows);
  let due = rank;
  while (due < TOP_RANK && markOf(due + 1) <= points) due += 1;
  // Somebody who paid for a Rank before they came by themselves is ahead of their points.
  if (due < TOP_RANK)
    return {
      ...{ rank, began, due, past: 0, points: Math.max(points, markOf(due)) },
      next: { rank: due + 1, from: markOf(due), at: markOf(due + 1) },
    };
  // So what they have done since they got to the top is counted from there, and not from nothing.
  const top = topAt(rows);
  const over =
    top === null ? points - markOf(due) : markOf(began) + earnedBy(rows, top) - markOf(due);
  const more = Math.max(0, over) + (top === null ? 0 : earnedBy(rows) - earnedBy(rows, top));
  const past = Math.floor(more / data.past);
  const from = markOf(due) + past * data.past;
  return {
    ...{ rank, began, due, past, points: markOf(due) + more },
    next: { rank: TOP_RANK + past + 1, from, at: from + data.past },
  };
}
/** Every point there has been, or every one by some row. */
const earnedBy = (rows: readonly ClimbRow[], seq = Infinity): number =>
  rows.reduce(
    (n, r) =>
      n +
      (r.type === LEDGER_EVENTS.ipAwarded && r.seq <= seq
        ? (readIpAwardedEventData(r.data)?.ip ?? 0)
        : 0),
    0,
  );
/** Which row the top Rank came with. None, for somebody who had it already. */
const topAt = (rows: readonly ClimbRow[]): number | null =>
  rows.find(
    (r) =>
      r.type === LEDGER_EVENTS.roleRankRaised &&
      readRoleRankRaisedEventData(r.data)?.toRank === TOP_RANK,
  )?.seq ?? null;

// ---------------------------------------------------------------------------
// How they go about things
// ---------------------------------------------------------------------------

const TALKING = new Set([
  "persuasion",
  "conversation",
  "bribery",
  "interrogation",
  "trading",
  "streetwise",
  "acting",
  "facedown",
]);
/** The ways somebody has been going about things, the one they do most first. None of them when
 * there is too little to go on. */
export function waysOf(rows: readonly ClimbRow[]): Way[] {
  const W = data.ways;
  const fights = foughtIn(rows);
  const tries = triesIn(rows);
  const used = rows.flatMap((r) => {
    const hit = r.type === LEDGER_EVENTS.attack ? readAttackEventData(r.data) : null;
    return hit?.playerAttack
      ? [{ weapon: hit.weapon?.toLowerCase() ?? "", melee: hit.attackStyle === "melee" }]
      : [];
  });
  const with_ = (guns: readonly string[], weapon: string) => guns.some((g) => weapon.includes(g));
  const blast = used.filter((u) => with_(W.blast.guns, u.weapon)).length;
  const close = used.filter((u) => u.melee || with_(W.close.guns, u.weapon)).length;
  const checks = rows.flatMap((r) =>
    r.type === LEDGER_EVENTS.skillCheck && !readStandoffRolled(r.data)
      ? (readSkillCheckEventData(payloadOf(r)) ?? [])
      : [],
  );
  const talks =
    talkedDown(rows, tries) +
    checks.filter((c) => c.success && TALKING.has(c.skillId ?? "")).length;
  const unseen = checks.filter((c) => c.success && c.skillId === "stealth").length;
  const all = fights.length + talks + unseen;
  if (all < 2) return [];
  const shots = Math.max(1, used.length);
  const fought = fights.length / all;
  const share: Record<Way, number> = {
    far: ((used.length - blast - close) / shots) * fought,
    close: (close / shots) * fought,
    blast: (blast / shots) * fought,
    company: fights.filter((f) => f.beside.length).length / all,
    talk: talks / all,
    unseen: unseen / all,
  };
  const often = (way: Way) => share[way] / W[way].least;
  // Something done once is not a way of doing things.
  return PLAY_WAYS.filter((w) => often(w) >= 0.4).sort((a, b) => often(b) - often(a));
}
/** The Rank from which people who have never met somebody know how they go about it. */
export const KNOWN_RANK: number = data.known;
/** What they are known for, in the third person, off what they really do. */
export function knownFor(rank: number, rows: readonly ClimbRow[]): string | null {
  const way = rank < data.known ? undefined : waysOf(rows)[0];
  return way ? data.ways[way].known : null;
}
/** What the way they work says of somebody who has not done enough yet to tell. */
export function waysAsMade(roleId: string | null, way: string | null): Way[] {
  const preset = presetsFor(roleId).find((p) => p.id === way);
  const skills = [...(preset?.focus ?? []), ...(preset?.support ?? [])].map(presetSkillId);
  const at = (w: Way) => {
    const i = skills.findIndex((s) => data.ways[w].skills.includes(String(s)));
    return i < 0 ? skills.length : i;
  };
  return [...PLAY_WAYS].sort((a, b) => at(a) - at(b));
}

// ---------------------------------------------------------------------------
// The cards
// ---------------------------------------------------------------------------

export type Dealt = GrowthCard & {
  /** What it is for, in a few words: their Role, the way they have been playing, or that they
   * turned it down once. */
  because: Way | "role" | "back";
};
export type Deal = { rank: number; cards: [Dealt, Dealt] };
export type Hand = {
  /** What they have, oldest first. */
  taken: CardId[];
  /** One to pick for every Rank they have come to and not picked at, lowest first. */
  owed: Deal[];
  /** What the next Rank would bring if it came now. */
  next: Deal | null;
  /** Their Role has no cards yet, and this many picks are waiting for them. */
  waiting: number;
};
const CARDS = CARD_IDS.map(cardOf);
/** Whether anybody of this Role is dealt cards at all. */
export const dealsTo = (roleId: string | null): boolean => CARDS.some((c) => c.by === roleId);
export const cardsTaken = (rows: readonly ClimbRow[]): CardId[] =>
  rows.flatMap((r) =>
    r.type === LEDGER_EVENTS.cardTaken ? (readCardTaken(r.data)?.took ?? []) : [],
  );

/** What they hold, what they are owed and what is next. Every Rank deals from what was done
 * between the one before it and itself, so nothing they do later changes what is on the table. */
export function handOf(input: {
  roleId: string | null;
  way: string | null;
  climb: Climb;
  rows: readonly ClimbRow[];
}): Hand {
  const { roleId, climb, rows } = input;
  const picks = rows.flatMap((r) =>
    r.type === LEDGER_EVENTS.cardTaken ? (readCardTaken(r.data) ?? []) : [],
  );
  const taken = picks.map((p) => p.took);
  const reached = Math.min(climb.rank, TOP_RANK);
  if (!dealsTo(roleId))
    return { taken, owed: [], next: null, waiting: Math.max(0, reached - FIRST_RANK + 1) };
  const came = new Map(
    rows.flatMap((r) => {
      const to = r.type === LEDGER_EVENTS.roleRankRaised && readRoleRankRaisedEventData(r.data);
      return to ? [[to.toRank, r.seq] as const] : [];
    }),
  );
  const gone = new Set<CardId>();
  const made = waysAsMade(roleId, input.way);
  const deal = (rank: number, now = false): Deal | null => {
    const to = now ? Infinity : (came.get(rank) ?? -1);
    const from = came.get(rank - 1) ?? -1;
    const between = (after: number) => rows.filter((r) => r.seq > after && r.seq < to);
    const done = [...new Set([...waysOf(between(from)), ...waysOf(between(-1))])];
    const free = CARDS.filter((c) => !gone.has(c.id));
    const nth = (ways: readonly Way[], n: number) =>
      ways.flatMap((way) =>
        free
          .filter((c) => c.by === way)
          .slice(n, n + 1)
          .map((c): Dealt => ({ ...c, because: way })),
      );
    // What they do comes before how they said they work, and a card for each thing they do before
    // a second for any of it.
    const all = [done, made.filter((w) => !done.includes(w))].flatMap((ways) => [
      ...nth(ways, 0),
      ...nth(ways, 1),
    ]);
    // Two cards for the same thing is no choice.
    const [first] = all;
    const played = [first, all.find((c) => c.by !== first?.by) ?? all[1]];
    const theirs = free
      .filter((c) => c.by === roleId)
      .map((c): Dealt => ({ ...c, because: "role" }));
    const [one, two] = rank % 2 ? [theirs[0] ?? played[1], played[0]] : played;
    if (!one || !two) return null;
    gone.add(one.id).add(two.id);
    return { rank, cards: [one, two] };
  };
  const owed: Deal[] = [];
  for (let rank = FIRST_RANK; rank <= reached; rank += 1) {
    const pick = picks.find((p) => p.rank === rank);
    if (pick) gone.add(pick.took).add(pick.left);
    else owed.push(...[deal(rank) ?? []].flat());
  }
  if (climb.rank < TOP_RANK)
    return {
      taken,
      owed,
      next: climb.rank === climb.due ? deal(climb.next.rank, true) : null,
      waiting: 0,
    };
  // Past the top one it is what they turned down, the oldest first, then what never came up, and
  // last whatever they have turned down twice.
  const times = (id: CardId) => picks.filter((p) => p.left === id).length;
  const back = (rank: number): Deal | null => {
    const turned = [...new Set(picks.map((p) => p.left))].filter(isCard);
    const mine = CARDS.filter((c) => c.by === roleId || isWay(c.by)).map((c) => c.id);
    const [one, two] = [...new Set([...turned, ...mine])]
      .filter((id) => !taken.includes(id))
      .map((id, i) => ({ id, at: (times(id) > 1 ? 200 : times(id) ? 0 : 100) + i }))
      .sort((a, b) => a.at - b.at)
      .map(({ id }): Dealt => {
        const card = cardOf(id);
        return { ...card, because: times(id) ? "back" : isWay(card.by) ? card.by : "role" };
      });
    return one && two ? { rank, cards: [one, two] } : null;
  };
  if (owed.length) return { taken, owed, next: null, waiting: 0 };
  const rank = TOP_RANK + 1 + picks.filter((p) => p.rank > TOP_RANK).length;
  const on = back(rank);
  const due = rank <= TOP_RANK + climb.past;
  return { taken, owed: due && on ? [on] : [], next: due ? null : on, waiting: 0 };
}
