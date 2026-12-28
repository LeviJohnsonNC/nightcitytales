/**
 * Mapping between saved rows and the pure encounter engine. Everything
 * mechanical (initiative, To-Hit, damage, Death Saves) lives in
 * src/engine/encounter.ts; this file only translates shapes.
 *
 * Armor SP comes from the character's equipped armor lines and their ablated
 * current_sp, never from a guess. Hostile stat blocks come from the GM (they are
 * improvised NPCs, not rules data) and are stored on the combatant row so the
 * fight survives a reload.
 */
import { readObservation, type SocialObservation } from "@/engine/socialAttempt";
import { readNerve, type NerveRead } from "@/engine/readNerve";
import { readAppeal, type Appeal } from "@/engine/appeal";
import { readAttention, type Attention } from "@/engine/intervention";
import { readGrip, type Grip } from "@/engine/closeContact";
import { readHeld, readWatch, type HeldAttack, type Watch } from "@/engine/heldAction";
import {
  readDispatch,
  isDispatchMove,
  type DispatchState,
  type DispatchMove,
} from "@/engine/dispatch";
import { isSignal, type Signal } from "@/engine/evacuation";
import { savedLikeness, lookAnswer as answer } from "@/engine/likeness";
import { IDENTITY_KEY, readIdentity } from "@/engine/identity";
import {
  fullLook,
  lookForProfile,
  playerLook,
  readPersonLook,
  type PersonLook,
} from "@/engine/personLook";
import {
  isPickup,
  LAST_CALL_ENFORCER,
  LAST_CALL_LOOKOUT,
  readIntercept,
  type EvacuationDecoy,
  type Intercept,
  type Pickup,
} from "@/engine/evacuationOpposition";
import {
  DEFAULT_ARENA_KEY,
  arenaFor,
  getArmor,
  rangeMetres,
  threatFor,
  weaponProfile,
  spendCost,
  usableWeapons,
  weaponBands,
  combatMoveAllowance,
  combatMoveSquares,
  woundStateFor,
  type ActionCost,
  type Arena,
  type AuthoredScene,
  type BattlefieldSnapshot,
  type CapabilitySnapshot,
  type Combatant,
  type EncounterState,
  type Point,
  type WeaponCapability,
  DEFAULT_COMBAT_GOAL,
  isCombatGoal,
  type CombatGoal,
  type ThreatProfile,
  type WeaponProfile,
  meleeDefense,
  BRAWLING_WEAPON,
  platingSp,
  type WoundStateCode,
} from "@/engine";
import type {
  CampaignInventoryItem,
  CampaignVitals,
  EncounterCombatant,
  FullCharacter,
  FullEncounter,
  Json,
} from "@/lib/backend";
import type { StartEncounterPayload } from "@/lib/backend";
import { liveInventory } from "./liveInventory";
import { effectiveStatsRecord, type Fitted } from "./playModel";

/**
 * A hostile, as much of one as the model is allowed to author.
 *
 * A NAME and a stable KEY, which are fiction, and a PROFILE key from the
 * engine's closed threat list, which is a choice between things the engine
 * already priced. Everything mechanical — REF, BODY, HP, SP, skill, weapon,
 * damage dice, MOVE — comes off that profile in data/rules/threats.json.
 */
export type GmEnemy = {
  /** Stable key the GM uses to refer to this hostile in later attacks. */
  key: string;
  name: string;
  /** A key from the engine's THREATS list. Anything else reads as a street thug. */
  profile: string;
};

/** Per-combatant turn bookkeeping: one Action and one Move a Round (CP:R pg. 165). */
export type CombatantTurnState = {
  /** The Round these counters belong to; a new Round resets them. */
  round: number;
  actionUsed: boolean;
  shotsThisRound: number;
  shotWeaponId: string | null;
  metresMoved: number;
};

/** The per-combatant extras the schema keeps in `data`. */
export type CombatantData = {
  /** Pickup receipt for the warehouse delivery, saved with its Action. */
  manifestTakenRound?: number;
  manifestSeen?: true;
  dispatch?: DispatchState;
  dispatchResponded?: DispatchMove[];
  evidenceTakenRound?: number;
  evidenceSeen?: true;
  evacuationSignal?: Signal;
  evacuationDecoy?: EvacuationDecoy;
  /** An observed heading carried to the lookout's own initiative slot. */
  evacuationSighting?: Pickup;
  intercept?: Intercept;
  safeRound?: number;
  garageRepairRounds?: number;
  garageEscaped?: true;
  escortFollowing?: true;
  warehouseShutterOpen?: true;
  officeSecurityDoorClosed?: true;

  /** The GM's stable key for this hostile ("scav_1"); the player uses "player". */
  key: string;
  weaponName: string;
  damageDice: number;
  rangeType: string | null;
  /**
   * Where this combatant is standing, in metres.
   *
   * Every Range DV is MEASURED from this. It used to be a `distance` the model
   * wrote into its response, which made the narrator the author of every DV in
   * the fight — see engine/battlefield.ts.
   */
  position: Point;
  /** MOVE, in metres per Move Action. Bounds how far this combatant can go. */
  move: number;
  /** Skill level used for this combatant's attacks (hostiles only). */
  attackSkill: number;
  dex?: number;
  evasion?: number;
  meleeWeapon?: string;
  /** How they look (`engine/personLook.ts`). Only a picture: nothing is rolled off it. */
  look?: PersonLook;
  /** What this combatant has spent of the current Round, when tracked. */
  grip?: Grip;
  attention?: Attention;
  appeal?: Appeal;
  observation?: SocialObservation;
  nerve?: NerveRead;
  contactOutcome?: "restrained" | "surrendered";
  held?: HeldAttack;
  watch?: Watch;
  turn?: CombatantTurnState;
  /**
   * The live inventory rows supplying the player's armor. Encounter SP is the
   * tactical truth during a fight; these ids let persistence carry ablation
   * back into the campaign kit without guessing which of several worn pieces
   * took the hit.
   */
  armor?: { headInventoryId?: string; bodyInventoryId?: string };
  /**
   * Which tier of threat this is, for Morale. Stored rather than looked up,
   * because the profile key is not kept and a fight that has already started
   * must keep answering the same way even if the threat data is edited under it.
   */
  threatRole?: ThreatProfile["role"];
  /**
   * Morale stress points this combatant has already been checked on.
   *
   * "Once the opposition reaches their stress point" is a moment, not a
   * standing condition: without this, a Seriously Wounded Mook would roll again
   * every Round until it broke, and the room would empty by attrition rather
   * than by anything that happened. Lives in `data` because that column is
   * JSON — no migration, and a fight in progress simply has no entry yet.
   */
  moraleSpent?: string[];
  /**
   * Why this hostile is fighting. Absent means the old implicit answer, which
   * is "kill" — so a fight already in progress when this shipped keeps behaving
   * exactly as it did.
   */
  combatGoal?: CombatGoal;
  /** The new fight, on the player's row: everything about it the old rows have no place for
   * (`features/skirmish/fightState.ts`). Nothing here means a fight on the old rules. */
  skirmish?: Json;
  /** Presentation receipt of an engine-confirmed exit, not another defeat rule. */
  exitReason?: "dead" | "withdrawn";
  /** Why an actor stopped fighting; absent on older saved encounters. */
  exitCause?: "morale" | "goal_met";
  /**
   * The Round this combatant last landed a hit in, and last took damage in.
   *
   * Only a Solo's Spot Weakness and Damage Deflection read these, and both are
   * "the first one each Round" — so without carrying them across a reload the
   * bonus would fire on every attack of a fight that was saved and read back,
   * which is more than the rules give and worse than giving nothing.
   */
  deathSaveRound?: number;
  lastHitRound?: number;
  lastDamagedRound?: number;
};

/**
 * Charge one action's cost against a combatant's Round.
 *
 * The ONLY place a Turn's counters advance. The Round reset lives here too: a
 * `turn` block belonging to an earlier Round is spent from zero rather than
 * carried, which is what makes a new Round give the Action and the Move back
 * without anything having to remember to clear a flag.
 *
 * What the cost IS comes from engine/legality.ts, so a board button and a GM
 * proposal cannot disagree about whether a thing spends your Action.
 */
export function spendTurn(
  turn: CombatantTurnState | undefined,
  round: number,
  cost: ActionCost,
  weaponItemId: string | null = null,
): CombatantTurnState {
  const prior =
    turn?.round === round
      ? turn
      : { actionUsed: false, shotsThisRound: 0, shotWeaponId: null, metresMoved: 0 };
  return { round, ...spendCost(prior, cost, weaponItemId) };
}

function turnStateOf(raw: unknown): CombatantTurnState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const t = raw as Partial<CombatantTurnState>;
  if (typeof t.round !== "number") return undefined;
  return {
    round: t.round,
    actionUsed: t.actionUsed === true,
    shotsThisRound: typeof t.shotsThisRound === "number" ? t.shotsThisRound : 0,
    shotWeaponId: typeof t.shotWeaponId === "string" ? t.shotWeaponId : null,
    metresMoved: typeof t.metresMoved === "number" ? t.metresMoved : 0,
  };
}

/** A stored position, or nothing if this row predates positions existing. */
function positionOf(raw: Record<string, unknown>): Point | null {
  const value = raw["position"];
  if (!value || typeof value !== "object") return null;
  const { x, y } = value as { x?: unknown; y?: unknown };
  if (typeof x !== "number" || typeof y !== "number") return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

/**
 * A place to stand for a fight that started before positions existed.
 *
 * Those rows carry the old model-authored `distance` instead. Rather than drop
 * a live encounter on the floor mid-round, put them that many metres up the
 * arena from the player's start — the same distance they had, now as a place.
 */
function legacyPosition(raw: Record<string, unknown>, isPlayer: boolean): Point {
  const arena = arenaFor(DEFAULT_ARENA_KEY);
  if (isPlayer) return { ...arena.playerStart };
  const distance = typeof raw["distance"] === "number" ? Math.max(0, raw["distance"]) : 12;
  return { x: arena.playerStart.x, y: arena.playerStart.y + distance };
}

export function combatantDataOf(row: EncounterCombatant): CombatantData {
  const raw = (row.data ?? {}) as Record<string, unknown> & Partial<CombatantData>;
  const intercept =
    !row.is_player && raw.key === LAST_CALL_ENFORCER && readIntercept(raw.intercept);
  const dispatch = row.is_player && readDispatch(raw.dispatch);
  const decoy = row.is_player && raw.evacuationDecoy;
  const held = row.is_player && readHeld(raw.held);
  const observation = row.is_player && readObservation(raw.observation);
  const nerve = row.is_player && readNerve(raw.nerve);
  const appeal = row.is_player && readAppeal(raw.appeal);
  const attention = !row.is_player && readAttention(raw.attention);
  const grip = !row.is_player && readGrip(raw.grip);
  const watch = !row.is_player && readWatch(raw.watch);
  const turn = turnStateOf(raw.turn);
  const look = readPersonLook(raw.look);
  const armorRaw = raw.armor;
  const armor =
    armorRaw && typeof armorRaw === "object"
      ? {
          ...((armorRaw as { headInventoryId?: unknown }).headInventoryId &&
          typeof (armorRaw as { headInventoryId?: unknown }).headInventoryId === "string"
            ? { headInventoryId: (armorRaw as { headInventoryId: string }).headInventoryId }
            : {}),
          ...((armorRaw as { bodyInventoryId?: unknown }).bodyInventoryId &&
          typeof (armorRaw as { bodyInventoryId?: unknown }).bodyInventoryId === "string"
            ? { bodyInventoryId: (armorRaw as { bodyInventoryId: string }).bodyInventoryId }
            : {}),
        }
      : null;
  return {
    key: typeof raw.key === "string" ? raw.key : row.id,
    weaponName: typeof raw.weaponName === "string" ? raw.weaponName : "sidearm",
    damageDice: typeof raw.damageDice === "number" ? raw.damageDice : 2,
    rangeType: typeof raw.rangeType === "string" ? raw.rangeType : null,
    position: positionOf(raw) ?? legacyPosition(raw, row.is_player),
    move: typeof raw.move === "number" ? raw.move : DEFAULT_HOSTILE_MOVE,
    attackSkill: typeof raw.attackSkill === "number" ? raw.attackSkill : 0,
    ...(typeof raw.dex === "number" ? { dex: raw.dex } : {}),
    ...(typeof raw.evasion === "number" ? { evasion: raw.evasion } : {}),
    ...(typeof raw.meleeWeapon === "string" ? { meleeWeapon: raw.meleeWeapon } : {}),
    ...(look ? { look } : {}),
    ...(typeof raw.manifestTakenRound === "number" &&
    Number.isInteger(raw.manifestTakenRound) &&
    raw.manifestTakenRound > 0
      ? { manifestTakenRound: raw.manifestTakenRound }
      : {}),
    ...(raw.escortFollowing === true && !row.is_player ? { escortFollowing: true as const } : {}),
    ...(row.is_player &&
    typeof raw.evidenceTakenRound === "number" &&
    Number.isSafeInteger(raw.evidenceTakenRound) &&
    raw.evidenceTakenRound > 0
      ? { evidenceTakenRound: raw.evidenceTakenRound }
      : {}),
    ...(dispatch ? { dispatch } : {}),
    ...(!row.is_player && Array.isArray(raw.dispatchResponded)
      ? { dispatchResponded: raw.dispatchResponded.filter(isDispatchMove) }
      : {}),
    ...(!row.is_player && raw.evidenceSeen === true ? { evidenceSeen: true as const } : {}),
    ...(raw.manifestSeen === true ? { manifestSeen: true as const } : {}),
    ...(row.is_player && raw.skirmish ? { skirmish: raw.skirmish } : {}),
    ...(row.is_player &&
    typeof raw.garageRepairRounds === "number" &&
    Number.isInteger(raw.garageRepairRounds) &&
    raw.garageRepairRounds >= 0
      ? { garageRepairRounds: raw.garageRepairRounds }
      : {}),
    ...(row.is_player && isSignal(raw.evacuationSignal)
      ? { evacuationSignal: raw.evacuationSignal }
      : {}),
    ...(decoy && isPickup(decoy.target) && typeof decoy.success === "boolean"
      ? { evacuationDecoy: { target: decoy.target, success: decoy.success } }
      : {}),
    ...(!row.is_player && raw.key === LAST_CALL_LOOKOUT && isPickup(raw.evacuationSighting)
      ? { evacuationSighting: raw.evacuationSighting }
      : {}),
    ...(intercept ? { intercept } : {}),
    ...(!row.is_player &&
    raw.exitReason === "withdrawn" &&
    typeof raw.safeRound === "number" &&
    Number.isSafeInteger(raw.safeRound) &&
    raw.safeRound > 0
      ? { safeRound: raw.safeRound }
      : {}),
    ...(row.is_player && raw.garageEscaped === true ? { garageEscaped: true as const } : {}),
    ...(row.is_player && raw.warehouseShutterOpen === true
      ? { warehouseShutterOpen: true as const }
      : {}),
    ...(row.is_player && raw.officeSecurityDoorClosed === true
      ? { officeSecurityDoorClosed: true as const }
      : {}),
    ...(held ? { held } : {}),
    ...(watch ? { watch } : {}),
    ...(grip ? { grip } : {}),
    ...(observation && { observation }),
    ...(nerve ? { nerve } : {}),
    ...(appeal ? { appeal } : {}),
    ...(attention ? { attention } : {}),
    ...(raw.contactOutcome === "restrained" || raw.contactOutcome === "surrendered"
      ? { contactOutcome: raw.contactOutcome }
      : {}),
    ...(turn ? { turn } : {}),
    ...(raw.threatRole === "mook" || raw.threatRole === "lieutenant" || raw.threatRole === "boss"
      ? { threatRole: raw.threatRole }
      : {}),
    ...(Array.isArray(raw.moraleSpent)
      ? {
          moraleSpent: raw.moraleSpent.filter(
            (value): value is string => typeof value === "string",
          ),
        }
      : {}),
    ...(isCombatGoal(raw.combatGoal) ? { combatGoal: raw.combatGoal } : {}),
    ...(raw.exitCause === "morale" || raw.exitCause === "goal_met"
      ? { exitCause: raw.exitCause }
      : {}),
    ...(raw.exitReason === "dead" || raw.exitReason === "withdrawn"
      ? { exitReason: raw.exitReason }
      : {}),
    ...(typeof raw.deathSaveRound === "number" ? { deathSaveRound: raw.deathSaveRound } : {}),
    ...(typeof raw.lastHitRound === "number" ? { lastHitRound: raw.lastHitRound } : {}),
    ...(typeof raw.lastDamagedRound === "number" ? { lastDamagedRound: raw.lastDamagedRound } : {}),
    ...(armor && Object.keys(armor).length > 0 ? { armor } : {}),
  };
}

/**
 * MOVE for a combatant row that predates anybody having one.
 *
 * Every hostile built today carries its own MOVE off its threat profile, and
 * Backup carries the printed one off its tier. This is only the floor for rows
 * written before either existed.
 */
export const DEFAULT_HOSTILE_MOVE = 6;

/** Metres between two combatants, which is the only place a Range DV comes from. */
export function metresApart(a: CombatantData, b: CombatantData): number {
  return rangeMetres(a.position, b.position);
}

/**
 * How far this combatant can actually go this Round.
 *
 * Mortally Wounded is −6 MOVE with a floor of 1 (CP:R pg. 186); the rules put
 * the floor on the caller, and this is the caller.
 */
export function moveAllowance(move: number, wound: WoundStateCode): number {
  return combatMoveAllowance(move, wound);
}

/** The same allowance in battlemat squares, which is what the grid spends. */
export function moveSquares(move: number, wound: WoundStateCode): number {
  return combatMoveSquares(move, wound);
}

/**
 * Worn armor SP by location, using ablated current_sp when present.
 *
 * Reads the CAMPAIGN's rows, not the character sheet. Reading the sheet meant
 * armor bought during the campaign gave no protection at all, and that the
 * `current_sp` armor repair writes was a number nothing computing protection
 * ever looked at.
 */
export type ArmorLoadout = {
  head: number;
  body: number;
  headInventoryId?: string;
  bodyInventoryId?: string;
};

// Keep the physical piece even at zero SP. Its torn shell remains visible
// until taken off, while only positive SP can protect its wearer.
export function wornLayers(rows: CampaignInventoryItem[]) {
  const layers: Partial<Record<"head" | "body", { row: CampaignInventoryItem; sp: number }>> = {};
  for (const row of rows) {
    // Only what is actually WORN. Counting everything owned would make the
    // best armor in the kit protect you for free — and since the REF penalty
    // now lands in play (engine/effectiveStats.ts), heavy plate has to be worn
    // to protect you AND worn to cost you. Buying armor marks it worn
    // (features/campaign/shopping.ts) instead.
    if (!row.equipped || row.quantity <= 0) continue;
    const location: "head" | "body" | null =
      row.slot === "head" ? "head" : row.slot === "body" ? "body" : null;
    if (!location) continue;
    let sp: number | null = row.current_sp;
    if (sp === null) {
      try {
        sp = getArmor(row.item_id).sp;
      } catch {
        sp = null;
      }
    }
    if (
      typeof sp !== "number" ||
      !Number.isFinite(sp) ||
      sp < 0 ||
      sp <= (layers[location]?.sp ?? -1)
    )
      continue;
    layers[location] = { row, sp };
  }
  return layers;
}

export function armorLoadout(
  rows: CampaignInventoryItem[],
  fitted: readonly Fitted[] = [],
): ArmorLoadout {
  const out: ArmorLoadout = { head: 0, body: 0 };
  const layers = wornLayers(rows);
  for (const location of ["head", "body"] as const) {
    const layer = layers[location];
    if (!layer || !layer.sp) continue;
    out[location] = layer.sp;
    if (layer.row.campaign_id)
      out[location === "head" ? "headInventoryId" : "bodyInventoryId"] = layer.row.id;
  }
  // What is under the skin does not add to what is over it. The better of the two is the one
  // that is hit, and a coat that is not is none the worse for it.
  const under = platingSp(fitted.map((c) => c.item_id));
  if (under >= out.head && under > 0) {
    out.head = under;
    delete out.headInventoryId;
  }
  if (under >= out.body && under > 0) {
    out.body = under;
    delete out.bodyInventoryId;
  }
  return out;
}

/** Worn armor SP by location, retained for callers that only need the numbers. */
export function armorSp(rows: CampaignInventoryItem[]): { head: number; body: number } {
  const { head, body } = armorLoadout(rows);
  return { head, body };
}

/**
 * Every catalog weapon the character is carrying, as combat profiles.
 *
 * The campaign's rows again: a gun bought mid-campaign was previously never
 * offered as something to attack with.
 */
export function weaponChoices(rows: CampaignInventoryItem[]): WeaponProfile[] {
  const profiles: WeaponProfile[] = [];
  for (const row of rows) {
    if (row.slot !== "weapon" || row.quantity <= 0) continue;
    try {
      profiles.push(weaponProfile(row.item_id));
    } catch {
      // Not a catalog weapon; nothing to resolve with.
    }
  }
  return profiles;
}

/** How the player's own character is drawn: what their Lifepath says they wear. */
export function playerFigure(character: FullCharacter, bodySp: number): PersonLook {
  const general = (character.lifepath?.general ?? {}) as Record<string, unknown>;
  const said = (key: string) => answer(general, key);
  const likeness = savedLikeness(general).traits;
  const look = playerLook({
    role: character.character.role,
    identity: readIdentity(general[IDENTITY_KEY]),
    clothing: said("clothing_style"),
    hairstyle: said("hairstyle"),
    affectation: said("affectation"),
    bodySp,
  });
  return likeness ? { ...look, likeness } : look;
}

// The legacy board has fixed drawings. Pick the nearest physical garment
// and hat once when the encounter opens, including a worn-out shell. Neither
// damage nor subdermal plating should change what is on the outside.
export function poseWardrobe(look: PersonLook, rows: CampaignInventoryItem[]): PersonLook {
  const { head, body } = wornLayers(rows);
  const vest = body?.row.item_id;
  const cap = head?.row.item_id;
  const wear =
    vest === "leathers"
      ? "nomad"
      : vest === "bodyweight_suit"
        ? "runner"
        : vest === "kevlar"
          ? "casual"
          : vest
            ? "merc"
            : null;
  return {
    ...look,
    ...(wear && { wear }),
    ...(cap && { head: ["leathers", "kevlar"].includes(cap) ? "beanie" : "riot" }),
  };
}

/** The player's combatant, straight off the sheet and the live vitals. */
export function playerCombatant(
  character: FullCharacter,
  vitals: CampaignVitals,
  id: string,
  inventory: CampaignInventoryItem[] = [],
  arena: Arena = arenaFor(DEFAULT_ARENA_KEY),
  cyberware: Fitted[] = [],
): { combatant: Combatant; data: CombatantData } {
  const stats = effectiveStatsRecord(character, { vitals, inventory, cyberware });
  const rows = liveInventory(inventory, character);
  const sp = armorLoadout(rows, cyberware);
  const combatant: Combatant = {
    id,
    name: character.character.name,
    side: "friendly",
    isPlayer: true,
    ref: stats["ref"] ?? 0,
    body: stats["body"] ?? 0,
    hpMax: vitals.hp_max,
    hp: vitals.hp_current,
    seriouslyWoundedThreshold: vitals.seriously_wounded_threshold,
    woundState: woundStateFor(
      vitals.hp_current,
      vitals.hp_max,
      vitals.seriously_wounded_threshold,
    ) as WoundStateCode,
    deathSavePenalty: vitals.mortal_save_failures,
    spHead: sp.head,
    spBody: sp.body,
    defeated: false,
    initiative: null,
  };
  const data: CombatantData = {
    key: "player",
    weaponName: "",
    damageDice: 0,
    rangeType: null,
    position: { ...arena.playerStart },
    // MOVE is a stat on the sheet. A wounded character's MOVE penalty is
    // applied where the movement is spent, not baked in here.
    move: Math.max(0, stats["move"] ?? 0),
    attackSkill: 0,
    look: poseWardrobe(playerFigure(character, 0), rows),
    ...playerMeleeStats(character, stats),
    ...(sp.headInventoryId || sp.bodyInventoryId
      ? {
          armor: {
            ...(sp.headInventoryId ? { headInventoryId: sp.headInventoryId } : {}),
            ...(sp.bodyInventoryId ? { bodyInventoryId: sp.bodyInventoryId } : {}),
          },
        }
      : {}),
  };
  return { combatant, data };
}

/**
 * A hostile as an engine combatant, standing where the arena put them.
 *
 * The GM names them and picks a profile; every number comes off that profile.
 * This used to read REF, BODY, HP, SP, skill, weapon and damage dice straight
 * out of the model's response.
 */
export function hostileCombatant(
  enemy: GmEnemy,
  id: string,
  position: Point,
  /** Why they are fighting. Defaults to the old implicit answer: kill. */
  goal: CombatGoal = DEFAULT_COMBAT_GOAL,
  savedProfile?: ThreatProfile,
): { combatant: Combatant; data: CombatantData } {
  const profile = savedProfile ?? threatFor(enemy.profile);
  const threshold = Math.ceil(profile.hp / 2);
  const combatant: Combatant = {
    id,
    name: enemy.name,
    side: "hostile",
    isPlayer: false,
    ref: profile.ref,
    body: profile.body,
    hpMax: profile.hp,
    hp: profile.hp,
    seriouslyWoundedThreshold: threshold,
    woundState: "none",
    deathSavePenalty: 0,
    spHead: profile.sp,
    spBody: profile.sp,
    defeated: false,
    initiative: null,
  };
  const data: CombatantData = {
    key: enemy.key,
    weaponName: profile.weaponName,
    damageDice: profile.damageDice,
    rangeType: profile.rangeType,
    position: { ...position },
    // Their own MOVE now, not one constant for everybody: a chromed booster
    // covers 8 m and a renta-cop covers 4, which is the difference between a
    // fight that closes and one that does not.
    move: profile.move,
    attackSkill: profile.attackSkill,
    ...(profile.dex !== undefined ? { dex: profile.dex } : {}),
    ...(profile.evasion !== undefined ? { evasion: profile.evasion } : {}),
    ...(profile.meleeWeapon ? { meleeWeapon: profile.meleeWeapon } : {}),
    // Off their name and what they came to do. A scene that says more says it below.
    look: fullLook({
      name: enemy.name,
      key: enemy.key,
      otherwise: lookForProfile(profile.key),
    }),
    threatRole: profile.role,
    combatGoal: goal,
  };
  return { combatant, data };
}

/** Everybody in a saved scene, as combatants standing where the scene put them.
 * Used by every entry that begins from a scene, in the browser or on the server. */
export function sceneCombatants(scene: AuthoredScene, goal: CombatGoal) {
  return scene.actors.map((actor) => {
    const built = hostileCombatant(
      { key: actor.id, name: actor.name, profile: actor.profile?.key ?? "street_thug" },
      crypto.randomUUID(),
      actor.position,
      goal,
      actor.profile ?? undefined,
    );
    built.combatant.side = actor.side;
    const look = fullLook({
      name: actor.name,
      key: actor.id,
      look: actor.look,
      otherwise: actor.profile ? lookForProfile(actor.profile.key) : "street",
    });
    built.data = { ...built.data, look };
    if (actor.side === "neutral") {
      delete built.data.meleeWeapon;
      built.data = {
        ...built.data,
        weaponName: "Unarmed",
        damageDice: 0,
        rangeType: null,
        attackSkill: 0,
      };
    }
    return built;
  });
}

export function playerMeleeStats(character: FullCharacter, stats: Record<string, number>) {
  return {
    dex: stats["dex"] ?? 0,
    evasion: character.skills.find(({ skill_id }) => skill_id === "evasion")?.level ?? 0,
  };
}

/** Older NPCs carry their combat number as REF plus attack skill. */
export function evasionFor(target: Combatant, stats?: Partial<CombatantData>) {
  return meleeDefense(
    target.name,
    stats?.dex ?? target.ref,
    stats?.evasion ?? stats?.attackSkill ?? 0,
    target.woundState,
  );
}

/** The "first this Round" marks a combatant row is carrying, if any. */
function roundMarks(row: EncounterCombatant): {
  deathSaveRound?: number;
  lastHitRound?: number;
  lastDamagedRound?: number;
} {
  const raw = (row.data ?? {}) as Partial<CombatantData>;
  return {
    ...(typeof raw.deathSaveRound === "number" ? { deathSaveRound: raw.deathSaveRound } : {}),
    ...(typeof raw.lastHitRound === "number" ? { lastHitRound: raw.lastHitRound } : {}),
    ...(typeof raw.lastDamagedRound === "number" ? { lastDamagedRound: raw.lastDamagedRound } : {}),
  };
}

/** Rebuild the live engine state from the persisted rows. */
export function stateFromRows(full: FullEncounter): EncounterState {
  const combatants: Record<string, Combatant> = {};
  for (const row of full.combatants) {
    combatants[row.id] = {
      id: row.id,
      name: row.name,
      side: row.side as Combatant["side"],
      isPlayer: row.is_player,
      ref: row.ref,
      body: row.body,
      hpMax: row.hp_max,
      hp: row.hp_current,
      seriouslyWoundedThreshold: row.seriously_wounded_threshold,
      woundState: row.wound_state as WoundStateCode,
      deathSavePenalty: row.death_save_penalty,
      spHead: row.sp_head,
      spBody: row.sp_body,
      defeated: row.defeated,
      initiative: row.initiative,
      ...roundMarks(row),
    };
  }
  const order = Array.isArray(full.encounter.order_ids)
    ? (full.encounter.order_ids as unknown[]).filter((id): id is string => typeof id === "string")
    : [];
  return {
    round: full.encounter.round,
    order,
    activeIndex: full.encounter.active_index,
    status: full.encounter.status === "active" ? "active" : (full.encounter.status as never),
    combatants,
  };
}

/** The payload the start_encounter RPC expects for a freshly rolled fight. */
export function startEncounterPayload(input: {
  campaignId: string;
  name: string;
  beatId: string | null;
  characterId: string;
  state: EncounterState;
  data: Record<string, CombatantData>;
  arena: string | null;
  layout?: BattlefieldSnapshot;
}): StartEncounterPayload {
  return {
    campaign_id: input.campaignId,
    name: input.name,
    beat_id: input.beatId,
    active_index: input.state.activeIndex,
    order_ids: input.state.order,
    arena: input.arena,
    ...(input.layout ? { layout: input.layout as unknown as Json } : {}),
    combatants: input.state.order.map((id) => {
      const c = input.state.combatants[id]!;
      return {
        id: c.id,
        character_id: c.isPlayer ? input.characterId : null,
        is_player: c.isPlayer,
        name: c.name,
        side: c.side,
        ref: c.ref,
        body: c.body,
        hp_max: c.hpMax,
        hp_current: c.hp,
        seriously_wounded_threshold: c.seriouslyWoundedThreshold,
        wound_state: c.woundState,
        death_save_penalty: c.deathSavePenalty,
        sp_head: c.spHead,
        sp_body: c.spBody,
        initiative: c.initiative,
        defeated: c.defeated,
        data: (input.data[c.id] ?? {}) as unknown as Json,
      };
    }),
  };
}

/**
 * Which weapon is raised, given what the caller has selected.
 *
 * It lives here, rather than in the board that draws it, because two places
 * must agree on it and neither may guess: the board
 * paints this weapon's range bands and calls shots with it, and the attack card
 * rolls it. A default computed twice is a default that drifts.
 *
 * Nothing selected falls back to the first gun with a printed range table
 * rather than to nothing, so a fight opens with the bands already drawn. A
 * melee weapon is the fallback for a kit with no loaded ranged weapon. An
 * explicitly raised empty gun stays selected so the action bar can reload it.
 */
export function raisedWeapon(
  capability: CapabilitySnapshot | null,
  weaponId: string | null,
): WeaponCapability | null {
  const weapons = capability ? usableWeapons(capability) : [];
  return (
    capability?.weapons.find((w) => w.itemId === weaponId) ??
    weapons.find((w) => weaponBands(w).length > 0) ??
    weapons.find((w) => w.melee && w.itemId !== BRAWLING_WEAPON) ??
    capability?.weapons.find((w) => weaponBands(w).length > 0) ??
    weapons.find((w) => w.itemId === BRAWLING_WEAPON) ??
    null
  );
}
