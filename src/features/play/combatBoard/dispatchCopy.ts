import {
  dispatchExitLabel,
  dispatchDeadline,
  paperworkHidden,
  type DispatchMove,
  type DispatchSituation,
} from "@/engine/dispatch";
import { evidencePosition } from "@/engine";

export const trickNames: Record<DispatchMove, string> = {
  alibi: "Give an alibi",
  rift: "Divide the crew",
  lead: "False lead",
  sign: "Sign for it",
  report: "Stage a call",
  pocket: "Under the desk",
  chime: "Door chime",
  talk: "Keep them talking",
  scatter: "Scatter papers",
  inspect: "Pose as inspector",
  doubt: "Plant doubt",
  reinforcements: "Fake backup",
  signal: "Arrange a signal",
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
  if (state.sign?.success) return "Signed out to you · on the record";
  if (taken) return "You have the original";
  if (state.escaped) return actorName + " out via " + dispatchExitLabel(state.escaped.exit);
  if (state.handoff?.success) return actorName + " has the original";
  if (paperworkHidden(state)) return "At the desk · concealed";
  if (!witness || !evidencePosition(layout, witness.position).atDesk || state.handoff)
    return "Left at the desk";
  return (
    witness.name + " waits through R" + dispatchDeadline(state, evidencePosition(layout, at).atDesk)
  );
}
