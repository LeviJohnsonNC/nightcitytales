import { CROWDS, FIGHT_AIMS, FIGHTER_KINDS, type LifeFight } from "./lifeFight";
import type { IdeaEnd, StandoffIdea, StandoffRoll } from "./standoff";
import type { StandoffThing } from "./standoffOwn";
import type { JobFight } from "./jobFight";
import { combatGoalFor } from "./combatGoal";
import { readSceneFacts } from "./sceneFacts";
import { isThreatKey } from "./threats";
import { readRoom, type MadeUpRoom } from "./indoors";
import { GROUNDS, readGround, type GroundAt } from "./outdoors";
import { readPersonLook } from "./personLook";
import {
  isJobPart,
  JOB_ENDINGS,
  JOB_TOLD,
  type JobEnding,
  type JobMove,
  type JobPart,
  type JobTold,
} from "./jobMoves";
import type { StoryEnd } from "./stories/storyClose";
import type { GoalEnd } from "./stories/fightPlan";
import { readStoryMove, type StoryMove } from "./stories/storyMoves";
import { MATTER_HOWS, isMemoryKind, type MatterChange, type PeopleMemory } from "./memories";
import { readObservation, type SocialObservation } from "./socialAttempt";
import { readNerve, type NerveRead } from "./readNerve";
import type { Approach } from "./intervention";
import type { ContactKind } from "./closeContact";
import type { Point } from "./battlefield";
import type { ExtractionOutcome } from "./officeExtraction";
import { LAST_CALL_CREW, lastCallSite, LAST_CALL_SITES } from "./missions/lastCall";
import type { EvacuationResult } from "./evacuation";
import { garageOutcome } from "./garageHoldout";
import { manifestOutcome } from "./warehouseManifest";
import {
  battlefieldResultText,
  type battlefieldResult,
  type DispatchReport,
} from "./battlefieldResult";
import { asksWithdrawal, isDispatchExit, isDispatchMove, needsDispatchExit } from "./dispatch";
/**
 * The payload contract for the ledger events the engine reads back.
 *
 * WHY THIS EXISTS. `campaign_events.data` is a jsonb column. Every write casts
 * through `as unknown as Json`, and every read reconstructs the payload by
 * hand — `typeof data["hp_before"] === "number" ? … : []`. That is careful, and
 * it is the problem: the two sides agree on field names by coincidence, and
 * when they stop agreeing nothing throws. `readMechanicalCost` returns ZERO
 * rows and the job settles with no HP cost on the receipt, which is a
 * confidently wrong answer rather than a failure.
 *
 * It is the same shape as the outage `AGENTS.md` records — `save_encounter_state`
 * filtering on a column the surviving CREATE TABLE never made, silent because
 * nothing type-checked across the boundary.
 *
 * So one module owns each payload, and BOTH sides go through it:
 *
 *   - the writer builds with `attackEventData(...)`, so the field names are
 *     produced rather than typed out;
 *   - the reader parses with `readAttackEventData(...)`, so a payload that does
 *     not match is `null` at one place instead of silently-absent at six.
 *
 * A rename is then a TYPE error at the writer and a test failure on the
 * round-trip, which is a stronger guarantee than validating at runtime only.
 *
 * NO ZOD, deliberately. `src/engine/` imports no third-party library at all,
 * and that is worth more than the nicer error messages would be: the engine
 * takes plain objects and returns plain objects, and a schema library in here
 * would be the first crack in that. These are plain narrowing functions, which
 * is what the readers were already doing by hand.
 *
 * Only the events something READS BACK belong here. An event written purely for
 * the player to read is prose, and prose has no contract to break.
 */

import { isObservation, type Observation } from "./clocks";
import { isFactionId } from "./factions";
import type { Goal } from "./goals";

/** The event types whose payloads carry mechanical weight. */
export const LEDGER_EVENTS = {
  combatHeld: "combat_held",
  combatContact: "combat_contact",
  attack: "attack",
  coverDamage: "cover_damaged",
  deathSave: "death_save",
  skillCheck: "skill_check",
  backupCalled: "backup_called",
  move: "move",
  encounterStarted: "encounter_started",
  skillRaised: "skill_raised",
  ipAwarded: "ip_awarded",
  roleRankRaised: "role_rank_raised",
  goalsPinned: "goals_pinned",
  jobSettled: "job_settled",
  lifeFightSettled: "life_fight_settled",
  roomMadeUp: "room_made_up",
  peopleRemember: "people_remember",
  jobMoved: "job_moved",
  storyMoved: "story_moved",
  /** Saved with the fight, and the database takes only four kinds of row there: this is how the
   * other side came out of it, so it is one of those (`readFightGoal` tells it from the rest). */
  fightGoal: "morale",
  movedHouse: "moved_house",
  milestone: "milestone",
  placeChanged: "place_changed",
  favourCalled: "favour_called",
  injuryMended: "injury_mended",
  purchase: "purchase",
  shopSeen: "shop_seen",
  shopBrowsed: "shop_browsed",
  haggle: "haggle",
  sold: "sold",
} as const;

export type LedgerEventType = (typeof LEDGER_EVENTS)[keyof typeof LEDGER_EVENTS];

/** A jsonb payload, before anybody has claimed to know what is in it. */
export type RawPayload = Record<string, unknown>;

/** The `data` of an event, or an empty bag. Arrays and nulls are not payloads. */
export function payloadOf(event: { data?: unknown }): RawPayload {
  return event.data && typeof event.data === "object" && !Array.isArray(event.data)
    ? (event.data as RawPayload)
    : {};
}

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

// ---------------------------------------------------------------------------
// attack
// ---------------------------------------------------------------------------

/**
 * Where a hit landed, and which armor piece paid for it.
 *
 * Deliberately NOT catalog.ts's `ArmorLocation`, which is where armor can be
 * WORN and includes "shield". A shield is not a place a body can be shot.
 */
export type HitLocation = "head" | "body";

/**
 * What a resolved attack records.
 *
 * The optional half is the damage half: an attack that MISSED has no HP or SP
 * numbers, and that is a real state rather than a broken payload — which is why
 * the parser accepts it and callers check the fields they need.
 */
export type AttackEventData = {
  playerTarget?: boolean;
  playerAttack?: boolean;
  attacker: string;
  target: string;
  /**
   * Null when the row does not say. Treat that as "not known to be a hit"
   * rather than as a miss — the damage fields are read either way, which is
   * what keeps an old row from silently costing the player nothing.
   */
  hit: boolean | null;
  margin: number | null;
  weapon: string | null;
  reaction?: { round: number; at: { x: number; y: number } };
  attackStyle?: "melee";
  damage: number | null;
  throughArmor: number | null;
  bonusDamage: number | null;
  hpBefore: number | null;
  hpAfter: number | null;
  spBefore: number | null;
  spAfter: number | null;
  /** Whether the armor lost SP at all. How MUCH is sp_before - sp_after. */
  ablated: boolean;
  armorLocation: HitLocation;
  /** Whether this hit caused one. Which injury is not recorded — see ROADMAP. */
  criticalInjury: boolean;
  targetWoundState: string | null;
  ammo: { inventoryId: string; before: number; after: number } | null;
};

/**
 * The wire shape, which is what actually sits in the column.
 *
 * Snake_case and a different spelling from the domain type above on purpose:
 * these names are DATA, already written to rows that exist, and renaming a
 * field here silently reinterprets history. The mapping lives in one place so
 * that is a deliberate act rather than a typo.
 */
type AttackWire = {
  encounterId?: string;
  player_target?: boolean;
  player_attack?: boolean;
  attacker: string;
  target: string;
  hit: boolean;
  margin?: number;
  weapon?: string;
  reaction?: AttackEventData["reaction"];
  attack_style?: "melee";
  damage?: number;
  through_armor?: number;
  bonus_damage?: number;
  hp_before?: number;
  hp_after?: number;
  sp_before?: number;
  sp_after?: number;
  ablated?: boolean;
  armor_location?: HitLocation;
  critical_injury?: boolean;
  target_wound_state?: string;
  ammo?: { inventoryId: string; before: number; after: number };
};

/** Build the payload for a resolved attack. The only place these names are written. */
export function attackEventData(input: {
  encounterId?: string | undefined;
  playerTarget?: boolean | undefined;
  reaction?: AttackEventData["reaction"];
  playerAttack?: boolean | undefined;
  attacker: string;
  target: string;
  hit: boolean;
  margin: number;
  weapon?: string | undefined;
  attackStyle?: "melee";
  ammo?: { inventoryId: string; before: number; after: number } | undefined;
  targetWoundState?: string | undefined;
  damage?: number | undefined;
  /** Present only when damage was applied: a miss has none of it. */
  applied?:
    | {
        damageThroughArmor: number;
        bonusDamage: number;
        hpAfter: number;
        totalHpLoss: number;
        spBefore: number;
        spAfter: number;
        ablated: boolean;
        criticalInjury: boolean;
        armorLocation: HitLocation;
      }
    | undefined;
}): AttackWire {
  const wire: AttackWire = {
    attacker: input.attacker,
    target: input.target,
    hit: input.hit,
    margin: input.margin,
  };
  if (input.encounterId) wire.encounterId = input.encounterId;
  if (input.playerTarget !== undefined) wire.player_target = input.playerTarget;
  if (input.playerAttack !== undefined) wire.player_attack = input.playerAttack;
  if (input.weapon !== undefined) wire.weapon = input.weapon;
  if (input.reaction) wire.reaction = input.reaction;
  if (input.attackStyle) wire.attack_style = input.attackStyle;
  if (input.ammo !== undefined) wire.ammo = input.ammo;
  if (input.damage !== undefined) wire.damage = input.damage;
  if (input.targetWoundState !== undefined) wire.target_wound_state = input.targetWoundState;

  const applied = input.applied;
  if (applied) {
    wire.through_armor = applied.damageThroughArmor;
    wire.bonus_damage = applied.bonusDamage;
    // hp_before is not carried on the result: it is the floor plus what was
    // lost, and reconstructing it here keeps the receipt able to show both.
    wire.hp_before = applied.hpAfter + applied.totalHpLoss;
    wire.hp_after = applied.hpAfter;
    wire.sp_before = applied.spBefore;
    wire.sp_after = applied.spAfter;
    wire.ablated = applied.ablated;
    wire.armor_location = applied.armorLocation;
    wire.critical_injury = applied.criticalInjury;
  }
  return wire;
}

/** Read an attack payload back, or null when it is not one. */
export function readAttackEventData(raw: unknown): AttackEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;

  const attacker = str(d["attacker"]);
  const target = str(d["target"]);
  // Attacker and target are the identity of the row: without them there is
  // nothing to price, and guessing would be worse than declining to.
  //
  // `hit` deliberately is NOT part of that. Requiring it would reject any row
  // that predates the field and throw away its HP, armor and ammunition with
  // it — which is the silent-zero this module exists to prevent, arriving by
  // the front door.
  if (attacker === null || target === null) return null;

  const reaction = d["reaction"] as AttackEventData["reaction"];
  const ammoRaw = d["ammo"];
  let ammo: AttackEventData["ammo"] = null;
  if (ammoRaw && typeof ammoRaw === "object" && !Array.isArray(ammoRaw)) {
    const a = ammoRaw as RawPayload;
    const inventoryId = str(a["inventoryId"]);
    const before = num(a["before"]);
    const after = num(a["after"]);
    if (inventoryId !== null && before !== null && after !== null) {
      ammo = { inventoryId, before, after };
    }
  }

  return {
    attacker,
    target,
    ...(typeof d["player_attack"] === "boolean" ? { playerAttack: d["player_attack"] } : {}),
    ...(typeof d["player_target"] === "boolean" ? { playerTarget: d["player_target"] } : {}),
    hit: typeof d["hit"] === "boolean" ? d["hit"] : null,
    margin: num(d["margin"]),
    weapon: str(d["weapon"]),
    ...(reaction &&
    Number.isInteger(reaction.round) &&
    Number.isFinite(reaction.at?.x) &&
    Number.isFinite(reaction.at?.y)
      ? { reaction }
      : {}),
    ...(d["attack_style"] === "melee" ? { attackStyle: "melee" as const } : {}),
    damage: num(d["damage"]),
    throughArmor: num(d["through_armor"]),
    bonusDamage: num(d["bonus_damage"]),
    hpBefore: num(d["hp_before"]),
    hpAfter: num(d["hp_after"]),
    spBefore: num(d["sp_before"]),
    spAfter: num(d["sp_after"]),
    ablated: d["ablated"] === true,
    // Body is the default because it is where an unlocated hit lands, and the
    // writer has always written one: this only covers rows older than that.
    armorLocation: d["armor_location"] === "head" ? "head" : "body",
    criticalInjury: d["critical_injury"] === true,
    targetWoundState: str(d["target_wound_state"]),
    ammo,
  };
}

// ---------------------------------------------------------------------------
// death_save
// ---------------------------------------------------------------------------

export type DeathSaveEventData = { combatant: string; died: boolean; survived: boolean };

type DeathSaveWire = { combatant: string; died: boolean; survived: boolean };

export function deathSaveEventData(input: { combatant: string; died: boolean }): DeathSaveWire {
  return { combatant: input.combatant, died: input.died, survived: !input.died };
}

export function readDeathSaveEventData(raw: unknown): DeathSaveEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const combatant = str(d["combatant"]);
  if (combatant === null || typeof d["died"] !== "boolean") return null;
  return { combatant, died: d["died"], survived: d["survived"] === true || !d["died"] };
}

// ---------------------------------------------------------------------------
// skill_check
// ---------------------------------------------------------------------------

type ObservationReceipt = SocialObservation & {
  encounterId: string;
  commandId: string;
  margin: number;
  opposedBy: string;
};
export function observationEventData(row: ObservationReceipt) {
  return {
    observation: row,
    skill_id: "human_perception",
    skill_name: "Human Perception",
    success: row.success,
    margin: row.margin,
    luck_spent: 0,
    opposed: { npc_name: row.opposedBy },
  };
}
export function readObservationEventData(raw: unknown): ObservationReceipt | null {
  const row = payloadOf({ data: raw })["observation"] as ObservationReceipt | undefined;
  const observation = readObservation(row);
  if (
    !observation ||
    !row ||
    ![row.commandId, row.encounterId, row.opposedBy].every((s) => typeof s === "string" && s) ||
    !Number.isSafeInteger(row.margin) ||
    row.margin > 0 !== observation.success
  )
    return null;
  return {
    ...observation,
    commandId: row.commandId,
    encounterId: row.encounterId,
    margin: row.margin,
    opposedBy: row.opposedBy,
  };
}

type NerveReceipt = NerveRead & {
  encounterId: string;
  commandId: string;
  margin: number;
  opposedBy: string;
};
export function nerveEventData(row: NerveReceipt) {
  return {
    nerve: row,
    skill_id: "human_perception",
    skill_name: "Human Perception",
    success: row.success,
    margin: row.margin,
    luck_spent: 0,
    opposed: { npc_name: row.opposedBy },
  };
}
export function readNerveEventData(raw: unknown): NerveReceipt | null {
  const row = payloadOf({ data: raw })["nerve"] as NerveReceipt | undefined;
  const nerve = readNerve(row);
  if (
    !row ||
    !nerve ||
    ![row.commandId, row.encounterId, row.opposedBy].every((x) => typeof x === "string" && x) ||
    !Number.isInteger(row.margin) ||
    row.margin > 0 !== nerve.success
  )
    return null;
  return {
    ...nerve,
    commandId: row.commandId,
    encounterId: row.encounterId,
    opposedBy: row.opposedBy,
    margin: row.margin,
  };
}

type InterventionReceipt = {
  bargain?: true;
  standstill?: true;
  encounterId: string;
  commandId: string;
  round: number;
  targetId: string;
  target: string;
  personId: string;
  person: string;
  method: Approach;
  success: boolean;
  margin: number;
  watch: string | null;
  intercept: string | null;
};

export function interventionEventData(row: InterventionReceipt) {
  return {
    intervention: row,
    skill_id: row.method,
    skill_name: row.method === "acting" ? "Acting" : "Persuasion",
    success: row.success,
    margin: row.margin,
    luck_spent: 0,
    opposed: { npc_name: row.target },
  };
}
export function readIntervention(raw: unknown): InterventionReceipt | null {
  const d = payloadOf({ data: raw })["intervention"] as InterventionReceipt | undefined;
  if (
    !d ||
    (d.method !== "acting" && d.method !== "persuasion") ||
    (d.bargain !== undefined && (d.bargain !== true || d.standstill !== true)) ||
    (d.standstill !== undefined && (d.standstill !== true || d.method !== "persuasion")) ||
    ![d.encounterId, d.commandId, d.targetId, d.target, d.personId, d.person].every(
      (x) => typeof x === "string" && x,
    ) ||
    typeof d.success !== "boolean" ||
    !Number.isInteger(d.round) ||
    d.round < 1 ||
    !Number.isInteger(d.margin) ||
    d.margin > 0 !== d.success ||
    ![d.watch, d.intercept].every((x) => x === null || typeof x === "string")
  )
    return null;
  return d;
}

/** Only the half settlement reads: which Skill, and whether it landed. */
export type SkillCheckEventData = { skillId: string; success: boolean | null };

export function readSkillCheckEventData(raw: unknown): SkillCheckEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const skillId = str(d["skill_id"]) ?? str(d["skillId"]);
  if (skillId === null) return null;
  return { skillId, success: typeof d["success"] === "boolean" ? d["success"] : null };
}

/**
 * What a resolved check says about itself, for the one telling of the job.
 *
 * `readSkillCheckEventData` above is the half settlement prices and is left as
 * it was. This is the rest: how it came out, whether a natural 10 or 1 was in
 * it, how hard the table had set it, and what Luck was burned on it. The DV is
 * not in the event's data but in its roll (`roll.dv`), which is where the engine
 * put it, so the reader takes both. An opposed check carries no DV, and says who
 * it was against instead.
 */
export type CheckHighlightEventData = {
  skillId: string | null;
  skillName: string | null;
  success: boolean | null;
  margin: number | null;
  critical: "success" | "failure" | null;
  luckSpent: number;
  dv: number | null;
  opposedTo: string | null;
};

export function readCheckHighlightEventData(
  raw: unknown,
  roll?: unknown,
): CheckHighlightEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const skillId = str(d["skill_id"]) ?? str(d["skillId"]);
  // A check with neither a Skill nor an outcome is a prompt, not a roll.
  if (skillId === null && typeof d["success"] !== "boolean") return null;
  const rolled =
    roll && typeof roll === "object" && !Array.isArray(roll) ? (roll as RawPayload) : {};
  const opposed = d["opposed"];
  const critical = d["critical"];
  return {
    skillId,
    skillName: str(d["skill_name"]),
    success: typeof d["success"] === "boolean" ? d["success"] : null,
    margin: num(d["margin"]),
    critical: critical === "success" || critical === "failure" ? critical : null,
    luckSpent: Math.max(0, num(d["luck_spent"]) ?? 0),
    dv: num(rolled["dv"]),
    opposedTo:
      opposed && typeof opposed === "object" && !Array.isArray(opposed)
        ? str((opposed as RawPayload)["npc_name"])
        : null,
  };
}

/** Distance for the Journal and exact grid cost for the Move counter. */
export function moveLegData(leg: { path: Point[]; moved: number; cost: { metres: number } }) {
  return { path: leg.path, metres: leg.moved, costMetres: leg.cost.metres };
}

/** The encounter revision recorded alongside a committed Move. */
export function readMoveReceiptData(
  raw: unknown,
): { encounterId: string; finalVersion: number } | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as RawPayload;
  const encounterId = str(data["encounterId"]);
  const finalVersion = num(data["finalVersion"]);
  return encounterId !== null && finalVersion !== null ? { encounterId, finalVersion } : null;
}

/** The last stop is a destination suggestion, never an undo. A receipt for
 * a different round, a missing path or an old position cannot offer it. */
export function lastMoveOrigin(
  events: readonly { type: string; data: unknown }[],
  encounter: { id: string; version: number; state: { round: number } },
  at: Point,
): Point | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    if (event.type !== LEDGER_EVENTS.move) continue;
    const receipt = readMoveReceiptData(event.data);
    if (!receipt || receipt.encounterId !== encounter.id) continue;
    const data = event.data as RawPayload;
    const path = data["path"];
    if (
      receipt.finalVersion > encounter.version ||
      data["round"] !== encounter.state.round ||
      !Array.isArray(path) ||
      path.length < 2
    )
      return null;
    const end = path.at(-1);
    const start = path[0];
    if (
      end?.x !== at.x ||
      end?.y !== at.y ||
      !Number.isFinite(start?.x) ||
      !Number.isFinite(start?.y)
    )
      return null;
    return { x: start.x, y: start.y };
  }
  return null;
}

// ---------------------------------------------------------------------------
// backup_called
// ---------------------------------------------------------------------------

/** Whether the call was answered — an unanswered radio brings nobody. */
export type BackupCalledEventData = { responded: boolean };

export function readBackupCalledEventData(raw: unknown): BackupCalledEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  if (typeof d["responded"] !== "boolean") return null;
  return { responded: d["responded"] };
}

// ---------------------------------------------------------------------------
// skill_raised — written by the database, not by TypeScript. `spend_ip_on_skill`
// appends it inside the same transaction that moves the Level, so the builder
// is a `jsonb_build_object` in a migration. `SKILL_RAISED_KEYS` is what that SQL
// must spell, and skillRaised.test.ts reads the newest definition of the
// function to hold it to them.
// ---------------------------------------------------------------------------

/** One Level bought with Improvement Points. */
export type SkillRaisedEventData = {
  skillId: string;
  /** The line's specialization, for a repeatable Skill; null otherwise. */
  specialization: string | null;
  fromLevel: number;
  toLevel: number;
  /** I.P. spent on this Level. */
  cost: number;
};

/** The jsonb keys the SQL writer uses, in the order it writes them. */
export const SKILL_RAISED_KEYS = [
  "skill_id",
  "specialization",
  "from_level",
  "to_level",
  "cost",
] as const;

export function readSkillRaisedEventData(raw: unknown): SkillRaisedEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const skillId = str(d["skill_id"]);
  const fromLevel = num(d["from_level"]);
  const toLevel = num(d["to_level"]);
  const cost = num(d["cost"]);
  if (skillId === null || fromLevel === null || toLevel === null || cost === null) return null;
  // One Level at a time is what the function enforces; anything else is not a
  // raise it could have written.
  if (toLevel !== fromLevel + 1) return null;
  return { skillId, specialization: str(d["specialization"]), fromLevel, toLevel, cost };
}

// ---------------------------------------------------------------------------
// role_rank_raised — like skill_raised, written by the database:
// `spend_ip_on_role_rank` appends it in the transaction that moves the Rank.
// `roleRankRaised.test.ts` holds the SQL's keys to ROLE_RANK_RAISED_KEYS.
// ---------------------------------------------------------------------------

export type RoleRankRaisedEventData = {
  abilityId: string;
  fromRank: number;
  toRank: number;
  cost: number;
};

export const ROLE_RANK_RAISED_KEYS = ["ability_id", "from_rank", "to_rank", "cost"] as const;

export function readRoleRankRaisedEventData(raw: unknown): RoleRankRaisedEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const abilityId = str(d["ability_id"]);
  const fromRank = num(d["from_rank"]);
  const toRank = num(d["to_rank"]);
  const cost = num(d["cost"]);
  if (abilityId === null || fromRank === null || toRank === null || cost === null) return null;
  if (toRank !== fromRank + 1) return null;
  return { abilityId, fromRank, toRank, cost };
}

// ---------------------------------------------------------------------------
// ip_awarded — read back to find where the next award's window starts, and
// what the player last declared. Written through `award_improvement_points`,
// which stores `data` as given, so the builder here is the whole contract.
// ---------------------------------------------------------------------------

/** What earned the points: a job closing, or a stretch of life with no award. */
export type IpAwardKind = "job" | "life";

export type IpAwardedEventData = {
  ip: number;
  /** "group" or a playstyle id: the column the award was read from. */
  source: string;
  descriptor: string;
  fromStandout: boolean;
  kind: IpAwardKind;
  /** The in-world day of the award; null on an award written before it was kept. */
  day: number | null;
  playstyles: { primary: string; secondary: string } | null;
};

type IpAwardedWire = {
  award: { ip: number; source: string; descriptor: string; fromStandout: boolean };
  judgement: unknown;
  playstyles: { primary: string; secondary: string };
  kind: IpAwardKind;
  day: number;
};

export function ipAwardedEventData(input: {
  award: { ip: number; source: string; descriptor: string; fromStandout: boolean };
  judgement: unknown;
  playstyles: { primary: string; secondary: string };
  kind: IpAwardKind;
  day: number;
}): IpAwardedWire {
  return {
    award: {
      ip: input.award.ip,
      source: input.award.source,
      descriptor: input.award.descriptor,
      fromStandout: input.award.fromStandout,
    },
    judgement: input.judgement,
    playstyles: { primary: input.playstyles.primary, secondary: input.playstyles.secondary },
    kind: input.kind,
    day: input.day,
  };
}

/**
 * Reads both shapes: the one above, and the one every award before it wrote —
 * the same `award` and `playstyles`, with no `kind` (all of them were jobs) and
 * no `day`.
 */
export function readIpAwardedEventData(raw: unknown): IpAwardedEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const award = d["award"];
  if (!award || typeof award !== "object" || Array.isArray(award)) return null;
  const a = award as RawPayload;
  const ip = num(a["ip"]);
  const source = str(a["source"]);
  if (ip === null || source === null) return null;
  const ps = d["playstyles"];
  const primary = ps && typeof ps === "object" ? str((ps as RawPayload)["primary"]) : null;
  const secondary = ps && typeof ps === "object" ? str((ps as RawPayload)["secondary"]) : null;
  return {
    ip,
    source,
    descriptor: str(a["descriptor"]) ?? "",
    fromStandout: a["fromStandout"] === true,
    kind: d["kind"] === "life" ? "life" : "job",
    day: num(d["day"]),
    playstyles: primary && secondary ? { primary, secondary } : null,
  };
}

// ---------------------------------------------------------------------------
// job_settled — the settlement receipt (`AftermathReport`), stored whole as the
// event's data by `settle_job`. Reputation reads back only two parts of it:
// what the city noticed, and the fee that was agreed.
// ---------------------------------------------------------------------------

export type JobSettledEventData = {
  /** How many times each thing was noticed. Absent means not at all. */
  noticed: Partial<Record<Observation, number>>;
  /** The fee agreed for the job, or 0 when the receipt does not say. */
  agreed: number;
};

export function readJobSettledEventData(raw: unknown): JobSettledEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const findings = d["findings"];
  if (!Array.isArray(findings)) return null;
  const noticed: Partial<Record<Observation, number>> = {};
  for (const finding of findings) {
    if (!finding || typeof finding !== "object") continue;
    const f = finding as RawPayload;
    const count = num(f["count"]);
    if (isObservation(f["observation"]) && count !== null && count > 0) {
      noticed[f["observation"]] = (noticed[f["observation"]] ?? 0) + count;
    }
  }
  const payment = d["payment"];
  const agreed =
    payment && typeof payment === "object" ? (num((payment as RawPayload)["agreed"]) ?? 0) : 0;
  return { noticed, agreed };
}

// ---------------------------------------------------------------------------
// the closing frame — carried inside the `job_settled` receipt as `frame`.
//
// Computed once, when the job settles, from the whole job ledger; read back by
// Aftermath and by the "Previously" the next Life screen opens with. Storing it
// beside the receipt means neither has to find the job's rows again, which a
// 200-row window cannot promise.
// ---------------------------------------------------------------------------

export type PeakKind = "death_save" | "close_call" | "critical" | "hardest_check" | "big_hit";
export type ThreadKind = "survivor" | "clock" | "cold";

export type ClosingFrame = {
  /** The job it closes, as the offer called it. Null when the registry cannot say. */
  title: string | null;
  /** The moment of the job that mattered most, or null on a quiet one. */
  peak: { kind: PeakKind; headline: string; trace: string | null } | null;
  /** One thing the world is still holding, or null when it is holding nothing. */
  thread: { kind: ThreadKind; text: string } | null;
};

const PEAK_KINDS: readonly string[] = [
  "death_save",
  "close_call",
  "critical",
  "hardest_check",
  "big_hit",
];
const THREAD_KINDS: readonly string[] = ["survivor", "clock", "cold"];

/** The frame stored in a settlement receipt, or null when there is none to read. */
export function readClosingFrameEventData(raw: unknown): ClosingFrame | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const frameRaw = (raw as RawPayload)["frame"];
  if (!frameRaw || typeof frameRaw !== "object" || Array.isArray(frameRaw)) return null;
  const f = frameRaw as RawPayload;

  const peakRaw = f["peak"];
  let peak: ClosingFrame["peak"] = null;
  if (peakRaw && typeof peakRaw === "object" && !Array.isArray(peakRaw)) {
    const p = peakRaw as RawPayload;
    const kind = str(p["kind"]);
    const headline = str(p["headline"]);
    if (kind !== null && PEAK_KINDS.includes(kind) && headline) {
      peak = { kind: kind as PeakKind, headline, trace: str(p["trace"]) };
    }
  }
  const threadRaw = f["thread"];
  let thread: ClosingFrame["thread"] = null;
  if (threadRaw && typeof threadRaw === "object" && !Array.isArray(threadRaw)) {
    const t = threadRaw as RawPayload;
    const kind = str(t["kind"]);
    const text = str(t["text"]);
    if (kind !== null && THREAD_KINDS.includes(kind) && text) {
      thread = { kind: kind as ThreadKind, text };
    }
  }
  if (peak === null && thread === null) return null;
  return { title: str(f["title"]), peak, thread };
}

// ---------------------------------------------------------------------------
// place_changed — a flag a place has gained or lost. The ledger line that makes
// "the law came through the market" something the campaign can look back on,
// and the one the Screamsheet is made from. `day` is the in-world day it
// happened on: an event row only carries real time, and a newspaper has to say
// which morning it is about. Rows written before it was kept have no day.
// ---------------------------------------------------------------------------

export type PlaceChangedEventData = {
  placeKey: string;
  flag: string;
  /** True when the place gained the flag, false when it lost it. */
  set: boolean;
  day: number | null;
};

type PlaceChangedWire = { placeKey: string; flag: string; set: boolean; day?: number };

/** Build the payload for a flag a place has gained or lost. */
export function placeChangedEventData(input: {
  placeKey: string;
  flag: string;
  set: boolean;
  day?: number | undefined;
}): PlaceChangedWire {
  const wire: PlaceChangedWire = { placeKey: input.placeKey, flag: input.flag, set: input.set };
  if (input.day !== undefined) wire.day = Math.max(0, Math.trunc(input.day));
  return wire;
}

export function readPlaceChangedEventData(raw: unknown): PlaceChangedEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const placeKey = str(d["placeKey"]);
  const flag = str(d["flag"]);
  // A change with no place, flag or direction is not a change anybody can report.
  if (placeKey === null || flag === null || typeof d["set"] !== "boolean") return null;
  return { placeKey, flag, set: d["set"], day: num(d["day"]) };
}

// ---------------------------------------------------------------------------
// favour_called — a place did something for the character because it was glad
// to see them (`engine/favours.ts`). Written by `features/campaign/favours.ts`.
// Read back for one rule — one favour a day from any one place — and so that
// whatever tells the story of a campaign can say who went out on a limb.
// ---------------------------------------------------------------------------

export type FavourCalledEventData = {
  placeKey: string;
  favour: string;
  effect: string;
  /** Goodwill segments the place gave. */
  spent: number;
  hpHealed: number;
  heatEased: number;
  minutes: number;
  day: number | null;
};

export function favourCalledEventData(input: {
  placeKey: string;
  favour: string;
  effect: string;
  spent: number;
  hpHealed: number;
  heatEased: number;
  minutes: number;
  day?: number | undefined;
}): FavourCalledEventData {
  const whole = (n: number) => Math.max(0, Math.trunc(n));
  return {
    placeKey: input.placeKey,
    favour: input.favour,
    effect: input.effect,
    spent: whole(input.spent),
    hpHealed: whole(input.hpHealed),
    heatEased: whole(input.heatEased),
    minutes: whole(input.minutes),
    day: input.day === undefined ? null : whole(input.day),
  };
}

export function readFavourCalledEventData(raw: unknown): FavourCalledEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const placeKey = str(d["placeKey"]);
  const favour = str(d["favour"]);
  const effect = str(d["effect"]);
  // A favour with no place, name or kind is not one anybody can have called.
  if (placeKey === null || favour === null || effect === null) return null;
  return {
    placeKey,
    favour,
    effect,
    spent: num(d["spent"]) ?? 0,
    hpHealed: num(d["hpHealed"]) ?? 0,
    heatEased: num(d["heatEased"]) ?? 0,
    minutes: num(d["minutes"]) ?? 0,
    day: num(d["day"]),
  };
}

/**
 * Whether `placeKey` has already done a favour on `day`. Reads the ledger the
 * ops module writes, so the one-a-day rule cannot be satisfied by a page
 * reload.
 */
export function favourCalledOn(
  events: readonly { type: string; data?: unknown }[],
  placeKey: string,
  day: number,
): boolean {
  return events.some((event) => {
    if (event.type !== LEDGER_EVENTS.favourCalled) return false;
    const data = readFavourCalledEventData(event.data);
    return data !== null && data.placeKey === placeKey && data.day === day;
  });
}

/**
 * Where and when a settled job was, off its receipt. `readJobSettledEventData`
 * above is the half Reputation prices; this is the rest, so the Screamsheet can
 * say which morning and which address without going looking for the job's
 * `mission_started` row. A receipt written before these were kept returns nulls,
 * and the caller falls back to that row.
 */
export type JobSettledMeta = {
  day: number | null;
  missionId: string | null;
  placeKey: string | null;
};

/**
 * The organisations a settled job moved standing with: the `standing` lines of
 * its receipt's pressure. Who the job crossed, read back for the shops — a job
 * against Arasaka puts Arasaka hardware on the street.
 */
export function readJobSettledFactions(raw: unknown): string[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const pressure = (raw as RawPayload)["pressure"];
  if (!Array.isArray(pressure)) return [];
  const out: string[] = [];
  for (const line of pressure) {
    if (!line || typeof line !== "object") continue;
    const d = line as RawPayload;
    const key = str(d["key"]);
    if (d["kind"] === "standing" && key && !out.includes(key)) out.push(key);
  }
  return out;
}

/** Old receipts contain no decision and cannot generate an evidence headline. */
export function readEvidenceEnding(
  raw: unknown,
): import("./missions/investigation").EvidenceEnding | null {
  const ending = payloadOf({ data: raw })["evidenceEnding"];
  return ending === "delivered" || ending === "leaked" || ending === "buried" ? ending : null;
}

/** How a story ended, off the receipt of the job it was. Null on any other. */
export function readStoryEnd(raw: unknown): StoryEnd | null {
  const d = payloadOf({ data: payloadOf({ data: raw })["story"] });
  const [id, title] = [str(d["id"]), str(d["title"])];
  if (!id || !title) return null;
  const news = payloadOf({ data: d["news"] });
  const [headline, deck] = [str(news["headline"]), str(news["deck"])];
  return {
    id,
    title,
    after: (Array.isArray(d["after"]) ? d["after"] : []).filter((a) => typeof a === "string"),
    ...(headline && deck && { news: { headline, deck } }),
  };
}

export function readJobSettledMeta(raw: unknown): JobSettledMeta {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { day: null, missionId: null, placeKey: null };
  }
  const d = raw as RawPayload;
  return { day: num(d["day"]), missionId: str(d["missionId"]), placeKey: str(d["placeKey"]) };
}

// ---------------------------------------------------------------------------
// goals_pinned — the player's pins, whole, each time they change. The latest
// event is the list; nothing is merged. Read back on every Life load.
// ---------------------------------------------------------------------------

export function goalsPinnedEventData(goals: Goal[]): { goals: Goal[] } {
  return { goals: goals.map((g) => ({ ...g })) };
}

function readGoal(raw: unknown): Goal | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  switch (d["kind"]) {
    case "skill": {
      const skillId = str(d["skillId"]);
      const level = num(d["level"]);
      if (skillId === null || level === null) return null;
      return { kind: "skill", skillId, specialization: str(d["specialization"]), level };
    }
    case "rank": {
      const rank = num(d["rank"]);
      return rank === null ? null : { kind: "rank", rank };
    }
    case "chrome": {
      const itemId = str(d["itemId"]);
      const owned = num(d["owned"]);
      if (itemId === null || owned === null) return null;
      return { kind: "chrome", itemId, owned };
    }
    case "standing": {
      const factionId = d["factionId"];
      const atLeast = num(d["atLeast"]);
      if (!isFactionId(factionId) || atLeast === null) return null;
      return { kind: "standing", factionId, atLeast };
    }
    default:
      return null;
  }
}

/** The pinned goals, dropping any entry that no longer parses. */
export function readGoalsPinnedEventData(raw: unknown): Goal[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const goals = (raw as RawPayload)["goals"];
  if (!Array.isArray(goals)) return [];
  return goals.map(readGoal).filter((g): g is Goal => g !== null);
}

/** Who is on the Agent line after a Life passage. The caller's identity is
 * resolved against the campaign before the passage is written. */
export type AgentCall = {
  contactKey: string;
  name: string;
  role: string;
  direction: "incoming" | "outgoing";
};

export const AGENT_CALL_ENDED = "agent_call_ended";

export function agentCallEventData(call: AgentCall): { agentCall: AgentCall } {
  return { agentCall: call };
}

export function readAgentCallEventData(raw: unknown): AgentCall | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const call = (raw as RawPayload)["agentCall"];
  if (!call || typeof call !== "object" || Array.isArray(call)) return null;
  const data = call as RawPayload;
  const contactKey = str(data["contactKey"]);
  const name = str(data["name"]);
  const role = str(data["role"]);
  const direction = data["direction"];
  if (!contactKey || !name || !role || (direction !== "incoming" && direction !== "outgoing")) {
    return null;
  }
  return { contactKey, name, role, direction };
}

// ---------------------------------------------------------------------------
// walkOns — a field riding on life_narration/gm_narration, not an event of its
// own. Those two types are otherwise prose with no contract to break, but this
// one field IS read back (to show a walk-on's face on the same line, including
// on scrollback), so it gets the same round-trip guarantee as the mechanical
// events above rather than being read ad hoc where it is rendered.
// ---------------------------------------------------------------------------

/** Directory names confirmed as physically present by this narration. */
export function presentPeopleEventData(names: string[]): { presentPeople: string[] } {
  return { presentPeople: names };
}

export function readPresentPeopleEventData(raw: unknown): string[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const names = (raw as RawPayload)["presentPeople"];
  return Array.isArray(names)
    ? names.filter((name): name is string => typeof name === "string")
    : [];
}

/**
 * A walk-on the turn named, already resolved to a concrete gender. `name` is
 * there only when the passage itself gave one (`nameTheyLearned`).
 */
export type WalkOnEventData = {
  subject: string;
  gender: "male" | "female";
  /** The catalog id of the face they were given; a walk-on stored before there were several has none. */
  face?: string;
  name?: string;
}[];

/**
 * No builder function: the value written IS this shape already —
 * `resolveWalkOns` in features/cast/walkOnMention.ts produces exactly
 * `{ subject, gender, name? }[]`, validated against the flavor-art catalog before it
 * ever reaches here. Only the read side needs to distrust the jsonb column.
 */
export function readWalkOnsEventData(raw: unknown): WalkOnEventData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const list = (raw as RawPayload)["walkOns"];
  if (!Array.isArray(list)) return [];
  const out: WalkOnEventData = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const w = item as RawPayload;
    const subject = str(w["subject"]);
    const gender = str(w["gender"]);
    const name = str(w["name"]);
    const face = str(w["face"]);
    if (subject && (gender === "male" || gender === "female"))
      out.push({
        subject,
        gender,
        ...(face && /^[a-z0-9-]{1,80}$/.test(face) ? { face } : {}),
        ...(name && name.length <= 40 ? { name } : {}),
      });
  }
  return out;
}

/**
 * Where a narration was written (`at`, a location key), or null when it carries
 * none. Life records it; a Job turn records it as of the walk-on names. A walk-on
 * is somebody at a place, so this is what lets a name learned there be found again.
 */
export function readNarrationPlace(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const at = str((raw as RawPayload)["at"]);
  return at && at.length > 0 ? at : null;
}

// ---------------------------------------------------------------------------
// provenance — like walkOns, a field riding on life_narration/gm_narration
// rather than an event of its own.
//
// WHY. The two prompts carry version numbers (GM_PROMPT_VERSION,
// LIFE_PROMPT_VERSION) that have been bumped about nineteen times between them
// and are read by NOTHING: zero imports, zero reads, never reaching an event, a
// log or a query. So "did 2.7.0 narrate worse than 2.6.0" is not a hard
// question, it is an unanswerable one — the ledger records what the narrator
// said and nothing about which narrator said it.
//
// This is the field that makes it answerable. It is deliberately about the
// CALL, not the answer: which prompt, at which version, asked which model, and
// which model the gateway says actually replied. A gateway that falls back to a
// different model is otherwise invisible, and a turn blamed on a prompt change
// that was really a silent model swap is the most expensive kind of wrong.
//
// Nothing renders it. Its readers are ledger queries and the eval harness that
// follows, which is a weaker claim than the mechanical events above make — but
// the round-trip guarantee is the point either way, because a field nobody
// looks at until they need it is exactly the field whose names rot.
// ---------------------------------------------------------------------------

/** Which of the two narrators wrote a turn. They are separate prompts on purpose. */
export type Narrator = "gm" | "life";

/** Which prompt, at which version, asked which model — and who answered. */
export type TurnProvenance = {
  narrator: Narrator;
  /** The version the prompt module declares, e.g. "2.8.0". */
  promptVersion: string;
  /** The model slug the server asked the gateway for. */
  model: string;
  /** What the gateway says actually answered, when it says. Null when it did not. */
  servedModel: string | null;
};

/**
 * The wire shape. Snake_case and nested under one key, so a turn's payload
 * gains one field rather than four loose ones that read like game state.
 */
type TurnProvenanceWire = {
  provenance: {
    narrator: Narrator;
    prompt_version: string;
    model: string;
    served_model: string | null;
  };
};

/** Build the provenance payload. The only place these names are written. */
export function turnProvenanceData(input: {
  narrator: Narrator;
  promptVersion: string;
  model: string;
  servedModel?: string | null;
}): TurnProvenanceWire {
  return {
    provenance: {
      narrator: input.narrator,
      prompt_version: input.promptVersion,
      model: input.model,
      served_model: input.servedModel ?? null,
    },
  };
}

/**
 * The same payload, or nothing at all when the turn arrived without provenance.
 *
 * Provenance is bookkeeping. By the time a narration event is written the dice
 * have been rolled, the damage applied and the encounter saved — so a missing
 * stamp must cost the record of who wrote the turn and NOT the turn. The type
 * says it is always there; the type is a promise made by a server function
 * across a serialization boundary, and a stale client bundle or a test double
 * can break it. Spread this rather than calling the builder directly at a
 * write site, the same way `resolveWalkOns` tolerates an absent list.
 */
export function turnProvenanceDataIfAny(
  provenance: TurnProvenance | null | undefined,
): TurnProvenanceWire | Record<string, never> {
  return provenance ? turnProvenanceData(provenance) : {};
}

/** Read a provenance payload back, or null when the turn carries none. */
export function readTurnProvenance(raw: unknown): TurnProvenance | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const bag = (raw as RawPayload)["provenance"];
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return null;
  const d = bag as RawPayload;
  const narrator = str(d["narrator"]);
  const promptVersion = str(d["prompt_version"]);
  const model = str(d["model"]);
  if ((narrator !== "gm" && narrator !== "life") || promptVersion === null || model === null) {
    return null;
  }
  return { narrator, promptVersion, model, servedModel: str(d["served_model"]) };
}

// ---------------------------------------------------------------------------
// moved_house — a change of home or Lifestyle, written by `move_house`, which
// builds `data` key by key. `movedHouse.test.ts` holds the SQL's keys to
// MOVED_HOUSE_KEYS. Read back by Then and now: the first move's `from` is where
// the character started, the last one's `to` is where they live.
// ---------------------------------------------------------------------------

export type MovedHouseEventData = {
  fromPlace: string | null;
  fromHousing: string;
  fromLifestyle: string;
  toPlace: string | null;
  toHousing: string;
  toLifestyle: string;
  deposit: number;
  rent: number;
  lifestyleCost: number;
  day: number;
};

export const MOVED_HOUSE_KEYS = [
  "from_place",
  "from_housing",
  "from_lifestyle",
  "to_place",
  "to_housing",
  "to_lifestyle",
  "deposit",
  "rent",
  "lifestyle_cost",
  "day",
] as const;

export function readMovedHouseEventData(raw: unknown): MovedHouseEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const fromHousing = str(d["from_housing"]);
  const fromLifestyle = str(d["from_lifestyle"]);
  const toHousing = str(d["to_housing"]);
  const toLifestyle = str(d["to_lifestyle"]);
  const deposit = num(d["deposit"]);
  const rent = num(d["rent"]);
  const lifestyleCost = num(d["lifestyle_cost"]);
  const day = num(d["day"]);
  if (
    fromHousing === null ||
    fromLifestyle === null ||
    toHousing === null ||
    toLifestyle === null ||
    deposit === null ||
    rent === null ||
    lifestyleCost === null ||
    day === null
  ) {
    return null;
  }
  return {
    fromPlace: str(d["from_place"]),
    fromHousing,
    fromLifestyle,
    toPlace: str(d["to_place"]),
    toHousing,
    toLifestyle,
    deposit,
    rent,
    lifestyleCost,
    day,
  };
}

// ---------------------------------------------------------------------------
// milestone — something on the climb went up (Reputation, the tier of work),
// written once per settled job on the return to Life. Read back only to know
// whether that job's milestone is already written.
// ---------------------------------------------------------------------------

export type MilestoneEventData = { settledEventId: string };

export function milestoneEventData(input: MilestoneEventData): RawPayload {
  return { settled_event_id: input.settledEventId };
}

export function readMilestoneEventData(raw: unknown): MilestoneEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const settledEventId = str((raw as RawPayload)["settled_event_id"]);
  return settledEventId === null ? null : { settledEventId };
}

/** A scene-backed fight's factual return receipt; legacy endings omit sceneResult. */
export function encounterEndEventData(input: {
  encounterId: string;
  status: string;
  sceneResult?: ReturnType<typeof battlefieldResult>;
}) {
  return { ...input };
}

export function readEncounterId(data: unknown) {
  return str(payloadOf({ data })["encounterId"]);
}

/** A warehouse ending belongs to the committed encounter completion receipt. */
export function readManifestCombatEnd(data: unknown) {
  if (!data || typeof data !== "object") return null;
  const { sceneResult, origin } = data as {
    sceneResult?: { version?: unknown; manifest?: { outcome?: unknown } };
    origin?: { missionId?: unknown };
  };
  const outcome =
    sceneResult?.version === 1 ? manifestOutcome(sceneResult.manifest?.outcome) : null;
  return outcome && typeof origin?.missionId === "string"
    ? { outcome, missionId: origin.missionId }
    : null;
}

/** A person extraction is settled from the committed battlefield receipt. */
export function readExtractionCombatEnd(
  data: unknown,
): { outcome: ExtractionOutcome; missionId: string } | null {
  if (!data || typeof data !== "object") return null;
  const { sceneResult, origin } = data as {
    sceneResult?: { version?: unknown; extraction?: { outcome?: unknown } };
    origin?: { missionId?: unknown };
  };
  const outcome = sceneResult?.extraction?.outcome;
  return sceneResult?.version === 1 &&
    (outcome === "escaped" || outcome === "withdrew" || outcome === "defeated") &&
    typeof origin?.missionId === "string"
    ? { outcome, missionId: origin.missionId }
    : null;
}

/** Require a venue, all three saved people and their actual withdrawal state
 * before a rescue can authorize a payment. */
function readRescue(
  value: unknown,
  actors: Parameters<typeof battlefieldResultText>[0]["actors"],
  title: string,
): EvacuationResult | null {
  const raw = value as Partial<EvacuationResult> | null;
  const site = LAST_CALL_SITES.find((s) => s.name === title);
  if (!site || !raw || !Array.isArray(raw.crew) || raw.crew.length !== LAST_CALL_CREW.length)
    return null;
  const validExit = (via: unknown) => site.exits.some((label) => label === via);
  if (raw.leftVia !== null && !validExit(raw.leftVia)) return null;
  const crew: EvacuationResult["crew"] = [];
  for (const person of LAST_CALL_CREW) {
    const saved = raw.crew.find((c) => c?.id === person.id);
    const actor = actors.find(
      (a) => !a.isPlayer && a.entityId === person.id && a.name === person.name,
    );
    if (!saved || saved.name !== person.name || !actor) return null;
    const safe = saved.safe;
    if (
      safe !== null &&
      (!safe ||
        !Number.isSafeInteger(safe.round) ||
        safe.round < 1 ||
        !validExit(safe.via) ||
        actor.disposition !== "withdrawn" ||
        actor.hp <= 0)
    )
      return null;
    crew.push({ ...person, safe: safe ? { round: safe.round, via: safe.via } : null });
  }
  const outcome = !raw.leftVia ? "defeated" : crew.every((c) => c.safe) ? "escaped" : "withdrew";
  if (raw.outcome !== outcome) return null;
  // Unrecognized optional radio details never invalidate a verified rescue.
  const radio = raw.radio;
  const known =
    radio &&
    validExit(radio.pickup) &&
    (radio.kind === "fooled" || radio.kind === "exposed" || radio.kind === "reported");
  return {
    outcome,
    crew,
    leftVia: raw.leftVia ?? null,
    ...(known ? { radio: { kind: radio.kind, pickup: radio.pickup } } : {}),
  };
}
export function readRescueCombatEnd(data: unknown) {
  const row = data as { origin?: { missionId?: unknown }; sceneResult?: unknown } | null;
  const id = row?.origin?.missionId;
  const recap = readBattlefieldRecap(row?.sceneResult);
  return typeof id === "string" && recap?.rescue && lastCallSite(id)?.name === recap.title
    ? { missionId: id, ...recap.rescue }
    : null;
}

/** A garage ending comes from the committed encounter receipt. */
export function readGarageCombatEnd(data: unknown) {
  if (!data || typeof data !== "object") return null;
  const { sceneResult, origin } = data as {
    sceneResult?: { version?: unknown; garage?: { outcome?: unknown } };
    origin?: { missionId?: unknown };
  };
  const outcome = sceneResult?.version === 1 ? garageOutcome(sceneResult.garage?.outcome) : null;
  return outcome && typeof origin?.missionId === "string"
    ? { outcome, missionId: origin.missionId }
    : null;
}

type Recap = Parameters<typeof battlefieldResultText>[0];

/** A request to use an exit is never evidence the courier made it out.
 * Ignore unrecognized tactics, and only repeat reactions from this cast. */
function readEvidenceReport(value: unknown, actors: Recap["actors"]): Recap["evidence"] {
  const file = value as Partial<NonNullable<Recap["evidence"]>> | null;
  if (!file) return;
  const { takenRound, doorClosed, leftVia, dispatch } = file;
  if (
    typeof doorClosed !== "boolean" ||
    (takenRound !== null &&
      (typeof takenRound !== "number" || !Number.isSafeInteger(takenRound) || takenRound < 1)) ||
    (leftVia !== null && (!takenRound || (leftVia !== "Reception" && leftVia !== "Staff entrance")))
  )
    return;
  const base = { takenRound, doorClosed, leftVia };
  if (!dispatch) return base;

  const actions: DispatchReport["actions"] = [];
  for (const entry of Array.isArray(dispatch.actions) ? dispatch.actions : []) {
    if (
      !entry ||
      !isDispatchMove(entry.move) ||
      actions.some((a) => a.move === entry.move) ||
      !Number.isSafeInteger(entry.round) ||
      entry.round < 1 ||
      typeof entry.success !== "boolean" ||
      (needsDispatchExit(entry.move) ? !isDispatchExit(entry.exit) : entry.exit !== undefined)
    )
      continue;
    const { move, round, success, exit } = entry;
    const guards = entry.responders;
    const responders =
      success && Array.isArray(guards) && (!asksWithdrawal(move) || guards.length === 1)
        ? actors
            .filter(
              (a) =>
                !a.isPlayer &&
                a.side === "hostile" &&
                guards.includes(a.entityId) &&
                (!asksWithdrawal(move) || a.disposition === "withdrawn"),
            )
            .map((a) => a.entityId)
        : [];
    actions.push({
      move,
      round,
      success,
      ...(exit ? { exit } : {}),
      ...(responders.length ? { responders } : {}),
      ...(move === "handoff" && success && entry.unseen === true && guards === undefined
        ? { unseen: true as const }
        : {}),
    });
  }
  const report: DispatchReport = { actions };
  const handoff = actions.find((a) => a.move === "handoff" && a.success);
  const carrier = actors.find(
    (a) => !a.isPlayer && a.side === "neutral" && a.entityId === "dispatcher" && a.hp > 0,
  );
  const escaped = dispatch.escaped;
  if (escaped) {
    if (
      !handoff ||
      takenRound !== handoff.round ||
      carrier?.disposition !== "withdrawn" ||
      !Number.isSafeInteger(escaped.round) ||
      escaped.round < handoff.round ||
      !isDispatchExit(escaped.exit)
    )
      return;
    report.escaped = { round: escaped.round, exit: escaped.exit };
  } else if (handoff && takenRound !== null) {
    // The only other recovery is from a living courier inside after a win.
    if (takenRound !== handoff.round || leftVia || carrier?.disposition !== "present") return;
  }
  return actions.length ? { ...base, dispatch: report } : base;
}

/** Shared projection for an encounter ending and its saved campaign scene.
 * Unknown dispositions never become deaths and legacy results stay unprojected. */
export function readBattlefieldRecap(result: unknown) {
  if (!result || typeof result !== "object") return null;
  const raw = result as {
    version?: unknown;
    battlefield?: unknown;
    rescue?: unknown;
    evidence?: unknown;
    leftBy?: unknown;
    actors?: unknown;
    objects?: unknown;
  };
  if (raw.version !== 1 || typeof raw.battlefield !== "string") return null;
  const actors = Array.isArray(raw.actors)
    ? raw.actors.filter(
        (entry): entry is Recap["actors"][number] =>
          entry &&
          typeof entry === "object" &&
          typeof entry.entityId === "string" &&
          typeof entry.name === "string" &&
          typeof entry.isPlayer === "boolean" &&
          typeof entry.hp === "number" &&
          typeof entry.woundState === "string" &&
          ["present", "dead", "withdrawn", "out_of_fight"].includes(entry.disposition),
      )
    : [];
  const objects = Array.isArray(raw.objects)
    ? raw.objects.filter(
        (entry): entry is Recap["objects"][number] =>
          entry &&
          typeof entry === "object" &&
          typeof entry.name === "string" &&
          typeof entry.hp === "number" &&
          typeof entry.hpMax === "number" &&
          typeof entry.destroyed === "boolean",
      )
    : [];
  const evidence = readEvidenceReport(raw.evidence, actors);
  const rescue = readRescue(raw.rescue, actors, raw.battlefield);
  return {
    title: raw.battlefield,
    actors,
    objects,
    ...(typeof raw.leftBy === "string" ? { leftBy: raw.leftBy } : {}),
    ...(rescue ? { rescue } : {}),
    ...(evidence ? { evidence } : {}),
  };
}

/** Only scene-backed endings supersede a Life narration. */
export function readSceneCombatEnd(data: unknown): { title: string; summary?: string } | null {
  if (!data || typeof data !== "object") return null;
  const result = (data as { sceneResult?: unknown }).sceneResult;
  if (!result || typeof result !== "object") return null;
  const recap = readBattlefieldRecap(result);
  if (!recap) return null;
  const { title, actors, objects } = recap;
  const outcome = garageOutcome((result as { garage?: { outcome?: unknown } }).garage?.outcome);
  if (!outcome) return { title };
  // Older Garage results wrote a generic "remains here" sentence after extraction.
  return {
    title,
    summary: battlefieldResultText({ battlefield: title, garage: { outcome }, actors, objects }),
  };
}

/** The entry request lives in the immutable origin, so opening NPC turns cannot lose it. */
export function readSceneAttackIntent(
  origin: unknown,
): import("./sceneAttackIntent").SceneAttackIntent | null {
  if (!origin || typeof origin !== "object") return null;
  const source = (origin as { source?: unknown }).source;
  if (!source || typeof source !== "object") return null;
  const intent = (source as { initiatingIntent?: unknown }).initiatingIntent;
  if (!intent || typeof intent !== "object") return null;
  const value = intent as Record<string, unknown>;
  if (
    value["version"] !== 1 ||
    typeof value["input"] !== "string" ||
    !value["input"].trim() ||
    !(value["targetKey"] === null || typeof value["targetKey"] === "string") ||
    !(value["weapon"] === null || value["weapon"] === "pistol")
  )
    return null;
  return {
    version: 1,
    input: value["input"],
    targetKey: value["targetKey"],
    weapon: value["weapon"],
  };
}

// ---------------------------------------------------------------------------
// purchase — one thing bought from one seller (`features/campaign/shopping.ts`).
// Read back by the shop's stock (`engine/shopStock.ts`): what was bought this
// week is what is no longer on the shelf, so the payload carries the in-world
// `day`. A purchase written before it did reads as undated and takes nothing
// off any week's shelf, which is the honest reading of a record that never
// said when.
// ---------------------------------------------------------------------------

export type PurchaseEventData = {
  vendorId: string;
  kind: string;
  itemId: string;
  quantity: number;
  cost: number;
  saved: number;
  stockKey: string;
  day: number | null;
};

export function purchaseEventData(input: {
  vendorId: string;
  kind: string;
  itemId: string;
  quantity: number;
  cost: number;
  saved: number;
  stockKey: string;
  day?: number | undefined;
}): PurchaseEventData {
  const whole = (n: number) => Math.max(0, Math.trunc(n));
  return {
    vendorId: input.vendorId,
    kind: input.kind,
    itemId: input.itemId,
    quantity: whole(input.quantity),
    cost: whole(input.cost),
    saved: whole(input.saved),
    stockKey: input.stockKey,
    day: input.day === undefined ? null : whole(input.day),
  };
}

export function readPurchaseEventData(raw: unknown): PurchaseEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const vendorId = str(d["vendorId"]);
  const kind = str(d["kind"]);
  const itemId = str(d["itemId"]);
  // A purchase with no seller or no item is not one anything can take off a shelf.
  if (vendorId === null || kind === null || itemId === null) return null;
  return {
    vendorId,
    kind,
    itemId,
    quantity: Math.max(0, Math.trunc(num(d["quantity"]) ?? 0)),
    cost: Math.max(0, Math.trunc(num(d["cost"]) ?? 0)),
    saved: Math.max(0, Math.trunc(num(d["saved"]) ?? 0)),
    stockKey: str(d["stockKey"]) ?? "",
    day: num(d["day"]),
  };
}

// ---------------------------------------------------------------------------
// shop_seen — the character looked at a seller's shelf. Written once per seller
// per stock week (`features/life/useShop.ts`), and read back for one question:
// what is on the shelf now that was not the last time they looked. `backRoom`
// records whether the back room was open to them then, because what the shelf
// showed depends on it and the place's goodwill may have moved since.
// ---------------------------------------------------------------------------

export type ShopSeenEventData = {
  vendorId: string;
  day: number;
  backRoom: boolean;
};

export function shopSeenEventData(input: {
  vendorId: string;
  day: number;
  backRoom: boolean;
}): ShopSeenEventData {
  return {
    vendorId: input.vendorId,
    day: Math.max(0, Math.trunc(input.day)),
    backRoom: input.backRoom === true,
  };
}

export function readShopSeenEventData(raw: unknown): ShopSeenEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const vendorId = str(d["vendorId"]);
  const day = num(d["day"]);
  if (vendorId === null || day === null) return null;
  return { vendorId, day: Math.max(0, Math.trunc(day)), backRoom: d["backRoom"] === true };
}

// ---------------------------------------------------------------------------
// shop_browsed — the player asked, in the story, to see what a seller has, and
// the engine found a seller to show them (`features/life/lifeOps.ts`). The Life
// screen reads the newest one to open the Counter on that seller, so the shop
// comes up from the words "what have you got?" and not only from its button.
// It is a request to look, not a visit: nothing is charged or seen by writing it.
// ---------------------------------------------------------------------------

export type ShopBrowsedEventData = {
  vendorId: string;
  day: number;
};

export function shopBrowsedEventData(input: {
  vendorId: string;
  day: number;
}): ShopBrowsedEventData {
  return { vendorId: input.vendorId, day: Math.max(0, Math.trunc(input.day)) };
}

export function readShopBrowsedEventData(raw: unknown): ShopBrowsedEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const vendorId = str(d["vendorId"]);
  const day = num(d["day"]);
  if (vendorId === null || day === null) return null;
  return { vendorId, day: Math.max(0, Math.trunc(day)) };
}

// ---------------------------------------------------------------------------
// haggle — one argument over the price at one seller
// (`features/campaign/shopping.ts`). Read back for the printed "one Fixer deal
// per transaction": a seller argues once a day, and a won argument holds for
// the rest of that day. The shop used to keep this in React state, so closing
// and reopening the Counter bought a fresh roll.
// ---------------------------------------------------------------------------

export type HaggleEventData = {
  vendorId: string;
  won: boolean;
  /** Off every price there today when won; 0 when lost. */
  percent: number;
  /** The in-world day it was argued. Null on a row written before days were kept. */
  day: number | null;
  actorTotal: number;
  opponentTotal: number;
  approachId: string | null;
};

export function haggleEventData(input: {
  vendorId: string;
  won: boolean;
  percent: number;
  day: number;
  actorTotal: number;
  opponentTotal: number;
  approachId?: string | null;
}): HaggleEventData {
  return {
    vendorId: input.vendorId,
    won: input.won,
    percent: input.won ? Math.max(0, Math.trunc(input.percent)) : 0,
    day: Math.max(0, Math.trunc(input.day)),
    actorTotal: input.actorTotal,
    opponentTotal: input.opponentTotal,
    approachId: input.approachId ?? null,
  };
}

export function readHaggleEventData(raw: unknown): HaggleEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const vendorId = str(d["vendorId"]);
  if (vendorId === null || typeof d["won"] !== "boolean") return null;
  const won = d["won"];
  const day = num(d["day"]);
  return {
    vendorId,
    won,
    percent: won ? Math.max(0, Math.trunc(num(d["percent"]) ?? 0)) : 0,
    day: day === null ? null : Math.max(0, Math.trunc(day)),
    actorTotal: num(d["actorTotal"]) ?? 0,
    opponentTotal: num(d["opponentTotal"]) ?? 0,
    approachId: str(d["approachId"]),
  };
}

/**
 * How the argument at this seller went today, or null if there has not been
 * one. The newest row wins. An undated row (written before days were kept)
 * is no day's, so it never blocks an argument.
 */
export function haggleOn(
  events: readonly { type: string; data?: unknown }[],
  vendorId: string,
  day: number,
): { won: boolean; percent: number } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    if (event.type !== LEDGER_EVENTS.haggle) continue;
    const data = readHaggleEventData(event.data);
    if (data && data.vendorId === vendorId && data.day === day) {
      return { won: data.won, percent: data.percent };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// sold — one thing sold to one seller (`features/campaign/shopping.ts`). Read
// back for one question: a find you sold sits on that seller's shelf for a
// while, so you can buy it back. Commodity sales are written for the record and
// nothing reads them back.
// ---------------------------------------------------------------------------

export type SoldEventData = {
  vendorId: string;
  kind: string;
  itemId: string;
  quantity: number;
  paid: number;
  day: number | null;
};

export function soldEventData(input: {
  vendorId: string;
  kind: string;
  itemId: string;
  quantity: number;
  paid: number;
  day?: number | undefined;
}): SoldEventData {
  const whole = (n: number) => Math.max(0, Math.trunc(n));
  return {
    vendorId: input.vendorId,
    kind: input.kind,
    itemId: input.itemId,
    quantity: whole(input.quantity),
    paid: whole(input.paid),
    day: input.day === undefined ? null : whole(input.day),
  };
}

export function readSoldEventData(raw: unknown): SoldEventData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as RawPayload;
  const vendorId = str(d["vendorId"]);
  const kind = str(d["kind"]);
  const itemId = str(d["itemId"]);
  if (vendorId === null || kind === null || itemId === null) return null;
  return {
    vendorId,
    kind,
    itemId,
    quantity: Math.max(0, Math.trunc(num(d["quantity"]) ?? 0)),
    paid: Math.max(0, Math.trunc(num(d["paid"]) ?? 0)),
    day: num(d["day"]),
  };
}

/** An Office casing roll only unlocks the alternate meeting in the job that paid for it. */
export function officeCasingData(startedId: string) {
  return { officeCasingFor: startedId };
}

export function readOfficeCasing(raw: unknown, startedId: string): boolean | null {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("officeCasingFor" in raw) ||
    raw.officeCasingFor !== startedId
  )
    return null;
  const check = readSkillCheckEventData(raw);
  return check?.skillId === "perception" ? check.success : null;
}

/** The part of a cover receipt that the IP judge reads, even on a miss. */
export function coverAttackerData(attacker: string, playerAttack?: boolean) {
  return { attacker, ...(playerAttack !== undefined ? { player_attack: playerAttack } : {}) };
}

export function readCoverAttacker(data: unknown) {
  const row = payloadOf({ data });
  return {
    attacker: str(row["attacker"]),
    playerAttack: typeof row["player_attack"] === "boolean" ? row["player_attack"] : undefined,
  };
}

/** What a thing did besides breaking. */
export const THING_WENT = ["set burning", "blew up", "caught fire", "pushed over"] as const;
export type ThingWent = (typeof THING_WENT)[number];
/** Something in the room doing that, and whose doing it was. */
export function thingWentData(input: {
  attacker: string;
  playerAttack: boolean;
  cover: string;
  label: string;
  went: ThingWent;
}) {
  const { attacker, playerAttack, ...rest } = input;
  return { ...coverAttackerData(attacker, playerAttack), ...rest };
}
export function readThingWent(data: unknown): { label: string; went: ThingWent } | null {
  const row = payloadOf({ data });
  const [label, went] = [str(row["label"]), THING_WENT.find((w) => w === row["went"])];
  return label && went ? { label, went } : null;
}

export function readEncounterRecap(data: unknown) {
  return readBattlefieldRecap(payloadOf({ data })["sceneResult"]);
}

/** The whole-job account sits beside the closing frame in job_settled.
 * Old receipts have no account. Never infer personal activity from noise. */
export function jobApproachData(account: string | null) {
  return account ? { approach: account } : {};
}

export function readJobApproach(data: unknown) {
  return str(payloadOf({ data })["approach"])?.trim() || null;
}

export type ContactEventData = {
  kind: ContactKind;
  targetId: string;
  target: string;
  round: number;
  success: boolean;
  from: Point;
  to: Point;
  watchBroken: boolean;
};
export function contactEventData(input: ContactEventData) {
  return { ...input };
}
export function readContactEvent(data: unknown): ContactEventData | null {
  if (!data || typeof data !== "object") return null;
  const d = data as ContactEventData;
  return ["grab", "shove", "assist", "restrain", "yield"].includes(d.kind) &&
    typeof d.targetId === "string" &&
    typeof d.target === "string" &&
    !!d.target.trim() &&
    Number.isInteger(d.round) &&
    d.round > 0 &&
    typeof d.success === "boolean" &&
    typeof d.watchBroken === "boolean" &&
    [d.from?.x, d.from?.y, d.to?.x, d.to?.y].every(Number.isFinite)
    ? d
    : null;
}

type AppealReceipt = {
  commandId: string;
  encounterId: string;
  round: number;
  listeners: { id: string; name: string }[];
  opposedBy: string;
  success: boolean;
  margin: number;
};

export function appealEventData(row: AppealReceipt) {
  return {
    appeal: row,
    skill_id: "persuasion",
    skill_name: "Persuasion",
    success: row.success,
    margin: row.margin,
    luck_spent: 0,
    opposed: { npc_name: row.opposedBy },
  };
}
export function readAppealEventData(raw: unknown): AppealReceipt | null {
  const d = payloadOf({ data: raw })["appeal"] as AppealReceipt | undefined;
  if (
    !d ||
    ![d.commandId, d.encounterId, d.opposedBy].every((x) => typeof x === "string" && x) ||
    !Array.isArray(d.listeners) ||
    !d.listeners.length ||
    !d.listeners.every(
      (p) => p && typeof p.id === "string" && p.id && typeof p.name === "string" && p.name,
    ) ||
    !d.listeners.some((p) => p.name === d.opposedBy) ||
    !Number.isSafeInteger(d.round) ||
    d.round < 1 ||
    typeof d.success !== "boolean" ||
    !Number.isInteger(d.margin) ||
    d.margin > 0 !== d.success
  )
    return null;
  return d;
}

/** Life used to have a separate evening mode, which kept its own account of itself. Saves
 * still hold its rows, and nothing should mistake one for something that just happened. */
export const isEveningAction = (data: unknown): boolean =>
  typeof (data as Record<string, unknown> | null)?.["eveningRequestId"] === "string";

// ---------------------------------------------------------------------------
// The GM in Life (features/life/gm). Nothing it makes up has a table of its
// own: a room or a memory has a row on the ledger, and what a roll is for rides
// on the prompt that asked for it. Read back from there.
// ---------------------------------------------------------------------------

/** Optional presentation references for a saved narration. IDs are catalog or campaign
 * references, never image paths, and carry no mechanical authority. */
export type GmSceneView = {
  at: string;
  area?: { id: string; name: string };
  /** A previously established room for the illustration only. */
  room?: MadeUpRoom;
  speaker?: { id: string; kind: "contact" | "person" | "walkon" };
};

function readSceneView(raw: unknown): GmSceneView | undefined {
  const d = payloadOf({ data: raw });
  const at = str(d["at"]);
  if (!at || at.length > 120) return undefined;
  const area = payloadOf({ data: d["area"] });
  const room = readRoom(d["room"]);
  const speaker = payloadOf({ data: d["speaker"] });
  const [areaId, name, id, kind] = [
    str(area["id"]),
    str(area["name"]),
    str(speaker["id"]),
    str(speaker["kind"]),
  ];
  return {
    at,
    ...(areaId &&
      areaId.length <= 120 &&
      name &&
      name.length <= 80 && {
        area: { id: areaId, name },
      }),
    ...(room && { room }),
    ...(id &&
      id.length <= 120 &&
      (kind === "contact" || kind === "person" || kind === "walkon") && {
        speaker: { id, kind },
      }),
  };
}

/** What one narration made true, beside its prose. */
export type GmNotes = {
  /** Where in the place the character is now, in a few words. */
  where: string;
  /** Somebody said out loud what happens if the player goes on with it. */
  threat?: { who: string; over: string };
  /** This narration ended on the first blow. The fight itself is a battlefield. */
  fight?: LifeFight;
  /** The room nobody had written down that it ended in, when it ended in one. */
  room?: MadeUpRoom;
  view?: GmSceneView;
};

/** A made-up room on a row of its own, written when it is new or something in it is. A
 * turn reads only the newest rows of the ledger, and somebody's flat outlives those. */
export const roomMadeUpEventData = (room: MadeUpRoom & { at: string }) => ({ room });
export function readRoomMadeUp(data: unknown): (MadeUpRoom & { at: string }) | null {
  const bag = payloadOf({ data })["room"];
  const [room, at] = [readRoom(bag), str(payloadOf({ data: bag })["at"])];
  return room && at ? { ...room, at } : null;
}

/** What one scene, or one night passing, left in people's heads. A row of its own for the
 * reason a room has one: a turn reads only the newest rows, and people remember longer. */
export const peopleRememberEventData = ({ memories, changes, warmer }: PeopleMemory) => ({
  people: { memories, changes, warmer },
});

export function readPeopleRemember(data: unknown): PeopleMemory | null {
  const bag = payloadOf({ data })["people"];
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return null;
  const d = bag as RawPayload;
  return {
    memories: rowsOf(d["memories"]).flatMap((r) => {
      const [id, who, fact, at] = [str(r["id"]), str(r["who"]), str(r["fact"]), str(r["at"])];
      const [day, due, kind] = [num(r["day"]), num(r["due"]), str(r["kind"]) ?? ""];
      const lent = num(r["lent"]) ?? 0;
      if (!id || !who || !fact || at === null || day === null || !isMemoryKind(kind)) return [];
      const made = { id, who, name: str(r["name"]) || who, at, day, kind, fact };
      return [{ ...made, ...(due !== null && { due }), ...(lent > 0 && { lent }) }];
    }),
    changes: rowsOf(d["changes"]).flatMap((r) => {
      const [id, how] = [str(r["id"]), str(r["how"]) ?? ""];
      const [day, due] = [num(r["day"]), num(r["due"])];
      return id && day !== null && MATTER_HOWS.includes(how)
        ? [{ id, how: how as MatterChange["how"], day, ...(due !== null && { due }) }]
        : [];
    }),
    warmer: rowsOf(d["warmer"]).flatMap((r) => {
      const [who, at, by, day] = [str(r["who"]), str(r["at"]), num(r["by"]), num(r["day"])];
      return who && at !== null && by && day !== null ? [{ who, at, by: Math.sign(by), day }] : [];
    }),
  };
}

/** One step of a job the GM runs. The rows are the whole of where it stands (`foldJob`). */
export const jobMovedEventData = (move: JobMove) => ({ job: move });
export function readJobMoved(data: unknown): JobMove | null {
  const bag = payloadOf({ data })["job"];
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return null;
  const d = bag as RawPayload;
  const [missionId, day, alarm, ended] = [
    str(d["missionId"]),
    num(d["day"]),
    num(d["alarm"]),
    str(d["ended"]) as JobEnding | null,
  ];
  if (!missionId || day === null) return null;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const past = list(d["past"]).filter(isJobPart);
  const learned = list(d["learned"]).filter(isJobPart);
  const out = list(d["out"]).filter((id): id is string => typeof id === "string");
  const told = list(d["told"]).filter((t): t is JobTold => JOB_TOLD.includes(t as JobTold));
  return {
    missionId,
    day,
    ...(told.length && { told }),
    ...(past.length && { past }),
    ...(learned.length && { learned }),
    ...(alarm && { alarm }),
    ...(out.length && { out }),
    ...(d["taken"] === true && { taken: true as const }),
    ...(d["lost"] === true && { lost: true as const }),
    ...(d["settled"] === true && { settled: true as const }),
    ...(ended && JOB_ENDINGS.includes(ended) && { ended }),
  };
}

/** The same for a story, whose own shape is its own business (`engine/stories`). */
export const storyMovedEventData = (move: StoryMove) => ({ story: move });
export const readStoryMoved = (data: unknown): StoryMove | null =>
  readStoryMove(payloadOf({ data })["story"]);

/** How what a fight was about came out, written once, as the fight ends. */
export const fightGoalEventData = (encounterId: string, end: GoalEnd) => ({ encounterId, ...end });
export function readFightGoal(data: unknown): (GoalEnd & { encounterId: string }) | null {
  const d = payloadOf({ data });
  const encounterId = str(d["encounterId"]);
  const now = (["met", "missed"] as const).find((n) => n === d["now"]);
  return encounterId && now
    ? {
        encounterId,
        now,
        ...(d["broke"] === true && { broke: true as const }),
        ...(d["hurt"] === true && { hurt: true as const }),
      }
    : null;
}

const FIGHTERS: readonly string[] = FIGHTER_KINDS;
const AIMS: readonly string[] = FIGHT_AIMS;
const CROWD_SIZES: readonly string[] = CROWDS;

function readLifeFight(value: unknown): LifeFight | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const d = value as RawPayload;
  const people = (list: unknown) =>
    rowsOf(list).flatMap((r) => {
      const [id, name] = [str(r["id"]), str(r["name"])];
      const [look, by] = [readPersonLook(r["look"]), str(r["by"])];
      const person = { id: id ?? "", name: name ?? "", ...(look && { look }), ...(by && { by }) };
      return id && name ? [{ person, kind: str(r["kind"]) ?? "" }] : [];
    });
  const fighters = (list: unknown) =>
    people(list).flatMap(({ person, kind }) =>
      FIGHTERS.includes(kind)
        ? [{ ...person, kind: kind as LifeFight["against"][number]["kind"] }]
        : [],
    );
  const against = fighters(d["against"]);
  const [crowd, wants] = [str(d["crowd"]) ?? "", str(d["wants"]) ?? ""];
  if (!against.length || !CROWD_SIZES.includes(crowd) || !AIMS.includes(wants)) return null;
  const ground = readGround(d["ground"]);
  const [beside, story, mate] = [fighters(d["beside"]), str(d["story"]), str(d["mate"])];
  return {
    against,
    others: people(d["others"]).map(({ person }) => person),
    crowd: crowd as LifeFight["crowd"],
    wants: wants as LifeFight["wants"],
    ...(ground && { ground }),
    ...(beside.length && { beside }),
    ...(mate && beside.some((p) => p.id === mate) && { mate }),
    ...(story && { story }),
    ...(d["typed"] === true && { typed: true as const }),
    ...(d["again"] === true && { again: true as const }),
  };
}

/** A fight a job is about to come to, on the narration that ended on it. Nothing of it is on
 * the board until the player has had the chance to do something else (`jobFight.ts`). */
export const jobFightEventData = ({ fight, opening }: JobFight): { job_fight: JobFight } => ({
  job_fight: { fight, opening },
});

export function readJobFight(data: unknown): JobFight | null {
  const bag = payloadOf({ data: payloadOf({ data })["job_fight"] });
  const fight = readLifeFight(bag["fight"]);
  const d = payloadOf({ data: bag["opening"] });
  const [name, arena] = [str(d["name"]), str(d["arena"])];
  const enemies = rowsOf(d["enemies"]).flatMap((r) => {
    const [key, called, profile] = [str(r["key"]), str(r["name"]), str(r["profile"])];
    return key && called && profile && isThreatKey(profile) ? [{ key, name: called, profile }] : [];
  });
  if (!fight || !name || !enemies.length) return null;
  return {
    fight,
    opening: {
      name,
      enemies,
      goal: combatGoalFor(d["goal"]),
      ...(arena && { arena }),
      ...(d["sceneFacts"] !== undefined && { sceneFacts: readSceneFacts(d["sceneFacts"]) }),
    },
  };
}

const STANDOFF_MOVES = [
  "stare",
  "talk",
  "run",
  "strike",
  "idea",
  "role",
  "friend",
  "room",
] as const satisfies readonly StandoffRoll[];
const THING_USES = [
  "scare",
  "tip",
  "spark",
  "drink",
] as const satisfies readonly StandoffThing["how"][];
const IDEA_ENDINGS = [
  "they_go",
  "they_let_it_go",
  "player_gets_away",
] as const satisfies readonly IdeaEnd[];

/** A roll made while a fight could still be got out of: which fight, which move, and how many
 * had been made before it. It rides on the roll's own row, so nothing else says what came of it. */
export type StandoffRolled = {
  fight: string;
  move: StandoffRoll;
  n: number;
  idea?: Pick<StandoffIdea, "said" | "win" | "lose" | "end">;
  role?: string;
  thing?: StandoffThing;
};

export function standoffEventData({ fight, move, n, idea, role, thing }: StandoffRolled): {
  standoff: StandoffRolled;
} {
  return {
    standoff: {
      fight,
      move,
      n,
      ...(idea && { idea: { said: idea.said, win: idea.win, lose: idea.lose, end: idea.end } }),
      ...(role && { role }),
      ...(thing && { thing: { how: thing.how, name: thing.name, piece: thing.piece } }),
    },
  };
}

/** Read off a `skill_check`, or the `check_prompt` it answers. */
export function readStandoffRolled(data: unknown): StandoffRolled | null {
  const bag = payloadOf({ data: payloadOf({ data })["standoff"] });
  const [fight, n] = [str(bag["fight"]), num(bag["n"])];
  const move = STANDOFF_MOVES.find((m) => m === bag["move"]);
  if (!fight || !move || n === null) return null;
  const raw = payloadOf({ data: bag["idea"] });
  const end = IDEA_ENDINGS.find((e) => e === raw["end"]);
  const role = str(bag["role"]);
  const used = payloadOf({ data: bag["thing"] });
  const how = THING_USES.find((h) => h === used["how"]);
  const [name, piece] = [str(used["name"]), str(used["piece"])];
  return {
    fight,
    move,
    n,
    ...(role && { role }),
    ...(how && name && piece && { thing: { how, name, piece } }),
    ...(end && {
      idea: {
        said: str(raw["said"]) ?? "",
        win: str(raw["win"]) ?? "",
        lose: str(raw["lose"]) ?? "",
        end,
      },
    }),
  };
}

export function gmNotesEventData(notes: GmNotes): { gm_notes: GmNotes } {
  return { gm_notes: notes };
}

const rowsOf = (v: unknown): RawPayload[] =>
  Array.isArray(v)
    ? v.filter((x): x is RawPayload => !!x && typeof x === "object" && !Array.isArray(x))
    : [];

export function readGmNotes(data: unknown): GmNotes | null {
  const bag = payloadOf({ data })["gm_notes"];
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return null;
  const d = bag as RawPayload;
  const threat = (d["threat"] ?? {}) as RawPayload;
  const [who, over] = [str(threat["who"]), str(threat["over"])];
  const fight = readLifeFight(d["fight"]);
  const room = readRoom(d["room"]);
  const view = readSceneView(d["view"]);
  return {
    ...(view && { view }),
    ...(who && over && { threat: { who, over } }),
    ...(fight && { fight }),
    ...(room && { room }),
    where: str(d["where"]) ?? "",
  };
}

const remembersIn = (bag: RawPayload) =>
  rowsOf(bag["remember"]).flatMap((r) => {
    const [who, fact] = [str(r["who"]), str(r["fact"])];
    return who && fact ? [{ who, fact }] : [];
  });
const warmerIn = (bag: RawPayload) =>
  rowsOf(bag["warmer"]).flatMap((r) => {
    const [who, by] = [str(r["who"]), num(r["by"])];
    return who && by ? [{ who, by: Math.max(-3, Math.min(3, Math.trunc(by))) }] : [];
  });

/** What a narration made true about people, back when it rode on the narration itself. */
export function readOldMemories(data: unknown): Pick<LifeFightMarks, "remember" | "warmer"> {
  const bag = payloadOf({ data: payloadOf({ data })["gm_notes"] });
  return { remember: remembersIn(bag), warmer: warmerIn(bag) };
}

/** What a roll the GM asked for is about, settled before the dice are thrown. */
export type GmStakes = {
  win: string;
  lose: string;
  cash: "none" | "small" | "decent";
  /** What the player put on it, or 0. They win or lose this much, and `cash` is none. */
  bet: number;
  /** The thing success puts in their hands, or "". */
  item: string;
  /** What success gets them past on a job, and whether it finds something out about it. */
  past?: JobPart[];
  learns?: true;
  /** Which step of a story it is, or "any" for a way at it nobody had thought of. */
  step?: string;
};

export function gmStakesEventData(stakes: GmStakes): { at_stake: GmStakes } {
  return { at_stake: stakes };
}

export function readGmStakes(data: unknown): GmStakes | null {
  const bag = payloadOf({ data })["at_stake"];
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return null;
  const d = bag as RawPayload;
  const [win, lose] = [str(d["win"]), str(d["lose"])];
  if (win === null || lose === null) return null;
  const cash = d["cash"];
  const past = Array.isArray(d["past"]) ? d["past"].filter(isJobPart) : [];
  return {
    ...(past.length && { past }),
    ...(d["learns"] === true && { learns: true as const }),
    ...(str(d["step"]) && { step: str(d["step"])! }),
    win,
    lose,
    cash: cash === "small" || cash === "decent" ? cash : "none",
    bet: Math.max(0, num(d["bet"]) ?? 0),
    item: str(d["item"]) ?? "",
  };
}

/** The cost of a fight in Life, once it is paid. The narration after it is written off this. */
export type LifeFightSettled = { encounterId: string; report: string };

/** What a fight left behind (`fightAftermath`), where the next visit can find it. */
export type LifeFightMarks = {
  at: string;
  /** What everybody there with a name will not forget, by the id they went by. */
  remember: { who: string; fact: string }[];
  /** How whoever fought the player feels about them now. */
  warmer: { who: string; by: number }[];
  killed: number;
  loud: boolean;
  /** Somebody with no part in it got away to tell it. */
  seen: boolean;
  /** Smashed furniture, by name for the telling and by piece for the map. */
  broken: string[];
  wrecked: string[];
  /** Which map those pieces are off: the place itself, or the alley or street by it. */
  ground?: GroundAt;
  /** Or the made-up room by it, by name. */
  room?: string;
  /** They won, and are still standing where it happened. */
  stayed?: boolean;
  /** Nobody threw a punch: it was settled some other way. */
  quiet?: boolean;
  /** Whoever the player backed down from here, who will not have them back in today. */
  barred?: string;
  /** The player took it back. Whatever anybody said before it still stands. */
  undone?: boolean;
};

export function lifeFightSettledEventData(
  input: LifeFightSettled & { day: number; marks: LifeFightMarks },
) {
  const { encounterId, report, day, marks } = input;
  return { encounterId, report, day, marks };
}

export function readLifeFightMarks(data: unknown): (LifeFightMarks & { day: number }) | null {
  const d = payloadOf({ data });
  const bag = payloadOf({ data: d["marks"] });
  const [at, day] = [str(bag["at"]), num(d["day"])];
  if (!at || day === null) return null;
  const texts = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x) : [];
  return {
    at,
    day,
    remember: remembersIn(bag),
    warmer: warmerIn(bag),
    killed: Math.max(0, num(bag["killed"]) ?? 0),
    loud: bag["loud"] === true,
    seen: bag["seen"] === true,
    broken: texts(bag["broken"]),
    wrecked: texts(bag["wrecked"]),
    ground: GROUNDS.find((g) => g === bag["ground"]) ?? "here",
    ...(str(bag["room"]) && { room: str(bag["room"])! }),
    ...(bag["stayed"] === true && { stayed: true }),
    ...(bag["quiet"] === true && { quiet: true }),
    ...(str(bag["barred"]) && { barred: str(bag["barred"])! }),
    ...(bag["undone"] === true && { undone: true }),
  };
}

export function readLifeFightSettled(data: unknown): LifeFightSettled | null {
  const d = payloadOf({ data });
  const [encounterId, report] = [str(d["encounterId"]), str(d["report"])];
  return encounterId && report ? { encounterId, report } : null;
}

/** Cash a won roll turned up, with the day, so a day's takings can be counted. */
export function cashFoundEventData(input: { amount: number; day: number }) {
  return { found: input.amount, day: input.day };
}

export function readCashFound(data: unknown): { amount: number; day: number } | null {
  const d = payloadOf({ data });
  const [amount, day] = [num(d["found"]), num(d["day"])];
  return amount !== null && amount > 0 && day !== null ? { amount, day } : null;
}
