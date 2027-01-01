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
  mission_completed: "completed",
  job_settled: "settled",
} as const;
type Stage = (typeof stages)[keyof typeof stages];
type Count = Record<Stage, number> & {
  observed: number | null;
  fulfilled: number;
  unfulfilled: number;
};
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
/** A separate observer may supply the hook_offered sequence numbers they
 * actually saw a tester read. No observation file leaves that column unknown.
 * The engine's met bit is authoritative even for a favour or another payer. */
export function jobMix(rows: readonly unknown[], observed?: readonly number[]) {
  if (observed?.some((seq) => !Number.isSafeInteger(seq) || seq <= 0))
    throw new Error("Expected positive event sequence numbers.");
  const unmatched = new Set(observed);
  const empty = (): Count => ({
    offered: 0,
    observed: observed ? 0 : null,
    accepted: 0,
    declined: 0,
    expired: 0,
    completed: 0,
    fulfilled: 0,
    unfulfilled: 0,
    settled: 0,
  });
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
    const data = object(event["data"]);
    const id = data["missionId"];
    const mission = typeof id === "string" ? id : "";
    const seq = event["seq"];
    const identity = mission || event["id"] || seq;
    const count = totals[kind(mission)];
    const once = (name: Stage | "observed") => {
      if (identity === undefined) return true;
      const key = JSON.stringify([event["campaign_id"], identity, name]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    };
    if (
      stage === "offered" &&
      typeof seq === "number" &&
      unmatched.delete(seq) &&
      count.observed !== null &&
      once("observed")
    )
      count.observed++;
    if (!once(stage)) continue;
    count[stage]++;
    if (stage === "completed" && typeof data["met"] === "boolean")
      count[data["met"] ? "fulfilled" : "unfulfilled"]++;
  }
  if (unmatched.size) throw new Error("An observed offer was missing from this event file.");
  return totals;
}
