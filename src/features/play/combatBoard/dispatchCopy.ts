import {
  dispatchExitLabel,
  dispatchDeadline,
  DISPATCH_SIGNAL_ROUND,
  paperworkHidden,
  type DispatchMove,
  type DispatchSituation,
  type DispatchPlan,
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

export function dispatchStakes(plan: DispatchPlan, name: string, taken = false) {
  const way = plan.exit ? dispatchExitLabel(plan.exit) : "the selected exit";
  const listener = plan.guard ?? "One guard";
  const exposed =
    "They catch the lie. Anyone who heard it will reject your next alibi, false lead or attempt to divide the crew.";
  switch (plan.move) {
    case "alibi":
      return [
        `Make ${name} look innocent and put yourself under scrutiny.`,
        "Listeners come looking for you and can still attack. They miss a handoff through next round. The file stays put.",
        exposed,
      ];
    case "rift":
      return [
        "Make one guard suspect their partner of a double-cross.",
        `${listener} stays put and gives up one attack to demand answers. Their partner still acts. They can both see an exchange.`,
        exposed,
      ];
    case "lead":
      return [
        `Feed one guard a story worth checking at ${way}.`,
        `${listener} gives up their next attack to investigate ${way}. Everyone else keeps their plan.`,
        exposed,
      ];
    case "sign":
      return [
        `Ask ${name} to enter your name as courier on the public register.`,
        "You take the original openly. The crew spends one turn checking your signature, then guards the exits. They’ll know you have the file. No safe passage.",
        "The file stays at the desk. You can still secure it yourself.",
      ];
    case "report":
      return [
        plan.guard
          ? "Act out a live witness report for " +
            listener +
            ". They need to see and hear you. No real call goes out."
          : "Act out a live witness report. Guards in sight and earshot can hear you. No real call goes out.",
        taken
          ? "Listeners stay put and give up their next attack. Other guards keep their plans."
          : "They stay put and lose their next attack. They miss a handoff through next round. This uses your one distraction.",
        "They call your bluff. You can still try another distraction.",
      ];
    case "pocket":
      return [
        `At the desk, ask ${name} to slip you the original out of sight.`,
        `You carry the file. The guards can see you, but won’t recognize the paperwork. ${name} keeps working until the usual deadline.`,
        `${name} pulls back. The original stays at the desk. You can still secure it openly.`,
      ];
    case "chime":
      return [
        "Set a one-use alert at the security door controls on the Staff side. Opening or closing the door is a separate decision.",
        "The first guard to enter the threshold stops there for the rest of that Move. They can still act. You and the dispatcher pass freely.",
        "The chime stays silent. The door works as before.",
      ];
    case "talk":
      return [
        plan.guard
          ? "Keep " +
            listener +
            " busy with your story. Only this guard can be distracted by the check."
          : "Keep the guards busy with questions. At the desk, the intercom reaches the whole office.",
        "They stay put and give up their next attack. They’ll miss a handoff through next round. This uses your one distraction.",
        "They cut you off. You could still scatter papers at the desk.",
      ];
    case "scatter":
      return [
        "Knock loose papers off the transfer desk. Only guards watching the desk look down.",
        "They hold position and miss their next attack. Pass the original by next round to escape their notice. This uses your one distraction.",
        "Nothing shifts. You can still try talking to them.",
      ];
    case "inspect":
      return [
        "Pose as an inspector. The nearest guard who can see you gets the pitch.",
        "They stand down on their turn. Only one guard can be talked into standing down.",
        "They don’t buy your credentials. You could challenge the order at the desk.",
      ];
    case "doubt":
      return [
        "Convince a guard in earshot their boss is setting them up. The desk intercom reaches farther.",
        "They test Morale on their turn. If they break, they withdraw. If they hold, they can still act.",
        "They shrug off your warning and keep fighting.",
      ];
    case "reinforcements":
      return [
        "Bluff that help is coming through " + way + ". This calls no allies.",
        "Guards who believe you give up their next attack to investigate the exit.",
        "Nobody believes you. They stick to their posts.",
      ];
    case "signal":
      return [
        "Ask " + name + " to wait. Passing the original is your signal to go.",
        "They agree to wait through R" +
          DISPATCH_SIGNAL_ROUND +
          ", even if you leave the desk. The handoff still needs its own Action and check.",
        "You get no extra time. You can still try to pass the original while they’re here.",
      ];
    case "handoff":
      return [
        "Ask " + name + " to carry the signed order out through " + way + ".",
        "They move on their own turns, then Run once clear of the desk. They can switch exits if blocked. Meet them outside via either exit.",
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
        "The guard agrees to stand down on their turn. Only one guard can be talked into standing down.",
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
