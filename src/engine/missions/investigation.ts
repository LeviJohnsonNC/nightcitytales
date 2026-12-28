import type { MissionRuntime } from "../mission";

export type Investigation = { source: string; subject: string };
export type EvidenceEnding = "delivered" | "leaked" | "buried";

// The original terminal beat stays addressable for old saves. Only a choice
// from the evidence beat earns a new ending.
export function evidenceEnding(runtime: MissionRuntime): EvidenceEnding | null {
  const choice = runtime.branchChoices["evidence"];
  if (runtime.status !== "completed" || choice !== runtime.currentBeatId) return null;
  if (choice === "resolution") return "delivered";
  return choice === "leaked" || choice === "buried" ? choice : null;
}
