import { LAST_CALL_CREW } from "@/engine";

/** The route, radio row and work jacket all identify the same crew member. */
export const crewColors = ["#6affdb", "#ffbb6c", "#d2a7ff"] as const;
export function crewIndex(key: string) {
  return LAST_CALL_CREW.findIndex((person) => person.id === key);
}

function pick(key: string, of: number) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return n % of;
}
/** Which of the drawn figures somebody in the crowd is, and what colour they came in.
 * The same every time they are drawn. Never red or teal, which are taken. */
export const bystanderFigure = (key: string) => pick(key, LAST_CALL_CREW.length);
const cloth = [0xffffff, 0x9dbcff, 0xffd78a, 0xb7f0a8, 0xe2a8ff, 0x8a96a8] as const;
export const bystanderCloth = (key: string) => cloth[pick(`cloth ${key}`, cloth.length)]!;

/** Same words live and on the radio log. Call only for a confirmed pickup. */
export function pickupReply(key: string) {
  if (key === "shift_ren") return "I’m out. Keeping the channel open.";
  if (key === "shift_kit") return "Clear. Tell me you’re right behind me.";
  return "I’m through. Still got you on the radio.";
}
