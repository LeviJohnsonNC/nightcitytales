import {
  armorRepairCost,
  beginTurn,
  canAfford,
  getArmor,
  hitPointsMax,
  performAttack,
  planReload,
  planRest,
  purchaseCost,
  seriouslyWoundedThreshold,
  singleShotDV,
  threatFor,
  weaponProfile,
  type Combatant,
  type EncounterState,
  type RNG,
} from "@/engine";

// Use the extraction playtest's kit and BODY/WILL to compare the same character.
const BODY = 6;
const HP_MAX = hitPointsMax(BODY, 6);
const ARMOR = getArmor("kevlar");
const ARMOR_SP = ARMOR.sp!;
const WEAPON = weaponProfile("very_heavy_pistol");
const MAGAZINE = WEAPON.magazine!;
const AMMO = "basic_ammo";

export const CAREER_COMBAT = {
  escape: { label: "Clean escape", shotsByRound: [], enemy: "ganger", leavesAlone: false },
  holdout: {
    label: "Contested win",
    shotsByRound: [2, 2, 2],
    enemy: "street_thug",
    leavesAlone: false,
  },
  withdrawal: { label: "Withdrawal", shotsByRound: [1], enemy: "ganger", leavesAlone: true },
} as const;

export type CareerCombatProfile = keyof typeof CAREER_COMBAT;

/** How often a contract exposes the player to each playtest profile. */
export const CAREER_COMBAT_MIXES = [
  {
    label: "Mixed",
    weights: [
      ["escape", 0.5],
      ["holdout", 0.35],
      ["withdrawal", 0.15],
    ],
  },
  {
    label: "Riskier mix",
    weights: [
      ["escape", 0.25],
      ["holdout", 0.45],
      ["withdrawal", 0.3],
    ],
  },
] as const satisfies readonly {
  label: string;
  weights: ReadonlyArray<readonly [CareerCombatProfile, number]>;
}[];

export type CareerCombatMix = (typeof CAREER_COMBAT_MIXES)[number];
export type CombatKit = { sp: number; loaded: number };
export type CombatCondition = CombatKit & { hp: number };
export const STARTING_COMBAT_KIT: Readonly<CombatKit> = { sp: ARMOR_SP, loaded: MAGAZINE };

/**
 * Price a stated amount of exposure. Cover and enemy responses determine how
 * long an actual fight lasts. Here the scenario supplies those rounds, and the
 * player spends one shot in each exposed round if their magazine has one.
 */
export function resolveCareerCombat(profile: CareerCombatProfile, kit: CombatKit, rng: RNG) {
  const script = CAREER_COMBAT[profile];
  const threat = threatFor(script.enemy);
  const player: Combatant = {
    id: "player",
    name: "Player",
    isPlayer: true,
    side: "friendly",
    body: BODY,
    ref: 7,
    hp: HP_MAX,
    hpMax: HP_MAX,
    seriouslyWoundedThreshold: seriouslyWoundedThreshold(HP_MAX),
    woundState: "none",
    spHead: ARMOR_SP,
    spBody: kit.sp,
    deathSavePenalty: 0,
    defeated: false,
    initiative: null,
  };
  const guard: Combatant = {
    ...player,
    id: "guard",
    name: threat.name,
    isPlayer: false,
    side: "hostile",
    body: threat.body,
    ref: threat.ref,
    hp: threat.hp,
    hpMax: threat.hp,
    seriouslyWoundedThreshold: seriouslyWoundedThreshold(threat.hp),
    spHead: threat.sp,
    spBody: threat.sp,
  };
  let state: EncounterState = {
    round: 1,
    activeIndex: 0,
    order: [player.id, guard.id],
    combatants: { [player.id]: player, [guard.id]: guard },
    status: "active",
  };
  const dv = threat.rangeType && singleShotDV(threat.rangeType, 6);
  if (dv === null) throw new Error(`Career combat needs a ranged profile for ${threat.name}.`);
  let loaded = kit.loaded;
  let died = false;
  let withdrew = script.leavesAlone;

  for (const incoming of script.shotsByRound) {
    loaded = Math.max(0, loaded - 1);
    for (let shot = 0; shot < incoming; shot++) {
      state = performAttack(
        state,
        {
          attackerId: guard.id,
          targetId: player.id,
          statLabel: "REF",
          statValue: guard.ref,
          skillLabel: threat.weaponName,
          skillValue: threat.attackSkill,
          damageDice: threat.damageDice,
          dv,
        },
        rng,
      ).state;
    }
    state = { ...state, round: state.round + 1 };
    if (state.combatants[player.id]!.woundState === "mortal") {
      // Resolve the save the player owes before their next move. A survivor
      // abandons the objective and the scenario assumes they get to safety.
      died = beginTurn(state, rng).died;
      withdrew = true;
      break;
    }
  }

  const after = state.combatants[player.id]!;
  return {
    after: { hp: after.hp, sp: after.spBody, loaded },
    roundsSpent: kit.loaded - loaded,
    outcome: died ? ("died" as const) : withdrew ? ("withdrew" as const) : ("escaped" as const),
  };
}

/** One policy for all three careers: rest to full, patch the vest, then replace missing rounds. */
export function recoverCareerCombat(condition: CombatCondition, eurobucks: number) {
  const rest = planRest({ days: 0, hpCurrent: condition.hp, hpMax: HP_MAX, body: BODY });
  const repair = armorRepairCost({
    kind: "armor",
    itemId: ARMOR.id,
    currentSp: condition.sp,
    maxSp: ARMOR_SP,
  });
  const repaired = canAfford(eurobucks, repair.cost);
  const armorCost = repaired ? repair.cost : 0;
  const reload = planReload({
    itemId: WEAPON.itemId,
    loaded: condition.loaded,
    spareRounds: MAGAZINE,
  });
  const replacement = purchaseCost("ammunition", AMMO, reload.rounds);
  const refilled = canAfford(eurobucks - armorCost, replacement);
  const ammoCost = refilled ? replacement : 0;
  return {
    recoveryDays: rest.daysToFull,
    armorCost,
    ammoCost,
    kit: {
      sp: repaired ? ARMOR_SP : condition.sp,
      loaded: refilled ? reload.loadedAfter : condition.loaded,
    },
  };
}
