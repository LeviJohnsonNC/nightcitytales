/** Measure what reached the ledger. A candidate in a flag is not an offer.
 * Reads no dialogue, joins no telemetry and emits no player or mission IDs.
 * The Job ID is stable within one campaign. Older unidentified rows stay
 * visible as unknown instead of borrowing a later offer's identity. */
import { STORIES, isTale, isTheirs, isGeneratedJobId } from "@/engine";

const stages = {
  hook_offered: "offered",
  mission_started: "accepted",
  hook_declined: "declined",
  hook_expired: "expired",
  job_settled: "settled",
} as const;
type Stage = (typeof stages)[keyof typeof stages];
type Count = Record<Stage, number>;
const empty = (): Count => ({ offered: 0, accepted: 0, declined: 0, expired: 0, settled: 0 });
const kind = (id: string) => {
  if (isGeneratedJobId(id)) return "retrieval";
  if (isTheirs(id)) return "personal";
  if (isTale(id)) return "generated";
  if (STORIES.some((s) => s.id === id || s.was === id)) return "written";
  return "unknown";
};

function object(row: unknown): Record<string, unknown> {
  return row && typeof row === "object" && !Array.isArray(row)
    ? (row as Record<string, unknown>)
    : {};
}
export function jobMix(rows: readonly unknown[]) {
  const totals = {
    retrieval: empty(),
    written: empty(),
    generated: empty(),
    personal: empty(),
    unknown: empty(),
  };
  const seen = new Set<string>();
  for (const row of rows) {
    const event = object(row);
    const type = event["type"];
    if (typeof type !== "string" || !Object.hasOwn(stages, type)) continue;
    const stage = stages[type as keyof typeof stages];
    const id = object(event["data"])["missionId"];
    const mission = typeof id === "string" ? id : "";
    const identity = mission || event["id"] || event["seq"];
    if (identity !== undefined) {
      const key = JSON.stringify([event["campaign_id"], identity, stage]);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    totals[kind(mission)][stage]++;
  }
  return totals;
}
