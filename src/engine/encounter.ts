import { checkOdds, opposedOdds } from "./checkOdds";
import type { OpposedSide } from "./opposedCheck";
/**
 * Encounter turn loop — strings the Phase 2 combat functions (combat.ts) into an
 * actual fight over an immutable EncounterState. Pure TypeScript: no React, no
 * backend. The app persists this state to encounters/encounter_combatants and
 * narrates it; the engine owns the sequencing and the mechanical outcomes.
 *
 * Cyberpunk RED death model: HP hitting 0 or below makes a combatant Mortally
 * Wounded, not dead. They keep acting and roll a Death Save at the start of each
 * of their Turns; a single failed save is death (CP:R pg. 186-187). So a 0-HP
 * combatant is still "in the fight" until a save fails or they are removed.
 */
import {
  applyDamage,
  resolveAttack,
  resolveMeleeAttack,
  rollDamage,
  rollDeathSave,
  rollInitiative,
  orderByInitiative,
  type ApplyDamageResult,
  type AttackResult,
  type DamageRoll,
  type DeathSaveResult,
  type InitiativeEntry,
} from "./combat";
import { woundPenalty } from "./bodyChrome";
import { woundStateFor, type WoundStateCode } from "./campaign";
import type { RollModifier } from "./rollLog";
import { defaultRng } from "./dice";
import type { RNG } from "./types";

export type CombatSide = "friendly" | "hostile" | "neutral";

export type Combatant = {
  id: string;
  name: string;
  side: CombatSide;
  isPlayer: boolean;
  ref: number;
  body: number;
  hpMax: number;
  hp: number;
  seriouslyWoundedThreshold: number;
  woundState: WoundStateCode;
  deathSavePenalty: number;
  /** Round in which this combatant already resolved their start-of-turn save. */
  deathSaveRound?: number;
  spHead: number;
  spBody: number;
  /** Out of the fight: dead, unconscious, fled, or surrendered. */
  defeated: boolean;
  /** Initiative total (REF + 1d10); null until the encounter starts. */
  initiative: number | null;
  /**
   * What this combatant's Role Ability is doing in the fight — a Solo's
   * Combat Awareness division. Carried on the combatant so the engine applies
   * it wherever it lands, including on attacks made AGAINST them by NPCs.
   */
  roleEffects?: CombatantRoleEffects;
  /**
   * The Round this combatant last landed a hit in, and last took damage in.
   * Two of Combat Awareness's options fire only on the FIRST of each in a
   * Round; remembering the round number is safer than a flag somebody has to
   * remember to clear.
   */
  lastHitRound?: number;
  lastDamagedRound?: number;
};

/** The slice of a Role Ability the combat engine can apply itself. */
export type CombatantRoleEffects = {
  /** Added to the Initiative roll. */
  initiative?: number;
  /** Added to every attack Check this combatant makes. */
  attack?: number;
  /** Subtracted from the first damage taken each Round. */
  damageDeflection?: number;
  /** Added to the damage of the first successful attack each Round. */
  spotWeakness?: number;
  /** Natural 1s while attacking do not implode. */
  fumbleRecovery?: boolean;
  /** Being badly hurt costs them nothing: a Pain Editor, which is not a Role's doing but has
   * to be put back on a loaded fight the same way. */
  numb?: true;
};

export type EncounterStatus = "active" | "friendlies_won" | "friendlies_lost" | "resolved";

export type EncounterState = {
  round: number;
  requiresExtraction?: boolean;
  /** Combatant ids in initiative order (highest first). */
  order: string[];
  /** Index into `order` for whose Turn it is. */
  activeIndex: number;
  status: EncounterStatus;
  combatants: Record<string, Combatant>;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clone(state: EncounterState): EncounterState {
  const combatants: Record<string, Combatant> = {};
  for (const [id, c] of Object.entries(state.combatants)) combatants[id] = { ...c };
  return { ...state, order: [...state.order], combatants };
}

function living(state: EncounterState, side: CombatSide): number {
  return Object.values(state.combatants).filter((c) => c.side === side && !c.defeated).length;
}

/** friendlies_won when no hostiles remain, friendlies_lost when no friendlies remain. */
export function outcome(state: EncounterState): EncounterStatus {
  if (state.requiresExtraction) {
    return playerCombatant(state)?.defeated ? "friendlies_lost" : "active";
  }
  if (living(state, "hostile") === 0) return "friendlies_won";
  if (living(state, "friendly") === 0) return "friendlies_lost";
  return "active";
}

export function combatantAt(state: EncounterState, index: number): Combatant | null {
  const id = state.order[index];
  return id ? (state.combatants[id] ?? null) : null;
}

/** The combatant whose Turn it currently is, or null if the encounter is over. */
export function currentCombatant(state: EncounterState): Combatant | null {
  if (state.status !== "active") return null;
  return combatantAt(state, state.activeIndex);
}

/** The player's combatant, for syncing HP / wound state back to campaign_vitals. */
export function playerCombatant(state: EncounterState): Combatant | null {
  return Object.values(state.combatants).find((c) => c.isPlayer) ?? null;
}

// ---------------------------------------------------------------------------
// Starting an encounter — roll initiative for everyone and order them.
// ---------------------------------------------------------------------------

export function startEncounter(combatants: Combatant[], rng: RNG = defaultRng): EncounterState {
  const entries: InitiativeEntry<Combatant>[] = combatants.map((combatant) => ({
    combatant,
    initiative: rollInitiative(combatant.ref + (combatant.roleEffects?.initiative ?? 0), rng),
  }));
  const ordered = orderByInitiative(entries);

  const map: Record<string, Combatant> = {};
  for (const { combatant, initiative } of ordered) {
    map[combatant.id] = { ...combatant, initiative: initiative.total };
  }

  const state: EncounterState = {
    round: 1,
    order: ordered.map(({ combatant }) => combatant.id),
    activeIndex: 0,
    status: "active",
    combatants: map,
  };
  return { ...state, status: outcome(state) };
}

/** Put somebody at the head of the order, or the foot of it: they moved before anybody knew it
 * had started, or everybody else did. The dice still order the rest. */
export function jumpTheOrder(
  state: EncounterState,
  id: string,
  jump: "first" | "late",
): EncounterState {
  const others = state.order.filter((o) => o !== id);
  const who = state.combatants[id];
  if (!who || others.length === state.order.length || !others.length) return state;
  const rolled = others.map((o) => state.combatants[o]!.initiative ?? 0);
  const initiative = jump === "first" ? Math.max(...rolled) + 1 : Math.min(...rolled) - 1;
  return {
    ...state,
    order: jump === "first" ? [id, ...others] : [...others, id],
    combatants: { ...state.combatants, [id]: { ...who, initiative } },
  };
}

/**
 * Someone joins a fight already in progress — a Lawman's Backup arriving.
 *
 * They roll Initiative like everyone else and take their place in the order by
 * it. Whoever's Turn it is keeps it: the active index follows the combatant it
 * pointed at rather than the slot, so a latecomer slotting in above them does
 * not hand the turn to somebody else.
 */
export function joinEncounter(
  state: EncounterState,
  combatant: Combatant,
  rng: RNG = defaultRng,
): EncounterState {
  const next = clone(state);
  const active = next.order[next.activeIndex];
  const initiative = rollInitiative(
    combatant.ref + (combatant.roleEffects?.initiative ?? 0),
    rng,
  ).total;

  next.combatants[combatant.id] = { ...combatant, initiative };
  const index = next.order.findIndex((id) => (next.combatants[id]?.initiative ?? 0) < initiative);
  if (index === -1) next.order.push(combatant.id);
  else next.order.splice(index, 0, combatant.id);

  if (active) {
    const moved = next.order.indexOf(active);
    if (moved >= 0) next.activeIndex = moved;
  }
  next.status = outcome(next);
  return next;
}

// ---------------------------------------------------------------------------
// Advancing the turn — skip defeated combatants, bump the round on wrap.
// ---------------------------------------------------------------------------

export function advanceTurn(state: EncounterState): EncounterState {
  const next = clone(state);
  if (next.status !== "active") return next;

  const count = next.order.length;
  for (let step = 1; step <= count; step++) {
    const rawIndex = state.activeIndex + step;
    const index = rawIndex % count;
    if (rawIndex >= count) next.round = state.round + Math.floor(rawIndex / count);
    const candidate = combatantAt(next, index);
    if (candidate && !candidate.defeated) {
      next.activeIndex = index;
      next.status = outcome(next);
      return next;
    }
  }
  // Everyone else is defeated; the encounter is over.
  next.status = outcome(next);
  return next;
}

// ---------------------------------------------------------------------------
// Death Saves at the start of a Mortally Wounded combatant's Turn.
// ---------------------------------------------------------------------------

export type BeginTurnResult = {
  state: EncounterState;
  deathSave: DeathSaveResult | null;
  died: boolean;
};

/** The current actor whose start-of-turn save is still unresolved. */
export function turnDeathSaveOwed(state: EncounterState): Combatant | null {
  const current = currentCombatant(state);
  return current &&
    !current.defeated &&
    current.woundState === "mortal" &&
    current.deathSaveRound !== state.round
    ? current
    : null;
}

/**
 * Resolve the start of the current combatant's Turn. A Mortally Wounded
 * combatant rolls a Death Save; failing it defeats (kills) them. Advancing the
 * penalty is part of the save (CP:R pg. 187).
 */
export function beginTurn(state: EncounterState, rng: RNG = defaultRng): BeginTurnResult {
  const next = clone(state);
  const current = turnDeathSaveOwed(next);
  if (!current) {
    return { state: next, deathSave: null, died: false };
  }

  const result = rollDeathSave(current.body, current.deathSavePenalty, rng);
  const updated = next.combatants[current.id]!;
  updated.deathSavePenalty = result.penaltyAfter;
  updated.deathSaveRound = next.round;
  const died = !result.survived;
  if (died) updated.defeated = true;
  next.status = outcome(next);
  return { state: next, deathSave: result, died };
}

// ---------------------------------------------------------------------------
// Resolving an attack against a target combatant.
// ---------------------------------------------------------------------------

export type PerformAttackParams = {
  /** One clock reading per command, including a retry. */
  now?: () => Date;
  attackerId: string;
  targetId: string;
  /** "REF" for ranged, "DEX" for melee. */
  statLabel: string;
  statValue: number;
  skillLabel: string;
  skillValue: number;
  /** Weapon damage dice count (Nd6). */
  damageDice: number;
  /** Hit location; "head" is an Aimed head shot (×2 through head armor). */
  location?: "body" | "head";
  /** Extra situational modifiers (cover, aimed penalty, scope, ...). */
  modifiers?: RollModifier[];
  armorPiercing?: boolean;
  rubber?: boolean;
  bypassArmor?: boolean;
} & (
  | { dv: number; melee?: never }
  | { dv?: never; melee: { defense: OpposedSide; halfArmor: boolean } }
);

export type PerformAttackResult = {
  state: EncounterState;
  attack: AttackResult;
  damage: DamageRoll | null;
  applied: ApplyDamageResult | null;
  /** The target's wound state after the attack. */
  targetWoundState: WoundStateCode | null;
  targetDefeated: boolean;
};

/** What being hurt costs them. */
export const hurting = (c: Combatant) => woundPenalty(c.woundState, !!c.roleEffects?.numb);

export function attackModifiers(
  attacker: Combatant,
  situational: RollModifier[] = [],
): RollModifier[] {
  const wound = hurting(attacker);
  const precision = attacker.roleEffects?.attack ?? 0;
  return [
    ...situational,
    ...(wound ? [{ label: "Wound", value: wound }] : []),
    ...(precision ? [{ label: "Precision Attack", value: precision }] : []),
  ];
}

export function attackPercent(
  attacker: Combatant,
  base: number,
  target: number | OpposedSide,
  situational?: RollModifier[],
) {
  const total = attackModifiers(attacker, situational).reduce((sum, m) => sum + m.value, base);
  const fumbleRecovery = attacker.roleEffects?.fumbleRecovery;
  const chance =
    typeof target === "number"
      ? checkOdds(total, target, fumbleRecovery)
      : opposedOdds(
          total,
          target.statValue +
            target.skillValue +
            (target.modifiers ?? []).reduce((sum, m) => sum + m.value, 0),
          fumbleRecovery,
        );
  return Math.round(100 * chance);
}

export function performAttack(
  state: EncounterState,
  params: PerformAttackParams,
  rng: RNG = defaultRng,
): PerformAttackResult {
  const attacker = state.combatants[params.attackerId];
  const target = state.combatants[params.targetId];
  if (!attacker) throw new Error(`Unknown attacker "${params.attackerId}".`);
  if (!target) throw new Error(`Unknown target "${params.targetId}".`);

  const modifiers = attackModifiers(attacker, params.modifiers);

  const input = {
    ...(params.now ? { now: params.now } : {}),
    statLabel: params.statLabel,
    statValue: params.statValue,
    skillLabel: params.skillLabel,
    skillValue: params.skillValue,
    modifiers,
    ...(attacker.roleEffects?.fumbleRecovery ? { ignoreCriticalFailure: true } : {}),
  };
  const attack = params.melee
    ? resolveMeleeAttack(input, params.melee.defense, rng)
    : resolveAttack({ ...input, dv: params.dv }, rng);

  if (!attack.hit) {
    return {
      state,
      attack,
      damage: null,
      applied: null,
      targetWoundState: target.woundState,
      targetDefeated: target.defeated,
    };
  }

  const damage = rollDamage(params.damageDice, rng);
  const location = params.location ?? "body";
  const aimedHead = location === "head";
  const sp = aimedHead ? target.spHead : target.spBody;

  // Solo, Spot Weakness: the FIRST successful attack in a Round hits harder,
  // before armor. Solo, Damage Deflection: the FIRST damage taken in a Round
  // lands softer. Both are "first this Round", so both read the round the thing
  // last happened in rather than a flag somebody has to clear.
  const spotWeakness =
    attacker.lastHitRound === state.round ? 0 : (attacker.roleEffects?.spotWeakness ?? 0);
  const deflection =
    target.lastDamagedRound === state.round ? 0 : (target.roleEffects?.damageDeflection ?? 0);
  const incoming = Math.max(0, damage.total + spotWeakness - deflection);

  // A Mortally Wounded target suffers a Critical Injury whenever damaged (pg. 186).
  const forcedCrit = target.woundState === "mortal";
  const criticalInjury = damage.criticalInjury || forcedCrit;

  const applied = applyDamage({
    hpBefore: target.hp,
    damage: incoming,
    sp,
    aimedHead,
    criticalInjury,
    ...(params.melee ? { halfArmor: params.melee.halfArmor } : {}),
    ...(params.armorPiercing !== undefined ? { armorPiercing: params.armorPiercing } : {}),
    ...(params.rubber !== undefined ? { rubber: params.rubber } : {}),
    ...(params.bypassArmor !== undefined ? { bypassArmor: params.bypassArmor } : {}),
  });

  const next = clone(state);
  const attacked = next.combatants[params.attackerId]!;
  attacked.lastHitRound = state.round;
  const updated = next.combatants[params.targetId]!;
  updated.lastDamagedRound = state.round;
  const wasMortal = updated.woundState === "mortal";
  updated.hp = applied.hpAfter;
  if (aimedHead) updated.spHead = applied.spAfter;
  else updated.spBody = applied.spAfter;
  updated.woundState = woundStateFor(updated.hp, updated.hpMax, updated.seriouslyWoundedThreshold);
  // Damaging an already-Mortally-Wounded target raises their Death Save Penalty (pg. 186).
  if (wasMortal && applied.criticalInjury) updated.deathSavePenalty += 1;
  next.status = outcome(next);

  return {
    state: next,
    attack,
    damage,
    applied,
    targetWoundState: updated.woundState,
    targetDefeated: updated.defeated,
  };
}

/** Remove a combatant from the fight (flee, surrender, out-of-bounds). */
export function defeatCombatant(state: EncounterState, combatantId: string): EncounterState {
  const next = clone(state);
  const combatant = next.combatants[combatantId];
  if (!combatant) throw new Error(`Unknown combatant "${combatantId}".`);
  combatant.defeated = true;
  next.status = outcome(next);
  return next;
}
