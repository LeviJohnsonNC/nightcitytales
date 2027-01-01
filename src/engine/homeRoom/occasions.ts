import {
  readClosingFrameEventData,
  readJobSettledEventData,
  readLifeFightMarks,
  readLifeFightSettled,
} from "../ledger";
import type { Occasion } from "./evening";

/** A toast can always be for friends. Anything more specific has to have
 * happened. No made-up victory, reward or requirement to celebrate. */
export function occasions(events: readonly { type: string; data: unknown }[]): Occasion[] {
  const out = new Set<Occasion>();
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.type === "moved_house") out.add("housewarming");
    if (
      e.type === "life_fight_settled" &&
      readLifeFightSettled(e.data) &&
      !readLifeFightMarks(e.data)?.quiet
    )
      out.add("survived");
    if (e.type === "job_settled" && readJobSettledEventData(e.data)) {
      const peak = readClosingFrameEventData(e.data)?.peak;
      if (peak?.kind === "death_save" || peak?.kind === "close_call") out.add("survived");
      out.add("job");
    }
  }
  return [...out, "friends"];
}
