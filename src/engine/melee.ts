import rules from "@/data/rules/melee.json";

export const BRAWLING_WEAPON = "brawling";
export const BRAWLING_ROF = rules.brawling.rof;

export function brawlingDamageDice(body: number): number {
  return rules.brawling.damage.find(({ minimumBody }) => body >= minimumBody)?.dice ?? 1;
}
