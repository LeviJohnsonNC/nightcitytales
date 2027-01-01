/** The job a campaign is on, when it is one Life's own Game Master runs.
 *
 * Read back off the rows a Life load already has: the beat it stands on says whether it is
 * one of these, `mission_started` who gave it to them and for how much, and `job_moved`
 * everything that has happened on it. What it all means is `engine/openJob.ts`. Pure. */
import {
  agreedMissionFee,
  ALARM,
  DEFAULT_START,
  getMission,
  isRunOpen,
  jobFile,
  jobNow,
  jobPlace,
  LEDGER_EVENTS,
  lookInWords,
  missionOffer,
  JOB_TOLD,
  knownTerms,
  knownJobParts,
  nearestWithTag,
  nextToLearn,
  payloadOf,
  readNetAction,
  readJobMoved,
  travelMinutes,
  weekdayFor,
  type JobFile,
  type JobMove,
  type JobNow,
  type Mission,
  type MissionRuntime,
  type TravelModeRule,
} from "@/engine";
import { readStoryMoved } from "@/engine/ledger";
import { progressToRuntime } from "@/features/campaign/missionState";
import type { Campaign, CampaignEvent, FullCampaign } from "@/lib/backend";

/** What it pays, or that it does not. */
export const feeInWords = (payout: number): string =>
  payout ? `${payout}eb` : "nothing. Nobody is paying: a friend asked them along";

/** Any job that is played in Life. */
export type JobRun = {
  mission: Mission;
  /** Most recent mission, NET or job row at the time of the read. */
  seq?: number;
  /** An earned change already recorded in this job’s Journal. */
  lastChange?: string;
  runtime: MissionRuntime;
  broker: { key: string; name: string };
  /** Facts obtained in negotiation. Older rows are read from that exact offer. */
  terms?: string[];
  /** What was shaken on. */
  payout: number;
};
export type LifeJob = JobRun & {
  file: JobFile;
  moves: JobMove[];
  visited?: true;
  net?: { seq: number; trace: ReturnType<typeof readNetAction>; stale: boolean };
};

export type HeldRun = Pick<FullCampaign, "campaign" | "missions">;
/** The little of it the route reads to choose a screen. */
type Run = {
  campaign: Pick<Campaign, "phase" | "current_mission_id">;
  missions: Pick<
    HeldRun["missions"][number],
    "mission_id" | "current_beat_id" | "completed_beats"
  >[];
};

/** Whether the job they are on belongs on Life's screen rather than the older one. */
export const isOpenRun = ({ campaign, missions }: Run): boolean =>
  campaign.phase === "job" &&
  missions.some(
    (row) =>
      row.mission_id === campaign.current_mission_id &&
      isRunOpen(row.current_beat_id, listOf(row.completed_beats)),
  );
const listOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

const jobProgress = (type: string) =>
  [
    "mission_started",
    LEDGER_EVENTS.jobMoved,
    LEDGER_EVENTS.storyMoved,
    LEDGER_EVENTS.netAction,
  ].includes(type);
type Row = Pick<CampaignEvent, "type" | "data"> & Partial<Pick<CampaignEvent, "seq" | "summary">>;

/** Only Journal entries from the current agreement. A saved opening already
 * has its own deadline on screen. Do not use a GM note as a fallback. */
export function lastJobChange(since: readonly Row[], missionId: string) {
  for (let i = since.length - 1; i >= 0; i--) {
    const row = since[i]!;
    if (row.type === "mission_started") break;
    if (
      !row.summary ||
      /^(Something (changed|moved) on the job\.|Pick it up by the end of day |It has to be settled by the end of day )/.test(
        row.summary,
      )
    )
      continue;
    const move =
      row.type === LEDGER_EVENTS.jobMoved
        ? readJobMoved(row.data)
        : row.type === LEDGER_EVENTS.storyMoved
          ? readStoryMoved(row.data)
          : null;
    if (move?.missionId === missionId) return row.summary;
  }
  return null;
}

/** What every job played in Life has, and the rows written since it was taken. */
export function runOf(full: HeldRun, rows: readonly Row[]): (JobRun & { since: Row[] }) | null {
  if (!isOpenRun(full)) return null;
  const missionId = full.campaign.current_mission_id!;
  const mission = getMission(missionId);
  const from = rows
    .map((e) => e.type === "mission_started" && payloadOf(e)["missionId"] === missionId)
    .lastIndexOf(true);
  const started = payloadOf(rows[from] ?? {});
  const since = rows.slice(from + 1);
  const lastChange = from >= 0 && lastJobChange(since, missionId);
  const prior = from >= 0 ? rows.slice(0, from) : [];
  const offerIndex = prior.map((e) => e.type).lastIndexOf("hook_offered");
  const offered = payloadOf(prior[offerIndex] ?? {});
  const learned = Array.isArray(started["learned"])
    ? started["learned"]
    : offered["missionId"] === missionId && typeof offered["situationKey"] === "string"
      ? prior.slice(offerIndex + 1).flatMap((e) => {
          const data = payloadOf(e);
          return e.type === "hook_negotiated" &&
            data["situationKey"] === offered["situationKey"] &&
            data["success"] === true
            ? [data["ask"]]
            : [];
        })
      : [];
  const terms = knownTerms(
    { learned: JOB_TOLD.filter((a) => learned.includes(a)) },
    missionOffer(mission),
  );
  const latest = rows
    .slice(Math.max(0, from))
    .reverse()
    .find((e) => jobProgress(e.type));
  const offer = missionOffer(mission);
  const text = (v: unknown, or: string) => (typeof v === "string" && v ? v : or);
  return {
    mission,
    runtime: progressToRuntime(
      mission,
      full.missions.find((row) => row.mission_id === missionId)!,
    ),
    broker: {
      key: text(started["brokerKey"], offer.brokerKey),
      name: text(started["brokerName"], offer.brokerName),
    },
    payout: agreedMissionFee(
      mission,
      typeof started["payout"] === "number" ? Math.round(started["payout"]) : null,
    ),
    ...(terms.length && { terms }),
    ...(latest?.seq && { seq: latest.seq }),
    ...(lastChange && { lastChange }),
    since,
  };
}

/** Only trips since the current agreement count, including a departure
 * from the site when it was already the character’s starting position. */
export function visitedDuring(since: readonly Row[], placeKey: string) {
  return since.some((e) => {
    if (e.type !== "travelled") return false;
    const { from, to } = payloadOf(e);
    return from === placeKey || to === placeKey;
  });
}

/** The job, from the campaign and its `mission_started` and `job_moved` rows. */
export function openJobFrom(full: HeldRun, rows: readonly Row[]): LifeJob | null {
  const run = runOf(full, rows);
  const file = run && jobFile(run.mission);
  if (!file) return null;
  const { since, ...rest } = run;
  const net = since
    .slice()
    .reverse()
    .find((e) => e.type === LEDGER_EVENTS.netAction);
  const last = rows
    .slice()
    .reverse()
    .find((e) => jobProgress(e.type));
  const trace = readNetAction(net?.data);
  return {
    ...rest,
    ...(last?.seq && { net: { seq: last.seq, trace, stale: !!net && (!trace || net !== last) } }),
    file,
    ...(visitedDuring(since, file.placeKey) && { visited: true as const }),
    moves: since.flatMap((e) => {
      const move = e.type === LEDGER_EVENTS.jobMoved ? readJobMoved(e.data) : null;
      return move?.missionId === rest.mission.id ? [move] : [];
    }),
  };
}

type At = { job: LifeJob | null; campaign: Pick<Campaign, "location_key" | "day"> };

/** Where the job stands, and whether they are standing in the middle of it. Null when they
 * have none, or it is over and only the wrap-up is left. */
export function onTheJob({ job, campaign }: At): { now: JobNow; here: boolean } | null {
  if (!job) return null;
  const now = jobNow(job.file, job.moves, campaign.day);
  return now.over ? null : { now, here: campaign.location_key === job.file.placeKey };
}

const daysOff = (days: number) =>
  days <= 0 ? "that is tonight" : days === 1 ? "that is tomorrow" : `${days} days from now`;

/** A discreet public rendezvous, never the pickup site. Use the
 * same lookup for existing saves, including an item already in hand. */
export function jobMeeting(site: string) {
  return nearestWithTag(site, "bar", { limit: 2 }).find((p) => p.key !== site)!;
}

/** What pushing the broker got them, before they took it. */
function toldLines({ mission, moves, terms }: LifeJob): string[] {
  if (terms?.length) return terms;
  const offer = missionOffer(mission);
  const got = new Set(moves.flatMap((m) => m.told ?? []));
  return [
    ...(got.has("patron") ? [`The client is ${offer.patronName}, for ${offer.patronOrg}.`] : []),
    ...(got.has("risk") ? [`What is waiting: ${offer.opposition}.`] : []),
  ];
}

/** What the Game Master is told about it: `told`, with nothing in it the player could not
 * know yet, except what they can see at the site and what somebody would simply tell them
 * if asked. `wary` is whoever there is past talking. */
export function jobForGm(at: At) {
  const on = onTheJob(at);
  if (!on || !at.job) return undefined;
  const { job } = at;
  const { file, broker, payout } = job;
  const { now, here } = on;
  const known = knownJobParts(now, job.moves, here || !!job.visited);
  const easy = (part: JobNow["left"][number]["part"]) => now.learned.includes(part);
  // The one thing people talk about. Anything past it has to be found out.
  const word = here || now.inHand ? null : nextToLearn(now, false);
  const told = toldLines(job);
  const meet = now.inHand ? jobMeeting(file.placeKey) : null;
  const inTheWay = now.inHand
    ? []
    : now.left
        .filter(({ part }) => here || known.has(part))
        .map(({ part, what, dv, knack }) => ({
          id: part,
          what,
          dv,
          ...(!known.has(part) && { outOfSight: true as const }),
          ...(easy(part) && { easyWay: knack }),
        }));
  const shown = {
    after: file.item,
    target: job.mission.retrieval!.open!.target,
    the: file.the,
    from: `${jobPlace(file)}, ${missionOffer(job.mission).district}`,
    broker: broker.name,
    brokerId: broker.key,
    pays: `${payout}eb, once it is handed over`,
    ...(!now.inHand && {
      by: `the end of day ${now.due}: ${daysOff(now.due - at.campaign.day)}`,
    }),
    ...(told.length && { told }),
    ...(here && { here: true as const }),
    ...(here && !now.inHand && { keptIn: file.room }),
    ...(inTheWay.length && { inTheWay }),
    ...(!here && job.visited && { lastSeen: true as const }),
    ...(here &&
      now.guards.length && {
        guards: now.guards.map(({ id, name, kind, look, is }) => ({
          id,
          name,
          kind,
          look,
          is,
          looks: lookInWords(look),
        })),
        resist: file.resist,
      }),
    ...(here && { mood: now.mood }),
    ...(word?.part === "eyes" && { word: word.knack }),
    ...(now.inHand && {
      inHand: true as const,
      ...(meet && { meeting: { at: meet.name, here: meet.key === at.campaign.location_key } }),
      worth: now.worth,
      ...(now.wrinkle && {
        problem: now.wrinkle.id,
        wrong: now.wrinkle.says.replaceAll("{broker}", broker.name),
      }),
    }),
  };
  return {
    told: shown,
    wary: here && now.alarm >= ALARM.looking ? now.guards[0]?.name : undefined,
  };
}

/** The same job, as its card tells the player. What stands in the way is on it once they
 * have been to look, or once somebody has told them the way round it. */
export function jobCard({
  job,
  campaign,
  vehicle,
  fighting = false,
}: At & { vehicle?: TravelModeRule | null | undefined; fighting?: boolean }) {
  if (!job) return null;
  const { file, broker, payout, mission, moves } = job;
  const now = jobNow(file, moves, campaign.day);
  const here = campaign.location_key === file.placeKey;
  const known = knownJobParts(now, moves, here || !!job.visited);
  const meeting = now.inHand && !now.over ? jobMeeting(file.placeKey) : null;
  const destination = meeting?.key ?? file.placeKey;
  const minutes =
    campaign.location_key === destination || now.over
      ? null
      : travelMinutes(campaign.location_key ?? DEFAULT_START, destination, vehicle ?? undefined);
  const inTheWay = now.inHand
    ? []
    : now.left
        .filter(({ part }) => known.has(part))
        .map(({ part, what, knack }) => ({
          part,
          what,
          knack: now.learned.includes(part) ? knack : null,
        }));
  const days = now.due - campaign.day;
  return {
    title: mission.title,
    objective: now.inHand
      ? meeting?.key === campaign.location_key
        ? `You have ${file.the}`
        : `Deliver ${file.the} to ${broker.name}`
      : `Pick up ${file.item}`,
    deadline: now.inHand
      ? null
      : days <= 0
        ? "Pickup tonight"
        : `Pickup by ${weekdayFor(now.due)} night`,
    the: file.the,
    broker: broker.name,
    pays: payout,
    over: now.over,
    // Being at the site hides the travel button but keeps the address known.
    site: now.over ? null : destination,
    meeting: meeting && {
      name: meeting.name,
      placeKey: meeting.key,
      here: meeting.key === campaign.location_key,
    },
    by: now.inHand
      ? null
      : days <= 0
        ? "Pick up by tonight"
        : `Pickup by ${weekdayFor(now.due)} night · ${days === 1 ? "tomorrow" : `${days} days left`}`,
    goal: now.inHand
      ? meeting
        ? `You have ${file.the}. Meet ${broker.name} at ${meeting.name}.`
        : `You had ${file.the}.`
      : `Bring ${file.item} to ${broker.name}. It is at ${jobPlace(file)}${here ? `, in ${file.room}` : ""}.`,
    go:
      minutes === null
        ? null
        : {
            placeKey: destination,
            name: meeting?.name ?? jobPlace(file),
            detail: meeting ? job.broker.name : missionOffer(mission).district,
            minutes,
          },
    told: toldLines(job),
    lastSeen: !here && !!job.visited,
    onAlert: !!(here && !now.inHand && !fighting && now.alarm && now.guards.length),
    inTheWay,
    // With somebody swinging at them, whether anybody has noticed is not a question.
    mood: here && !now.inHand && !fighting ? now.mood : null,
  };
}

/** The same again for whoever suggests what to do next: only what the card already says. */
export function jobInWords(at: At): string[] {
  const card = jobCard(at);
  if (!card) return [];
  return [
    [card.goal, card.by && `${card.by}.`].filter(Boolean).join(" "),
    ...card.told,
    ...card.inTheWay.map(
      ({ what, knack }) =>
        `${card.lastSeen ? "Last seen" : "In the way"}: ${what}${knack ? ` A way past it: ${knack}` : ""}`,
    ),
    ...(card.mood ? [card.mood] : []),
  ];
}
