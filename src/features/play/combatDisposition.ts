import { combatantDisposition, playerCombatant } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";

export function departureLabel(live: LiveEncounter, id: string) {
  const data = live.data[id];
  if (data?.contactOutcome === "restrained") return "Restrained";
  if (data?.contactOutcome === "surrendered") return "Surrendered";
  if (data?.key === "dispatcher" && data.exitReason === "withdrawn") {
    const player = playerCombatant(live.state);
    const escaped = player && live.data[player.id]?.dispatch?.escaped;
    if (escaped) return "File outside · R" + escaped.round;
  }
  return dispositionLabel(combatantDisposition(true, data?.exitReason), data?.safeRound);
}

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
