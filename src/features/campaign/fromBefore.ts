/** What somebody the player brought into the campaign is to them, read back off their own row.
 * `engine/startingLife.ts` decides it and `castSeeding.ts` writes it. Nobody else has any. */
import type { FactionId } from "@/engine";
import type { FriendRole } from "@/engine/skirmish";
import type { CampaignNpc } from "@/lib/backend";

type Row = Pick<CampaignNpc, "data">;
type Kept = {
  danger?: unknown;
  movesOn?: unknown;
  goodAt?: unknown;
  calls?: { from?: unknown; not?: unknown; behind?: unknown };
};
const kept = (npc: Row) => (npc.data ?? {}) as Kept;
const word = <T extends string>(value: unknown) =>
  typeof value === "string" ? (value as T) : null;

/** How badly somebody wants them, from one to three. */
export const dangerOfNpc = (npc: Row): number => Number(kept(npc).danger) || 1;
/** The day somebody is sure to have made their first move by, or null. */
export const movesOnOf = (npc: Row): number | null => {
  const { movesOn } = kept(npc);
  return typeof movesOn === "number" ? movesOn : null;
};
/** What a friend was always any good at. */
export const goodAtOf = (npc: Row): FriendRole | null => word<FriendRole>(kept(npc).goodAt);

/** Somebody besides the fixer who rings with work: whose it is, who it never is, and which
 * fixer's back it is behind. */
export type CallsWithWork = {
  from: FactionId | null;
  not: FactionId | null;
  behind: string | null;
};
export function callsOf(npc: Row): CallsWithWork | null {
  const { calls } = kept(npc);
  if (!calls) return null;
  return { from: word(calls.from), not: word(calls.not), behind: word(calls.behind) };
}
