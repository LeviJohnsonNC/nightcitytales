/** Leaning on somebody during an evening, and what the dice decide.
 *
 * Talking somebody into something is an opposed check, as printed: both sides
 * roll STAT + Skill + 1d10 and the player has to beat them. This module owns
 * which Skill each way of asking uses, what the other person resists with and
 * what success can buy. The GM never decides whether it worked, and never decides
 * what it was worth. Pure, like the rest of the engine. */
import data from "@/data/rules/evening-checks.json";
import { opposedPercent } from "./checkOdds";
import { woundActionPenalty } from "./combat";
import { defaultRng } from "./dice";
import { resolveOpposedCheck, type OpposedSide } from "./opposedCheck";
import { getSkill } from "./rulesData";
import { skillLevelFor, type SkillCheckActor } from "./skillCheck";
import type { WoundStateCode } from "./campaign";
import type { RNG, StatKey } from "./types";

export const approaches = ["persuade", "deceive", "bribe", "intimidate"] as const;
export type Approach = (typeof approaches)[number];
export const isApproach = (kind: string): kind is Approach =>
  (approaches as readonly string[]).includes(kind);

/** The player's side of every check: their sheet as it stands tonight. */
export type Roller = SkillCheckActor & { name: string; wound: WoundStateCode };

/** What a good line can actually get somebody to do. Anything bigger is a no. */
export type Stake =
  | { kind: "free"; item: string }
  | { kind: "prop"; item: string; task: "pass" | "view" }
  | { kind: "info"; topic: string }
  | { kind: "move"; move: string };
export const stakeKey = (person: string, s: Stake) =>
  [person, s.kind, s.kind === "free" || s.kind === "prop" ? s.item : ""].join(":");

type Pair = [stat: number, level: number];
const people = data.people as unknown as Record<string, Record<string, Record<string, Pair>>>;
for (const [where, cast] of Object.entries(people))
  for (const [who, skills] of Object.entries(cast))
    for (const pair of Object.values(skills))
      if (pair.length !== 2 || !pair.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 10))
        throw Error(`Bad check numbers for ${who} at ${where}`);
/** Everybody else resists as an ordinary person would. */
export const OPPOSITION = people;
const ordinary: Pair = [data.ordinary.stat, data.ordinary.level];
for (const [kind, a] of Object.entries(data.approaches)) {
  if (!isApproach(kind)) throw Error(`Unknown approach ${kind}`);
  getSkill(a.skill);
  getSkill(a.resist);
}

/** How much a bribe of this size helps, and what to call it. */
export function bribeModifier(amount: number) {
  const band = data.bribe.find((b) => b.under === null || amount < b.under)!;
  return { label: band.label, value: band.modifier };
}

/** Both sides of the check, before anything is rolled. */
export function checkSides(
  roller: Roller,
  approach: Approach,
  location: string,
  person: { id: string; name: string },
  bribe = 0,
) {
  const { skill: skillId, resist } = data.approaches[approach];
  const skill = getSkill(skillId);
  const statValue = roller.stats[skill.stat as StatKey];
  if (typeof statValue !== "number") throw Error("Your character sheet is missing a STAT.");
  const wound = woundActionPenalty(roller.wound);
  const actor: OpposedSide = {
    name: roller.name,
    statLabel: skill.stat.toUpperCase(),
    statValue,
    skillLabel: skill.name,
    skillValue: skillLevelFor(roller, skillId),
    modifiers: [
      ...(wound ? [{ label: "Wound", value: wound }] : []),
      ...(approach === "bribe" ? [bribeModifier(bribe)] : []),
    ].filter((m) => m.value !== 0),
  };
  const theirs = getSkill(resist);
  const [stat, level] = people[location]?.[person.id]?.[resist] ?? ordinary;
  const opponent: OpposedSide = {
    name: person.name,
    statLabel: theirs.stat.toUpperCase(),
    statValue: stat,
    skillLabel: theirs.name,
    skillValue: level,
  };
  const base = (s: OpposedSide) =>
    s.statValue + s.skillValue + (s.modifiers ?? []).reduce((n, m) => n + m.value, 0);
  return {
    actor,
    opponent,
    skill: skill.name,
    chance: opposedPercent(base(actor), base(opponent)),
  };
}

/** What the player sees of a roll. Never shown to anybody in the scene. */
export type EveningRoll = {
  skill: string;
  against: string;
  total: number;
  theirs: number;
  success: boolean;
  formula: string;
  theirFormula: string;
};
export function rollCheck(sides: ReturnType<typeof checkSides>, rng: RNG = defaultRng) {
  const r = resolveOpposedCheck(sides.actor, sides.opponent, rng);
  const roll: EveningRoll = {
    skill: sides.skill,
    against: sides.opponent.name,
    total: r.actor.total,
    theirs: r.opponent.total,
    success: r.success,
    formula: r.actor.formula,
    theirFormula: r.opponent.formula,
  };
  return roll;
}
