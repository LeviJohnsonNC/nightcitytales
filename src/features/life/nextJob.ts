/** What the next job is, before anybody rings about it.
 *
 * The first is a quick one, so nobody's first evening of work is a long one. After that two in
 * three are jobs with a story of their own that the game puts together (`engine/tales`), partly
 * out of the life this character has already had, and the third is one of the quick ones. The
 * big written ones come round when they are ready to, whatever else there has been. Pure. */
import {
  districtOfPlace,
  findFactionIn,
  findMission,
  generateJob,
  isTale,
  isTheirs,
  JOB_TIERS,
  nextTale,
  readTaleId,
  STORIES,
  taleStory,
  type CastRole,
  type RNG,
  type TaleTie,
  type TaleTier,
} from "@/engine";
import { LEDGER_EVENTS, readJobSettledMeta } from "@/engine/ledger";
import { recentWork } from "@/engine/jobAfter";
import type { Referral } from "@/engine/tales/reputation";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { callsOf, dangerOfNpc, type CallsWithWork } from "@/features/campaign/fromBefore";
import { acquaintanceOf } from "@/features/campaign/people";
import people from "@/data/rules/your-people.json";
import { findNpc } from "@/features/cast/npcDirectory";
import { lookOfNpcId } from "@/features/cast/npcLooks";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import { fitsPickup, pickJobSeed, type JobSeedFilter } from "./hookOffer";

/** Everything about a campaign that has a say in what work turns up. */
export type Work = {
  /** Every job they have been offered, the oldest first. */
  offered: readonly string[];
  /** The districts they know their way about in. */
  known: Set<string>;
  filter: JobSeedFilter;
  ties: readonly TaleTie[];
  after: string | null;
  referral?: Referral | null;
  since?: number;
  /** Names that are taken. */
  taken: readonly string[];
  /** Who brought each of those offers, and whoever rings with work besides the fixer. */
  calls?: readonly string[];
  payer?: (CallsWithWork & { key: string }) | null;
};

/** The person besides the fixer who rings with work, while they still would. */
export function payerIn(npcs: readonly CampaignNpc[], dead: readonly string[] = []) {
  for (const npc of npcs) {
    const calls = callsOf(npc);
    if (calls && npc.status !== "dead" && !dead.includes(npc.name) && npc.disposition >= 0)
      return { npc, ...calls, key: npc.npc_id ?? npc.name };
  }
  return null;
}

/** One offer in this many is theirs, starting with the second there ever is. The big written
 * ones are the fixer’s, and count: whoever rang last is not who rings next. */
const { one: ONE_IN } = people.starts.calls;
/** Whether the next one is theirs to bring. */
export function theirCall({ calls = [], payer }: Pick<Work, "calls" | "payer">): boolean {
  return !!payer && calls.length > 0 && !calls.slice(1 - ONE_IN).includes(payer.key);
}

const TALES_BETWEEN = 2;
/** The big ones come round when they are ready to, whatever else there has been. */
export const isWritten = (id: string): boolean => STORIES.some((s) => s.id === id) || isTheirs(id);

export function kindDue({ offered }: Pick<Work, "offered">): "quick" | "tale" {
  // One of the jobs there used to be says nothing about what this character has had.
  const had = offered.filter((id) => !isWritten(id) && !findMission(id)?.retired);
  const lately = had.slice(-TALES_BETWEEN);
  return !had.length || (lately.length === TALES_BETWEEN && lately.every(isTale))
    ? "quick"
    : "tale";
}

const tierOf = (work: Work) =>
  Math.max(
    0,
    JOB_TIERS.findIndex((t) => t.id === work.filter.tier.id),
  ) as TaleTier;
const via = (work: Work) => (theirCall(work) ? work.payer : null) ?? work.filter.from;
const constraints = (work: Work) => {
  const from = via(work);
  return from ? { ...work.filter, from } : work.filter;
};

/** Recheck a candidate that has never been quoted. A posted hook is
 * read from its own situation and does not pass through this selection. */
export function stillStands(job: number | string, work: Work): boolean {
  const due = kindDue(work);
  if (typeof job === "number") {
    if (due !== "quick") return false;
    const m = generateJob(job);
    return !work.offered.includes(m.id) && fitsPickup(m, constraints(work));
  }
  const from = readTaleId(job);
  if (!from || due !== "tale" || work.offered.includes(job) || from.tier !== tierOf(work))
    return false;
  const { tie, after, foe } = from;
  if (from.edition && from.since !== work.since) return false;
  if (from.referral && from.referral !== work.referral) return false;
  if (
    tie &&
    !work.ties.some(
      (t) =>
        t.key === tie.key &&
        t.name === tie.name &&
        t.feels === tie.feels &&
        (!from.edition || t.memory === tie.memory),
    )
  )
    return false;
  if (after && after !== work.after) return false;
  const side = via(work);
  if (foe && foe !== side?.not && ![...work.filter.hostile].some((f) => f === foe)) return false;
  const patron = findFactionIn(taleStory(job)?.offer.clientOrg);
  return !patron || (!work.filter.hostile.has(patron) && patron !== side?.not);
}

export function drawJob(work: Work, rng: RNG = Math.random): number | string {
  const { offered, known, filter, ties, after } = work;
  const from = via(work);
  if (kindDue(work) === "quick")
    return pickJobSeed(known, rng, { ...constraints(work), offered: new Set(offered) });
  return nextTale(
    {
      tier: tierOf(work),
      referral: work.referral ?? null,
      ...(work.since && { since: work.since }),
      offered,
      ties,
      foes: [...filter.hostile],
      ...(from && { from }),
      after,
      // Whoever was in the last few has only just stopped being talked about.
      taken: [
        ...work.taken,
        ...offered.slice(-3).flatMap((id) => taleStory(id)?.people.map((p) => p.name) ?? []),
      ],
      knows: known,
    },
    rng,
    (placeKey) => districtOfPlace(placeKey)?.key ?? "",
    findFactionIn,
  );
}

const ROLES: Partial<Record<CastRole, string>> = {
  ripperdoc: "Your ripperdoc",
  landlord: "Your landlord",
  friend: "An old friend of yours",
  enemy: "An old enemy of yours",
  old_flame: "An old flame of yours",
};
const SHORT = 90;

/** Who in this character's life could turn up in a job, glad to see them or not. Not the
 * fixer or anybody else who rings with work, who are the ones ringing about it. Somebody who
 * wants the player badly is in more of them. */
export function tiesFrom(
  npcs: readonly CampaignNpc[],
  dead: readonly string[] = [],
  settled: readonly CampaignEvent[] = [],
): TaleTie[] {
  const remembered = recentWork(settled);
  const rings = payerIn(npcs, dead)?.key;
  return npcs.flatMap((npc): TaleTie[] => {
    const { npc_id: key, name, disposition } = npc;
    if (!key || key === rings || npc.status === "dead" || dead.includes(name) || !disposition)
      return [];
    const role = castMemberFrom(npc)?.role;
    const met = acquaintanceOf(npc);
    const feels = disposition > 0 ? ("warm" as const) : ("sour" as const);
    // Nobody's landlord hires out to a gang over the rent.
    if (role ? !ROLES[role] || (feels === "sour" && role !== "enemy") : !met) return [];
    const said = met?.is.split(/(?<=[a-z])\.\s/)[0]!.replace(/[.\s]+$/, "") ?? "";
    const gender = met?.look?.gender ?? lookOfNpcId(findNpc(name)?.id ?? "")?.sex;
    const work = remembered.get(key);
    const tie: TaleTie = {
      ...(work?.name === name && work.memory.length <= 160 && { memory: work.memory }),
      feels,
      key,
      name,
      is: role
        ? ROLES[role]!
        : said && said.length <= SHORT
          ? `${said[0]!.toUpperCase()}${said.slice(1)}`
          : "Somebody you have met",
      ...((gender === "male" || gender === "female") && { gender }),
    };
    return Array.from(
      { length: role === "enemy" && feels === "sour" ? dangerOfNpc(npc) : 1 },
      () => tie,
    );
  });
}

/** The last job anybody would hire them on the strength of, if it was also the last there was. */
export function heardAbout(settled: readonly CampaignEvent[]): string | null {
  const last = settled.filter((e) => e.type === LEDGER_EVENTS.jobSettled).at(-1);
  const paid = (last?.data as { payment?: { paid?: unknown } } | null | undefined)?.payment?.paid;
  if (!last || typeof paid !== "number" || paid <= 0) return null;
  return findMission(readJobSettledMeta(last.data).missionId)?.title ?? null;
}
