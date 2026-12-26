/** The rolls of a standoff, as the ledger has them. Read by whoever is running it: Life's
 * own Game Master (`gmFightOps.ts`) or a job of the older kind (`play/jobFightRows.ts`). */
import type { StandoffTry } from "@/engine";
import { readStandoffRolled } from "@/engine/ledger";
import type { CampaignEvent } from "@/lib/backend";

export type Row = Pick<CampaignEvent, "id" | "type" | "data">;

/** What the receipt of a fight nobody had is filed under. */
export const standoffId = (narrationId: string) => `standoff-${narrationId}`;
export const promptOf = (event: Row): string | null => {
  const id = (event.data as { prompt_event_id?: unknown } | null)?.prompt_event_id;
  return typeof id === "string" ? id : null;
};

/** The rolls made to get out of a fight before it began, in the order they were made. The
 * same one saved twice is one roll. */
export function standoffTries(events: readonly Row[], fight: string): StandoffTry[] {
  const tries = new Map<number, StandoffTry>();
  for (const { type, data } of events) {
    const rolled = type === "skill_check" ? readStandoffRolled(data) : null;
    if (rolled?.fight !== fight || tries.has(rolled.n)) continue;
    const { success, margin, skill_name: name } = data as Record<string, unknown>;
    tries.set(rolled.n, {
      move: rolled.move,
      won: success === true,
      margin: typeof margin === "number" ? margin : 0,
      skillName: typeof name === "string" ? name : "Skill",
      ...(rolled.idea && { idea: rolled.idea }),
      ...(rolled.role && { role: rolled.role }),
      ...(rolled.thing && { thing: rolled.thing }),
    });
  }
  return [...tries].sort(([a], [b]) => a - b).map(([, t]) => t);
}
