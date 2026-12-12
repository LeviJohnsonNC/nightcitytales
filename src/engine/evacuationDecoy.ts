import rules from "../data/rules/evacuation-decoy.json";
import { onSquare, type EvacuationLayout } from "./evacuation";
import type { Point } from "./battlefield";
import type { Pickup } from "./evacuationOpposition";

export type DecoyPlan = { target: Pickup; skillId: "acting" | "basic_tech" };

export function decoyCheck(layout: EvacuationLayout, plan: DecoyPlan) {
  const label = layout.exits[plan.target === "primary" ? 0 : 1]!.label;
  return {
    skillId: plan.skillId === "acting" ? rules.voice : rules.sound,
    dv: rules.dv,
    intent: "Send the enforcer a false lead at " + label,
  };
}

/** The PA is a public channel built into the relay. The private crew signal
 * is independent. A false lead can be planted before a lookout sees anyone. */
export function decoyRefusal(input: {
  layout: EvacuationLayout;
  position: Point;
  canAct: boolean;
  actionReady: boolean;
  enforcerPresent: boolean;
  used: boolean;
  allSafe: boolean;
}) {
  if (input.used) return "They know the trick now. One broadcast per rescue.";
  if (input.allSafe) return "Everyone is safe.";
  if (!input.enforcerPresent) return "The enforcer is out of the fight.";
  if (!input.canAct) return "Wait until you can act.";
  if (!onSquare(input.layout.controls, input.position))
    return "Reach the " + input.layout.station + " to use its public channel.";
  if (!input.actionReady) return "Action spent. Broadcast on your next turn.";
  return null;
}
