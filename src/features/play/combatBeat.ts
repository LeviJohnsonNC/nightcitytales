import {
  battlefieldFor,
  battlefieldResult,
  playerCombatant,
  type Point,
  type PerformAttackResult,
} from "@/engine";
import { dispatchExitLabel, type DispatchMove } from "@/engine/dispatch";
import type { CombatFrame, PlaybackFrame } from "./combatPlayback";
import type { LiveEncounter } from "@/features/campaign/encounterState";

export function attackImpact(result: PerformAttackResult, before: number, after: number) {
  if (!result.attack.hit) return "MISS";
  if (result.applied?.damageThroughArmor === 0 && result.applied.totalHpLoss === 0)
    return "HIT · Armor held";
  return `HIT · ${before} → ${after} HP`;
}

/** Ephemeral stage directions. Quotes come from the same branch as the
 * Journal. Never infer a response from the wording of a roll or a name. */
export type ActingBeat = {
  kind:
    | "contact"
    | "talk"
    | "listen"
    | "signal"
    | "divert"
    | "doubt"
    | "withdraw"
    | "carry"
    | "escape"
    | "handoff"
    | "recover"
    | "intercept";
  label: string;
  contact?: "grip" | "firm" | "release" | "restrained" | "surrendered" | "shift" | "resisted";
  speech?: string;
  face?: Point;
};

export function pitchBeat(
  live: LiveEncounter,
  move: DispatchMove,
  success: boolean,
): ActingBeat | undefined {
  const witness = Object.values(live.data).find((d) => d.key === "dispatcher");
  if (move === "handoff" && witness)
    return {
      kind: success ? "handoff" : "talk",
      label: success ? "Passing the original" : "Handoff refused",
      face: witness.position,
    };
  if (move === "bluff")
    return { kind: "talk", label: success ? "Empty folder · Sold" : "Empty folder · Called out" };
  if (move === "pocket")
    return {
      kind: "talk",
      label: success ? "Under the desk · original secured" : "Exchange refused",
      ...(witness ? { face: witness.position } : {}),
    };
  if (move === "alibi" || move === "lead" || move === "rift" || move === "sign") {
    const labels = {
      alibi: "Cover story",
      lead: "False lead",
      rift: "Seeds of distrust",
      sign: "On the record",
    };
    return {
      kind: "talk",
      label: success ? labels[move] : move === "sign" ? "Signature refused" : "Lie exposed",
    };
  }
  if (move === "report")
    return { kind: "listen", label: success ? "On the record" : "Bluff called" };
  if (move === "chime")
    return { kind: "signal", label: success ? "Door chime armed" : "Chime failed" };
  if (move === "scatter") return { kind: "talk", label: "Scattered papers" };
  if (move === "talk" || move === "doubt" || move === "inspect" || move === "verify")
    return { kind: "talk", label: success ? "They’re listening" : "No sale" };
  if (move === "intercom" || move === "reinforcements" || move === "signal")
    return { kind: "signal", label: success ? "Signal received" : "No agreement" };
  return undefined;
}

/** Derive the closing shot from exactly the same result as the debrief.
 * A real exit is shown on the courier's own turn. Recovery is only possible
 * after victory and must never turn into a fabricated route to a door. */
export function recoveryFrame(last: CombatFrame): CombatFrame | null {
  const { live } = last;
  const evidence = live.sceneContext?.evidence;
  if (!evidence || !live.layout || live.state.status !== "friendlies_won" || last.kind === "turn")
    return null;
  const player = playerCombatant(live.state);
  const carrier = Object.values(live.state.combatants).find(
    (a) => a.side === "neutral" && live.data[a.id]?.key === "dispatcher",
  );
  if (!player || !carrier || !live.data[player.id]?.dispatch?.handoff?.success) return null;
  const result = battlefieldResult({ ...live, arena: battlefieldFor(live), evidence }).evidence;
  if (!result?.takenRound || result.dispatch?.escaped) return null;
  return {
    kind: "status",
    live,
    actorId: carrier.id,
    targetId: player.id,
    beat: { kind: "recover", label: "After the fight", face: live.data[player.id]!.position },
    text: carrier.name + " hands you the signed original. You recovered it inside the office.",
  };
}

export function courierBeat(exit: "staff" | "reception", hasFile: boolean): ActingBeat {
  const name = dispatchExitLabel(exit);
  return hasFile
    ? {
        kind: "escape",
        label: "File outside",
        speech: "I’m out through " + name + ". I’ve got the original.",
      }
    : { kind: "escape", label: "Out through " + name };
}

export function acting(frame?: PlaybackFrame | null) {
  return frame?.animate !== false ? frame?.beat : undefined;
}
