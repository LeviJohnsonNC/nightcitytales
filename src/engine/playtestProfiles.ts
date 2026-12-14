import { getStatTemplateRow } from "./rulesData";
import { roleAbilityOf } from "./roleAbility";
import { presetEntries, presetsFor } from "./skillPresets";
import { validateSkillEntries } from "./skillAllocation";
import { validateCompletePackageStats } from "./statGeneration";

// Curated legal sheets. Keep the same kit and opening cash across Jobs, and
// keep these fixtures out of the player's normal creation flow.
const builds = {
  solo: { name: "Solo", focus: "Brawling and close control", preset: "gunslinger", row: 7 },
  fixer: {
    name: "Fixer",
    focus: "Acting, Persuasion and hiding the file",
    preset: "broker",
    row: 0,
  },
  tech: {
    name: "Tech",
    focus: "Basic Tech and the office controls",
    preset: "bench_genius",
    row: 7,
  },
  nomad: {
    name: "Balanced Edgerunner",
    focus: "Nomad scout with a mix of skills",
    preset: "scout",
    row: 1,
  },
} as const;
export type PlaytestRole = keyof typeof builds;
export const playtestRoles = Object.keys(builds) as PlaytestRole[];
export function playtestProfile(role: PlaytestRole) {
  const { name, focus, preset, row } = builds[role];
  const method: "complete_package" | "edgerunner" =
    role === "fixer" ? "complete_package" : "edgerunner";
  const stats =
    role === "fixer"
      ? { int: 7, ref: 6, dex: 6, tech: 5, cool: 8, will: 6, luck: 6, move: 6, body: 5, emp: 7 }
      : getStatTemplateRow(role, row);
  const skills = presetEntries({
    roleId: role,
    method,
    preset: presetsFor(role).find((p) => p.id === preset)!,
  });
  if (role === "fixer") {
    // Spend the Broker's two commercial skills on the same number of
    // single-cost Levels in performance and concealment.
    for (const skill of skills) {
      if (skill.skillId === "business") skill.skillId = "acting";
      if (skill.skillId === "bribery") skill.skillId = "conceal_reveal_object";
    }
  }
  if (
    !validateSkillEntries({ entries: skills, method, roleId: role }).valid ||
    (method === "complete_package" && !validateCompletePackageStats(stats).valid)
  )
    throw new Error("Invalid playtest build");
  const ability = roleAbilityOf(role)!;
  const base = (id: string) => stats.cool + (skills.find((s) => s.skillId === id)?.level ?? 0);
  return {
    role,
    name,
    focus,
    method,
    stats,
    skills,
    ability,
    challenge: base("persuasion"),
    scene: base("acting"),
  };
}
