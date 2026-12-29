/**
 * The bad night: the night it went wrong with whoever wants them dead.
 *
 * Three beats. Two are real rolls with the character's own numbers against a difficulty from
 * the printed ladder, and the third is only a choice. Losing one never stops it: it costs
 * something and the night goes on. Once a beat has been played it stays played.
 *
 * House rule (`bad-nights.json`). Pure, given its dice.
 */
import data from "@/data/rules/bad-nights.json";
import people from "@/data/rules/your-people.json";
import { getDV } from "./checkDV";
import { checkPercent } from "./checkOdds";
import { ORIGINS } from "./origins";
import { findSkillByName } from "./rulesData";
import { skillBase, type SkillEntry } from "./skillAllocation";
import { resolveSkillCheck, type SkillCheckResult } from "./skillCheck";
import type { RNG, StatBlock, StatKey } from "./types";
import { enemyOf } from "./yourPeople";

type Choice = {
  do: string;
  skills?: string[];
  dv?: string;
  won?: string;
  lost?: string;
  saw?: Saw;
  then?: string;
};
type Beat = { text: string; choices: Choice[]; lost?: string };
export type Saw = "friend" | "stranger" | "enemy";
export type BadNight = {
  id: string;
  name: string;
  /** The same, to open a sentence with. */
  when: string;
  places: string[];
  beats: Beat[];
};

export const BAD_NIGHTS = data.nights as BadNight[];
const ROLE_MOVES = data.roles as Record<string, { do: string; skills: string[]; won: string }>;
const ENEMY_NAMES = Object.keys(people.enemies);

/** What was done in one beat. `won` is null where nothing was rolled. */
export type NightTurn = { pick: number; won: boolean | null };
export type NightSoFar = { id: string; turns: NightTurn[] };

/** Which night it was. It depends on who it was with, and on where they come from. */
export function nightFor(enemy: string, originId: string): BadNight {
  const at = ENEMY_NAMES.indexOf(enemy) + ORIGINS.findIndex((o) => o.id === originId);
  return BAD_NIGHTS[Math.max(0, at) % BAD_NIGHTS.length]!;
}
export const nightOf = (id: string): BadNight | null => BAD_NIGHTS.find((n) => n.id === id) ?? null;

/** Who a night is told about. */
export type NightCast = { enemy: string; friend: string; loot: string };
const upper = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
const lower = (words: string) => words.replace(/^The /, "the ");
export function nightWords(text: string, cast: NightCast): string {
  const enemy = enemyOf(cast.enemy);
  const crew = enemy?.crew ?? cast.enemy;
  const calls = enemy?.calls ?? cast.enemy;
  return text
    .replaceAll("{Crew}", upper(crew))
    .replaceAll("{crew}", lower(crew))
    .replaceAll("{enemy^}", upper(calls))
    .replaceAll("{enemy}", calls)
    .replaceAll("{friend}", cast.friend)
    .replaceAll("{loot^}", upper(cast.loot))
    .replaceAll("{loot}", cast.loot);
}

/** The character as a roll reads them: their STATs, and their Skills with the street in them. */
export type NightActor = { roleId: string; stats: StatBlock; skills: readonly SkillEntry[] };
export type NightOption = {
  do: string;
  /** What it is rolled on, or null for something that only has to be done. */
  roll: {
    skill: string;
    stat: StatKey;
    statValue: number;
    level: number;
    dv: number;
    percent: number;
  } | null;
  /** Who it leaves knowing, for the last thing in it. */
  saw: Saw | null;
};

const choicesIn = (night: BadNight, beat: number, roleId: string): Choice[] => {
  const { choices, lost } = night.beats[beat]!;
  const move = beat === 1 ? ROLE_MOVES[roleId] : undefined;
  const own: Choice[] = move ? [{ ...move, dv: choices[0]!.dv! }] : [];
  return [...choices, ...own].map((c) => (c.lost || !lost ? c : { ...c, lost }));
};

/** What can be done now, with each one rolled on whichever of its Skills this person is best at. */
export function nightOptions(night: BadNight, beat: number, actor: NightActor): NightOption[] {
  return choicesIn(night, beat, actor.roleId).map((choice) => {
    if (!choice.skills) return { do: choice.do, roll: null, saw: choice.saw ?? null };
    const dv = getDV(choice.dv!);
    const best = choice.skills
      .map((name) => {
        const skill = findSkillByName(name)!;
        const statValue = actor.stats[skill.stat as StatKey];
        const level = Math.max(
          0,
          ...actor.skills.filter((e) => e.skillId === skill.id).map((e) => e.level),
        );
        return { skill: skill.name, stat: skill.stat as StatKey, statValue, level };
      })
      .reduce((a, b) => (b.statValue + b.level > a.statValue + a.level ? b : a));
    return {
      do: choice.do,
      saw: null,
      roll: { ...best, dv, percent: checkPercent(skillBase(best.statValue, best.level), dv) },
    };
  });
}

/** Do one of them. The roll is made here, once, and what it came to is what happened. */
export function playNight(
  night: BadNight,
  soFar: NightSoFar,
  pick: number,
  actor: NightActor,
  rng: RNG,
): { soFar: NightSoFar; result: SkillCheckResult | null } {
  const option = nightOptions(night, soFar.turns.length, actor)[pick]!;
  const result = option.roll
    ? resolveSkillCheck(
        {
          statLabel: option.roll.stat.toUpperCase(),
          statValue: option.roll.statValue,
          skillLabel: option.roll.skill,
          skillValue: option.roll.level,
          dv: option.roll.dv,
        },
        rng,
      )
    : null;
  const turn: NightTurn = { pick, won: result ? result.success === true : null };
  return { soFar: { ...soFar, turns: [...soFar.turns, turn] }, result };
}

/** What came of one beat, in words. */
export function nightCame(night: BadNight, beat: number, turn: NightTurn, roleId: string): string {
  const choice = choicesIn(night, beat, roleId)[turn.pick];
  return (turn.won === null ? choice?.then : turn.won ? choice?.won : choice?.lost) ?? "";
}

/** What losing the second of them costs. */
export const NIGHT_DEBT: number = data.debt;

/** What somebody has to show for it. */
export type NightLeft = { over: boolean; scar: boolean; debt: number; saw: Saw | null };
export function nightLeft(soFar: NightSoFar | null): NightLeft {
  const [first, second, last] = soFar?.turns ?? [];
  const night = soFar && nightOf(soFar.id);
  return {
    over: !!last,
    scar: first?.won === false,
    debt: second?.won === false ? data.debt : 0,
    saw: (night && last && night.beats[2]!.choices[last.pick]?.saw) || null,
  };
}

/** A saved night, if it is one that could have been played. */
export function readNight(raw: unknown): NightSoFar | null {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<NightSoFar>;
  const night = typeof v.id === "string" ? nightOf(v.id) : null;
  if (!night || !Array.isArray(v.turns) || v.turns.length > night.beats.length) return null;
  const real = v.turns.every(
    (t, i) =>
      Number.isInteger(t?.pick) &&
      t.pick >= 0 &&
      t.pick <= night.beats[i]!.choices.length &&
      t.won === (i === 2 ? null : !!t.won),
  );
  return real ? { id: night.id, turns: v.turns } : null;
}
