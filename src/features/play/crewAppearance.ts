import { LAST_CALL_CREW } from "@/engine";

/** The route, radio row and work jacket all identify the same crew member. */
export const crewColors = ["#6affdb", "#ffbb6c", "#d2a7ff"] as const;
export function crewIndex(key: string) {
  return LAST_CALL_CREW.findIndex((person) => person.id === key);
}

/** Same words live and on the radio log. Call only for a confirmed pickup. */
export function pickupReply(key: string) {
  if (key === "shift_ren") return "I’m out. Keeping the channel open.";
  if (key === "shift_kit") return "Clear. Tell me you’re right behind me.";
  return "I’m through. Still got you on the radio.";
}
