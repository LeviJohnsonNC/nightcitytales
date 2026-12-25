/**
 * What the job actually cost, read off the engine's own record.
 *
 * Settlement used to count one thing: Death Saves the engine itself failed.
 * Everything else a job did to the character's standing in Night City — the
 * firefight in a stairwell, the guard who saw their face when the Stealth check
 * came up short, the fact that they called for backup on a public street — left
 * no mark at all. A job you walked away from clean and a job that ended in a
 * shootout settled identically.
 *
 * So this replays the job's own ledger and reports what it finds, in the closed
 * observation vocabulary engine/clocks.ts already prices. Two properties make
 * that safe to trust:
 *
 *  - It reads events the ENGINE wrote — resolved attacks, failed checks, Death
 *    Saves, encounters it started. Not narration. A body the combat engine
 *    dropped is a body whether or not the GM mentioned it, and a model that
 *    forgets to report a firefight cannot make one free.
 *
 *  - It is a floor, not a ceiling. Observations the GM reported DURING the job
 *    were already priced when they happened; this catches what the fiction
 *    failed to mention, and deduplicates against nothing, because the two are
 *    counted on different events.
 *
 * Pure: events in, reports out. No dice, no network, no clock.
 */
import type { Observation } from "./clocks";
import {
  LEDGER_EVENTS,
  payloadOf,
  readAttackEventData,
  readBackupCalledEventData,
  readJobMoved,
  readDeathSaveEventData,
  readSkillCheckEventData,
  readThingWent,
  type HitLocation,
  type AttackEventData,
  type DeathSaveEventData,
} from "./ledger";

/**
 * The slice of a ledger row this module needs.
 *
 * Deliberately structural rather than the backend's row type: the engine may
 * not import from the app, and everything here is readable off any shape that
 * carries a type and a data bag.
 */
export type SettlementEvent = {
  type: string;
  data?: unknown;
};

/** How many of one observation a single job can report. */
export const MAX_PER_OBSERVATION = 4;

/** Shots fired in one job before the street has definitely noticed. */
export const LOUD_SHOT_THRESHOLD = 3;

/**
 * Only this job's events.
 *
 * The ledger belongs to the whole campaign, so counting from the top would
 * charge job three for the bodies of job one. The last `mission_started` is
 * where this job begins.
 */
export function eventsForThisJob<T extends SettlementEvent>(events: T[]): T[] {
  const startedAt = events.map((e) => e.type).lastIndexOf("mission_started");
  return startedAt === -1 ? events : events.slice(startedAt + 1);
}

export type SettlementFinding = {
  observation: Observation;
  /** How many times it happened. */
  count: number;
  /** Why the engine says so, in the player's words. */
  because: string;
};

export type SettlementReadInput = {
  events: SettlementEvent[];
  /** The player's own name, so their Death Saves are not counted as kills. */
  playerName: string;
};

export type JobMechanicalCost = {
  hp: { before: number; after: number; lost: number } | null;
  armor: Array<{
    location: "head" | "body";
    before: number;
    after: number;
    ablated: number;
  }>;
  ammunition: Array<{
    inventoryId: string;
    weapon: string;
    before: number;
    after: number;
    spent: number;
  }>;
  criticalInjuries: number;
};

/**
 * The physical bill from a job, reconstructed from resolved attack events.
 * These values are for the receipt; live HP, SP and ammunition are persisted
 * when the encounter state is saved and remain the canonical current state.
 */
export function readMechanicalCost(input: SettlementReadInput): JobMechanicalCost {
  const events = eventsForThisJob(input.events);

  // Parsed ONCE, through engine/ledger.ts, which is also what combatLog.ts
  // builds with. A field renamed on one side is a type error on the other
  // rather than a row that quietly stops matching.
  const attacks = events
    .filter((event) => event.type === LEDGER_EVENTS.attack)
    .map((event) => readAttackEventData(payloadOf(event)))
    .filter((data): data is AttackEventData => data !== null);

  const playerHits = attacks.filter((data) => data.target === input.playerName);

  const hpRows = playerHits.flatMap((data) =>
    data.hpBefore !== null && data.hpAfter !== null
      ? [{ before: data.hpBefore, after: data.hpAfter }]
      : [],
  );

  const armorByLocation = new Map<
    HitLocation,
    { before: number; after: number; ablated: number }
  >();
  for (const data of playerHits) {
    const { spBefore: before, spAfter: after } = data;
    if (before === null || after === null) continue;
    const prior = armorByLocation.get(data.armorLocation);
    armorByLocation.set(data.armorLocation, {
      before: prior?.before ?? before,
      after,
      ablated: (prior?.ablated ?? 0) + Math.max(0, before - after),
    });
  }

  const ammoByInventory = new Map<
    string,
    { weapon: string; before: number; after: number; spent: number }
  >();
  for (const data of attacks) {
    const ammo = data.ammo;
    if (!ammo) continue;
    const prior = ammoByInventory.get(ammo.inventoryId);
    ammoByInventory.set(ammo.inventoryId, {
      weapon: data.weapon ?? prior?.weapon ?? "Weapon",
      before: prior?.before ?? ammo.before,
      after: ammo.after,
      spent: (prior?.spent ?? 0) + Math.max(0, ammo.before - ammo.after),
    });
  }

  return {
    hp:
      hpRows.length > 0
        ? {
            before: hpRows[0]!.before,
            after: hpRows[hpRows.length - 1]!.after,
            lost: Math.max(0, hpRows[0]!.before - hpRows[hpRows.length - 1]!.after),
          }
        : null,
    armor: [...armorByLocation.entries()].map(([location, value]) => ({ location, ...value })),
    ammunition: [...ammoByInventory.entries()].map(([inventoryId, value]) => ({
      inventoryId,
      ...value,
    })),
    criticalInjuries: playerHits.filter((data) => data.criticalInjury).length,
  };
}

/** Something going up, which nobody for streets round could miss. */
export const isBlast = (e: SettlementEvent) =>
  e.type === LEDGER_EVENTS.coverDamage && readThingWent(e.data)?.went === "blew up";

/** Both the cost and the account need the same categories. Cover attempts
 * have their own receipt. Legacy attacks on people predate the melee tag. */
export function settlementAttackCounts(events: readonly SettlementEvent[]) {
  let shots = 0;
  let melee = 0;
  let cover = 0;
  for (const e of events) {
    // What came of it is not another go at it.
    if (e.type === LEDGER_EVENTS.coverDamage && !readThingWent(e.data)) cover++;
    if (e.type !== LEDGER_EVENTS.attack) continue;
    if (readAttackEventData(payloadOf(e))?.attackStyle === "melee") melee++;
    else shots++;
  }
  return { shots, melee, cover };
}

/**
 * Read a finished job.
 *
 * Every rule here answers "what would somebody watching have been able to
 * tell?", because that is what the observation vocabulary is for.
 */
export function readSettlement(input: SettlementReadInput): SettlementFinding[] {
  const events = eventsForThisJob(input.events);
  const findings: SettlementFinding[] = [];
  const add = (observation: Observation, count: number, because: string) => {
    if (count > 0)
      findings.push({ observation, count: Math.min(count, MAX_PER_OBSERVATION), because });
  };

  // --- bodies -------------------------------------------------------------
  // A failed Death Save on somebody other than the player. The one record of a
  // death that exists whatever the narration said.
  const deathSaves = events
    .filter((e) => e.type === LEDGER_EVENTS.deathSave)
    .map((e) => readDeathSaveEventData(payloadOf(e)))
    .filter((d): d is DeathSaveEventData => d !== null);
  const killed = deathSaves.filter((d) => d.died && d.combatant !== input.playerName).length;
  add("killed", killed, `${killed} died`);

  // --- people who were hurt and lived -------------------------------------
  // Somebody the player hit hard enough to matter who is not among the dead.
  const attacks = events
    .filter((e) => e.type === LEDGER_EVENTS.attack)
    .map((e) => readAttackEventData(payloadOf(e)))
    .filter((d): d is AttackEventData => d !== null);

  const hurt = new Set<string>();
  for (const data of attacks) {
    // `!== true` rather than `!data.hit`: a row that does not say whether it
    // landed is not evidence that it did.
    if (data.hit !== true) continue;
    if (data.attacker !== input.playerName) continue;
    if (data.throughArmor !== null && data.throughArmor > 0) hurt.add(data.target);
  }
  const dead = new Set(deathSaves.filter((d) => d.died).map((d) => d.combatant));
  const wounded = [...hurt].filter((name) => !dead.has(name)).length;
  add("wounded", wounded, `${wounded} wounded`);

  // --- how loudly ---------------------------------------------------------
  // Gunfire in quantity. A single shot in a back room is not the street
  // noticing; a firefight is. Counted on resolved attacks, so a fight the
  // narration skipped over still counts.
  const { shots } = settlementAttackCounts(events);
  if (events.some(isBlast)) add("loud", 1, "something blew up");
  else if (shots >= LOUD_SHOT_THRESHOLD) add("loud", 1, `${shots} shots at people`);

  // Calling for backup is a radio call somebody else can hear, and it brings
  // more people who can see you.
  const backup = events.filter(
    (e) =>
      e.type === LEDGER_EVENTS.backupCalled &&
      readBackupCalledEventData(payloadOf(e))?.responded === true,
  );
  if (backup.length > 0) add("witness", backup.length, "backup was called in");

  // --- being seen ---------------------------------------------------------
  // A blown Stealth check is the engine's own record that somebody clocked
  // them. Nothing else in the ledger says this as plainly.
  const blownStealth = events.filter((e) => {
    if (e.type !== LEDGER_EVENTS.skillCheck) return false;
    const check = readSkillCheckEventData(payloadOf(e));
    return check?.success === false && check.skillId === "stealth";
  }).length;
  add(
    "seen",
    blownStealth,
    `${blownStealth} failed attempt${blownStealth === 1 ? "" : "s"} to stay unseen`,
  );

  // --- or not ------------------------------------------------------------
  // Working clean is the only thing that takes pressure back off, so it has to
  // be earned by the whole job: no fight, nobody hurt, nobody spotted.
  const fought = events.some((e) => e.type === LEDGER_EVENTS.encounterStarted);
  const uneasy = events.some(
    (e) => e.type === LEDGER_EVENTS.jobMoved && !!readJobMoved(payloadOf(e))?.alarm,
  );
  if (!fought && !uneasy && findings.length === 0) {
    add("clean", 1, "no fight, nobody hurt, nobody spotted");
  }

  return findings;
}

/** The findings as the reports engine/clocks.ts prices, one per occurrence. */
export function reportsFrom<F>(
  findings: SettlementFinding[],
  factionId: F,
): { observation: Observation; factionId: F }[] {
  return findings.flatMap((finding) =>
    Array.from({ length: finding.count }, () => ({ observation: finding.observation, factionId })),
  );
}

/** "2 died · 5 shots exchanged" for the wrap-up screen. */
export function describeSettlement(findings: SettlementFinding[]): string {
  if (findings.length === 0) return "Nothing the city noticed.";
  return findings.map((f) => f.because).join(" · ");
}

// ---------------------------------------------------------------------------
// Who walked away.
// ---------------------------------------------------------------------------

/**
 * Words that are a job description rather than a person.
 *
 * A fight the GM staffed with "Guard", "Ganger 2" and "Security" produced three
 * targets and no people. Promoting those into the standing cast would fill the
 * character's life with strangers called Guard, which is the opposite of what a
 * recurring cast is for.
 */
const GENERIC_NAMES = new Set([
  "guard",
  "guards",
  "ganger",
  "gangers",
  "thug",
  "thugs",
  "goon",
  "goons",
  "mook",
  "merc",
  "mercs",
  "soldier",
  "soldiers",
  "security",
  "officer",
  "cop",
  "cops",
  "enforcer",
  "enforcers",
  "bouncer",
  "guy",
  "man",
  "woman",
  "worker",
  "technician",
  "scav",
  "scavs",
  "booster",
  "boosters",
  "contractor",
  "contractors",
  "sniper",
  "driver",
  "hostile",
  "target",
  "enemy",
]);

/**
 * True when a combatant's name reads as somebody rather than something.
 *
 * Deliberately strict: this decides whether a stranger becomes a permanent
 * fixture of the campaign, and the cost of being wrong is asymmetric. A real
 * person wrongly skipped is a missed opportunity; "Guard 2" wrongly promoted is
 * a recurring character called Guard 2.
 */
export function looksLikeAPerson(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 40) return false;
  // "Ganger 2", "Guard #3" — numbered anything is a spawn, not a person.
  if (/\d/.test(trimmed)) return false;
  const words = trimmed.toLowerCase().split(/\s+/);
  const generic = words.some((word) => GENERIC_NAMES.has(word.replace(/[^a-z]/g, "")));
  // A job word anywhere in a short name means the name IS the job: "Guard",
  // "Corpo Enforcer". Three words or more can carry a title AND a name —
  // "Guard Captain Reyes" is a person who happens to be a guard captain.
  return !generic || words.length >= 3;
}

export type Survivor = { name: string };

/**
 * People the player fought, who have a name, and who did not die.
 *
 * Read from the ledger rather than the encounter rows because by the time a job
 * settles the fight is closed and gone. An attack names its target; a Death
 * Save names who it was for. Between them the ledger knows who was left
 * standing without anything needing to have been kept alive for it.
 */
export function survivorsFrom(input: SettlementReadInput): Survivor[] {
  const events = eventsForThisJob(input.events);
  const fought = new Set<string>();
  for (const event of events) {
    if (event.type !== LEDGER_EVENTS.attack) continue;
    const data = readAttackEventData(payloadOf(event));
    if (!data || data.attacker !== input.playerName) continue;
    if (looksLikeAPerson(data.target)) fought.add(data.target);
  }
  for (const event of events) {
    if (event.type !== LEDGER_EVENTS.deathSave) continue;
    const data = readDeathSaveEventData(payloadOf(event));
    if (data?.died) fought.delete(data.combatant);
  }
  return [...fought].map((name) => ({ name }));
}
