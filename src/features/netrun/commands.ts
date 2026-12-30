import {
  ArrowDownToLine,
  BrainCircuit,
  Cable,
  DoorOpen,
  Eye,
  FileSearch,
  Footprints,
  KeyRound,
  Map,
  RadioTower,
  ScanLine,
  Shield,
  Sword,
  Unplug,
  Worm,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  brainRange,
  jobAt,
  rules,
  type Action,
  type Floor,
  type Run,
} from "@/engine/netrun/afterHours";

export const floorName: Record<Floor, string> = {
  vault: "Password",
  node: "Control node",
  aisle: "The Hunter",
  archive: "Guard file",
};
export const command: Record<Action, [LucideIcon, string]> = {
  scan: [ScanLine, "Scan for access"],
  jack: [Cable, "Jack in"],
  worm: [Worm, "Worm"],
  backdoor: [KeyRound, "Backdoor"],
  control: [BrainCircuit, "Control"],
  open: [DoorOpen, "Unlock door"],
  divert: [RadioTower, "Divert power"],
  pathfinder: [Map, "Pathfinder"],
  armor: [Shield, "Armor"],
  descend: [ArrowDownToLine, "Go deeper"],
  sword: [Sword, "Sword"],
  zap: [Zap, "Zap"],
  slide: [Eye, "Slide"],
  identify: [FileSearch, "Eye-Dee"],
  out: [Unplug, "Jack out"],
  pull: [Cable, "Pull cable"],
  slip: [Footprints, "Slip past guards"],
};

export function hint(run: Run, action: Action): string {
  if (run.fault === action) return "Retry · sure pass";
  switch (action) {
    case "worm":
      return "+" + rules.worm + " to Backdoor";
    case "armor":
      return "Block " + rules.armor + " HP per bite";
    case "backdoor":
      return "Crack password";
    case "control":
      return "Take the switch";
    case "open":
      return "Lift the bolt";
    case "pathfinder":
      return "Avoid ambush";
    case "divert":
      return "+" + rules.diversion + " turn · noisy";
    case "descend":
      return run.mapped ? "Mapped" : "Dodge bite";
    case "sword":
    case "zap":
      return rules[action].dice + "d6 vs REZ";
    case "slide":
      return "Bypass Hunter";
    case "identify":
      return "Read guard file";
    case "out":
      return "Leave safely";
    default:
      return "";
  }
}

export function objective(run: Run) {
  switch (run.floor) {
    case "vault":
      return "Break the seal";
    case "node":
      return jobAt(run).door ? "Stay or go?" : run.controlled ? "Open the door" : "Take control";
    case "aisle":
      return "The Hunter";
    case "archive":
      return jobAt(run).lead ? "Guard routine" : "Stolen file";
    default:
      return "After Hours";
  }
}

export function guidance(run: Run) {
  const job = jobAt(run);
  if (run.fault) return "The next attempt is guaranteed. It still costs an action.";
  switch (run.floor) {
    case "vault":
      return "Backdoor gets you to the lock. Worm boosts your odds.";
    case "node":
      return job.door
        ? "Jack out with the door open, or risk " +
            (run.mapped ? "the Hunter" : "a " + brainRange(run) + " HP ambush") +
            " for a way past the guards."
        : run.controlled
          ? run.setup.pressure && !run.diverted
            ? "Unlock the real door. A noisy diversion buys time."
            : "Send the command to lift the real bolt."
          : "Seize the switch, then unlock the stockroom.";
    case "aisle":
      return "Drain its REZ or Slide past. It bites at turn’s end if you’re still here.";
    case "archive":
      return (
        job.lead ?? "The guards’ routine is encrypted. Spend an action to read it, then jack out."
      );
    default:
      return "";
  }
}
