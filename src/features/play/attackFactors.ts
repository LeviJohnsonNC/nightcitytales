import { getSkill, type WeaponProfile } from "@/engine";
import type { FullCharacter } from "@/lib/backend";

/** What goes behind a weapon: the STAT and Skill it is used with, off the sheet. */
export function weaponAttackFactors(
  weapon: WeaponProfile,
  stats: Record<string, number>,
  skills: FullCharacter["skills"],
) {
  const statKey = weapon.statKey ?? "ref";
  return {
    statLabel: statKey.toUpperCase(),
    statValue: stats[statKey] ?? 0,
    skillLabel: weapon.skillId ? getSkill(weapon.skillId).name : weapon.skillName,
    skillValue: skills.find((s) => s.skill_id === weapon.skillId)?.level ?? 0,
  };
}
