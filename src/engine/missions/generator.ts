/**
 * The quick jobs.
 *
 * A job is a Mission *derived from its own id* rather than stored: `job-7f3a2b1c` comes out the
 * same every time, so a campaign can name one in mission_id and reload it forever with no
 * migration and no rows. That determinism is the whole contract. Nothing here may read the
 * clock, call Math.random, or depend on anything but the seed and the content pools.
 *
 * One seed in fourteen or so names a job that can be offered: something to be got out of a
 * building with rooms in it, run by the Game Master of Life (`openJob.ts`). The rest named the
 * kinds of job the game used to have. Those keep their titles, so an old campaign's record
 * still reads, and nothing else (`retired.ts`). The order things are drawn in must not change
 * for them either: it is what every stored id means.
 *
 * The prose comes from src/data/missions/job-content.json, which is original writing for this
 * project.
 */
import content from "@/data/missions/job-content.json";
import { seededRng } from "../dice";
import openJobs from "@/data/missions/open-jobs.json";
import { arenaForPlace, tagsOf } from "../places";
import { getDistrict, getPlace } from "../geography";
import { buildForce, forceFor, rollForceSize } from "../threats";
import { stableKey, type Mission } from "../mission";
import type { RNG } from "../types";
import { retiredMission } from "./retired";

/** Ids of generated jobs start with this, so they are recognisable on sight. */
export const GENERATED_JOB_PREFIX = "job-";

/** The id of the one objective every generated job carries: what it was hired for. */
export const JOB_OBJECTIVE = "job_done";
export const RETRIEVAL_DELIVERED = "retrieval_delivered";
export const RETRIEVAL_WITHDREW = "retrieval_withdrew";
/** Where a job stands while the Game Master of Life runs it (`openJob.ts`): one beat, for
 * as long as it takes, however the player goes about it. */
export const OPEN_BEAT = "open";

/** Whether a place could have what they are after in it, and what kind of floor it is. */
function retrievalRecipe(placeKey: string | null) {
  const tags = placeKey ? tagsOf(placeKey) : [];
  if (
    tags.some((tag) =>
      [
        "housing",
        "container_housing",
        "hospital",
        "clinic",
        "school",
        "garage",
        "rooftop",
      ].includes(tag),
    )
  )
    return null;
  if (tags.includes("warehouse")) return "warehouse";
  if (tags.includes("office")) return "office";
  return null;
}

type Slots = Record<string, string>;

type JobContent = {
  fixers: { name: string; line: string }[];
  patrons: { name: string; org: string }[];
  districts: { key: string; name: string }[];
  targets: { name: string; the: string; why: string }[];
  /** `force` names a template in data/rules/threats.json — read, never drawn. */
  opposition: { name: string; flavour: string; force: string }[];
  /** Only the first is still played. */
  archetypes: { id: string; title: string; objective: string }[];
  rewardBands: { eurobucksPerHead: number; upfront: number }[];
};

const CONTENT = content as unknown as JobContent;

/** Pick one entry deterministically. Throws on an empty pool rather than returning undefined. */
function pick<T>(pool: T[], rng: RNG, what: string): T {
  if (pool.length === 0) throw new Error(`Job content pool "${what}" is empty.`);
  const chosen = pool[Math.floor(rng() * pool.length)];
  if (chosen === undefined) throw new Error(`Job content pool "${what}" produced nothing.`);
  return chosen;
}

/**
 * Fill {slot} placeholders. Throws on a slot the caller did not supply — a
 * template with a typo should fail the test suite, not ship a job describing a
 * mission for "{patron}".
 */
export function fillSlots(template: string, slots: Slots): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = slots[key];
    if (value === undefined) throw new Error(`Job template references unknown slot "{${key}}".`);
    return value;
  });
}

/**
 * Which building in that district the work is actually at.
 *
 * The district was always enough to place a job on the map and never enough to
 * make one land: "a warehouse in Santo Domingo" is a set piece, and "the
 * Greenbox Storage Units" is somewhere the player may already have been. Every
 * location in the atlas is a candidate, so the whole city can host work rather
 * than the few places anybody has written up.
 *
 * Returns null for a district the atlas gives no locations — the Exec Zone has
 * none, and a job there is still a job in the Exec Zone.
 */
function pickPlaceIn(districtKey: string, rng: RNG): string | null {
  const district = getDistrict(districtKey);
  if (!district?.locations.length) return null;
  const index = Math.floor(rng() * district.locations.length);
  return district.locations[Math.min(index, district.locations.length - 1)]?.key ?? null;
}

/** A stable job id for a seed. */
export function jobIdForSeed(seed: number): string {
  return `${GENERATED_JOB_PREFIX}${(seed >>> 0).toString(16).padStart(8, "0")}`;
}

/** True when an id names a generated job rather than an authored mission. */
export function isGeneratedJobId(id: string): boolean {
  return seedFromJobId(id) !== null;
}

/** The seed inside a generated job id, or null if this is not one. */
export function seedFromJobId(id: string): number | null {
  if (!id.startsWith(GENERATED_JOB_PREFIX)) return null;
  const hex = id.slice(GENERATED_JOB_PREFIX.length);
  if (!/^[0-9a-f]{8}$/.test(hex)) return null;
  return parseInt(hex, 16) >>> 0;
}

/**
 * Build the job for a seed. Deterministic: the same seed always yields the same
 * mission, which is what lets a campaign store only the id.
 */
export function generateJob(seed: number): Mission {
  const rng = seededRng(seed >>> 0);

  // Order matters: every draw advances the stream, so re-ordering these lines
  // changes every previously generated job. Append new draws at the end.
  const archetype = pick(CONTENT.archetypes, rng, "archetypes");
  const patron = pick(CONTENT.patrons, rng, "patrons");
  const district = pick(CONTENT.districts, rng, "districts");
  const target = pick(CONTENT.targets, rng, "targets");
  const opposition = pick(CONTENT.opposition, rng, "opposition");
  const fixer = pick(CONTENT.fixers, rng, "fixers");
  const reward = pick(CONTENT.rewardBands, rng, "rewardBands");
  const forceSize = rollForceSize(rng);
  let placeKey = pickPlaceIn(district.key, rng);

  const id = jobIdForSeed(seed);
  const slots: Slots = { district: district.name, target: target.name, why: target.why };
  const gone = () => retiredMission(id, fillSlots(archetype.title, slots));

  // The witness is a person, with a different recovery problem from a physical object.
  if (archetype.id !== "retrieval" || !target.the.startsWith("the ")) return gone();
  const sites = getDistrict(district.key)?.locations.filter((site) => retrievalRecipe(site.key));
  placeKey = retrievalRecipe(placeKey) ? placeKey : (sites?.[seed % sites.length]?.key ?? null);
  // Somewhere with rooms to keep it in and a floor to fight on.
  if (!placeKey || !retrievalRecipe(placeKey) || !arenaForPlace(placeKey).endsWith("_interior"))
    return gone();

  const item = target.name.replace(/^(a|an) /, "the ");
  const placeName = getPlace(placeKey)?.name ?? district.name;
  /** What the offer says: where it is, and for how long it is any use. */
  const pitched = (template: string, place = placeName) =>
    fillSlots(template, { ...slots, place, days: String(openJobs.days) });
  const force = forceFor(opposition.force);

  return {
    id,
    retrieval: {
      item,
      open: {
        seed: seed >>> 0,
        target: target.name,
        the: target.the,
        crew: opposition.name,
        fee: reward.eurobucksPerHead,
      },
    },
    title: pitched(openJobs.title, placeName.replace(/^The /, "")),
    subtitle: `${patron.name} — ${district.name}`,
    source: "Procedurally generated job",
    patron: `${patron.name} (${patron.org}), through ${fixer.name} — ${fixer.line}`,
    offer: {
      brokerName: fixer.name,
      brokerKey: stableKey(fixer.name),
      brokerLine: fixer.line,
      patronName: patron.name,
      patronOrg: patron.org,
      district: district.name,
      districtKey: district.key,
      placeKey,
      placeName,
      // Whoever is asked about the risk says what it is, and how many.
      opposition: `${opposition.name}, ${forceSize === "small" ? "two" : "three"} of them, sitting on it day and night — ${opposition.flavour}`,
      pitch: pitched(openJobs.pitch),
      ask: fillSlots(archetype.objective, slots),
    },
    reward: { ...reward },
    force: { forceKey: force.key, size: forceSize, members: buildForce(force, forceSize) },
    startBeatId: "background",
    beats: [
      {
        id: "background",
        type: "background",
        title: "The Offer",
        gmBrief: `The fixer has hired the Edgerunner to retrieve ${item} from ${placeName}.`,
        objectives: [{ key: JOB_OBJECTIVE, text: fillSlots(archetype.objective, slots) }],
        exits: [{ to: OPEN_BEAT, label: "Take the job" }],
      },
      {
        id: OPEN_BEAT,
        type: "dev",
        title: "On the job",
        gmBrief: `The Edgerunner is out to get ${item} from ${placeName}.`,
        exits: [
          {
            to: "resolution",
            label: "Deliver the item",
            requires: [RETRIEVAL_DELIVERED],
            sets: [RETRIEVAL_DELIVERED],
            completes: [JOB_OBJECTIVE],
          },
          {
            to: "withdrawn",
            label: "Report the withdrawal",
            requires: [RETRIEVAL_WITHDREW],
            sets: [RETRIEVAL_WITHDREW],
            fails: [JOB_OBJECTIVE],
          },
        ],
      },
      {
        id: "withdrawn",
        type: "resolution",
        title: "Empty-handed",
        gmBrief: `The fixer hears that ${item} stayed behind.`,
        exits: [],
      },
      {
        id: "resolution",
        type: "resolution",
        title: "Payday",
        gmBrief: `${patron.name} gets ${item} and pays what was agreed.`,
        exits: [],
      },
    ],
  };
}

/** Regenerate the job an id names. Null when the id is not a generated one. */
export function jobFromId(id: string): Mission | null {
  const seed = seedFromJobId(id);
  return seed === null ? null : generateJob(seed);
}

/**
 * A seed for a job nobody has played yet. This is the one place randomness is
 * allowed in: the seed is drawn once, then everything downstream is derived
 * from it. Callers persist the resulting id.
 */
export function rollJobSeed(rng: RNG = Math.random): number {
  return Math.floor(rng() * 0x100000000) >>> 0;
}
