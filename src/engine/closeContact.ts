import rules from "@/data/rules/close-contact.json";
import { type Arena, type Point, metresBetween } from "./battlefield";
import { type CoverDamage, shotObstacles } from "./cover";
import {
  type Combatant,
  type EncounterState,
  playerCombatant,
  currentCombatant,
  hurting,
} from "./encounter";
import { samePoint } from "./grid";
import { withinMeleeReach } from "./melee";
import { resolveOpposedCheck, type OpposedSide, type OpposedCheckResult } from "./opposedCheck";
import type { RNG } from "./types";

export const contactNames = {
  grab: "Grab",
  shove: "Shove",
  restrain: "Restrain",
  yield: "Demand surrender",
  assist: "Pull clear",
} as const;
export type ContactKind = keyof typeof contactNames;
export type Grip = { round: number; metres: number; dex: number; skill: number; tested: boolean };
export function readGrip(value: unknown): Grip | undefined {
  if (!value || typeof value !== "object") return;
  const g = value as Grip;
  if (
    ![g.round, g.metres, g.dex, g.skill].every((n) => Number.isInteger(n) && n >= 0) ||
    g.round < 1 ||
    typeof g.tested !== "boolean"
  )
    return;
  return { round: g.round, metres: g.metres, dex: g.dex, skill: g.skill, tested: g.tested };
}

type Body = {
  position: Point;
  dex?: number;
  attackSkill: number;
  grip?: Grip;
  turn?: { round: number; metresMoved: number; actionUsed: boolean; shotsThisRound: number };
  watch?: { round: number; spent?: boolean };
  contactOutcome?: "restrained" | "surrendered";
  key: string;
};
export type ContactField = {
  state: EncounterState;
  arena: Arena;
  cover: CoverDamage;
  data: Record<string, Body>;
};
function touching(field: ContactField, id: string) {
  const actor = playerCombatant(field.state);
  const from = actor && field.data[actor.id]?.position,
    to = field.data[id]?.position;
  return !!(
    from &&
    to &&
    !samePoint(from, to) &&
    withinMeleeReach(metresBetween(from, to)) &&
    !shotObstacles(field.arena, from, to, field.cover).length
  );
}

/** Only an uninterrupted grip can lock the next opponent turn. Moving out
 * and back spends metres, so it cannot resurrect an abandoned hold. */
export function gripOn(field: ContactField, id: string) {
  const p = playerCombatant(field.state),
    t = field.state.combatants[id],
    g = field.data[id]?.grip;
  if (!p || !g || p.hp <= 0 || p.defeated || !t || t.defeated || t.hp <= 0 || !touching(field, id))
    return;
  const turn = field.data[p.id]?.turn;
  if (
    !turn?.actionUsed ||
    turn.round !== g.round ||
    turn.metresMoved !== g.metres ||
    field.state.round < g.round ||
    field.state.round > g.round + 1
  )
    return;
  return g;
}
function side(
  actor: Combatant,
  statValue: number,
  skillValue: number,
  social = false,
  pressure = false,
): OpposedSide {
  const wound = hurting(actor);
  return {
    name: actor.name,
    statLabel: social ? "COOL" : "DEX",
    statValue,
    skillLabel: social ? "Persuasion" : "Brawling",
    skillValue,
    modifiers: [
      ...(wound ? [{ label: "Wound", value: wound }] : []),
      ...(pressure ? [{ label: "Leverage", value: rules.pressureBonus }] : []),
    ],
  };
}
function resistance(field: ContactField, t: Combatant, social = false) {
  const stats = field.data[t.id]!;
  const physical = side(t, stats.dex ?? t.ref, stats.attackSkill);
  return social
    ? { ...physical, statLabel: "REF", statValue: t.ref, skillLabel: "Resolve" }
    : physical;
}

export function contactVerdict(r: OpposedCheckResult) {
  return (
    r.actor.formula +
    " vs " +
    r.opponentSide.name +
    " (" +
    r.opponent.formula +
    ") → " +
    (r.tie ? "TIE · defender wins" : r.success ? "SUCCESS" : "FAILED")
  );
}
export function contestGrip(field: ContactField, id: string, rng?: RNG) {
  const g = gripOn(field, id),
    t = currentCombatant(field.state),
    p = playerCombatant(field.state);
  if (!p || !t || t.id !== id || !g || g.tested) return;
  return resolveOpposedCheck(resistance(field, t), side(p, g.dex, g.skill), rng);
}
