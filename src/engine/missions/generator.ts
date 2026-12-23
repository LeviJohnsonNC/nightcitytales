/**
 * Procedural job generation.
 *
 * A generated job is a Mission like any other: the same beat graph the runtime
 * already walks, so nothing downstream knows the difference. The only new idea
 * is that it is *derived from its own id* rather than stored — `job-7f3a2b1c`
 * regenerates byte-identical every time, so a campaign can reference one in
 * mission_id (free text) and reload it forever with no migration and no rows.
 *
 * That determinism is the whole contract. Nothing here may read the clock, call
 * Math.random, or depend on anything but the seed and the content pools.
 *
 * The prose comes from src/data/missions/job-content.json, which is original
 * writing for this project — unlike the authored missions, it cites no book,
 * because there is none behind it.
 */
import { dispatchOffice, investigationEndings } from "./investigation";
import content from "@/data/missions/job-content.json";
import { seededRng } from "../dice";
import openJobs from "@/data/missions/open-jobs.json";
import { arenaForPlace, tagsOf } from "../places";
import { getDistrict, getPlace } from "../geography";
import { DIFFICULTY_VALUES } from "../checkDV";
import { SKILLS } from "../rulesData";
import { buildForce, forceFor, rollForceSize } from "../threats";
import {
  advance,
  stableKey,
  type Beat,
  type BeatCheck,
  type BeatExit,
  type Mission,
  type MissionRuntime,
} from "../mission";
import type { BeatTruth } from "../truth";
import type { RNG } from "../types";

/** Ids of generated jobs start with this, so they are recognisable on sight. */
export const GENERATED_JOB_PREFIX = "job-";

/** The id of the one objective every generated job carries: what it was hired for. */
export const JOB_OBJECTIVE = "job_done";
export const RETRIEVAL_BEAT = "climax";
export const RETRIEVAL_DELIVERED = "retrieval_delivered";
export const RETRIEVAL_WITHDREW = "retrieval_withdrew";
/** Where a job stands while the Game Master of Life runs it (`openJob.ts`): one beat, for
 * as long as it takes, however the player goes about it. */
export const OPEN_BEAT = "open";

/** The offer and the on-site briefing each wait for the player's choice. */
export function isRetrievalBriefing(mission: Mission | null | undefined, beatId?: string | null) {
  return !!mission?.retrieval && (beatId === mission.startBeatId || beatId === "complication");
}

export function isRetrievalClimax(mission: Mission | null | undefined, beatId?: string | null) {
  return !!mission?.retrieval && beatId === RETRIEVAL_BEAT;
}

export function isSiteCombatBriefing(mission: Mission | null | undefined, beatId?: string | null) {
  return (
    isRetrievalBriefing(mission, beatId) ||
    (!!mission?.extraction && beatId === mission.startBeatId)
  );
}

export function isSiteCombatClimax(mission: Mission | null | undefined, beatId?: string | null) {
  return isRetrievalClimax(mission, beatId) || (!!mission?.extraction && beatId === RETRIEVAL_BEAT);
}

/** The terminal battlefield result or the verified quiet check unlocks the report. */
export function resolveSiteCombat(mission: Mission, runtime: MissionRuntime, delivered: boolean) {
  if (!isSiteCombatClimax(mission, runtime.currentBeatId) || runtime.status !== "active")
    throw new Error("This job is not at its battlefield objective.");
  return advance(
    mission,
    {
      ...runtime,
      flags: [...runtime.flags, delivered ? RETRIEVAL_DELIVERED : RETRIEVAL_WITHDREW],
    },
    delivered ? "resolution" : "withdrawn",
  );
}

export function resolveRetrieval(mission: Mission, runtime: MissionRuntime, delivered: boolean) {
  if (!mission.retrieval) throw new Error("This job has no retrieval objective.");
  return resolveSiteCombat(mission, runtime, delivered);
}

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

function extractionRecipe(placeKey: string | null) {
  const recipe = retrievalRecipe(placeKey);
  // A warehouse tag can describe the goods a shop distributes or a building's
  // former use. Use an industrial floor where the offered escort can take place.
  if (
    recipe === "warehouse" &&
    placeKey &&
    tagsOf(placeKey).some((tag) => ["market", "ripperdoc", "factory"].includes(tag))
  )
    return null;
  return recipe;
}

type Slots = Record<string, string>;

type Approach = {
  id: string;
  label: string;
  flag: string;
  brief: string;
  checks: BeatCheck[];
};

type Archetype = {
  id: string;
  title: string;
  objective: string;
  background: string;
  backgroundBrief: string;
  hookBrief: string;
  legworkBrief: string;
  approaches: Approach[];
  complicationBrief: string;
  complicationChecks: BeatCheck[];
  climaxBrief: string;
  resolutionBrief: string;
  /**
   * The concealed half of each beat, keyed by beat id.
   *
   * The twists used to live in the briefs, which reach the model every turn of
   * the beat — so the narrator knew the client was dirty while it was still
   * pitching the job. These are withheld until found; see `truth.ts`.
   */
  beatTruths?: Record<string, BeatTruth[]>;
};

type JobContent = {
  investigationSources: string[];
  fixers: { name: string; line: string }[];
  patrons: { name: string; org: string; style: string; tell: string }[];
  districts: { key: string; name: string; colour: string }[];
  targets: { name: string; the: string; why: string }[];
  /** `force` names a template in data/rules/threats.json — read, never drawn. */
  opposition: { name: string; flavour: string; force: string }[];
  archetypes: Archetype[];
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

const PUBLISHED_DVS = new Set(DIFFICULTY_VALUES.map((band) => band.dv));
const SKILL_NAMES = new Set(SKILLS.map((skill) => skill.name));

/** Copy a check through, verifying it names a printed Skill and a published DV. */
function checkFrom(check: BeatCheck, where: string): BeatCheck {
  if (!SKILL_NAMES.has(check.skill)) {
    throw new Error(`Job content ${where} names an unprinted Skill "${check.skill}".`);
  }
  if (!PUBLISHED_DVS.has(check.dv)) {
    throw new Error(`Job content ${where} uses DV ${check.dv}, which is not on the printed table.`);
  }
  return { skill: check.skill, dv: check.dv, ...(check.note ? { note: check.note } : {}) };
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
  // APPENDED LAST, deliberately. Every draw above consumes from the same
  // stream, so inserting this anywhere earlier would change the title, patron,
  // district and opposition of every job every previously stored id names.
  // Adding to the end only extends the stream: nothing before it moves.
  const forceSize = rollForceSize(rng);
  // APPENDED AFTER forceSize, for the same reason it was appended after
  // everything else: extending the stream leaves every draw above it untouched,
  // so a job id stored before this existed still names the same job — it simply
  // also names the building now.
  let placeKey = pickPlaceIn(district.key, rng);
  let retrieval: Mission["retrieval"];
  // The witness is a person, with a different recovery problem from a physical object.
  if (archetype.id === "retrieval" && target.the.startsWith("the ")) {
    const sites = getDistrict(district.key)?.locations.filter((site) => retrievalRecipe(site.key));
    const site = retrievalRecipe(placeKey) ? placeKey : (sites?.[seed % sites.length]?.key ?? null);
    const recipe = retrievalRecipe(site);
    if (site && recipe) {
      placeKey = site;
      retrieval = {
        recipe,
        item: target.name.replace(/^(a|an) /, "the "),
        // Somewhere with rooms to keep it in and a floor to fight on.
        ...(arenaForPlace(site).endsWith("_interior") && {
          open: {
            seed: seed >>> 0,
            target: target.name,
            the: target.the,
            crew: opposition.name,
            fee: reward.eurobucksPerHead,
          },
        }),
      };
    }
  }

  let extraction: Mission["extraction"];
  if (archetype.id === "extraction") {
    const siteSeed = seed >>> 0;
    const sites = getDistrict(district.key)?.locations ?? [];
    const offices = sites.filter((site) => extractionRecipe(site.key) === "office");
    const warehouses = sites.filter((site) => extractionRecipe(site.key) === "warehouse");
    const fallback = offices.length ? offices : warehouses;
    const site = extractionRecipe(placeKey)
      ? placeKey
      : (fallback[siteSeed % fallback.length]?.key ?? null);
    const recipe = extractionRecipe(site);
    if (site && recipe) {
      placeKey = site;
      const contacts = ["Mara Vale", "Ren Sato", "Tessa Rook"];
      extraction = { contact: contacts[siteSeed % contacts.length]!, recipe };
    }
  }

  const placeName = placeKey ? getPlace(placeKey)?.name : undefined;
  const extractionBrief = extraction
    ? `${extraction.contact} wants out and is waiting ${extraction.recipe === "warehouse" ? "in the warehouse rack hall" : "in the work area"} at ${placeName} in ${district.name}. Get them outside alive.`
    : null;
  const investigation =
    archetype.id === "investigation"
      ? {
          source: pick(CONTENT.investigationSources, rng, "investigationSources"),
          subject: target.the,
        }
      : undefined;

  const slots: Slots = {
    patron: patron.name,
    org: patron.org,
    tell: patron.tell,
    district: district.name,
    colour: district.colour,
    target: target.name,
    the: target.the,
    why: target.why,
    opposition: opposition.name,
    oppositionFlavour: opposition.flavour,
    fixer: fixer.name,
    fixerLine: fixer.line,
  };
  const fill = (template: string) => fillSlots(template, slots);
  /** What the offer of a job run in Life says: where it is, and for how long it is any use. */
  const pitched = (template: string, place = placeName ?? district.name) =>
    fillSlots(template, { ...slots, place, days: String(openJobs.days) });

  const [first, second] = archetype.approaches;
  if (!first || !second) {
    throw new Error(`Archetype "${archetype.id}" needs two approaches to branch on.`);
  }

  const approachBeat = (approach: Approach): Beat => ({
    id: approach.id,
    type: "dev",
    title: fill(approach.label),
    gmBrief:
      retrieval && approach.id === "recon"
        ? `Take a quick look at the entrances and guard sightlines from outside ${placeName}. On a failed check, you leave without a clear read of the approach.`
        : fill(approach.brief),
    checks: approach.checks.map((c) => checkFrom(c, `${archetype.id}.${approach.id}`)),
    exits: [{ to: "complication", label: "Move on what you found" }],
  });

  /** A beat's withheld facts, with the same substitutions its brief gets. */
  const truthsFor = (beatId: string): { truths: BeatTruth[] } | Record<string, never> => {
    const declared = archetype.beatTruths?.[beatId];
    if (!declared?.length) return {};
    return {
      truths: declared.map((truth) => ({
        ...truth,
        fact: fill(truth.fact),
      })),
    };
  };

  /** The two ways a retrieval is over, from wherever it was decided. */
  const retrievalEndings: BeatExit[] = [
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
  ];

  const force = forceFor(opposition.force);
  const members = buildForce(force, forceSize);
  const beats: Beat[] = [
    {
      id: "background",
      type: "background",
      title: "The Offer",
      ...(retrieval
        ? {
            playerBrief: `Your fixer hired you to bring back ${retrieval.item}. The pickup is at ${placeName} in ${district.name}.`,
            gmBrief: `The fixer has already hired the Edgerunner to retrieve ${retrieval.item} from ${placeName}.`,
          }
        : {
            readAloud: fill(archetype.background),
            gmBrief: fill(archetype.backgroundBrief),
            ...truthsFor("background"),
          }),
      // Keyed rather than positional so the climax can name it: an id of
      // "background.0" re-points the moment an archetype declares a second
      // objective above it.
      objectives: [{ key: JOB_OBJECTIVE, text: fill(archetype.objective) }],
      exits: [
        { to: "hook", label: retrieval ? `Go to ${placeName}` : "Take the job" },
        ...(retrieval?.open ? [{ to: OPEN_BEAT, label: "Take the job" }] : []),
      ],
    },
    {
      id: "hook",
      type: "hook",
      title: retrieval ? "At the site" : "The Meeting",
      ...(retrieval
        ? {
            gmBrief: `The Edgerunner has reached ${placeName}. Establish the exterior and lead into legwork. The fixer already gave the assignment.`,
          }
        : { gmBrief: fill(archetype.hookBrief), ...truthsFor("hook") }),
      exits: [{ to: "legwork", label: "Start the legwork" }],
    },
    {
      id: "legwork",
      type: "dev",
      title: "Legwork",
      ...(investigation
        ? {
            playerBrief: `Where was ${investigation.subject} last seen? And who stood to profit from the disappearance?`,
          }
        : {}),
      gmBrief: fill(archetype.legworkBrief),
      exits: [
        { to: first.id, label: fill(first.label), sets: [first.flag] },
        { to: second.id, label: fill(second.label), sets: [second.flag] },
      ],
    },
    approachBeat(first),
    approachBeat(second),
    {
      id: "complication",
      type: "cliff",
      title: retrieval ? "The pickup" : "It Goes Sideways",
      ...(investigation
        ? {
            playerBrief: `A call comes in from dispatch. “${investigation.source} here. I've got the original paperwork on ${investigation.subject}. Meet me at the transfer desk. The cleanup crew's already on the way.”`,
          }
        : {}),
      ...(retrieval
        ? {
            playerBrief: `You have a window to move. Your target is ${retrieval.item}, still inside ${placeName}. One guard is watching the pickup point.`,
          }
        : {
            ...truthsFor("complication"),
            checks: archetype.complicationChecks.map((c) =>
              checkFrom(c, `${archetype.id}.complication`),
            ),
            opposition: [`${opposition.name} — ${opposition.flavour}`],
          }),
      gmBrief: retrieval
        ? `The item remains at its pickup point inside ${placeName} under one guard’s watch.`
        : investigation
          ? `${fill(archetype.complicationBrief)} ${investigation.source} calls from dispatch. They kept the original transfer order and can tell the runner where to find it.`
          : fill(archetype.complicationBrief),
      exits: [{ to: "climax", label: "See it through" }],
    },
    {
      id: "climax",
      type: "climax",
      title: "The Hard Part",
      ...(investigation ? { scene: dispatchOffice(investigation.source, members) } : {}),
      gmBrief: retrieval
        ? `One guard is posted near ${retrieval.item}. Recover it and get out.`
        : fill(archetype.climaxBrief),
      ...(!retrieval ? { opposition: [`${opposition.name} — ${opposition.flavour}`] } : {}),
      encounter: true,
      exits: retrieval
        ? retrievalEndings
        : investigation
          ? [{ to: "evidence", label: "Secure the evidence", completes: [JOB_OBJECTIVE] }]
          : [{ to: "resolution", label: "Finish it", completes: [JOB_OBJECTIVE] }],
    },
    ...(investigation ? investigationEndings(investigation, patron.name) : []),
    ...(retrieval?.open
      ? [
          {
            id: OPEN_BEAT,
            type: "dev" as const,
            title: "On the job",
            playerBrief: `Bring back ${retrieval.item}. It is somewhere inside ${placeName}, in ${district.name}.`,
            gmBrief: `The Edgerunner is out to get ${retrieval.item} from ${placeName}.`,
            exits: retrievalEndings,
          },
        ]
      : []),
    ...(retrieval
      ? [
          {
            id: "withdrawn",
            type: "resolution" as const,
            title: "Empty-handed",
            gmBrief: `The fixer hears that ${retrieval.item} stayed behind.`,
            exits: [],
          },
        ]
      : []),
    {
      id: "resolution",
      type: "resolution",
      title: "Payday",
      gmBrief: fill(archetype.resolutionBrief),
      exits: [],
    },
  ];

  const extractionBeats: Beat[] | undefined =
    extraction && extractionBrief
      ? [
          {
            id: "background",
            type: "background",
            title: "The Offer",
            playerBrief: extractionBrief,
            gmBrief: extractionBrief,
            objectives: [{ key: JOB_OBJECTIVE, text: `Get ${extraction.contact} outside alive` }],
            exits: [{ to: RETRIEVAL_BEAT, label: `Go to ${placeName}` }],
          },
          {
            id: RETRIEVAL_BEAT,
            type: "climax",
            title: "Get them out",
            gmBrief: extractionBrief,
            encounter: true,
            exits: [
              {
                to: "resolution",
                label: "Report the escape",
                requires: [RETRIEVAL_DELIVERED],
                completes: [JOB_OBJECTIVE],
              },
              {
                to: "withdrawn",
                label: "Report back to the fixer",
                requires: [RETRIEVAL_WITHDREW],
                fails: [JOB_OBJECTIVE],
              },
            ],
          },
          {
            id: "withdrawn",
            type: "resolution",
            title: "The contact stayed behind",
            gmBrief: `Report what happened to ${extraction.contact}.`,
            exits: [],
          },
          {
            id: "resolution",
            type: "resolution",
            title: "Payday",
            gmBrief: `${extraction.contact} got out alive. The fixer pays the agreed fee.`,
            exits: [],
          },
        ]
      : undefined;

  return {
    id: jobIdForSeed(seed),
    ...(extraction ? { extraction } : {}),
    ...(retrieval ? { retrieval } : {}),
    title: retrieval?.open
      ? pitched(openJobs.title, placeName?.replace(/^The /, ""))
      : fill(archetype.title),
    subtitle: `${patron.name} — ${district.name}`,
    ...(investigation ? { investigation } : {}),
    source: "Procedurally generated job",
    patron: `${patron.name} (${patron.org}), through ${fixer.name} — ${fixer.line}`,
    // The offer is READ off the same draws the beats are built from, so what is
    // pitched on the phone and what is waiting in the warehouse can never
    // disagree. Nothing here draws from the rng: adding a draw would change
    // every job every previously generated id names.
    offer: {
      brokerName: fixer.name,
      brokerKey: stableKey(fixer.name),
      brokerLine: fixer.line,
      patronName: patron.name,
      patronOrg: patron.org,
      district: district.name,
      districtKey: district.key,
      ...(placeKey ? { placeKey, placeName: placeName ?? "" } : {}),
      opposition: extraction
        ? "One guard is on site."
        : retrieval?.open
          ? // Whoever is asked about the risk says what it is, and how many.
            `${opposition.name}, ${forceSize === "small" ? "two" : "three"} of them, sitting on it day and night — ${opposition.flavour}`
          : retrieval
            ? "One guard is watching the pickup point."
            : `${opposition.name} — ${opposition.flavour}`,
      pitch:
        extractionBrief ?? (retrieval?.open ? pitched(openJobs.pitch) : fill(archetype.background)),
      ask: extraction ? `Get ${extraction.contact} outside alive` : fill(archetype.objective),
    },
    reward: {
      ...reward,
      ...(!retrieval && !extraction
        ? { notes: `${reward.upfront}eb on the handshake, the rest on delivery.` }
        : {}),
    },
    force: { forceKey: force.key, size: forceSize, members },
    startBeatId: "background",
    beats: extractionBeats ?? beats,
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
