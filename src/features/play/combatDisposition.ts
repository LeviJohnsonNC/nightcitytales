import { combatantDisposition, isExtra, lifeFightId, playerCombatant } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";

/** A stranger who got out of the building. Nobody needs to be told where they were. */
export const isGone = (actor: { defeated: boolean }, data: { key: string; exitReason?: string }) =>
  actor.defeated && data.exitReason === "withdrawn" && isExtra(data.key);

export function departureLabel(live: LiveEncounter, id: string) {
  const data = live.data[id];
  if (data?.contactOutcome === "restrained") return "Restrained";
  if (data?.contactOutcome === "surrendered") return "Surrendered";
  if (data?.key === "dispatcher" && data.exitReason === "withdrawn") {
    const player = playerCombatant(live.state);
    const escaped = player && live.data[player.id]?.dispatch?.escaped;
    if (escaped) return "File outside · R" + escaped.round;
  }
  if (lifeFightId(live.origin) && live.state.combatants[id]?.side === "neutral")
    if (data?.exitReason === "withdrawn") return "Got out";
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
