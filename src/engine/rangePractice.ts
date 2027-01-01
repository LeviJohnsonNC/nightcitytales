import { type WeaponProfile } from "./weaponProfile";
import { RANGE_BAND_MAX, singleShotDV } from "./combatTables";
import { checkOdds } from "./checkOdds";
import { defaultRng, rollDice, statSkillCheck } from "./dice";
import type { RNG } from "./types";
import type { CombatAwarenessEffects } from "./roleAbility";

/** A paper target at the end of a marked lane. Use only the ranged single
 * shot table, a clean skill base and the Solo's assigned accuracy effects.
 * No encounter, armor, consumables, temporary effects or campaign changes. */
export function practiceLanes(
  weapon: WeaponProfile,
  base: number | null,
  effects?: CombatAwarenessEffects | null,
) {
  const { rangeType, damageDice } = weapon;
  if (!rangeType || base === null) return [];
  const modifier = base + (effects?.attack ?? 0);
  const ignoreCriticalFailure = effects?.fumbleRecovery ?? false;
  return RANGE_BAND_MAX.flatMap((meters) => {
    const dv = singleShotDV(rangeType, meters);
    if (dv === null) return [];
    return [
      {
        meters,
        modifier,
        dv,
        ignoreCriticalFailure,
        damageDice,
        chance: Math.round(checkOdds(modifier, dv, ignoreCriticalFailure) * 100),
      },
    ];
  });
}
export function practiceShot(
  lane: ReturnType<typeof practiceLanes>[number],
  rng: RNG = defaultRng,
) {
  const roll = statSkillCheck(lane.modifier, rng, {
    dv: lane.dv,
    ignoreCriticalFailure: lane.ignoreCriticalFailure,
    now: () => new Date(0),
  });
  const dice = roll.success && lane.damageDice ? rollDice(lane.damageDice, 6, rng) : [];
  return { roll, dice, total: dice.reduce((sum, n) => sum + n, 0) };
}
