/** A job the Game Master of Life runs, from the offer to the payout.
 *
 * The Game Master plays it however the player wants to. This owns what is true about it:
 * what they are after and where it is kept, who is keeping it and with what, the three
 * things in the way and how hard each one is, the easy way past each of them for whoever
 * finds it out, how much the place has noticed, what goes wrong once they have it, and
 * every sum of money. All of that is drawn from open-jobs.json (a house rule) by the
 * job's own id, so nothing here is stored: the ledger keeps what happened (`jobMoves.ts`)
 * and the rest comes out the same each time. Pure. */
import data from "@/data/missions/open-jobs.json";
import { DIFFICULTY_VALUES } from "./checkDV";
import { seededRng } from "./dice";
import { getPlace } from "./geography";
import { foldJob, JOB_PARTS, type JobEnding, type JobMove, type JobPart } from "./jobMoves";
import type { FighterKind, LifeFighter } from "./lifeFight";
import { advance, type Mission, type MissionRuntime } from "./mission";
import { OPEN_BEAT, RETRIEVAL_DELIVERED, RETRIEVAL_WITHDREW } from "./missions/generator";
import type { PersonLook } from "./personLook";
import { placeScene, roomNames } from "./placeLayout";
import type { StoryClosing } from "./stories/storyClose";
import type { ForceSize } from "./threats";

export type JobGuard = LifeFighter & {
  look: PersonLook;
  /** Who they are, for whoever has to play them. */
  is: string;
};
export type JobObstacle = { reader?: true; part: JobPart; what: string; dv: number; knack: string };
export type JobWrinkle = { id: string; says: string };

/** Everything about one job that was true before the player ever heard of it. */
export type JobFile = {
  missionId: string;
  /** "the sealed data shard", and "the shard" once it has been said. */
  item: string;
  the: string;
  placeKey: string;
  /** The room it is kept in, by the name the floor plan has for it. */
  room: string;
  crew: string;
  guards: JobGuard[];
  parts: Record<JobPart, JobObstacle>;
  wrinkle: JobWrinkle;
  resist: { stat: number; level: number };
  /** What anybody but the client would give for it, and what the one who wants it most would. */
  worth: { fence: number; buyer: number };
};

type Sized = Record<Exclude<ForceSize, "overwhelming">, unknown>;
const LADDER = DIFFICULTY_VALUES.map((band) => band.dv).sort((a, b) => a - b);
/** One rung harder, or as hard as it gets. */
const rungs = (dv: number, up: number) =>
  LADDER[Math.min(LADDER.length - 1, LADDER.indexOf(dv) + up)] ?? dv;

const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
/** {slot} and {Slot}, where the second starts a sentence. */
const fill = (text: string, slots: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = slots[name] ?? slots[name.toLowerCase()];
    if (value === undefined) throw new Error(`open-jobs.json: nothing fills ${whole}`);
    return slots[name] === undefined ? capital(value) : value;
  });

export const isOpenJob = (mission: Mission | null | undefined): boolean =>
  !!mission?.retrieval?.open || !!mission?.story;

/** Whether this campaign's job is one of these, going by where it is saved as being. Jobs
 * taken before there were any keep the screen they were started on. */
export const isRunOpen = (beatId: string | null | undefined, completed: readonly string[]) =>
  beatId === OPEN_BEAT || completed.includes(OPEN_BEAT);

/** Taking the job, for the ones that are run this way. */
export const openTheJob = (mission: Mission, runtime: MissionRuntime): MissionRuntime =>
  isOpenJob(mission) ? advance(mission, runtime, OPEN_BEAT) : runtime;

/** The room it is kept in: the furthest from the street that the building's plan has. */
function keptIn(placeKey: string): string {
  const names = roomNames(placeKey);
  const zones = placeScene(placeKey).layout.arena.environment?.zones ?? [];
  const id = data.rooms.find((room) => names[room] && zones.some((z) => z.id === room));
  return id ? names[id]! : "the back room";
}

const files = new Map<string, JobFile>();

/** What is waiting. Null for a job that is not run this way. */
export function jobFile(mission: Mission | null | undefined): JobFile | null {
  const open = mission?.retrieval?.open;
  const placeKey = mission?.offer?.placeKey;
  if (!mission || !open || !placeKey) return null;
  const saved = files.get(mission.id);
  if (saved) return saved;

  // Its own stream: the generator's has to stay as it was, or every stored job changes.
  const rng = seededRng(open.seed ^ 0x5bd1e995);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
  const size = (mission.force?.size === "overwhelming" ? "heavy" : mission.force?.size) as
    keyof Sized | undefined;
  const how = size ?? "standard";
  const crew = data.crews[(mission.force?.forceKey ?? "corporate") as keyof typeof data.crews];
  const of = (data.of as Record<string, string>)[open.crew] ?? crew.of;
  const room = keptIn(placeKey);

  const pool = [...data.people];
  const guards = (crew[how] as FighterKind[]).map((kind, i): JobGuard => {
    const [who] = pool.splice(Math.floor(rng() * pool.length), 1);
    const { name, gender, hair, is, dye } = who as (typeof data.people)[number] & { dye?: string };
    return {
      id: `job_${name.toLowerCase()}`,
      name: of ? `${name} ${of}` : name,
      kind,
      is,
      look: { as: crew.looks[i], gender, hair, ...(dye && { dye }) } as PersonLook,
    };
  });

  const thing = data.things[open.target as keyof typeof data.things];
  const slots = {
    room,
    the: open.the,
    item: mission.retrieval!.item,
    lead: guards[0]!.name.split(" ")[0]!,
  };
  const obstacle = (
    part: JobPart,
    from: { reader?: boolean; what: string; dv: number; knack: string },
  ) => ({
    part,
    ...(from.reader && { reader: true as const }),
    what: fill(from.what, slots),
    knack: fill(from.knack, slots),
    dv: rungs(from.dv, how === "heavy" ? 1 : 0),
  });
  const parts = {
    way: obstacle("way", pick(data.way)),
    eyes: obstacle("eyes", pick(data.eyes)),
    hold: obstacle("hold", pick(thing.hold)),
  };

  const { share, fence, step, who } = data.buyer;
  const worth = (of: number) => Math.max(step, Math.round((open.fee * of) / step) * step);
  const chosen = pick(data.wrinkles);
  const more = { ...slots, buyer: pick(who), owner: pick(data.owners), sum: String(worth(share)) };
  const wrinkle: JobWrinkle =
    "says" in chosen && chosen.says
      ? {
          id: chosen.id,
          // The broker is the campaign's own, who is only known once somebody has rung.
          says: fill(chosen.says, { ...more, broker: "{broker}" }),
        }
      : { id: "truth", says: fill(thing.truth, slots) };

  const file: JobFile = {
    missionId: mission.id,
    item: mission.retrieval!.item,
    the: open.the,
    placeKey,
    room,
    crew: open.crew,
    guards,
    parts,
    wrinkle,
    resist: data.resist[how],
    worth: { fence: worth(fence), buyer: worth(share) },
  };
  files.set(mission.id, file);
  return file;
}

export const JOB_DAYS: number = data.days;
/** How many of the things in the way one good idea can deal with. */
export const PAST_MOST: number = data.most;
/** Finding something out about a job is never easier than this. */
export const LEARN_DV: number = data.learn;
export const ALARM = data.alarm;

export type JobNow = {
  /** What still stands between them and it, in the order they would meet it. */
  left: JobObstacle[];
  past: JobPart[];
  learned: JobPart[];
  /** Guards still on their feet. */
  guards: JobGuard[];
  alarm: number;
  mood: string;
  inHand: boolean;
  /** What went wrong once they had it, for as long as it still does. */
  wrinkle: JobWrinkle | null;
  /** What it would fetch tonight from somebody who is not the client. */
  worth: number;
  /** The last day it is any use to the client. */
  due: number;
  over: JobEnding | "late" | null;
};

/** Where the job stands today. */
export function jobNow(file: JobFile, moves: readonly JobMove[], today: number): JobNow {
  const state = foldJob(moves, today, ALARM.most);
  const guards = file.guards.filter((g) => !state.out.includes(g.id));
  // With nobody left to keep it, the way in is only a door.
  const past = guards.length ? state.past : [...new Set([...state.past, "way", "eyes"] as const)];
  const due = state.startedOn + JOB_DAYS;
  const wrinkle = state.inHand && !state.settled ? file.wrinkle : null;
  return {
    left: JOB_PARTS.filter((part) => !past.includes(part)).map((part) => ({
      ...file.parts[part],
      dv: rungs(file.parts[part].dv, guards.length && state.alarm >= ALARM.looking ? 1 : 0),
    })),
    past,
    learned: state.learned,
    guards,
    alarm: state.alarm,
    mood: guards.length ? ALARM.moods[state.alarm]! : "Nobody is left there to notice anything.",
    inHand: state.inHand && !state.ended,
    wrinkle,
    worth: wrinkle?.id === "buyer" ? file.worth.buyer : file.worth.fence,
    due,
    // A client who can be handed the thing does not send it back for being late.
    over: state.ended ?? (today > due && !state.inHand ? "late" : null),
  };
}

/** Visiting reveals the entrance. Seeing the watchers or the object does
 * not teach their routines. Keep observations even when a shift changes,
 * the place cools down or the character has gone home to prepare. */
export function knownJobParts(now: JobNow, moves: readonly JobMove[], visited: boolean) {
  const known = new Set<JobPart>(now.learned);
  if (visited) known.add("way");
  for (const m of moves) {
    for (const part of m.saw ?? []) known.add(part);
    for (const part of m.past ?? []) known.add(part);
    if (m.alarm || m.out?.length) known.add("eyes");
    if (m.past?.includes("way") || m.taken || m.lost || m.out?.length) {
      known.add("eyes");
      known.add("hold");
    }
  }
  return known;
}

/** The next thing there is to find out, going by where they are asking. At the site it is
 * what can be seen from there. Anywhere else it is what people know about people. */
export function nextToLearn(now: JobNow, there: boolean, focus?: JobPart): JobObstacle | null {
  if (focus)
    return now.learned.includes(focus) ? null : (now.left.find((o) => o.part === focus) ?? null);
  const order: JobPart[] = there ? ["way", "hold", "eyes"] : ["eyes", "way", "hold"];
  const open = order.filter((part) => !now.learned.includes(part));
  return (
    now.left.find((o) => o.part === open.find((part) => now.left.some((l) => l.part === part))) ??
    null
  );
}

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** Whether that is the thing the job is about, whatever it was called. */
export function isTheThing(target: string, said: string): boolean {
  const thing = data.things[target as keyof typeof data.things];
  return !!thing && words(said).some((w) => thing.words.includes(w));
}

/** The job done, or not, as the beat graph records it. */
export function finishOpenJob(
  mission: Mission,
  runtime: MissionRuntime,
  delivered: boolean,
): MissionRuntime {
  if (runtime.currentBeatId !== OPEN_BEAT || runtime.status !== "active") return runtime;
  return advance(
    mission,
    {
      ...runtime,
      flags: [...runtime.flags, delivered ? RETRIEVAL_DELIVERED : RETRIEVAL_WITHDREW],
    },
    delivered ? "resolution" : "withdrawn",
  );
}

export type JobClosing = {
  /** How the wrap-up tells it, before the separate payment receipt. */
  summary: string | null;
  payment: string | null;
  /** What it does to the broker's opinion of them. */
  brokerStanding: number;
  /** What a story's ending pays, when that is not what was agreed. */
  pays?: number;
  retrieval?: JobEnding | "late";
  /** Everything else the end of a story does. */
  story?: StoryClosing;
};

export function jobClosing(file: JobFile, over: JobEnding | "late", broker: string): JobClosing {
  const ending = data.endings[over] as { standing: number; line?: string; paid?: string };
  const slots = { the: file.the, item: file.item, broker };
  return {
    retrieval: over,
    summary: ending.line ? fill(ending.line, slots) : `${broker} has ${file.item}.`,
    payment: ending.paid ? fill(ending.paid, slots) : null,
    brokerStanding: ending.standing,
  };
}

/** Where a job is, in words a person would use. */
export const jobPlace = (file: JobFile): string => getPlace(file.placeKey)?.name ?? file.placeKey;

/** One account of who can reclaim the goods, shared by the warning,
 * the return to the scene, and the actual outcome. A stranger across
 * town cannot move a package still at the site. */
export function pickupFight(
  file: JobFile,
  now: JobNow,
  at: string,
  against: readonly { id: string }[],
) {
  const guards = against.filter((a) => file.guards.some((g) => g.id === a.id));
  const onSite = guards.length > 0 && at === file.placeKey;
  const atRisk = now.inHand && (!!guards.length || now.wrinkle?.id === "tag");
  const stakes = atRisk
    ? `Get out with ${file.the}. Go down and they take it back.`
    : onSite && !now.inHand
      ? `Even if you win, you’ll still need to pick up ${file.the}.`
      : null;
  return { guards, onSite, atRisk, stakes };
}
