import { LEDGER_EVENTS, readEveningAction } from "@/engine/ledger";

/** A shelf impression is a bookmark for stock changes. It cannot retire
 * the arrival and thereby invite a new automatic Life turn on reload. */
export function atArrival(events: readonly { type: string; data?: unknown }[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const { type, data } = events[i]!;
    if (type === LEDGER_EVENTS.shopSeen) continue;
    // An evening already has its own reply. Leaving it costs no extra Life turn.
    if (type === "life_action") return readEveningAction(data) !== null;
    return type === "travelled" || type === "neighborhood_action";
  }
  return false;
}
