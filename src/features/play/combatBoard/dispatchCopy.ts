import {
  dispatchExitLabel,
  DISPATCH_DESK_ROUND,
  DISPATCH_WAIT_ROUND,
  paperworkHidden,
  type DispatchMove,
  type DispatchSituation,
  type DispatchPlan,
} from "@/engine/dispatch";
import { evidencePosition } from "@/engine";

export const trickNames: Record<DispatchMove, string> = {
  verify: "Challenge the order",
  handoff: "Pass the original",
  bluff: "Empty folder",
  intercom: "False page",
  blackout: "Kill the lights",
  conceal: "Plain sleeve",
  read: "Read the room",
  noise: "Make a racket",
};

export function fileStatus(room: DispatchSituation, actorName = "Dispatcher") {
  const { state, witness, taken, layout, at } = room;
  if (taken) return "You have the original";
  if (state.escaped) return actorName + " out via " + dispatchExitLabel(state.escaped.exit);
  if (state.handoff?.success) return actorName + " has the original";
  if (paperworkHidden(state)) return "At the desk · concealed";
  if (!witness || !evidencePosition(layout, witness.position).atDesk || state.handoff)
    return "Left at the desk";
  return (
    witness.name +
    " waits through R" +
    (evidencePosition(layout, at).atDesk ? DISPATCH_DESK_ROUND : DISPATCH_WAIT_ROUND)
  );
}

export function dispatchStakes(plan: DispatchPlan, name: string) {
  const way = plan.exit ? dispatchExitLabel(plan.exit) : "the selected exit";
  switch (plan.move) {
    case "handoff":
      return [
        "Ask " + name + " to take the signed order, then leave by " + way + ".",
        "They carry it on their own turns and can switch exits if blocked. Meet them outside via either exit.",
        "They flee empty-handed. The file stays on the desk.",
      ];
    case "bluff":
      return [
        "Flash an empty folder and make for " + way + ".",
        "Guards who buy it spend their next turn checking that exit. You stay put until you move.",
        "Nobody follows your lead. The real file stays where it is.",
      ];
    case "intercom":
      return [
        "Use the transfer desk intercom to call the crew to " + way + ".",
        "Guards who believe the page spend their next turn investigating that exit.",
        "The channel stays quiet. Nobody changes course.",
      ];
    case "blackout":
      return [
        "Switch the office to emergency lighting from the desk or door panel.",
        "No one can identify the paperwork for the rest of the fight. Everyone can still see people.",
        "The lights stay on. The file is exposed.",
      ];
    case "conceal":
      return [
        "Slip the signed order inside an unmarked sleeve at the desk.",
        "Guards won’t recognize the file when you or the dispatcher take it. Pick it up separately.",
        "The sleeve snags. The file stays exposed.",
      ];
    case "verify":
      return [
        "Ask " + name + " to confirm the chain of custody to the nearest guard.",
        "The guard agrees to stand down on their turn. You still need to collect the original.",
        "They refuse to recognize the order. The file stays on the desk.",
      ];
    case "read":
      return [
        "Watch the guards and work out who is watching whom.",
        "See which guards can recognize the switch and which ones a bluff can still draw away.",
        "You can’t read their reactions. Try the exchange on instinct.",
      ];
    case "noise":
      return [
        "Raise a clatter right where you stand. Move away before the guards arrive.",
        "Distracted guards spend their next turn checking this square. They give up their attacks that turn.",
        "The sound carries nowhere. Nobody changes course.",
      ];
  }
}
