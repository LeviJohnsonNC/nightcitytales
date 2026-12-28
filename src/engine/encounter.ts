/** Who is in a fight, in the terms the saved rows use. The fight itself is `skirmish/`. */
import { orderByInitiative, rollInitiative, type InitiativeEntry } from "./combat";
import type { WoundStateCode } from "./campaign";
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

/** Roll Initiative for everybody and put them in order. */
export function startEncounter(combatants: Combatant[], rng: RNG = defaultRng): EncounterState {
  const entries: InitiativeEntry<Combatant>[] = combatants.map((combatant) => ({
    combatant,
    initiative: rollInitiative(combatant.ref + (combatant.roleEffects?.initiative ?? 0), rng),
  }));
  const ordered = orderByInitiative(entries).map(({ combatant, initiative }) => ({
    ...combatant,
    initiative: initiative.total,
  }));
  return {
    round: 1,
    order: ordered.map(({ id }) => id),
    activeIndex: 0,
    status: "active",
    combatants: Object.fromEntries(ordered.map((c) => [c.id, c])),
  };
}
