import { isEveningAction, LEDGER_EVENTS, payloadOf } from "@/engine/ledger";

/** A shelf impression is a bookmark for stock changes. It cannot retire
 * the arrival and thereby invite a new automatic Life turn on reload. */
export function atArrival(events: readonly { type: string; data?: unknown }[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const { type, data } = events[i]!;
    if (
      type === LEDGER_EVENTS.shopSeen ||
      type === LEDGER_EVENTS.milestone ||
      type === LEDGER_EVENTS.wantReached ||
      type === LEDGER_EVENTS.grewCloser
    )
      continue;
    // An evening already has its own reply. Leaving it costs no extra Life turn.
    if (type === "life_action") return isEveningAction(data);
    if (type === "phase_changed" && payloadOf({ data })["phase"] === "life") return true;
    return type === "travelled" || type === "neighborhood_action";
  }
  return false;
}

/** The half of a turn written before its trip. They said goodbye and then went
 * home, so the goodbye is read above the arrival and not lost behind it. */
export function sceneBeforeTrip(
  events: readonly { type: string; seq: number; summary?: string | null }[],
  arrivalSeq: number,
): string | null {
  let tripped = false;
  for (const { type, summary } of events.filter((e) => e.seq < arrivalSeq).reverse()) {
    if (type === "travelled") tripped = true;
    else if (type === "life_narration") return tripped ? (summary ?? null) : null;
    else if (type === "player_input" || type === "job_settled" || type === "mission_started")
      return null;
  }
  return null;
}
