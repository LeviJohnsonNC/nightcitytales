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
import {
  districtOfPlace,
  findFactionIn,
  generateJob,
  isOpenJob,
  isTale,
  missionFitsTier,
  getMission,
  placeIntel,
  jobIdForSeed,
  WAREHOUSE_MANIFEST,
  LAST_CALL_SITES,
  lastCallId,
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

  let mission: Mission;
  try {
    mission = getMission(missionId);
  } catch {
    return null;
  }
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
  broker: CastMember | null = null,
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
  warehouseAvailable = false,
  lastCallAvailable = false,
): { missionId: string; wire: LifeWireOffer } {
  const drawn = (seed: number) =>
    // A job the Game Master of Life can run is never swapped for one it cannot.
    isOpenJob(generateJob(seed))
      ? jobIdForSeed(seed)
      : warehouseAvailable && seed % 4 === 0
        ? WAREHOUSE_MANIFEST.id
        : lastCallAvailable && (seed >>> 0) % 8 === 6
          ? lastCallId(LAST_CALL_SITES[(seed >>> 3) % LAST_CALL_SITES.length]!)
          : jobIdForSeed(seed);
  const missionId = typeof job === "string" ? job : drawn(job);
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

/** Words somebody uses to take a job. */
const ASSENT =
  /\b(?:i'?m (?:in|on it|your)|we'?re in|count (?:me|us) in|sign me up|i'?ll (?:take|do)|i(?: can)? (?:take|accept|agree)|take the (?:job|work|gig|contract)|accept|deal|shake on it|yes|yeah|yep|yup|sure|ok|okay|fine|all ?right|works for me|on board|let'?s (?:do|go)|got (?:a deal|yourself|yourselves|themsel(?:f|ves)))\b/i;

/**
 * Whether the player's own words could be them taking the job.
 *
 * A job starts because the player says so and never because a narrator does
 * (PRODUCT.md, "The loop"). The GM reads what they meant; this holds that reading to
 * something they typed. Both have to say yes, and the button on the offer always works.
 */
export const saidYes = (typed: string): boolean => ASSENT.test(typed.replace(/[‘’]/g, "'"));

/** Words somebody uses to drop a job they have already taken. */
const DROPPED =
  /\b(?:quit(?:ting)?|drop(?:ping)?|walk(?:ing)? away|give up|giving up|forget (?:it|the|about)|back(?:ing)? out|call(?:ing)? (?:it|the job) off|i'?m (?:out|done)|(?:not|never) (?:doing|going to do|finishing)|bail(?:ing)?|abandon|cancel|leave it|wash my hands|keep(?:ing)? it)\b/i;

/** The same for dropping one: the GM reads what they meant, and this holds it to words. */
export const droppedIt = (typed: string): boolean => DROPPED.test(typed.replace(/[‘’]/g, "'"));

/**
 * How many candidate seeds to look at before settling on one.
 *
 * The wire prefers work on ground the character knows, because "the target is
 * holed up in Coronado Heights" only lands if they have been to Coronado
 * Heights. This is done by CHOOSING AMONG SEEDS rather than by steering the
 * generator: every draw inside generateJob is deterministic from its seed, and
 * biasing the district there would change every job every stored id names.
 *
 * The number is set by the size of the pool it is searching. Six was chosen
 * when the generator drew from eight districts, where a character who knew
 * three of them matched a given seed three times in eight and six looks found
 * one about nineteen times in twenty. The generator now draws from all
 * twenty-four, so the same three districts match one seed in eight, and six
 * looks would find one barely half the time — the preference would still be
 * there and the player would stop being able to feel it.
 *
 * Eighteen restores it: about nine times in ten, which is roughly where it was.
 * Each look is a pure deterministic generateJob, so the cost is arithmetic.
 */
export const SEED_CANDIDATES = 18;

/**
 * How many seeds to look through when the work has to fit a tier as well. A
 * Serious job needs both a top-half fee and a heavy force — about one seed in
 * ten — so eighteen looks would miss it one time in six; sixty-four miss it
 * about one time in a thousand. Each look is still pure arithmetic.
 */
export const TIERED_SEED_CANDIDATES = 64;

export type JobSeedFilter = {
  /** The work this crew gets offered (`jobTierFor`). */
  tier: JobTier;
  /** Factions hostile to the character: they do not hire them. */
  hostile: Set<FactionId>;
};

/** The faction behind a job's employer, when the employer is one. */
function patronFaction(seed: number): FactionId | null {
  return findFactionIn(generateJob(seed).offer?.patronOrg ?? null);
}

/**
 * Draw a seed for the next job, preferring one whose work lands somewhere the
 * character has been.
 *
 * Falls through to the first candidate when nothing matches, which is the
 * common case early on: a character who has been nowhere gets work anywhere,
 * and the city opens up as they do.
 *
 * With a filter, the work also has to be the crew's tier — the fee and the
 * force both — and nobody hostile to them is the employer. Those come first, a
 * familiar district second: getting the right kind of work matters more than
 * where it is. A seed is chosen, never a job edited, so a stored job id still
 * names the same job.
 */
export function pickJobSeed(
  knownDistricts: Set<string>,
  rng: RNG = Math.random,
  filter?: JobSeedFilter,
): number {
  const count = filter ? TIERED_SEED_CANDIDATES : SEED_CANDIDATES;
  const seeds = Array.from({ length: count }, () => rollJobSeed(rng));
  const familiar = (seed: number) => {
    const district = generateJob(seed).offer?.districtKey;
    return district ? knownDistricts.has(district) : false;
  };
  if (!filter) {
    if (!knownDistricts.size) return seeds[0]!;
    return seeds.find(familiar) ?? seeds[0]!;
  }
  const hires = (seed: number) => {
    const faction = patronFaction(seed);
    return faction === null || !filter.hostile.has(faction);
  };
  const fits = seeds.filter(
    (seed) => hires(seed) && missionFitsTier(generateJob(seed), filter.tier),
  );
  return (
    fits.find(familiar) ??
    fits[0] ??
    seeds.find((seed) => hires(seed) && familiar(seed)) ??
    seeds.find(hires) ??
    seeds[0]!
  );
}

/** Set once a quick job Life's own Game Master runs has been offered. Until then the next one
 * always is. */
export const OPEN_JOB_OFFERED = "open_job_offered";
/** One seed in fourteen names such a job, so this many looks always find a few that fit. */
const OPEN_SEED_CANDIDATES = 600;

/** The next job, when it should be one the Game Master of Life runs: the crew's own kind
 * of work first, on ground they know if there is any, and any at all before none. */
export function pickOpenJobSeed(
  knownDistricts: Set<string>,
  rng: RNG,
  filter: JobSeedFilter,
): number {
  let fits: number | null = null;
  let any: number | null = null;
  for (let i = 0; i < OPEN_SEED_CANDIDATES; i++) {
    const seed = rollJobSeed(rng);
    const mission = generateJob(seed);
    if (!isOpenJob(mission)) continue;
    const faction = patronFaction(seed);
    if (faction !== null && filter.hostile.has(faction)) continue;
    any ??= seed;
    if (!missionFitsTier(mission, filter.tier)) continue;
    if (knownDistricts.has(mission.offer?.districtKey ?? "")) return seed;
    fits ??= seed;
  }
  return fits ?? any ?? pickJobSeed(knownDistricts, rng, filter);
}
