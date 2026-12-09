import rules from "@/data/rules/melee.json";
import type { WoundStateCode } from "./campaign";
import type { OpposedSide } from "./opposedCheck";
import { woundActionPenalty } from "./combat";

export const MELEE_REACH_METRES = rules.reachMetres;
export const BRAWLING_WEAPON = "brawling";
export const BRAWLING_ROF = rules.brawling.rof;

export function brawlingDamageDice(body: number): number {
  return rules.brawling.damage.find(({ minimumBody }) => body >= minimumBody)?.dice ?? 1;
}

export function withinMeleeReach(distance: number): boolean {
  return distance <= MELEE_REACH_METRES;
}

export function meleeDefense(
  name: string,
  dex: number,
  evasion: number,
  wound: WoundStateCode,
): OpposedSide {
  const penalty = woundActionPenalty(wound);
  return {
    name,
    statLabel: "DEX",
    statValue: dex,
    skillLabel: "Evasion",
    skillValue: evasion,
    ...(penalty ? { modifiers: [{ label: "Wound", value: penalty }] } : {}),
  };
}
