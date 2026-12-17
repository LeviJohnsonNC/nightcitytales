import { LEDGER_EVENTS } from "@/engine/ledger";

/** A shelf impression is a bookmark for stock changes. It cannot retire
 * the arrival and thereby invite a new automatic Life turn on reload. */
export function atArrival(events: readonly { type: string }[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const type = events[i]!.type;
    if (type === LEDGER_EVENTS.shopSeen) continue;
    return type === "travelled" || type === "neighborhood_action";
  }
  return false;
}
