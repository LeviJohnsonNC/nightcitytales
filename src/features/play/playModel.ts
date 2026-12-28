/**
 * Pure mappings from persisted rows into the shapes the play loop needs: the GM
 * character summary and the skill-check actor. No React, no I/O — so it can be unit-tested and reused by the hook.
 */
import {
  BASIC_SKILL_IDS,
  currentStats,
  areaForCheck,
  getSkill,
  isAreaScoped,
  localExpertLevel,
  skillCheckLabel,
  skillLevelFor,
  STAT_ORDER,
  type SkillCheckActor,
  type StatKey,
} from "@/engine";
import { appearsAsProp } from "@/features/campaign/castSeeding";
import type {
  CampaignCyberware,
  CampaignInventoryItem,
  CampaignNpc,
  CampaignVitals,
  FullCharacter,
} from "@/lib/backend";
import { liveInventory } from "./liveInventory";

/** What the narrator is told about the character. */
export type CharacterSummary = {
  name: string;
  handle?: string;
  /** Sex and how old they look, as a stranger would read them: "man, elderly". */
  appearsAs?: string;
  /** Reputation, who knows, and whether a stranger met this turn has heard of them. */
  reputation?: string;
  role: string;
  hp: number;
  hpMax: number;
  woundState: string;
  /** Something a fight did that stays with them, in words. */
  injury?: string;
  humanity?: number;
  humanityMax?: number;
  eurobucks?: number;
  stats: Record<string, number>;
  keySkills: { skill: string; id: string; base: number }[];
  /**
   * Every skill the model may name this turn — trained skills plus the Basic
   * Skills anyone rolls at Level 0 — so it always has a real id for the action.
   */
  availableSkills?: { skill: string; id: string; base: number }[];
};

/** One piece of chrome, as far as what it does goes. */
export type Fitted = Pick<CampaignCyberware, "item_id">;

export type CurrentStatsContext = {
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  /** What is fitted now, which is not always what they were made with. */
  cyberware: Fitted[];
  /**
   * The district the campaign has the character standing in, when the caller
   * knows it. Only a place-scoped Skill reads it — Local Expert is worth its
   * Level in one neighbourhood and nothing anywhere else — but it has to travel
   * with the rest of the live context, because the sheet alone cannot say where
   * the character is and a Skill list that does not know is a Skill list that
   * overstates. Omitted, Local Expert reads as the sheet's own best line, which
   * is what every caller got before it existed.
   */
  districtKey?: string | null;
};

/** The STATs as a plain record, skipping any that aren't set. */
export function statsRecord(full: FullCharacter): Record<string, number> {
  const out: Record<string, number> = {};
  const stats = full.stats;
  if (!stats) return out;
  for (const key of STAT_ORDER) {
    const value = stats[key as keyof typeof stats];
    if (typeof value === "number") out[key] = value;
  }
  return out;
}

/** Saved STATs projected through the campaign's current body and worn armor. */
export function effectiveStatsRecord(
  full: FullCharacter,
  context?: CurrentStatsContext,
): Record<string, number> {
  const base = statsRecord(full);
  if (!context) return base;
  return currentStats({
    base,
    humanityCurrent: context.vitals.humanity_current,
    fitted: context.cyberware.map((c) => c.item_id),
    wornArmorIds: liveInventory(context.inventory, { ...full, gear: full.gear ?? [] })
      .filter((row) => row.equipped && (row.slot === "head" || row.slot === "body"))
      .map((row) => row.item_id),
  }) as Record<string, number>;
}

/**
 * The minimal actor a skill check needs, from the saved character.
 *
 * Carries each Skill line's specialization, the character's home district, and
 * the district they are standing in, so a place-scoped Skill is read for the
 * right neighbourhood. Dropping those three was how Local Expert (Little China)
 * rolled at full Level on the other side of the city.
 */
export function actorFor(full: FullCharacter, context?: CurrentStatsContext): SkillCheckActor {
  const stats: Partial<Record<StatKey, number>> = {};
  const projected = effectiveStatsRecord(full, context);
  for (const key of STAT_ORDER) {
    const value = projected[key];
    if (typeof value === "number") stats[key] = value;
  }
  return {
    stats,
    skills: full.skills.map((s) => ({
      skillId: s.skill_id,
      level: s.level,
      specialization: s.specialization,
    })),
    homeDistrictKey: full.finance?.home_district_key ?? null,
    districtKey: context?.districtKey ?? null,
  };
}

/**
 * How much of a local this character is in a district — 0 when they are not.
 *
 * The adapter between a persisted sheet and `localExpert.ts`: it resolves the
 * printed "Your Home" placeholder through the character's saved home district,
 * so the Skill every Role package grants counts for the neighbourhood they
 * actually live in. Feature code asks this rather than reaching into the skill
 * rows, so there is one place where a Skill line becomes a Level for a place.
 */
export function localExpertIn(full: FullCharacter, districtKey: string | null | undefined): number {
  return localExpertLevel(
    full.skills.map((s) => ({
      skillId: s.skill_id,
      level: s.level,
      specialization: s.specialization,
    })),
    districtKey,
    full.finance?.home_district_key ?? null,
  );
}

/**
 * The character's best trained skills as "Skill +base" entries, highest first.
 *
 * A specialized Skill is named with its specialization, because "Language +8"
 * twice over tells the model nothing about which tongue either line is, and
 * because the number beside a place-scoped Skill is only true somewhere.
 *
 * THE NUMBER HERE IS THE NUMBER THE ENGINE WILL ROLL. For Local Expert that
 * means the Level for the district the character is standing in, which is 0
 * everywhere they are not a local — otherwise the model is shown "Local Expert
 * +9" in a neighbourhood the character has never been and calls for the check
 * on the strength of it. One entry per place-scoped Skill, for where they
 * stand: which other neighbourhoods they know is knowledge for the narrator's
 * own block, not a second roll the model could reach for.
 */
export function keySkills(
  full: FullCharacter,
  limit = 8,
  context?: CurrentStatsContext,
): { skill: string; id: string; base: number }[] {
  const stats = effectiveStatsRecord(full, context);
  const actor = actorFor(full, context);
  const lines: { skill: string; id: string; base: number }[] = [];
  const placeScopedSeen = new Set<string>();

  for (const row of full.skills) {
    if (row.level <= 0) continue;
    const def = getSkill(row.skill_id);
    const statValue = stats[def.stat] ?? 0;

    if (isAreaScoped(def.id)) {
      if (placeScopedSeen.has(def.id)) continue;
      placeScopedSeen.add(def.id);
      const area = areaForCheck(actor, def.id);
      lines.push({
        skill: skillCheckLabel(actor, def.id, area),
        id: def.id,
        base: statValue + skillLevelFor(actor, def.id, area),
      });
      continue;
    }

    lines.push({
      skill: row.specialization ? `${def.name} (${row.specialization})` : def.name,
      id: def.id,
      base: statValue + row.level,
    });
  }

  return lines.sort((a, b) => b.base - a.base).slice(0, limit);
}

/**
 * Every skill id the GM may legally name this turn: the character's trained
 * skills first, then the Basic Skills they are untrained in, at Level 0.
 *
 * Trained skills alone are not enough. The context block tells the model these
 * ids are the only valid ones, so a character who never bought Persuasion left
 * the GM with no id for talking someone round — and a persuasion attempt got
 * narrated instead of rolled. Everyone rolls Basic Skills at Level 0; the list
 * has to say so.
 */
export function gmSkillList(
  full: FullCharacter,
  limit = 40,
  context?: CurrentStatsContext,
): { skill: string; id: string; base: number }[] {
  const stats = effectiveStatsRecord(full, context);
  const actor = actorFor(full, context);
  const trained = keySkills(full, limit, context);
  const known = new Set(trained.map((s) => s.id));
  const untrainedBasics = BASIC_SKILL_IDS.filter((id) => !known.has(id)).map((id) => {
    const def = getSkill(id);
    // A place-scoped Basic Skill is named for the ground underfoot even at
    // Level 0, so the list never offers "Local Expert" as though it were a
    // Skill you could roll about the city at large.
    const skill = isAreaScoped(def.id)
      ? skillCheckLabel(actor, def.id, areaForCheck(actor, def.id))
      : def.name;
    return { skill, id: def.id, base: stats[def.stat] ?? 0 };
  });
  return [...trained, ...untrainedBasics];
}

/**
 * The GM's compact view of the player character, from the sheet + live vitals.
 *
 * `districtKey` is where the character is standing. It only reaches the Skill
 * list, and only a place-scoped Skill reads it, but without it that list
 * advertises Local Expert at a Level the engine will not roll.
 */
export function characterSummary(
  full: FullCharacter,
  vitals: CampaignVitals,
  inventory: CampaignInventoryItem[] = [],
  cyberware: Fitted[] = [],
  districtKey?: string | null,
): CharacterSummary {
  const context = {
    vitals,
    inventory,
    cyberware,
    ...(districtKey === undefined ? {} : { districtKey }),
  };
  return {
    name: full.character.name,
    role: full.character.role,
    hp: vitals.hp_current,
    hpMax: vitals.hp_max,
    woundState: vitals.wound_state,
    humanity: vitals.humanity_current,
    humanityMax: vitals.humanity_max,
    eurobucks: vitals.eurobucks,
    stats: effectiveStatsRecord(full, context),
    keySkills: keySkills(full, 8, context),
    availableSkills: gmSkillList(full, 40, context),
    ...(full.character.handle ? { handle: full.character.handle } : {}),
    ...appearsAsProp(full),
  };
}

/**
 * What a clicked suggestion sends as the player's turn.
 *
 * A suggestion the GM tagged with a skill is a check it already has in mind, so
 * clicking it must not degrade into plain prose the model may narrate away: the
 * tag is passed back as an engine note. An untagged suggestion is just its label.
 */
export function suggestionInput(suggestion: {
  label: string;
  skill?: string | null;
}): string {
  const skill = suggestion.skill?.trim();
  if (!skill) return suggestion.label;
  return `${suggestion.label}\n(ENGINE: this action leans on ${skill}. If it can plausibly fail, propose a skill_check with that skillId and a DV from the published table, and stop.)`;
}

/**
 * The stored NPC a GM-supplied key refers to. The model is shown each NPC's key
 * and told to reuse it, but a key it typed slightly differently must not read as
 * a stranger with fresh numbers — so a miss falls back to matching the name.
 */
export function findNpcByKey(npcs: CampaignNpc[], key: string, name?: string): CampaignNpc | null {
  const byKey = npcs.find((npc) => npc.npc_id === key);
  if (byKey) return byKey;
  const wanted = (name ?? key).trim().toLowerCase();
  return npcs.find((npc) => npc.name.trim().toLowerCase() === wanted) ?? null;
}
