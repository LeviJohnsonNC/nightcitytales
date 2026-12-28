/**
 * What people say about somebody when they have left the room.
 *
 * A way to work has already spent most of the points. Three sayings steer the rest: each is
 * one Skill, and the three take the place of the way's own `support`, so what comes out is
 * still an ordinary allocation that spends the book's points exactly.
 *
 * House rule (`sayings.json`). Pure.
 */
import data from "@/data/rules/sayings.json";
import { findSkillByName, getRoleSkillIds } from "./rulesData";
import type { SkillEntry } from "./skillAllocation";
import { presetEntries, type SkillPreset } from "./skillPresets";

export type Saying = { id: string; says: string; skill: string; skillId: string };
export const SAYINGS_PICKED: number = data.picked;

/** The sayings somebody who works this way could hear, each about a different Skill. */
export function sayingsFor(roleId: string, way: SkillPreset): Saying[] {
  const own = getRoleSkillIds(roleId);
  const known = new Set(way.focus.map((name) => findSkillByName(name)?.id));
  const out: (Saying & { worth: number; at: number })[] = [];
  data.sayings.forEach(({ id, says, skills }, at) => {
    const found = skills
      .map((name) => findSkillByName(name)!)
      .find((s) => own.includes(s.id) && !known.has(s.id));
    if (!found) return;
    known.add(found.id);
    // What this way leans on anyway is offered first, then what only this Role is taught.
    const worth = way.support.includes(found.name) ? 2 : own.indexOf(found.id) >= COMMON ? 1 : 0;
    out.push({ id, says, skill: found.name, skillId: found.id, worth, at });
  });
  return out
    .sort((a, b) => b.worth - a.worth || a.at - b.at)
    .slice(0, data.offered)
    .sort((a, b) => a.at - b.at)
    .map(({ worth: _worth, at: _at, ...saying }) => saying);
}
/** Every Role's package opens with the same Skills; the rest are its own. */
const COMMON = 13;

/** The points, spent on how they work and then on what is said about them. */
export function spentOnSayings(input: {
  roleId: string;
  way: SkillPreset;
  picks: readonly string[];
  current?: SkillEntry[];
}): SkillEntry[] {
  const { roleId, way, picks, current } = input;
  const said = sayingsFor(roleId, way).filter((s) => picks.includes(s.id));
  return presetEntries({
    method: "complete_package",
    roleId,
    preset: said.length ? { ...way, support: said.map((s) => s.skill) } : way,
    ...(current && { current }),
  });
}
