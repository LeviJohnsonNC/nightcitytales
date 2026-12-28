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
export type Perception = { emp: number; humanPerception: number };
