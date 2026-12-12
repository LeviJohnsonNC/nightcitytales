import { LAST_CALL_CREW } from "@/engine";

/** The route, radio row and work jacket all identify the same crew member. */
export const crewColors = ["#6affdb", "#ffbb6c", "#d2a7ff"] as const;
export function crewIndex(key: string) {
  return LAST_CALL_CREW.findIndex((person) => person.id === key);
}
