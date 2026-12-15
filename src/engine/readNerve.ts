import type { ContactField } from "./closeContact";
import { currentCombatant, turnDeathSaveOwed } from "./encounter";
import { socialSide } from "./intervention";
import { opposedPercent } from "./checkOdds";
import { shotObstacles } from "./cover";
import { mentalityFor, mentalityRow, MENTALITIES, type Mentality } from "./morale";
import type { ThreatProfile } from "./threats";
import { GARAGE_LOOKOUT, GARAGE_LOOKOUT_MORALE } from "./garageHoldout";
import { ENFORCER_MENTALITY, LAST_CALL_ENFORCER } from "./evacuationOpposition";

// One source for what the player can learn and the Morale roll on activation.
export function fightingSpirit(
  row: { key?: string; threatRole?: ThreatProfile["role"] },
  rescue: boolean,
  holdoutLookout: boolean,
) {
  const special = holdoutLookout && row.key === GARAGE_LOOKOUT ? GARAGE_LOOKOUT_MORALE : undefined;
  return {
    mentality:
      rescue && row.key === LAST_CALL_ENFORCER
        ? ENFORCER_MENTALITY
        : (special?.mentality ?? mentalityFor(row.threatRole ?? "mook")),
    fromRound: special?.fromRound,
  };
}

export type Insight = { id: string; mentality: Mentality };
export type NerveRead = { round: number; success: boolean; insights: Insight[] };
export function readNerve(value: unknown): NerveRead | undefined {
  if (!value || typeof value !== "object") return;
  const { round, success, insights } = value as NerveRead;
  if (
    !Number.isSafeInteger(round) ||
    round < 1 ||
    typeof success !== "boolean" ||
    !Array.isArray(insights) ||
    success !== insights.length > 0 ||
    !insights.every(
      (i) =>
        i && typeof i.id === "string" && i.id && MENTALITIES.some((m) => m.key === i.mentality),
    ) ||
    new Set(insights.map((i) => i.id)).size !== insights.length
  )
    return;
  return { round, success, insights: insights.map(({ id, mentality }) => ({ id, mentality })) };
}
export function nerveTell(insight: Insight) {
  const { label, endFightUpTo } = mentalityRow(insight.mentality);
  return (
    label +
    " · " +
    (endFightUpTo > 0
      ? "withdraws on a Morale roll of " + endFightUpTo + " or less"
      : "won’t withdraw on a Morale roll")
  );
}

type Field = ContactField & { data: Record<string, { nerve?: NerveRead }> };
export type Perception = { emp: number; humanPerception: number };

// A silent read, not an appeal. No hearing requirement, no target through walls.
// Only the visible opposition can contest it or be learned about.
export function nervePreview(field: Field, profile: Perception) {
  const { state, data, arena, cover } = field;
  const actor = currentCombatant(state);
  if (!actor?.isPlayer || state.status !== "active") return;
  const player = data[actor.id]!;
  const seen = state.order.flatMap((id) => {
    const c = state.combatants[id],
      row = data[id];
    if (
      !c ||
      !row ||
      c.side !== "hostile" ||
      c.defeated ||
      c.hp <= 0 ||
      shotObstacles(arena, player.position, row.position, cover).length
    )
      return [];
    return [{ id, name: c.name, defense: socialSide(c, "REF", c.ref, "Resolve", row.attackSkill) }];
  });
  const strongest = seen.slice().sort((a, b) => b.defense.base - a.defense.base)[0];
  const a = socialSide(actor, "EMP", profile.emp, "Human Perception", profile.humanPerception);
  const turn = player.turn;
  const locked = player.nerve
    ? "You already sized up the opposition this fight."
    : actor.hp <= 0 || actor.defeated || turnDeathSaveOwed(state)
      ? "You cannot act right now."
      : turn?.round === state.round && (turn.actionUsed || turn.shotsThisRound)
        ? "Needs an unused Action."
        : null;
  return {
    actor,
    seen,
    strongest,
    a,
    locked,
    reason: locked ?? (!strongest ? "Get a clear view of at least one opponent first." : null),
    percent: strongest && opposedPercent(a.base, strongest.defense.base),
  };
}
