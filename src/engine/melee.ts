import rules from "@/data/rules/melee.json";

export const MELEE_REACH_METRES = rules.reachMetres;
export const BRAWLING_WEAPON = "brawling";
export const BRAWLING_ROF = rules.brawling.rof;

export function brawlingDamageDice(body: number): number {
  return rules.brawling.damage.find(({ minimumBody }) => body >= minimumBody)?.dice ?? 1;
}

export function withinMeleeReach(distance: number): boolean {
  return distance <= MELEE_REACH_METRES;
}
