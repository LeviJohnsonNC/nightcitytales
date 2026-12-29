/**
 * Where a character comes from, and what they want.
 *
 * An origin is a place you grew up, a Skill the street taught you for nothing, and an
 * organization that does not care for your kind. A want is one thing with three rungs.
 * Both also file rows of the book's own Lifepath tables, so everything that reads those
 * goes on working.
 *
 * House rule (`origins.json`). Pure.
 */
import data from "@/data/rules/origins.json";
import { seededRng } from "./dice";
import type { FactionId } from "./factions";
import { throwOver, type Thrown } from "./firstLook";
import {
  chooseLifepathEntry,
  culturalOriginLanguageGrant,
  getLifepathTable,
  type LifepathEntryRecord,
} from "./lifepath";
import { SKILL_PACKAGE_RULES } from "./rulesData";
import { validateSkillEntries, type SkillEntry } from "./skillAllocation";
import type { RNG } from "./types";

export type Origin = {
  id: string;
  name: string;
  line: string;
  /** The picture of it, by the slug of a place on the map. */
  place: string;
  /** The district they grew up in, and still know. */
  district: string;
  /** What the street taught them, and where whatever does not fit goes. */
  skill: string;
  second: string;
  /** Who starts one step colder because of it. */
  cold: FactionId;
  price: string;
  told: string;
  files: Record<string, string>;
};
export type Want = {
  id: string;
  name: string;
  /** The same thing in so many words. */
  plain: string;
  line: string;
  place: string;
  rungs: string[];
  /** What to do for each of them. Read through `wantSteps`, which knows the numbers. */
  how: string[];
  told: string;
  files: Record<string, string>;
};

export const ORIGINS = data.from as unknown as Origin[];
export const WANTS = data.wants as unknown as Want[];
/** How many Levels the street teaches for nothing. */
export const STREET_LEVELS: number = data.streetLevels;
/** What growing up there takes off whoever does not care for their kind. */
export const ORIGIN_COLDER: number = data.colder;

export const originOf = (id: string | null | undefined): Origin | null =>
  ORIGINS.find((o) => o.id === id) ?? null;
export const wantOf = (id: string | null | undefined): Want | null =>
  WANTS.find((w) => w.id === id) ?? null;

export const throwOrigin = (rng: RNG): Thrown<Origin> => throwOver(ORIGINS, ORIGINS.length, rng);
export const throwWant = (rng: RNG): Thrown<Want> => throwOver(WANTS, WANTS.length, rng);

/** The rows of the book's own tables an answer stands for. */
export const filedAs = (answer: Origin | Want): Record<string, LifepathEntryRecord> =>
  Object.fromEntries(
    Object.entries(answer.files).map(([table, value]) => [
      table,
      chooseLifepathEntry(table, value),
    ]),
  );

/**
 * The book's free Language, given without asking: a region and one of its Languages, dealt
 * from the character's own seed so it is the same after a reload. Never English, which
 * would be giving them nothing.
 */
export function quietLanguage(seed: number): { region: LifepathEntryRecord; language: string } {
  const rng = seededRng((seed ^ 0x1a46) >>> 0);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
  const row = pick(getLifepathTable("cultural_origin").entries);
  return {
    region: chooseLifepathEntry("cultural_origin", row.value),
    language: pick((row.languages ?? []).filter((l) => l !== "English")),
  };
}
export const FREE_LANGUAGE_RANK: number = culturalOriginLanguageGrant().level;

/**
 * The Skills as they go on the file: what the points bought, and what the street taught on
 * top of them. Nobody new is ever better at anything than a new character may be, so what
 * does not fit in the first Skill goes to the second, and then to whatever they are worst at.
 */
export function withStreet(entries: readonly SkillEntry[], origin: Origin | null): SkillEntry[] {
  const out = entries.map((e) => ({ ...e }));
  if (!origin) return out;
  const cap = SKILL_PACKAGE_RULES.completePackage.maxLevel;
  let left = STREET_LEVELS;
  const worst = [...entries].sort((a, b) => a.level - b.level).map((e) => e.skillId);
  for (const skillId of [origin.skill, origin.second, ...worst]) {
    if (left <= 0) break;
    let entry = out.find((e) => e.skillId === skillId);
    if (!entry) out.push((entry = { skillId, specialization: null, level: 0 }));
    const taught = Math.min(left, Math.max(0, cap - entry.level));
    entry.level += taught;
    left -= taught;
  }
  return out;
}

/** What somebody's points had bought before the street taught them, from what is on the file. */
export function beforeStreet(filed: readonly SkillEntry[], origin: Origin | null): SkillEntry[] {
  if (!origin) return [...filed];
  const key = (list: readonly SkillEntry[]) =>
    list
      .filter((e) => e.level > 0)
      .map((e) => `${e.skillId}:${e.specialization}:${e.level}`)
      .sort()
      .join();
  // Whatever it was, being taught again has to come out as what is there now.
  const could = lessons(filed, origin).filter((b) => key(withStreet(b, origin)) === key(filed));
  const paid = (entries: SkillEntry[]) =>
    validateSkillEntries({ method: "complete_package", entries }).valid;
  return could.find(paid) ?? could[0] ?? [...filed];
}
/** Every way of taking the street's levels off again, the Skills it teaches first. */
function lessons(filed: readonly SkillEntry[], { skill, second }: Origin): SkillEntry[][] {
  const from = [...new Set([skill, second, ...filed.map((e) => e.skillId)])];
  let left: { list: SkillEntry[]; at: number }[] = [{ list: [...filed], at: 0 }];
  for (let i = 0; i < STREET_LEVELS; i += 1)
    left = left.flatMap(({ list, at }) =>
      from.slice(at).flatMap((id, j) => {
        const line = list.find((e) => e.skillId === id && e.level > 0);
        if (!line) return [];
        const less = list.map((e) => (e === line ? { ...e, level: e.level - 1 } : e));
        return [{ list: less, at: at + j }];
      }),
    );
  return left.map(({ list }) => list.filter((e) => e.level > 0));
}
