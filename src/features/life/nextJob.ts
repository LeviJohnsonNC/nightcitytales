/** What the next job is, before anybody rings about it.
 *
 * The first is a quick one, so nobody's first evening of work is a long one. After that two in
 * three are jobs with a story of their own that the game puts together (`engine/tales`), partly
 * out of the life this character has already had, and the third is one of the quick ones. The
 * two ways a quick one can be run take turns. Pure. */
import {
  districtOfPlace,
  findFactionIn,
  findMission,
  isOpenJob,
  isTale,
  jobIdForSeed,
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
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { acquaintanceOf } from "@/features/campaign/people";
import { findNpc } from "@/features/cast/npcDirectory";
import { lookOfNpcId } from "@/features/cast/npcLooks";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import { pickJobSeed, pickOpenJobSeed, type JobSeedFilter } from "./hookOffer";

/** Everything about a campaign that has a say in what work turns up. */
export type Work = {
  /** Every job they have been offered, the oldest first. */
  offered: readonly string[];
  /** Whether one Life's own Game Master runs has ever been among them. */
  started: boolean;
  /** The districts they know their way about in. */
  known: Set<string>;
  filter: JobSeedFilter;
  ties: readonly TaleTie[];
  after: string | null;
  /** Names that are taken. */
  taken: readonly string[];
};

const TALES_BETWEEN = 2;
/** The big ones come round when they are ready to, whatever else there has been. */
export const isWritten = (id: string): boolean => STORIES.some((s) => s.id === id);

export function kindDue({ offered, started }: Pick<Work, "offered" | "started">) {
  if (!started) return "first" as const;
  const lately = offered.filter((id) => !isWritten(id)).slice(-TALES_BETWEEN);
  return lately.length === TALES_BETWEEN && lately.every(isTale)
    ? ("quick" as const)
    : ("tale" as const);
}

/** Whether what is waiting is still what should be: the right kind of job, and nobody in it
 * who has died since it was thought of. */
export function stillStands(job: number | string, work: Work): boolean {
  const due = kindDue(work);
  if (typeof job === "number")
    return due === "quick" || (due === "first" && isOpenJob(findMission(jobIdForSeed(job))!));
  const from = readTaleId(job);
  return !!from && due === "tale" && (!from.tie || work.ties.some((t) => t.key === from.tie!.key));
}

export function drawJob(work: Work, rng: RNG = Math.random): number | string {
  const { offered, known, filter, ties, after } = work;
  const due = kindDue(work);
  if (due !== "tale") {
    const last = [...offered].reverse().find((id) => !isWritten(id) && !isTale(id));
    const open = due === "first" || !(last && isOpenJob(findMission(last)));
    return (open ? pickOpenJobSeed : pickJobSeed)(known, rng, filter);
  }
  return nextTale(
    {
      tier: Math.max(
        0,
        JOB_TIERS.findIndex((t) => t.id === filter.tier.id),
      ) as TaleTier,
      offered,
      ties,
      foes: [...filter.hostile],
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
 * fixer, who is the one ringing about it. */
export function tiesFrom(npcs: readonly CampaignNpc[], dead: readonly string[] = []): TaleTie[] {
  return npcs.flatMap((npc): TaleTie[] => {
    const { npc_id: key, name, disposition } = npc;
    if (!key || npc.status === "dead" || dead.includes(name) || !disposition) return [];
    const role = castMemberFrom(npc)?.role;
    const met = acquaintanceOf(npc);
    const feels = disposition > 0 ? ("warm" as const) : ("sour" as const);
    // Nobody's landlord hires out to a gang over the rent.
    if (role ? !ROLES[role] || (feels === "sour" && role !== "enemy") : !met) return [];
    const said = met?.is.split(/(?<=[a-z])\.\s/)[0]!.replace(/[.\s]+$/, "") ?? "";
    const gender = met?.look?.gender ?? lookOfNpcId(findNpc(name)?.id ?? "")?.sex;
    return [
      {
        feels,
        key,
        name,
        is: role
          ? ROLES[role]!
          : said && said.length <= SHORT
            ? `${said[0]!.toUpperCase()}${said.slice(1)}`
            : "Somebody you have met",
        ...((gender === "male" || gender === "female") && { gender }),
      },
    ];
  });
}

/** The last job anybody would hire them on the strength of, if it was also the last there was. */
export function heardAbout(settled: readonly CampaignEvent[]): string | null {
  const last = settled.filter((e) => e.type === LEDGER_EVENTS.jobSettled).at(-1);
  const paid = (last?.data as { payment?: { paid?: unknown } } | null | undefined)?.payment?.paid;
  if (!last || typeof paid !== "number" || paid <= 0) return null;
  return findMission(readJobSettledMeta(last.data).missionId)?.title ?? null;
}
