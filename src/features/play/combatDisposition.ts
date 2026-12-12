import type { combatantDisposition } from "@/engine";

/** The encounter removes rescued crew as withdrawn. Only a recorded arrival
 * distinguishes a rescue from someone leaving the fight for another reason. */
export function dispositionLabel(
  disposition: ReturnType<typeof combatantDisposition>,
  safeRound?: number,
) {
  if (disposition === "withdrawn" && safeRound) return "Safe · R" + safeRound;
  return disposition === "withdrawn"
    ? "Withdrew"
    : disposition === "dead"
      ? "Dead"
      : disposition === "out_of_fight"
        ? "Out of fight"
        : "Present";
}
