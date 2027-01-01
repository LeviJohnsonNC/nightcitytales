/**
 * The offer, and the job behind it.
 *
 * A job is generated BEFORE it is offered, and the offer is read off it. That
 * ordering is the whole point of this module: the fixer's pitch, the fee on the
 * table and the beat graph the player will actually walk are three views of one
 * generated mission, so they cannot drift apart. Accepting does not roll a job;
 * it starts the one that was quoted.
 *
 * Pure translation between persisted rows and engine shapes. No network, no
 * React, no dice.
 */
import { readerAt } from "@/engine/netrun/live";
import {
  formatDuration,
  hookAskSpec,
  jobFile,
  districtOfPlace,
  findFactionIn,
  generateJob,
  isTale,
  missionFitsTier,
  findMission,
  getMission,
  placeIntel,
  jobIdForSeed,
  rollJobSeed,
  missionOffer,
  missionPayout,
  startingTerms,
  type CastMember,
  type HookAsk,
  type HookTerms,
  type LifeSituation,
  type Mission,
  type MissionOffer,
} from "@/engine";
import type { FactionId, JobTier, PlaceState, RNG } from "@/engine";
import type { CampaignEvent, CampaignFlag, Json } from "@/lib/backend";
import type { SituationUpsert } from "@/lib/backend";
import type { LifeWireOffer } from "./lifeContext";

/**
 * The campaign flag holding the job that is next on the wire: its seed, or its
 * whole id when it is one the game put together (`engine/tales`). Stored rather than re-rolled so the same work is waiting across a reload: a
 * job that evaporates because the page refreshed is not a job.
 */
export const NEXT_JOB_SEED_FLAG = "next_job_seed";

/**
 * The flag carrying a fee the player argued upwards, read back when the job is
 * settled. It is written on accept rather than on the handshake so a negotiated
 * number cannot outlive the offer it was negotiated for.
 */
export const JOB_PAYOUT_FLAG = "current_job_payout";

/** An offer on the table, with the job it will actually start. */
export type LifeHook = {
  situationKey: string;
  missionId: string;
  dueDay?: number;
  mission: Mission;
  offer: MissionOffer;
  /** Only for old offers that put the publication credit in the contact slot. */
  credit?: { key: string; name: string; standing: string };
  terms: HookTerms;
};

/** What a hook situation stores. Everything else is re-derived from the mission. */
type HookData = {
  missionId?: unknown;
  basePayout?: unknown;
  payout?: unknown;
  asked?: unknown;
  learned?: unknown;
  /** The cast member who brought it, when someone the player knows did. */
  brokerKey?: unknown;
  brokerName?: unknown;
  brokerLine?: unknown;
};

function asks(raw: unknown): HookAsk[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((value): value is HookAsk =>
    ["pay", "patron", "risk"].includes(value as string),
  );
}

function int(raw: unknown, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw) : fallback;
}

/** The printed total for a job, before anybody argued about it. */
export function printedPayout(mission: Mission): number {
  return missionPayout(mission)?.total ?? 0;
}

/**
 * Read a live hook situation back into an offer. Null when the row predates
 * offer-time generation and has no mission behind it: the caller upgrades those
 * rather than guessing at what job was meant.
 */
export function hookFromSituation(situation: LifeSituation): LifeHook | null {
  const data = (situation.data ?? {}) as HookData;
  const missionId = typeof data.missionId === "string" ? data.missionId : null;
  if (!missionId) return null;

  // One of the jobs the game used to have is not an offer any more.
  const mission = findMission(missionId);
  if (!mission || mission.retired) return null;
  const basePayout = int(data.basePayout, printedPayout(mission));
  // The broker is stored rather than re-derived: the person who made the offer
  // has to still be the person you are arguing with two turns later.
  const stored =
    typeof data.brokerKey === "string" && typeof data.brokerName === "string"
      ? {
          key: data.brokerKey,
          name: data.brokerName,
          standing: typeof data.brokerLine === "string" ? data.brokerLine : "",
        }
      : null;
  const offer = missionOffer(mission);
  // Older authored offers saved the book citation as the broker’s description.
  const legacyCredit =
    mission.offer && stored?.standing === mission.source && stored.name === mission.patron;
  return {
    situationKey: situation.key,
    missionId,
    ...(situation.dueDay !== undefined ? { dueDay: situation.dueDay } : {}),
    mission,
    offer: offerThrough(offer, legacyCredit ? null : stored),
    ...(legacyCredit && stored && { credit: stored }),
    terms: {
      basePayout,
      payout: int(data.payout, basePayout),
      asked: asks(data.asked),
      learned: asks(data.learned),
    },
  };
}

/** The live hook on a campaign's books, if there is one. */
export function liveHookSituation(situations: LifeSituation[]): LifeSituation | null {
  return situations.find((s) => s.category === "hook" && s.status === "live") ?? null;
}

/** The row a hook is persisted as. The mission id is the load-bearing field. */
export function hookUpsert(
  situationKey: string,
  mission: Mission,
  offer: MissionOffer,
  terms: HookTerms,
  dueDay?: number,
): SituationUpsert {
  return {
    situationKey,
    category: "hook",
    title: mission.title,
    summary: offer.pitch,
    npcKey: offer.brokerKey,
    status: "live",
    severity: 3,
    ...(dueDay !== undefined ? { dueDay } : {}),
    data: {
      missionId: mission.id,
      basePayout: terms.basePayout,
      payout: terms.payout,
      asked: terms.asked,
      learned: terms.learned,
      brokerKey: offer.brokerKey,
      brokerName: offer.brokerName,
      brokerLine: offer.brokerLine,
    } as unknown as Json,
  };
}

/**
 * A stable key for one broker offering one job. Keyed by the mission rather than
 * the day so an offer turned down never has its record overwritten by the next
 * call from the same fixer.
 */
export function hookKeyFor(offer: MissionOffer, missionId: string): string {
  return `hook_${offer.brokerKey}_${missionId}`;
}

// ---------------------------------------------------------------------------
// The job waiting on the wire.
// ---------------------------------------------------------------------------

/** The job currently on the wire, by its seed or its id, or null when none is stored. */
export function nextJobFrom(flags: CampaignFlag[]): number | string | null {
  const row = flags.find((f) => f.flag === NEXT_JOB_SEED_FLAG);
  const value = row?.value;
  if (typeof value === "number" && Number.isFinite(value)) return value >>> 0;
  if (typeof value === "string" && isTale(value)) return value;
  return null;
}

/**
 * Who is actually bringing this job.
 *
 * A generated job comes with a fixer from its own content pool, which is fine
 * for a campaign with nobody in it. A campaign with a standing cast has a fixer
 * already: the one whose number the character has, who keeps their disposition
 * and their history. That person brings the work instead, so jobs arrive from
 * someone the player knows rather than from a new name every time.
 *
 * Only the voice on the phone changes, and its name in the pitch. The job, the client
 * and what is waiting are the mission's, untouched.
 */
export function offerThrough(
  offer: MissionOffer,
  broker: Pick<CastMember, "key" | "name" | "standing"> | null,
): MissionOffer {
  if (!broker) return offer;
  return {
    ...offer,
    // Whoever the content had in mind is nobody this campaign has met.
    pitch: offer.pitch.replaceAll(offer.brokerName, broker.name),
    brokerName: broker.name,
    brokerKey: broker.key,
    brokerLine: broker.standing,
  };
}

/** The public half of a job: what a broker would say out loud. It is named by its seed, or
 * by its own id when it is one that was written. */
export function wireOfferFor(
  job: number | string,
  broker: Pick<CastMember, "key" | "name" | "standing"> | null = null,
  places: Record<string, PlaceState> = {},
  /**
   * How much of a local the character is, asked by district. Given as a lookup
   * rather than a number because the offer picks the place: the caller knows
   * the character, this knows the address, and neither has to learn the other.
   *
   * Without it an offer in the character's own neighbourhood read exactly like
   * one across the city — which is the moment being a local should be worth
   * something, before they have accepted anything.
   */
  localExpertIn: (districtKey: string) => number = () => 0,
): { missionId: string; wire: LifeWireOffer } {
  const missionId = typeof job === "string" ? job : jobIdForSeed(job);
  const mission = getMission(missionId);
  const offer = offerThrough(missionOffer(mission), broker);
  // What the character already knows about the building — because they have
  // been there, or because it is on their own streets. Absent for somewhere
  // they have never set foot and are a stranger to, which is the honest answer
  // rather than an empty readout.
  const district = offer.placeKey ? districtOfPlace(offer.placeKey) : undefined;
  const intel = offer.placeKey
    ? placeIntel(offer.placeKey, places[offer.placeKey], district ? localExpertIn(district.key) : 0)
    : null;
  return {
    missionId,
    wire: {
      title: mission.title,
      brokerName: offer.brokerName,
      brokerKey: offer.brokerKey,
      brokerLine: offer.brokerLine,
      district: offer.district,
      ...(offer.placeName ? { placeName: offer.placeName } : {}),
      ...(intel?.known.length ? { familiar: intel.known } : {}),
      pitch: offer.pitch,
      ask: offer.ask,
      payout: printedPayout(mission),
    },
  };
}

/** A fresh offer, at its printed terms. */
export function offerTerms(mission: Mission): HookTerms {
  return startingTerms(printedPayout(mission));
}

// ---------------------------------------------------------------------------
// Negotiation prompts, tagged on the way out and read on the way back.
// ---------------------------------------------------------------------------

export type HookAskTag = { ask: HookAsk; situationKey: string };

/** The negotiation a check prompt belongs to, or null for an ordinary check. */
export function askTagFrom(event: CampaignEvent | undefined): HookAskTag | null {
  const data = (event?.data ?? {}) as { negotiation?: unknown };
  const tag = data.negotiation as { ask?: unknown; situationKey?: unknown } | undefined;
  if (!tag || typeof tag !== "object") return null;
  const ask = tag.ask;
  const situationKey = tag.situationKey;
  if (typeof situationKey !== "string") return null;
  if (ask !== "pay" && ask !== "patron" && ask !== "risk") return null;
  return { ask, situationKey };
}

/** Match the model's reading against the player's words on both paths. */
export {
  acceptsWork as saidYes,
  declinesWork as saidNo,
  leavesWork as droppedIt,
} from "./jobIntent";

export type JobSeedFilter = {
  reader?: boolean;
  offered?: ReadonlySet<string>;
  /** The work this crew gets offered (`jobTierFor`). */
  tier: JobTier;
  /** Factions hostile to the character: they do not hire them. */
  hostile: Set<FactionId>;
  /** Whoever is ringing about it: whose work they have, and whose they never would. */
  from?: { from: FactionId | null; not: FactionId | null };
};

/** An unquoted pickup has to be drawable for this character right now.
 * A district is a preference. A faction that won't hire, the crew's tier
 * and a Netrunner's first reader are eligibility. */
export function fitsPickup(mission: Mission, filter?: JobSeedFilter) {
  if (mission.retired || filter?.offered?.has(mission.id)) return false;
  const employer = findFactionIn(mission.offer?.patronOrg);
  if (employer && (filter?.hostile.has(employer) || filter?.from?.not === employer)) return false;
  if (filter && !missionFitsTier(mission, filter.tier)) return false;
  if (!filter?.reader) return true;
  const file = jobFile(mission);
  return !!file && !!readerAt(file, [], 1, file.placeKey);
}

/** One seed in fourteen names a job there still is, so this many looks always find a few that
 * fit. Each look is arithmetic. */
const SEED_CANDIDATES = 600;

/** The seed of the next quick job: the crew's own kind of work, on ground they know if there is
 * any, and any at all before none. A seed is chosen, never a job edited, so a stored id still
 * names the same job. Nobody hostile to them hires them, unless there is nobody else. */
export function pickJobSeed(
  knownDistricts: Set<string>,
  rng: RNG = Math.random,
  filter?: JobSeedFilter,
): number {
  let local: number | null = null;
  let wired: number | null = null;
  let fits: number | null = null;
  let hires: number | null = null;
  const side = filter?.from?.from ?? null;
  let any: number | null = null;
  for (let i = 0; i < SEED_CANDIDATES; i++) {
    const seed = rollJobSeed(rng);
    const mission = generateJob(seed);
    if (mission.retired || filter?.offered?.has(mission.id)) continue;
    any ??= seed;
    const faction = findFactionIn(mission.offer?.patronOrg ?? null);
    if (faction !== null && (filter?.hostile.has(faction) || faction === filter?.from?.not))
      continue;
    hires ??= seed;
    if (filter && !missionFitsTier(mission, filter.tier)) continue;
    // Their own people's work, if there is any.
    if (side && i < SEED_CANDIDATES / 2 && faction !== side) continue;
    const familiar = knownDistricts.has(mission.offer?.districtKey ?? "");
    if (filter?.reader) {
      const file = jobFile(mission);
      if (file && readerAt(file, [], 1, file.placeKey)) {
        if (familiar) return seed;
        wired ??= seed;
      }
      if (familiar) local ??= seed;
    } else if (familiar) return seed;
    fits ??= seed;
  }
  // Sparse combinations (especially a reader at the highest tier) sometimes
  // have no match in a random sample. A bounded scan makes the fallback
  // stable on reload and also works with a die that always says the same thing.
  if (filter && (filter.reader ? wired === null : fits === null)) {
    for (let seed = 0; seed < SEED_CANDIDATES * 10; seed++) {
      if (fitsPickup(generateJob(seed), filter)) return seed;
    }
  }
  // A die that only ever comes up one way still gets a job.
  let next = rollJobSeed(rng);
  while (any === null) {
    next = (next + 1) >>> 0;
    const mission = generateJob(next);
    if (!mission.retired && !filter?.offered?.has(mission.id)) any = next;
  }
  return wired ?? local ?? fits ?? hires ?? any;
}

/** A negotiation has a fixed cost and a single attempt at each question. */
export function negotiationStakes(ask: HookAsk) {
  const cost = formatDuration(hookAskSpec(ask).minutes);
  const win = {
    pay: "A higher fee.",
    patron: "Find out who’s paying.",
    risk: "Learn what’s waiting there.",
  }[ask];
  const lose =
    ask === "risk" ? "No lead. You can only ask once." : "A refusal can cost you goodwill.";
  return { win, lose: `${lose} Either way, ${cost}.` };
}
